import type { Sql } from 'postgres';
import type { Message } from '../shared/protocol.ts';
import { BOT_NAME } from './prompts.ts';
import type { Author, Recollection, Turn } from './prompts.ts';

export type VisitKind = 'new' | 'returning' | 'continuing';

export interface Entry {
    message: Message;
    author: Author;
    embedding: Array<number> | null;
}

/** Everything the chat keeps about a visitor. */
export interface Memory {
    visit(visitorId: string, name: string, now: Date): Promise<VisitKind>;
    touch(visitorId: string, name: string, now: Date): Promise<void>;
    history(visitorId: string, name: string): Promise<Array<Message>>;
    conversation(visitorId: string): Promise<Array<Turn>>;
    lastVisit(visitorId: string): Promise<Array<Recollection>>;
    recall(visitorId: string, embedding: Array<number>): Promise<Array<Recollection>>;
    save(visitorId: string, entry: Entry): Promise<void>;
    remove(visitorId: string, messageId: string): Promise<void>;
    forget(visitorId: string): Promise<void>;
}

interface VisitorRow {
    last_seen: Date;
}

interface MessageRow {
    id: string;
    author: Author;
    body: string;
    created_at: Date;
}

const SESSION_GAP_MS = 30 * 60 * 1000;
const HISTORY_SHOWN = 50;
const CONVERSATION_TURNS = 8;
const LAST_VISIT_LINES = 6;
const RECALLED = 4;
const MAX_RECALL_DISTANCE = 0.6;
const MIN_MEMORY_LENGTH = 12;
const VECTOR_SIZE = 768;

function asVector(embedding: Array<number> | null): string | null {
    return embedding ? JSON.stringify(embedding) : null;
}

function asRecollection(row: MessageRow): Recollection {
    return { body: row.body, date: row.created_at.getTime() };
}

export async function prepareSchema(sql: Sql): Promise<void> {
    await sql`create extension if not exists vector`;
    await sql`
        create table if not exists chat_visitors (
            id text primary key,
            name text not null,
            session_started timestamptz not null,
            last_seen timestamptz not null
        )`;
    await sql.unsafe(`
        create table if not exists chat_messages (
            id uuid primary key,
            visitor_id text not null references chat_visitors (id) on delete cascade,
            author text not null check (author in ('visitor', 'bot')),
            body text not null,
            embedding vector(${VECTOR_SIZE}),
            created_at timestamptz not null
        )`);
    await sql`
        create index if not exists chat_messages_by_visitor
        on chat_messages (visitor_id, created_at)`;
}

export function createMemory(sql: Sql): Memory {
    const startSession = async (visitorId: string, name: string, now: Date) => {
        await sql`
            insert into chat_visitors (id, name, session_started, last_seen)
            values (${visitorId}, ${name}, ${now}, ${now})
            on conflict (id) do update
            set name = excluded.name, session_started = excluded.session_started,
                last_seen = excluded.last_seen`;
    };

    const touch = async (visitorId: string, name: string, now: Date) => {
        await sql`
            insert into chat_visitors (id, name, session_started, last_seen)
            values (${visitorId}, ${name}, ${now}, ${now})
            on conflict (id) do update set name = excluded.name, last_seen = excluded.last_seen`;
    };

    return {
        touch,

        async visit(visitorId, name, now) {
            const rows = await sql<Array<VisitorRow>>`
                select last_seen from chat_visitors where id = ${visitorId}`;
            const known = rows.at(0);
            if (!known) {
                await startSession(visitorId, name, now);
                return 'new';
            }
            const wasAway = now.getTime() - known.last_seen.getTime() > SESSION_GAP_MS;
            if (wasAway) {
                await startSession(visitorId, name, now);
                return 'returning';
            }
            await touch(visitorId, name, now);
            return 'continuing';
        },

        async history(visitorId, name) {
            const rows = await sql<Array<MessageRow>>`
                select id, author, body, created_at from chat_messages
                where visitor_id = ${visitorId}
                order by created_at desc limit ${HISTORY_SHOWN}`;
            return rows.toReversed().map(row => ({
                id: row.id,
                user: row.author === 'bot' ? BOT_NAME : name,
                body: row.body,
                date: row.created_at.getTime(),
            }));
        },

        async conversation(visitorId) {
            const rows = await sql<Array<MessageRow>>`
                select m.id, m.author, m.body, m.created_at
                from chat_messages m join chat_visitors v on v.id = m.visitor_id
                where m.visitor_id = ${visitorId} and m.created_at >= v.session_started
                order by m.created_at desc limit ${CONVERSATION_TURNS}`;
            return rows.toReversed().map(({ author, body }) => ({ author, body }));
        },

        async lastVisit(visitorId) {
            const rows = await sql<Array<MessageRow>>`
                select m.id, m.author, m.body, m.created_at
                from chat_messages m join chat_visitors v on v.id = m.visitor_id
                where m.visitor_id = ${visitorId} and m.author = 'visitor'
                    and m.created_at < v.session_started
                    and length(m.body) >= ${MIN_MEMORY_LENGTH}
                order by m.created_at desc limit ${LAST_VISIT_LINES}`;
            return rows.toReversed().map(asRecollection);
        },

        async recall(visitorId, embedding) {
            const near = asVector(embedding);
            const rows = await sql<Array<MessageRow>>`
                select m.id, m.author, m.body, m.created_at
                from chat_messages m join chat_visitors v on v.id = m.visitor_id
                where m.visitor_id = ${visitorId} and m.author = 'visitor'
                    and m.created_at < v.session_started
                    and length(m.body) >= ${MIN_MEMORY_LENGTH}
                    and m.embedding <=> ${near}::vector < ${MAX_RECALL_DISTANCE}
                order by m.embedding <=> ${near}::vector limit ${RECALLED}`;
            return rows.map(asRecollection);
        },

        async save(visitorId, { message, author, embedding }) {
            await sql`
                insert into chat_messages (id, visitor_id, author, body, embedding, created_at)
                values (${message.id}, ${visitorId}, ${author}, ${message.body},
                    ${asVector(embedding)}::vector, ${new Date(message.date)})`;
        },

        async remove(visitorId, messageId) {
            await sql`
                delete from chat_messages where id = ${messageId} and visitor_id = ${visitorId}`;
        },

        async forget(visitorId) {
            await sql`delete from chat_visitors where id = ${visitorId}`;
        },
    };
}
