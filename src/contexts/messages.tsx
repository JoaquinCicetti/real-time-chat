import { createContext, ReactNode, useCallback, useEffect, useState } from 'react';
import { isForgetCommand, nameFromCommand } from '../chat/commands';
import { readFingerprint } from '../data/fingerprint';
import { Message, MessageStore } from '../data/messageStore';
import { createRemoteMessageStore } from '../data/remoteMessageStore';

const NAME_KEY = 'real-time-chat:name';
const DEFAULT_NAMES = ['Chile', 'Ivito', 'Joaco', 'Mauri', 'Migue', 'Toti'];

interface MessageContextValue {
    name: string;
    messages: Array<Message>;
    store: MessageStore;
    push: (text: string) => void;
    deleteMessage: (id: string) => void;
}

interface MessageProviderProps {
    children: ReactNode;
}

function rememberedName(): string {
    const saved = localStorage.getItem(NAME_KEY);
    if (saved) {
        return saved;
    }
    const randomIndex = Math.floor(Math.random() * DEFAULT_NAMES.length);
    const picked = DEFAULT_NAMES[randomIndex];
    localStorage.setItem(NAME_KEY, picked);
    return picked;
}

const store = createRemoteMessageStore({
    identify: readFingerprint,
    request: (input, init) => fetch(input, init),
});

const MessageContext = createContext<MessageContextValue | null>(null);

function MessageProvider(props: MessageProviderProps) {
    const { children } = props;
    const [name, setName] = useState(rememberedName);
    const [messages, setMessages] = useState(store.read);

    useEffect(() => store.subscribe(setMessages), []);
    useEffect(() => store.open(name), [name]);

    const push = useCallback(
        (text: string) => {
            const body = text.trim();
            if (!body) {
                return;
            }
            if (isForgetCommand(body)) {
                store.forget();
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
        [name],
    );

    const value = { name, messages, store, push, deleteMessage: store.remove };

    return <MessageContext.Provider value={value}>{children}</MessageContext.Provider>;
}

export { MessageContext, MessageProvider };
