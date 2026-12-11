import { createContext, ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { nameFromCommand } from '../chat/commands';
import { browserTabChannel, createLocalMessageStore } from '../data/localMessageStore';
import { Message, MessageStore } from '../data/messageStore';

const NAME_KEY = 'real-time-chat:name';
const DEFAULT_NAMES = ['Chile', 'Ivito', 'Joaco', 'Mauri', 'Migue', 'Toti'];

interface MessageContextValue {
    name: string;
    messages: Message[];
    store: MessageStore;
    push: (text: string) => void;
    deleteMessage: (id: string) => void;
}

function rememberedName(): string {
    const saved = localStorage.getItem(NAME_KEY);
    if (saved) {
        return saved;
    }
    const randomIndex = Math.floor(Math.random() * DEFAULT_NAMES.length);
    return DEFAULT_NAMES[randomIndex];
}

const MessageContext = createContext<MessageContextValue | null>(null);

function MessageProvider({ children }: { children: ReactNode }) {
    const store = useMemo(() => {
        const channel = browserTabChannel('real-time-chat');
        return createLocalMessageStore(localStorage, channel);
    }, []);
    const [name, setName] = useState(rememberedName);
    const [messages, setMessages] = useState(store.read);

    useEffect(() => store.subscribe(setMessages), [store]);

    const push = useCallback(
        (text: string) => {
            const body = text.trim();
            if (!body) {
                return;
            }
            const newName = nameFromCommand(body);
            if (newName) {
                localStorage.setItem(NAME_KEY, newName);
                setName(newName);
                return;
            }
            store.add(name, body);
        },
        [store, name],
    );

    const value = { name, messages, store, push, deleteMessage: store.remove };

    return <MessageContext.Provider value={value}>{children}</MessageContext.Provider>;
}

export { MessageContext, MessageProvider };
