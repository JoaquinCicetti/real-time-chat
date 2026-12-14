import { describe, expect, it } from 'vitest';
import { ChatEvent } from '../../shared/protocol';
import { readEvents } from './eventStream';

function streamOf(chunks: Array<string>): ReadableStream<Uint8Array> {
    const encoder = new TextEncoder();
    return new ReadableStream({
        start(controller) {
            chunks.forEach(chunk => controller.enqueue(encoder.encode(chunk)));
            controller.close();
        },
    });
}

async function collect(chunks: Array<string>): Promise<Array<ChatEvent>> {
    const events: Array<ChatEvent> = [];
    for await (const event of readEvents(streamOf(chunks))) {
        events.push(event);
    }
    return events;
}

describe('readEvents', () => {
    it('puts together an event that arrives split in two chunks', async () => {
        const events = await collect(['data: {"type":"token","id":"a",', '"text":"ho"}\n\n']);

        expect(events).toEqual([{ type: 'token', id: 'a', text: 'ho' }]);
    });

    it('reads several events from one chunk, in order', async () => {
        const first = 'data: {"type":"typing","user":"Eco"}\n\n';
        const second = 'data: {"type":"error","reason":"busy"}\n\n';

        const events = await collect([first + second]);

        expect(events).toEqual([
            { type: 'typing', user: 'Eco' },
            { type: 'error', reason: 'busy' },
        ]);
    });

    it('skips what is not a chat event', async () => {
        const events = await collect([
            'data: not json\n\n',
            'data: {"type":"token","id":7}\n\n',
            'data: {"type":"typing","user":"Eco"}\n\n',
        ]);

        expect(events).toEqual([{ type: 'typing', user: 'Eco' }]);
    });
});
