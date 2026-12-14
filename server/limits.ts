export interface RateLimit {
    allow(key: string): boolean;
}

export type Leave = () => void;

export interface Line {
    enter(): Promise<Leave> | null;
}

const MAX_TRACKED_KEYS = 10_000;

interface Window {
    startedAt: number;
    count: number;
}

/** At most `max` calls per key in each window. */
export function createRateLimit(max: number, windowMs: number, now: () => number): RateLimit {
    const windows = new Map<string, Window>();

    const forgetExpired = (current: number) => {
        if (windows.size < MAX_TRACKED_KEYS) {
            return;
        }
        windows.forEach((open, key) => {
            if (current - open.startedAt >= windowMs) {
                windows.delete(key);
            }
        });
    };

    return {
        allow(key) {
            const current = now();
            const open = windows.get(key);
            const isExpired = !open || current - open.startedAt >= windowMs;
            if (isExpired) {
                forgetExpired(current);
                windows.set(key, { startedAt: current, count: 1 });
                return true;
            }
            open.count += 1;
            return open.count <= max;
        },
    };
}

/** The model answers one visitor at a time; a few more may wait, the rest are turned away. */
export function createLine(maxWaiting: number): Line {
    let inLine = 0;
    let lastTurn: Promise<void> = Promise.resolve();

    return {
        enter() {
            const isFull = inLine > maxWaiting;
            if (isFull) {
                return null;
            }
            inLine += 1;
            const previousTurn = lastTurn;
            let endTurn: (() => void) | undefined;
            lastTurn = new Promise<void>(resolve => {
                endTurn = resolve;
            });
            const leave: Leave = () => {
                inLine -= 1;
                endTurn?.();
            };
            return previousTurn.then(() => leave);
        },
    };
}
