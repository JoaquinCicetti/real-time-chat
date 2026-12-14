export interface Config {
    port: number;
    databaseUrl: string;
    ollamaUrl: string;
    chatModel: string;
    embedModel: string;
    isProduction: boolean;
}

function required(name: string): string {
    const value = process.env[name];
    if (!value) {
        throw new Error(`${name} is not set`);
    }
    return value;
}

export function readConfig(): Config {
    return {
        port: Number(process.env.PORT ?? 8788),
        databaseUrl: required('DATABASE_URL'),
        ollamaUrl: required('OLLAMA_URL'),
        chatModel: process.env.CHAT_MODEL ?? 'qwen3.5:2b',
        embedModel: process.env.EMBED_MODEL ?? 'embeddinggemma:300m',
        isProduction: process.env.NODE_ENV === 'production',
    };
}
