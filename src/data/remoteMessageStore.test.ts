import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatEvent } from '../../shared/protocol';
import {
    eventsResponse,
    fakeServer,
    FINGERPRINT,
    FROM_ANA,
    FROM_ECO,
    refusal,
    unfinishedResponse,
} from './remoteMessageStore.fixtures';
import { createRemoteMessageStore } from './remoteMessageStore';

function storeAgainst(responses: Array<Response>) {
    const server = fakeServer(responses);
    const identify = vi.fn(async () => FINGERPRINT);
    const store = createRemoteMessageStore({ identify, request: server.request });
    return { store, identify, sent: server.sent };
}

function bodies(store: { read(): Array<{ body: string }> }): Array<string> {
    return store.read().map(message => message.body);
}

afterEach(() => {
    vi.useRealTimers();
});

describe('remote message store', () => {
    it('opens with the history and grows the greeting token by token', async () => {
        const visit = eventsResponse([
            { type: 'history', messages: [FROM_ANA] },
            { type: 'message', message: FROM_ECO },
            { type: 'token', id: FROM_ECO.id, text: 'Hola ' },
            { type: 'token', id: FROM_ECO.id, text: 'Ana!' },
        ]);
        const { store, sent } = storeAgainst([visit]);

        store.open('Ana');

        await vi.waitFor(() => expect(bodies(store)).toEqual(['hola', 'Hola Ana!']));
        expect(sent).toEqual([
            { path: '/api/visit', method: 'POST', visitor: FINGERPRINT, payload: { name: 'Ana' } },
        ]);
    });

    it('visits once, however many times it is opened', async () => {
        const { store, sent } = storeAgainst([eventsResponse([{ type: 'history', messages: [] }])]);

        store.open('Ana');
        store.open('Ana');

        await vi.waitFor(() => expect(sent).toHaveLength(1));
    });

    it('sends a message with the name and reads the fingerprint only once', async () => {
        const answer: Array<ChatEvent> = [{ type: 'message', message: FROM_ANA }];
        const { store, identify, sent } = storeAgainst([
            eventsResponse(answer),
            eventsResponse(answer),
        ]);

        store.add('Ana', 'hola');
        store.add('Ana', 'hola');

        await vi.waitFor(() => expect(sent).toHaveLength(2));
        expect(sent[0]).toEqual({
            path: '/api/messages',
            method: 'POST',
            visitor: FINGERPRINT,
            payload: { name: 'Ana', body: 'hola' },
        });
        expect(identify).toHaveBeenCalledTimes(1);
    });

    it('tells every subscriber about each change, until it unsubscribes', async () => {
        const { store } = storeAgainst([eventsResponse([{ type: 'message', message: FROM_ANA }])]);
        const listener = vi.fn();
        const unsubscribe = store.subscribe(listener);

        store.add('Ana', 'hola');
        await vi.waitFor(() => expect(listener).toHaveBeenCalledWith([FROM_ANA]));
        unsubscribe();
        store.remove('notice-0');

        expect(listener).toHaveBeenCalledTimes(1);
    });

    it('says who is typing once a second while the answer has not started', async () => {
        vi.useFakeTimers();
        const { store } = storeAgainst([unfinishedResponse([{ type: 'typing', user: 'Eco' }])]);
        const heard = vi.fn();
        store.onTyping(heard);

        store.add('Ana', 'hola');
        await vi.advanceTimersByTimeAsync(2000);

        expect(heard).toHaveBeenCalledTimes(3);
        expect(heard).toHaveBeenLastCalledWith('Eco');
    });

    it('stops saying so when the message starts', async () => {
        vi.useFakeTimers();
        const { store } = storeAgainst([
            unfinishedResponse([
                { type: 'typing', user: 'Eco' },
                { type: 'message', message: FROM_ECO },
            ]),
        ]);
        const heard = vi.fn();
        store.onTyping(heard);

        store.add('Ana', 'hola');
        await vi.advanceTimersByTimeAsync(2000);

        expect(heard).toHaveBeenCalledTimes(1);
    });

    it('shows the reason when the server refuses', async () => {
        const { store } = storeAgainst([refusal(429, 'Too many messages.')]);

        store.add('Ana', 'hola');

        await vi.waitFor(() => expect(bodies(store)).toEqual(['Too many messages.']));
    });

    it('says the server is not answering when the request fails', async () => {
        const { store } = storeAgainst([]);

        store.add('Ana', 'hola');

        await vi.waitFor(() =>
            expect(bodies(store)).toEqual([
                'The chat server is not answering. Try again in a moment.',
            ]),
        );
    });

    it('drops a message only after the server deleted it', async () => {
        const { store, sent } = storeAgainst([
            eventsResponse([{ type: 'message', message: FROM_ANA }]),
            new Response(null, { status: 204 }),
        ]);
        store.add('Ana', 'hola');
        await vi.waitFor(() => expect(bodies(store)).toEqual(['hola']));

        store.remove(FROM_ANA.id);

        await vi.waitFor(() => expect(bodies(store)).toEqual([]));
        expect(sent[1]).toMatchObject({ path: '/api/messages/m-1', method: 'DELETE' });
    });

    it('empties the chat and confirms when the visitor asks to be forgotten', async () => {
        const { store, sent } = storeAgainst([
            eventsResponse([{ type: 'message', message: FROM_ANA }]),
            new Response(null, { status: 204 }),
        ]);
        store.add('Ana', 'hola');
        await vi.waitFor(() => expect(bodies(store)).toEqual(['hola']));

        store.forget();

        await vi.waitFor(() =>
            expect(bodies(store)).toEqual(['Done. Everything I knew about you is erased.']),
        );
        expect(sent[1]).toMatchObject({ path: '/api/visitor', method: 'DELETE' });
    });
});
