import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import postgres from 'postgres';
import { readConfig } from './config.ts';
import { createLine, createRateLimit } from './limits.ts';
import { createMemory, prepareSchema } from './memory.ts';
import { createOllama } from './model.ts';
import { chatRoutes } from './routes.ts';
import { serveApp } from './static.ts';

const LIMIT_WINDOW_MS = 10 * 60 * 1000;
const REQUESTS_PER_ADDRESS = 120;
const MESSAGES_PER_VISITOR = 30;
const VISITORS_WAITING = 4;

const config = readConfig();
const sql = postgres(config.databaseUrl, { onnotice: () => {} });
await prepareSchema(sql);

const app = new Hono();
app.get('/api/health', c => c.json({ ok: true }));
app.route(
    '/api',
    chatRoutes({
        memory: createMemory(sql),
        model: createOllama(config),
        now: () => new Date(),
        addressLimit: createRateLimit(REQUESTS_PER_ADDRESS, LIMIT_WINDOW_MS, Date.now),
        visitorLimit: createRateLimit(MESSAGES_PER_VISITOR, LIMIT_WINDOW_MS, Date.now),
        line: createLine(VISITORS_WAITING),
    }),
);
if (config.isProduction) {
    serveApp(app);
}

serve({ fetch: app.fetch, port: config.port });
console.log(`real-time-chat listening on :${config.port}`);
