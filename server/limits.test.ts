import { describe, expect, it } from 'vitest';
import { createLine, createRateLimit } from './limits.ts';

const WINDOW_MS = 60_000;

describe('rate limit', () => {
    it('allows the first calls of a key and refuses the one over the limit', () => {
        const limit = createRateLimit(2, WINDOW_MS, () => 0);

        const answers = [limit.allow('ana'), limit.allow('ana'), limit.allow('ana')];

        expect(answers).toEqual([true, true, false]);
    });

    it('counts each key on its own', () => {
        const limit = createRateLimit(1, WINDOW_MS, () => 0);
        limit.allow('ana');

        expect(limit.allow('tomi')).toBe(true);
    });

    it('allows a key again once its window has passed', () => {
        let time = 0;
        const limit = createRateLimit(1, WINDOW_MS, () => time);
        limit.allow('ana');
        time = WINDOW_MS - 1;
        const beforeTheEnd = limit.allow('ana');
        time = WINDOW_MS;

        expect([beforeTheEnd, limit.allow('ana')]).toEqual([false, true]);
    });
});

describe('line', () => {
    it('gives the second visitor a turn only after the first one leaves', async () => {
        const line = createLine(1);
        const order: Array<string> = [];
        const first = await line.enter();
        const second = line.enter()?.then(leave => {
            order.push('second in');
            leave();
        });

        order.push('first leaves');
        first?.();
        await second;

        expect(order).toEqual(['first leaves', 'second in']);
    });

    it('turns visitors away when too many wait, and takes them again later', async () => {
        const line = createLine(1);
        const first = await line.enter();
        const waiting = line.enter();
        const turnedAway = line.enter();

        first?.();
        const second = await waiting;
        second?.();
        const afterwards = line.enter();

        expect(turnedAway).toBeNull();
        expect(afterwards).not.toBeNull();
    });
});
