import { ChatEvent, isRecord, Message, VISITOR_HEADER } from '../../shared/protocol';
import { readEvents } from './eventStream';
import { MessagesListener, MessageStore, TypingListener } from './messageStore';

export interface RemoteStoreOptions {
    identify: () => Promise<string>;
    request: typeof fetch;
}

const NOTICE_USER = 'Chat';
const NOTICE_PREFIX = 'notice-';
const UNREACHABLE = 'The chat server is not answering. Try again in a moment.';
const FORGOTTEN = 'Done. Everything I knew about you is erased.';
const TYPING_EVERY_MS = 1000;

async function reasonOf(response: Response): Promise<string> {
    const parsed: unknown = await response.json().catch(() => null);
    if (isRecord(parsed) && typeof parsed.reason === 'string') {
        return parsed.reason;
    }
    return UNREACHABLE;
}

/** Messages live on the server, which answers each one as a stream of events. */
export function createRemoteMessageStore(options: RemoteStoreOptions): MessageStore {
    const messageListeners = new Set<MessagesListener>();
    const typingListeners = new Set<TypingListener>();
    let messages: Array<Message> = [];
    let visitor: Promise<string> | null = null;
    let typingTimer: ReturnType<typeof setInterval> | undefined;
    let noticeCount = 0;

    const show = (next: Array<Message>) => {
        messages = next;
        messageListeners.forEach(listener => listener(messages));
    };

    const showNotice = (body: string) => {
        noticeCount += 1;
        const id = `${NOTICE_PREFIX}${noticeCount}`;
        show([...messages, { id, user: NOTICE_USER, body, date: Date.now() }]);
    };

    const stopTyping = () => {
        clearInterval(typingTimer);
        typingTimer = undefined;
    };

    const startTyping = (user: string) => {
        stopTyping();
        const announce = () => typingListeners.forEach(listener => listener(user));
        announce();
        typingTimer = setInterval(announce, TYPING_EVERY_MS);
    };

    const apply = (event: ChatEvent) => {
        switch (event.type) {
            case 'history':
                show(event.messages);
                return;
            case 'typing':
                startTyping(event.user);
                return;
            case 'message':
                stopTyping();
                show([...messages, event.message]);
                return;
            case 'token':
                show(
                    messages.map(message =>
                        message.id === event.id
                            ? { ...message, body: message.body + event.text }
                            : message,
                    ),
                );
                return;
            case 'error':
                showNotice(event.reason);
        }
    };

    const call = async (path: string, method: string, payload?: object): Promise<Response> => {
        visitor ??= options.identify();
        const fingerprint = await visitor;
        return options.request(path, {
            method,
            headers: { 'Content-Type': 'application/json', [VISITOR_HEADER]: fingerprint },
            body: payload ? JSON.stringify(payload) : undefined,
        });
    };

    const follow = async (path: string, payload: object) => {
        try {
            const response = await call(path, 'POST', payload);
            if (!response.ok || !response.body) {
                showNotice(await reasonOf(response));
                return;
            }
            for await (const event of readEvents(response.body)) {
                apply(event);
            }
        } catch {
            showNotice(UNREACHABLE);
        } finally {
            stopTyping();
        }
    };

    const send = async (path: string, afterwards: () => void) => {
        try {
            const response = await call(path, 'DELETE');
            if (!response.ok) {
                showNotice(await reasonOf(response));
                return;
            }
            afterwards();
        } catch {
            showNotice(UNREACHABLE);
        }
    };

    let isOpen = false;

    return {
        open(user) {
            if (isOpen) {
                return;
            }
            isOpen = true;
            void follow('/api/visit', { name: user });
        },
        read: () => messages,
        subscribe(listener) {
            messageListeners.add(listener);
            return () => messageListeners.delete(listener);
        },
        add(user, body) {
            void follow('/api/messages', { name: user, body });
        },
        remove(id) {
            const withoutIt = () => show(messages.filter(message => message.id !== id));
            if (id.startsWith(NOTICE_PREFIX)) {
                withoutIt();
                return;
            }
            void send(`/api/messages/${id}`, withoutIt);
        },
        forget() {
            void send('/api/visitor', () => {
                show([]);
                showNotice(FORGOTTEN);
            });
        },
        onTyping(listener) {
            typingListeners.add(listener);
            return () => typingListeners.delete(listener);
        },
    };
}
