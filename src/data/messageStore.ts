export interface Message {
    id: string;
    user: string;
    body: string;
    date: number;
}

export type MessagesListener = (messages: Message[]) => void;
export type TypingListener = (user: string) => void;

/** Everything the chat needs from a backend. Firestore filled it in 2019. */
export interface MessageStore {
    read(): Message[];
    subscribe(listener: MessagesListener): () => void;
    add(user: string, body: string): void;
    remove(id: string): void;
    announceTyping(user: string): void;
    onTyping(listener: TypingListener): () => void;
}
