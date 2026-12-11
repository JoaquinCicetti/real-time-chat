import { describe, expect, it, vi } from 'vitest';
import { createLocalMessageStore, Signal, TabChannel } from './localMessageStore';

function fakeStorage() {
    const values = new Map<string, string>();
    return {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => void values.set(key, value),
    };
}

/** Two channel ends wired to each other, like two tabs. */
function fakeTabs(): [TabChannel, TabChannel] {
    const handlers: Array<(signal: Signal) => void> = [() => {}, () => {}];
    const tab = (own: number, other: number): TabChannel => ({
        send: signal => handlers[other](signal),
        listen: handler => {
            handlers[own] = handler;
        },
    });
    return [tab(0, 1), tab(1, 0)];
}

describe('local message store', () => {
    it('shows a new message in the tab that sent it and in the other tab', () => {
        const storage = fakeStorage();
        const [here, there] = fakeTabs();
        const mine = createLocalMessageStore(storage, here);
        const theirs = createLocalMessageStore(storage, there);
        const seenHere = vi.fn();
        const seenThere = vi.fn();
        mine.subscribe(seenHere);
        theirs.subscribe(seenThere);

        mine.add('Joaco', 'hola');

        expect(seenHere).toHaveBeenCalledTimes(1);
        expect(seenThere).toHaveBeenCalledTimes(1);
        expect(seenThere.mock.calls[0][0][0]).toMatchObject({ user: 'Joaco', body: 'hola' });
    });

    it('removes a message by id', () => {
        const [here] = fakeTabs();
        const store = createLocalMessageStore(fakeStorage(), here);
        store.add('Joaco', 'one');
        store.add('Joaco', 'two');
        const [first] = store.read();

        store.remove(first.id);

        expect(store.read().map(message => message.body)).toEqual(['two']);
    });

    it('keeps only the latest 200 messages', () => {
        const [here] = fakeTabs();
        const store = createLocalMessageStore(fakeStorage(), here);
        for (let count = 0; count < 205; count += 1) {
            store.add('Joaco', String(count));
        }

        const messages = store.read();

        expect(messages).toHaveLength(200);
        expect(messages[0].body).toBe('5');
    });

    it('starts empty when the stored value is damaged', () => {
        const storage = fakeStorage();
        storage.setItem('real-time-chat:messages', '{not json');
        const [here] = fakeTabs();

        const store = createLocalMessageStore(storage, here);

        expect(store.read()).toEqual([]);
    });

    it('tells the other tab who is typing, but not the one typing', () => {
        const storage = fakeStorage();
        const [here, there] = fakeTabs();
        const mine = createLocalMessageStore(storage, here);
        const theirs = createLocalMessageStore(storage, there);
        const heardHere = vi.fn();
        const heardThere = vi.fn();
        mine.onTyping(heardHere);
        theirs.onTyping(heardThere);

        mine.announceTyping('Joaco');

        expect(heardThere).toHaveBeenCalledWith('Joaco');
        expect(heardHere).not.toHaveBeenCalled();
    });
});
