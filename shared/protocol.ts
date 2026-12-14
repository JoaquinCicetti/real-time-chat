export interface Message {
    id: string;
    user: string;
    body: string;
    date: number;
}

export interface ChatHistory {
    type: 'history';
    messages: Array<Message>;
}

export interface ChatMessage {
    type: 'message';
    message: Message;
}

export interface ChatToken {
    type: 'token';
    id: string;
    text: string;
}

export interface ChatTyping {
    type: 'typing';
    user: string;
}

export interface ChatError {
    type: 'error';
    reason: string;
}

/** What the server streams back while it answers. */
export type ChatEvent = ChatHistory | ChatMessage | ChatToken | ChatTyping | ChatError;

export const VISITOR_HEADER = 'X-Visitor';
export const MAX_MESSAGE_LENGTH = 500;
export const MAX_NAME_LENGTH = 20;

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

export function isMessage(value: unknown): value is Message {
    if (!isRecord(value)) {
        return false;
    }
    const hasText = typeof value.id === 'string' && typeof value.user === 'string';
    return hasText && typeof value.body === 'string' && typeof value.date === 'number';
}

export function isChatEvent(value: unknown): value is ChatEvent {
    if (!isRecord(value)) {
        return false;
    }
    switch (value.type) {
        case 'history':
            return Array.isArray(value.messages) && value.messages.every(isMessage);
        case 'message':
            return isMessage(value.message);
        case 'token':
            return typeof value.id === 'string' && typeof value.text === 'string';
        case 'typing':
            return typeof value.user === 'string';
        case 'error':
            return typeof value.reason === 'string';
        default:
            return false;
    }
}
