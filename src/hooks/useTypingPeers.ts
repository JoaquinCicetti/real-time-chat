import { useEffect, useRef, useState } from 'react';
import { Message, MessageStore } from '../data/messageStore';

const QUIET_AFTER_MS = 2500;

/** Names typing on the other side. A name drops out when it sends or goes quiet. */
function useTypingPeers(store: MessageStore, messages: Message[]): string[] {
    const [peers, setPeers] = useState<string[]>([]);
    const timers = useRef(new Map<string, number>());

    useEffect(() => {
        const pending = timers.current;

        const forget = (user: string) => {
            pending.delete(user);
            setPeers(current => current.filter(peer => peer !== user));
        };

        const unsubscribe = store.onTyping(user => {
            window.clearTimeout(pending.get(user));
            pending.set(
                user,
                window.setTimeout(() => forget(user), QUIET_AFTER_MS),
            );
            setPeers(current => (current.includes(user) ? current : [...current, user]));
        });

        return () => {
            unsubscribe();
            pending.forEach(timer => window.clearTimeout(timer));
            pending.clear();
        };
    }, [store]);

    const lastAuthor = messages.at(-1)?.user;
    const messageCount = messages.length;

    useEffect(() => {
        setPeers(current => current.filter(peer => peer !== lastAuthor));
    }, [lastAuthor, messageCount]);

    return peers;
}

export default useTypingPeers;
