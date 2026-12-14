import { describe, expect, it } from 'vitest';
import { howLongAgo, replyPrompt, welcomeBackPrompt } from './prompts.ts';

const NOW = Date.parse('2026-12-14T12:00:00Z');
const THREE_DAYS_AGO = Date.parse('2026-12-11T12:00:00Z');
const MISO = { body: 'I adopted a cat called Miso', date: THREE_DAYS_AGO };

describe('howLongAgo', () => {
    it('names today, yesterday and older days', () => {
        const hours = 60 * 60 * 1000;

        const answers = [23 * hours, 24 * hours, 48 * hours].map(age => howLongAgo(NOW - age, NOW));

        expect(answers).toEqual(['earlier today', 'yesterday', '2 days ago']);
    });
});

describe('replyPrompt', () => {
    it('puts the name and the dated memories in the system message', () => {
        const [system] = replyPrompt({
            name: 'Ana',
            recollections: [MISO],
            conversation: [],
            text: 'hi',
            now: NOW,
        });

        expect(system.role).toBe('system');
        expect(system.content).toContain('calls themselves Ana');
        expect(system.content).toContain('- (3 days ago) "I adopted a cat called Miso"');
    });

    it('tells the model not to invent memories when there are none', () => {
        const [system] = replyPrompt({
            name: 'Ana',
            recollections: [],
            conversation: [],
            text: 'hi',
            now: NOW,
        });

        expect(system.content).toContain('Do not invent any.');
    });

    it('replays the conversation in order and ends with the new text', () => {
        const prompt = replyPrompt({
            name: 'Ana',
            recollections: [],
            conversation: [
                { author: 'visitor', body: 'hola' },
                { author: 'bot', body: 'hola Ana' },
            ],
            text: 'como va?',
            now: NOW,
        });

        expect(prompt.slice(1)).toEqual([
            { role: 'user', content: 'hola' },
            { role: 'assistant', content: 'hola Ana' },
            { role: 'user', content: 'como va?' },
        ]);
    });
});

describe('welcomeBackPrompt', () => {
    it('gives the memories and asks for a welcome back', () => {
        const prompt = welcomeBackPrompt({ name: 'Ana', recollections: [MISO], now: NOW });

        expect(prompt).toHaveLength(2);
        expect(prompt[0].content).toContain('"I adopted a cat called Miso"');
        expect(prompt[1].content).toContain('Welcome them back');
    });
});
