import { ChatEvent, Message } from '../../shared/protocol';

export const FINGERPRINT = 'abcdef0123456789abcdef0123456789';

export const FROM_ANA: Message = Object.freeze({
    id: 'm-1',
    user: 'Ana',
    body: 'hola',
    date: Date.parse('2026-12-14T12:00:00Z'),
});

export const FROM_ECO: Message = Object.freeze({
    id: 'm-2',
    user: 'Eco',
    body: '',
    date: Date.parse('2026-12-14T12:00:02Z'),
});

export interface SentRequest {
    path: string;
    method: string;
    visitor: string | null;
    payload: unknown;
}

function framesOf(events: Array<ChatEvent>): string {
    return events.map(event => `data: ${JSON.stringify(event)}\n\n`).join('');
}

export function eventsResponse(events: Array<ChatEvent>): Response {
    return new Response(framesOf(events), { status: 200 });
}

/** An answer whose stream stays open, as while the model is still thinking. */
export function unfinishedResponse(events: Array<ChatEvent>): Response {
    const body = new ReadableStream<Uint8Array>({
        start(controller) {
            controller.enqueue(new TextEncoder().encode(framesOf(events)));
        },
    });
    return new Response(body, { status: 200 });
}

export function refusal(status: number, reason: string): Response {
    return new Response(JSON.stringify({ reason }), { status });
}

/** A server that answers each request with the next response in the list. */
export function fakeServer(responses: Array<Response>) {
    const sent: Array<SentRequest> = [];
    const request: typeof fetch = async (input, init) => {
        const headers = new Headers(init?.headers);
        const body = typeof init?.body === 'string' ? init.body : 'null';
        const payload: unknown = JSON.parse(body);
        sent.push({
            path: String(input),
            method: init?.method ?? 'GET',
            visitor: headers.get('X-Visitor'),
            payload,
        });
        const response = responses.shift();
        if (!response) {
            throw new TypeError('fetch failed');
        }
        return response;
    };
    return { sent, request };
}
