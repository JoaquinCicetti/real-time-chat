import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLine, createRateLimit } from './limits.ts';
import { BOT_NAME, INTRODUCTION } from './prompts.ts';
import { chatRoutes } from './routes.ts';
import {
    A_NEW_VISITOR,
    EMBEDDING,
    eventsOf,
    fakeMemory,
    fakeModel,
    FINGERPRINT,
    MISO,
    NOW,
} from './routes.fixtures.ts';
import type { FakeMemory, FakeModel, MemoryScript } from './routes.fixtures.ts';

const A_RETURNING_VISITOR: MemoryScript = {
    ...A_NEW_VISITOR,
    kind: 'returning',
    lastVisit: [MISO],
};
const MID_CONVERSATION: MemoryScript = { ...A_NEW_VISITOR, kind: 'continuing' };
const HEADERS = { 'Content-Type': 'application/json', 'X-Visitor': FINGERPRINT };

interface Setup {
    memory: FakeMemory;
    model: FakeModel;
    messagesPerVisitor: number;
    waiting: number;
}

function chatWith(setup: Partial<Setup>) {
    const memory = setup.memory ?? fakeMemory(MID_CONVERSATION);
    const model = setup.model ?? fakeModel(['Hola ', 'Ana!'], async () => [...EMBEDDING]);
    const app = chatRoutes({
        memory,
        model,
        now: () => NOW,
        addressLimit: createRateLimit(100, 60_000, () => 0),
        visitorLimit: createRateLimit(setup.messagesPerVisitor ?? 100, 60_000, () => 0),
        line: createLine(setup.waiting ?? 4),
    });
    const post = (path: string, payload: object, headers: Record<string, string> = HEADERS) =>
        app.request(path, { method: 'POST', headers, body: JSON.stringify(payload) });
    const remove = (path: string) => app.request(path, { method: 'DELETE', headers: HEADERS });
    return { memory, model, post, remove };
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('visiting', () => {
    it('introduces the bot to a new visitor and remembers having done so', async () => {
        const { memory, post } = chatWith({ memory: fakeMemory(A_NEW_VISITOR) });

        const events = await eventsOf(await post('/visit', { name: 'Ana' }));

        expect(events).toEqual([
            { type: 'history', messages: [] },
            {
                type: 'message',
                message: {
                    id: expect.any(String),
                    user: BOT_NAME,
                    body: INTRODUCTION,
                    date: NOW.getTime(),
                },
            },
        ]);
        expect(memory.saved.map(entry => entry.message.body)).toEqual([INTRODUCTION]);
    });

    it('welcomes a returning visitor back with what they said last time', async () => {
        const { memory, model, post } = chatWith({ memory: fakeMemory(A_RETURNING_VISITOR) });

        const events = await eventsOf(await post('/visit', { name: 'Ana' }));

        expect(model.prompts[0][0].content).toContain('"I adopted a cat called Miso"');
        expect(events.map(event => event.type)).toEqual([
            'history',
            'typing',
            'message',
            'token',
            'token',
        ]);
        expect(memory.saved.map(entry => [entry.author, entry.message.body])).toEqual([
            ['bot', 'Hola Ana!'],
        ]);
    });

    it('says nothing to a visitor who is still in the same conversation', async () => {
        const memory = fakeMemory({ ...MID_CONVERSATION, lastVisit: [MISO] });
        const { model, post } = chatWith({ memory });

        const events = await eventsOf(await post('/visit', { name: 'Ana' }));

        expect(events).toEqual([{ type: 'history', messages: [] }]);
        expect(model.prompts).toEqual([]);
    });

    it('refuses a request without a fingerprint', async () => {
        const { post } = chatWith({});

        const response = await post('/visit', { name: 'Ana' }, { 'X-Visitor': 'nope' });

        expect(response.status).toBe(400);
    });
});

describe('sending a message', () => {
    it('echoes the message, streams the reply and saves both', async () => {
        const { memory, post } = chatWith({});

        const events = await eventsOf(await post('/messages', { name: 'Ana', body: ' hola ' }));

        const visitorMessage = { id: expect.any(String), user: 'Ana', body: 'hola' };
        const reply = { id: expect.any(String), user: BOT_NAME, body: '', date: NOW.getTime() };
        expect(events).toEqual([
            { type: 'message', message: { ...visitorMessage, date: NOW.getTime() } },
            { type: 'typing', user: BOT_NAME },
            { type: 'message', message: reply },
            { type: 'token', id: expect.any(String), text: 'Hola ' },
            { type: 'token', id: expect.any(String), text: 'Ana!' },
        ]);
        expect(
            memory.saved.map(entry => [entry.author, entry.message.body, entry.embedding]),
        ).toEqual([
            ['visitor', 'hola', [...EMBEDDING]],
            ['bot', 'Hola Ana!', null],
        ]);
    });

    it('gives the model the memories that the message brings back', async () => {
        const memory = fakeMemory({ ...MID_CONVERSATION, recalled: [MISO] });
        const { model, post } = chatWith({ memory });

        await eventsOf(await post('/messages', { name: 'Ana', body: 'what was my cat called?' }));

        expect(model.prompts[0][0].content).toContain(
            '- (3 days ago) "I adopted a cat called Miso"',
        );
        expect(model.prompts[0].at(-1)).toEqual({
            role: 'user',
            content: 'what was my cat called?',
        });
    });

    it('still answers when the embedding fails, and saves the message without one', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const model = fakeModel(['ok'], async () => Promise.reject(new Error('model down')));
        const { memory, post } = chatWith({ model });

        const events = await eventsOf(await post('/messages', { name: 'Ana', body: 'hola' }));

        expect(events.at(-1)).toEqual({ type: 'token', id: expect.any(String), text: 'ok' });
        expect(memory.saved[0].embedding).toBeNull();
    });

    it('refuses an empty message', async () => {
        const { post } = chatWith({});

        const response = await post('/messages', { name: 'Ana', body: '   ' });

        expect(response.status).toBe(400);
    });

    it('refuses a visitor who sends more than the limit', async () => {
        const { post } = chatWith({ messagesPerVisitor: 1 });
        await eventsOf(await post('/messages', { name: 'Ana', body: 'one' }));

        const response = await post('/messages', { name: 'Ana', body: 'two' });

        expect(response.status).toBe(429);
    });

    it('tells the visitor it is busy when nobody else may wait', async () => {
        const { memory, post } = chatWith({ waiting: -1 });

        const events = await eventsOf(await post('/messages', { name: 'Ana', body: 'hola' }));

        expect(events.at(-1)?.type).toBe('error');
        expect(memory.saved.map(entry => entry.author)).toEqual(['visitor']);
    });
});

describe('erasing', () => {
    it('removes one message of the visitor', async () => {
        const { memory, remove } = chatWith({});
        const messageId = '0b0e4c1e-8f0a-4c56-9d42-3f1f2f6f7a10';

        const response = await remove(`/messages/${messageId}`);

        expect(response.status).toBe(204);
        expect(memory.removed).toEqual([messageId]);
    });

    it('does not look for a message whose id is not an id', async () => {
        const { memory, remove } = chatWith({});

        const response = await remove('/messages/1%3Bdrop');

        expect(response.status).toBe(404);
        expect(memory.removed).toEqual([]);
    });

    it('forgets the visitor under their hashed id, never the raw fingerprint', async () => {
        const { memory, remove } = chatWith({});

        const response = await remove('/visitor');

        expect(response.status).toBe(204);
        expect(memory.forgotten).toHaveLength(1);
        expect(memory.forgotten[0]).toMatch(/^[0-9a-f]{64}$/);
    });
});
