import { isRecord } from '../shared/protocol.ts';
import type { Config } from './config.ts';
import type { ModelMessage } from './prompts.ts';

export interface Model {
    reply(prompt: Array<ModelMessage>, signal: AbortSignal): AsyncIterable<string>;
    embed(text: string): Promise<Array<number>>;
}

const KEEP_LOADED = '30m';
const REPLY_OPTIONS = Object.freeze({ num_ctx: 2048, num_predict: 120, temperature: 0.7 });

function isVector(value: unknown): value is Array<number> {
    return Array.isArray(value) && value.every(item => typeof item === 'number');
}

function tokenFrom(line: string): string {
    const parsed: unknown = JSON.parse(line);
    if (!isRecord(parsed)) {
        return '';
    }
    if (typeof parsed.error === 'string') {
        throw new Error(parsed.error);
    }
    const message = parsed.message;
    if (!isRecord(message) || typeof message.content !== 'string') {
        return '';
    }
    return message.content;
}

async function* linesOf(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
    const decoder = new TextDecoder();
    let pending = '';
    for await (const chunk of body) {
        pending += decoder.decode(chunk, { stream: true });
        const lines = pending.split('\n');
        pending = lines.pop() ?? '';
        yield* lines.filter(line => line.trim() !== '');
    }
    if (pending.trim() !== '') {
        yield pending;
    }
}

async function post(url: string, payload: object, signal?: AbortSignal): Promise<Response> {
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal,
    });
    if (!response.ok) {
        const detail = await response.text();
        throw new Error(`The model server answered ${response.status}: ${detail}`);
    }
    return response;
}

export function createOllama(config: Config): Model {
    return {
        async *reply(prompt, signal) {
            const payload = {
                model: config.chatModel,
                messages: prompt,
                stream: true,
                think: false,
                keep_alive: KEEP_LOADED,
                options: REPLY_OPTIONS,
            };
            const response = await post(`${config.ollamaUrl}/api/chat`, payload, signal);
            if (!response.body) {
                return;
            }
            for await (const line of linesOf(response.body)) {
                const token = tokenFrom(line);
                if (token) {
                    yield token;
                }
            }
        },

        async embed(text) {
            const payload = { model: config.embedModel, input: text, keep_alive: KEEP_LOADED };
            const response = await post(`${config.ollamaUrl}/api/embed`, payload);
            const parsed: unknown = await response.json();
            const first =
                isRecord(parsed) && Array.isArray(parsed.embeddings) && parsed.embeddings[0];
            if (!isVector(first)) {
                throw new Error('The model server returned no embedding');
            }
            return first;
        },
    };
}
