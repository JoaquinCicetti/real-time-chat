import { isChatEvent } from '../shared/protocol.ts';
import type { ChatEvent } from '../shared/protocol.ts';
import type { Entry, Memory, VisitKind } from './memory.ts';
import type { Model } from './model.ts';
import type { ModelMessage, Recollection, Turn } from './prompts.ts';

export const FINGERPRINT = 'abcdef0123456789abcdef0123456789';
export const NOW = new Date('2026-12-14T12:00:00Z');
export const EMBEDDING = Object.freeze([0.1, 0.2, 0.3]);
export const MISO: Recollection = Object.freeze({
    body: 'I adopted a cat called Miso',
    date: Date.parse('2026-12-11T12:00:00Z'),
});

export interface MemoryScript {
    kind: VisitKind;
    lastVisit: Array<Recollection>;
    recalled: Array<Recollection>;
    conversation: Array<Turn>;
}

export interface FakeMemory extends Memory {
    saved: Array<Entry>;
    removed: Array<string>;
    forgotten: Array<string>;
}

export interface FakeModel extends Model {
    prompts: Array<Array<ModelMessage>>;
}

export const A_NEW_VISITOR: MemoryScript = Object.freeze({
    kind: 'new',
    lastVisit: [],
    recalled: [],
    conversation: [],
});

export function fakeMemory(script: MemoryScript): FakeMemory {
    const saved: Array<Entry> = [];
    const removed: Array<string> = [];
    const forgotten: Array<string> = [];
    return {
        saved,
        removed,
        forgotten,
        visit: async () => script.kind,
        touch: async () => {},
        history: async () => [],
        conversation: async () => script.conversation,
        lastVisit: async () => script.lastVisit,
        recall: async () => script.recalled,
        save: async (_visitorId, entry) => void saved.push(entry),
        remove: async (_visitorId, messageId) => void removed.push(messageId),
        forget: async visitorId => void forgotten.push(visitorId),
    };
}

export function fakeModel(tokens: Array<string>, embed: Model['embed']): FakeModel {
    const prompts: Array<Array<ModelMessage>> = [];
    return {
        prompts,
        embed,
        async *reply(prompt) {
            prompts.push(prompt);
            yield* tokens;
        },
    };
}

export async function eventsOf(response: Response): Promise<Array<ChatEvent>> {
    const text = await response.text();
    return text
        .split('\n')
        .filter(line => line.startsWith('data: '))
        .map((line): unknown => JSON.parse(line.slice('data: '.length)))
        .filter(isChatEvent);
}
