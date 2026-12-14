import { describe, expect, it } from 'vitest';
import { visitorIdFrom } from './visitor.ts';

const FINGERPRINT = 'abcdef0123456789abcdef0123456789';

describe('visitorIdFrom', () => {
    it('gives the same fingerprint the same id, which is not the fingerprint', () => {
        const id = visitorIdFrom(FINGERPRINT);

        expect(id).toMatch(/^[0-9a-f]{64}$/);
        expect(id).toBe(visitorIdFrom(FINGERPRINT));
        expect(id).not.toContain(FINGERPRINT);
    });

    it('refuses a missing, short or malformed fingerprint', () => {
        const answers = [undefined, 'short', `${FINGERPRINT}; drop table`].map(visitorIdFrom);

        expect(answers).toEqual([null, null, null]);
    });
});
