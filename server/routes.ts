import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import type { SSEStreamingApi } from 'hono/streaming';
import {
    isRecord,
    MAX_MESSAGE_LENGTH,
    MAX_NAME_LENGTH,
    VISITOR_HEADER,
} from '../shared/protocol.ts';
import type { ChatEvent, Message } from '../shared/protocol.ts';
import type { Line, RateLimit } from './limits.ts';
import type { Memory } from './memory.ts';
import type { Model } from './model.ts';
import { BOT_NAME, INTRODUCTION, replyPrompt, welcomeBackPrompt } from './prompts.ts';
import type { ModelMessage } from './prompts.ts';
import { visitorIdFrom } from './visitor.ts';

export interface ChatDeps {
    memory: Memory;
    model: Model;
    now: () => Date;
    addressLimit: RateLimit;
    visitorLimit: RateLimit;
    line: Line;
}

interface ChatEnv {
    Variables: { visitorId: string };
}

interface Visitor {
    id: string;
    name: string;
}

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const DEFAULT_NAME = 'someone';
const TOO_MANY = 'Too many messages. Give me a few minutes.';
const BUSY = 'I am answering a lot of people right now. Try again in a moment.';
const LOST = 'I lost my train of thought. Try again?';

function send(stream: SSEStreamingApi, event: ChatEvent): Promise<void> {
    return stream.writeSSE({ data: JSON.stringify(event) });
}

function textField(payload: unknown, field: string, maxLength: number): string {
    if (!isRecord(payload)) {
        return '';
    }
    const value = payload[field];
    return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

async function embedOrNull(model: Model, text: string): Promise<Array<number> | null> {
    try {
        return await model.embed(text);
    } catch (error) {
        console.error('embedding failed', error);
        return null;
    }
}

export function chatRoutes(deps: ChatDeps) {
    const { memory, model, now } = deps;
    const app = new Hono<ChatEnv>();

    const sayReply = async (
        stream: SSEStreamingApi,
        prompt: Array<ModelMessage>,
        signal: AbortSignal,
    ): Promise<Message | null> => {
        const message: Message = { id: randomUUID(), user: BOT_NAME, body: '', date: 0 };
        for await (const token of model.reply(prompt, signal)) {
            const isFirstToken = message.body === '';
            if (isFirstToken) {
                message.date = now().getTime();
                await send(stream, { type: 'message', message: { ...message } });
            }
            message.body += token;
            await send(stream, { type: 'token', id: message.id, text: token });
        }
        message.body = message.body.trim();
        return message.body ? message : null;
    };

    const speak = async (
        stream: SSEStreamingApi,
        visitor: Visitor,
        prompt: Array<ModelMessage>,
    ) => {
        const turn = deps.line.enter();
        if (!turn) {
            await send(stream, { type: 'error', reason: BUSY });
            return;
        }
        const hangUp = new AbortController();
        stream.onAbort(() => hangUp.abort());
        const leave = await turn;
        try {
            const message = await sayReply(stream, prompt, hangUp.signal);
            if (message) {
                await memory.save(visitor.id, { message, author: 'bot', embedding: null });
            }
        } catch (error) {
            if (hangUp.signal.aborted) {
                return;
            }
            console.error('reply failed', error);
            await send(stream, { type: 'error', reason: LOST });
        } finally {
            leave();
        }
    };

    const introduce = async (stream: SSEStreamingApi, visitor: Visitor) => {
        const date = now().getTime();
        const message: Message = { id: randomUUID(), user: BOT_NAME, body: INTRODUCTION, date };
        await memory.save(visitor.id, { message, author: 'bot', embedding: null });
        await send(stream, { type: 'message', message });
    };

    const welcomeBack = async (stream: SSEStreamingApi, visitor: Visitor) => {
        const recollections = await memory.lastVisit(visitor.id);
        if (recollections.length === 0) {
            return;
        }
        const input = { name: visitor.name, recollections, now: now().getTime() };
        await send(stream, { type: 'typing', user: BOT_NAME });
        await speak(stream, visitor, welcomeBackPrompt(input));
    };

    const answer = async (stream: SSEStreamingApi, visitor: Visitor, body: string) => {
        const date = now();
        const message: Message = {
            id: randomUUID(),
            user: visitor.name,
            body,
            date: date.getTime(),
        };
        await memory.touch(visitor.id, visitor.name, date);
        await send(stream, { type: 'message', message });
        await send(stream, { type: 'typing', user: BOT_NAME });

        const embedding = await embedOrNull(model, body);
        const recollections = embedding ? await memory.recall(visitor.id, embedding) : [];
        const conversation = await memory.conversation(visitor.id);
        await memory.save(visitor.id, { message, author: 'visitor', embedding });

        const input = { name: visitor.name, recollections, conversation, text: body };
        await speak(stream, visitor, replyPrompt({ ...input, now: date.getTime() }));
    };

    app.use('*', async (c, next) => {
        const address = c.req.header('cf-connecting-ip') ?? 'direct';
        if (!deps.addressLimit.allow(address)) {
            return c.json({ reason: TOO_MANY }, 429);
        }
        const visitorId = visitorIdFrom(c.req.header(VISITOR_HEADER));
        if (!visitorId) {
            return c.json({ reason: 'Who are you?' }, 400);
        }
        c.set('visitorId', visitorId);
        await next();
    });

    app.post('/visit', async c => {
        const payload: unknown = await c.req.json().catch(() => null);
        const name = textField(payload, 'name', MAX_NAME_LENGTH) || DEFAULT_NAME;
        const visitor: Visitor = { id: c.get('visitorId'), name };
        const kind = await memory.visit(visitor.id, name, now());
        const messages = await memory.history(visitor.id, name);

        return streamSSE(c, async stream => {
            await send(stream, { type: 'history', messages });
            if (kind === 'new') {
                await introduce(stream, visitor);
            }
            if (kind === 'returning') {
                await welcomeBack(stream, visitor);
            }
        });
    });

    app.post('/messages', async c => {
        const payload: unknown = await c.req.json().catch(() => null);
        const name = textField(payload, 'name', MAX_NAME_LENGTH) || DEFAULT_NAME;
        const body = textField(payload, 'body', MAX_MESSAGE_LENGTH);
        if (!body) {
            return c.json({ reason: 'Say something first.' }, 400);
        }
        const visitor: Visitor = { id: c.get('visitorId'), name };
        if (!deps.visitorLimit.allow(visitor.id)) {
            return c.json({ reason: TOO_MANY }, 429);
        }
        return streamSSE(c, stream => answer(stream, visitor, body));
    });

    app.delete('/messages/:id', async c => {
        const messageId = c.req.param('id');
        if (!UUID.test(messageId)) {
            return c.json({ reason: 'No such message.' }, 404);
        }
        await memory.remove(c.get('visitorId'), messageId);
        return c.body(null, 204);
    });

    app.delete('/visitor', async c => {
        await memory.forget(c.get('visitorId'));
        return c.body(null, 204);
    });

    return app;
}
