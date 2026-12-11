const NAME_COMMAND = /^\\name\s+(.+)$/;
const MAX_NAME_LENGTH = 20;
const IMAGE_URL = /^https:\/\/\S+\.(?:png|jpe?g|gif|webp)(?:\?\S*)?$/i;

/** `\name Ana` renames you; anything else is a message. */
export function nameFromCommand(text: string): string | null {
    const match = NAME_COMMAND.exec(text.trim());
    if (!match) {
        return null;
    }
    const name = match[1].trim().slice(0, MAX_NAME_LENGTH);
    return name || null;
}

export function isImageUrl(body: string): boolean {
    return IMAGE_URL.test(body.trim());
}

export function formatTime(date: number): string {
    const asDate = new Date(date);
    const hours = asDate.getHours();
    const minutes = String(asDate.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
}
