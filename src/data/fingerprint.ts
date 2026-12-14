import FingerprintJS from '@fingerprintjs/fingerprintjs';

/** The same browser on the same device gets the same id, with nothing stored in it. */
export async function readFingerprint(): Promise<string> {
    const agent = await FingerprintJS.load();
    const result = await agent.get();
    return result.visitorId;
}
