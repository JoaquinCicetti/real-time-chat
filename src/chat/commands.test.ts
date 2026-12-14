import { describe, expect, it } from 'vitest';
import { isForgetCommand, isImageUrl, nameFromCommand } from './commands';

describe('nameFromCommand', () => {
    it('reads the new name, accents and spaces included', () => {
        expect(nameFromCommand('\\name Joaquín C')).toBe('Joaquín C');
    });

    it('cuts a name at 20 characters', () => {
        expect(nameFromCommand('\\name abcdefghijklmnopqrstuvwxyz')).toBe('abcdefghijklmnopqrst');
    });

    it('ignores ordinary messages and an empty name', () => {
        expect(nameFromCommand('hola')).toBeNull();
        expect(nameFromCommand('\\name   ')).toBeNull();
        expect(nameFromCommand('say \\name Ana')).toBeNull();
    });
});

describe('isImageUrl', () => {
    it('accepts an https link to an image', () => {
        expect(isImageUrl('https://example.com/cat.webp?size=2')).toBe(true);
    });

    it('rejects plain text, http and non-image links', () => {
        expect(isImageUrl('look at https://example.com/cat.png')).toBe(false);
        expect(isImageUrl('http://example.com/cat.png')).toBe(false);
        expect(isImageUrl('https://example.com/page')).toBe(false);
    });
});

describe('isForgetCommand', () => {
    it('is the bare command, with or without spaces around it', () => {
        expect([isForgetCommand('\\forget'), isForgetCommand('  \\forget ')]).toEqual([true, true]);
    });

    it('is not a message that only mentions it', () => {
        expect([isForgetCommand('forget'), isForgetCommand('\\forget me')]).toEqual([false, false]);
    });
});
