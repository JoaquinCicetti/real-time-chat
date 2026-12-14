import { createHash } from 'node:crypto';

const FINGERPRINT = /^[A-Za-z0-9]{16,64}$/;

/** The fingerprint is hashed so the database never holds what the browser sent. */
export function visitorIdFrom(fingerprint: string | undefined): string | null {
    if (!fingerprint || !FINGERPRINT.test(fingerprint)) {
        return null;
    }
    return createHash('sha256').update(fingerprint).digest('hex');
}
