import { ChatEvent, isChatEvent } from '../../shared/protocol';

const DATA_PREFIX = 'data:';

function eventFrom(frame: string): ChatEvent | null {
    const data = frame
        .split('\n')
        .filter(line => line.startsWith(DATA_PREFIX))
        .map(line => line.slice(DATA_PREFIX.length).trim())
        .join('\n');
    try {
        const parsed: unknown = JSON.parse(data);
        return isChatEvent(parsed) ? parsed : null;
    } catch {
        return null;
    }
}

/** Reads the server-sent events of one answer as they arrive. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ChatEvent> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let pending = '';
    for (;;) {
        const chunk = await reader.read();
        if (chunk.done) {
            return;
        }
        pending += decoder.decode(chunk.value, { stream: true });
        const frames = pending.split('\n\n');
        pending = frames.pop() ?? '';
        for (const frame of frames) {
            const event = eventFrom(frame);
            if (event) {
                yield event;
            }
        }
    }
}
