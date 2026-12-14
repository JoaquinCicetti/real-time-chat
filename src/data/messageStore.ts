import type { Message } from '../../shared/protocol';

export type { Message };
export type MessagesListener = (messages: Array<Message>) => void;
export type TypingListener = (user: string) => void;

/** Everything the chat needs from a backend. Firestore filled it in 2019. */
export interface MessageStore {
    open(user: string): void;
    read(): Array<Message>;
    subscribe(listener: MessagesListener): () => void;
    add(user: string, body: string): void;
    remove(id: string): void;
    forget(): void;
    onTyping(listener: TypingListener): () => void;
}
