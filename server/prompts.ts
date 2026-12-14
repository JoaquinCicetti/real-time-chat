export const BOT_NAME = 'Eco';

export const INTRODUCTION =
    "Hi! I'm Eco, a small language model running on Joaquin's own server. " +
    'I remember the people I talk to by their browser fingerprint, so next time I will know you. ' +
    'Type \\forget and I erase everything I know about you.';

const PERSONA = [
    `You are ${BOT_NAME}, the bot that hosts the live chat in Joaquin Cicetti's portfolio, joaquincicetti.com.ar.`,
    'You run on a small open-weights language model that Joaquin hosts on his own server. He did not train it.',
    'Never name a company as your maker. You are a bot and you say so when asked. You are not Joaquin.',
    'Joaquin is an electronic engineer and software developer from Argentina.',
    'If you do not know something about him, say so and point to the portfolio.',
    'Reply like a text message: at most two short sentences, under 30 words, warm and casual.',
    'Greet only once per conversation. React to what the visitor just said.',
    'Always answer in the language the visitor writes in.',
].join(' ');

const NO_MEMORIES = 'You have no memories of earlier visits from this visitor. Do not invent any.';
const WELCOME_BACK =
    '(The visitor just opened the chat again. Welcome them back in one short text that brings up ' +
    'one thing you remember about them. Write it in the language of their old messages.)';
const DAY_MS = 24 * 60 * 60 * 1000;

export type Author = 'visitor' | 'bot';

export interface Turn {
    author: Author;
    body: string;
}

/** Something the visitor said on an earlier visit. */
export interface Recollection {
    body: string;
    date: number;
}

export interface ModelMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}

export interface ReplyPromptInput {
    name: string;
    recollections: Array<Recollection>;
    conversation: Array<Turn>;
    text: string;
    now: number;
}

export interface WelcomeBackPromptInput {
    name: string;
    recollections: Array<Recollection>;
    now: number;
}

export function howLongAgo(date: number, now: number): string {
    const days = Math.floor((now - date) / DAY_MS);
    if (days <= 0) {
        return 'earlier today';
    }
    if (days === 1) {
        return 'yesterday';
    }
    return `${days} days ago`;
}

function memoryLines(recollections: Array<Recollection>, now: number): string {
    if (recollections.length === 0) {
        return NO_MEMORIES;
    }
    const lines = recollections.map(({ body, date }) => `- (${howLongAgo(date, now)}) "${body}"`);
    return ['What the visitor (not Joaquin) told you on earlier visits:', ...lines].join('\n');
}

function systemMessage(
    name: string,
    recollections: Array<Recollection>,
    now: number,
): ModelMessage {
    const parts = [
        PERSONA,
        `You are talking to a visitor who calls themselves ${name}.`,
        memoryLines(recollections, now),
    ];
    return { role: 'system', content: parts.join('\n') };
}

function asModelMessage({ author, body }: Turn): ModelMessage {
    return { role: author === 'bot' ? 'assistant' : 'user', content: body };
}

export function replyPrompt(input: ReplyPromptInput): Array<ModelMessage> {
    const { name, recollections, conversation, text, now } = input;
    return [
        systemMessage(name, recollections, now),
        ...conversation.map(asModelMessage),
        { role: 'user', content: text },
    ];
}

export function welcomeBackPrompt(input: WelcomeBackPromptInput): Array<ModelMessage> {
    const { name, recollections, now } = input;
    return [systemMessage(name, recollections, now), { role: 'user', content: WELCOME_BACK }];
}
