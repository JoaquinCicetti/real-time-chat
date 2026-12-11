import { Message, MessagesListener, MessageStore, TypingListener } from './messageStore';

const STORAGE_KEY = 'real-time-chat:messages';
const MAX_MESSAGES = 200;

export type Signal = { type: 'changed' } | { type: 'typing'; user: string };

/** How one tab talks to the others. */
export interface TabChannel {
    send(signal: Signal): void;
    listen(handler: (signal: Signal) => void): void;
}

export function browserTabChannel(name: string): TabChannel {
    const channel = new BroadcastChannel(name);
    return {
        // oxlint-disable-next-line unicorn/require-post-message-target-origin
        send: signal => channel.postMessage(signal),
        listen: handler => {
            channel.addEventListener('message', (event: MessageEvent<Signal>) => {
                handler(event.data);
            });
        },
    };
}

function parseMessages(raw: string | null): Message[] {
    if (!raw) {
        return [];
    }
    try {
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as Message[]) : [];
    } catch {
        return [];
    }
}

function createId() {
    const random = Math.random().toString(36).slice(2, 10);
    return `${Date.now().toString(36)}-${random}`;
}

/** Messages live in this browser and every open tab hears about changes. */
export function createLocalMessageStore(
    storage: Pick<Storage, 'getItem' | 'setItem'>,
    channel: TabChannel,
): MessageStore {
    const messageListeners = new Set<MessagesListener>();
    const typingListeners = new Set<TypingListener>();

    const read = () => parseMessages(storage.getItem(STORAGE_KEY));

    const notify = () => {
        const messages = read();
        messageListeners.forEach(listener => listener(messages));
    };

    const write = (messages: Message[]) => {
        const kept = messages.slice(-MAX_MESSAGES);
        storage.setItem(STORAGE_KEY, JSON.stringify(kept));
        notify();
        channel.send({ type: 'changed' });
    };

    channel.listen(signal => {
        if (signal.type === 'changed') {
            notify();
            return;
        }
        typingListeners.forEach(listener => listener(signal.user));
    });

    return {
        read,
        subscribe(listener) {
            messageListeners.add(listener);
            return () => messageListeners.delete(listener);
        },
        add(user, body) {
            const message: Message = { id: createId(), user, body, date: Date.now() };
            write([...read(), message]);
        },
        remove(id) {
            write(read().filter(message => message.id !== id));
        },
        announceTyping(user) {
            channel.send({ type: 'typing', user });
        },
        onTyping(listener) {
            typingListeners.add(listener);
            return () => typingListeners.delete(listener);
        },
    };
}
