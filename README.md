# real-time-chat

A small chat with Eco, a bot that runs on a small open model and remembers who it talks to. Come
back another day and it brings up what you told it. Type `\name Ana` to rename yourself, `\forget`
to erase everything it knows about you, press a message twice to delete it.

## History

- **2019.** Built to try Firebase: each message was a Firestore document and a snapshot listener
  pushed changes to every window. Create React App, React 16, node-sass, react-pose. Published on
  GitHub Pages.
- **Later.** The Firebase project was shut down and the chat stopped working.
- **2026.** Rebuilt on Vite, React 19 and Motion. Messages now live in the browser
  (`localStorage`) and tabs sync through `BroadcastChannel`, behind the `MessageStore` interface
  in `src/data/messageStore.ts`, so a real backend can replace it later. Also new: a typing notice,
  remembered name, keyboard access, unit tests.
- **December 2026.** A real backend replaced it: a Hono server that stores every message in
  Postgres, embeds what you say with pgvector, and has a small model answer through Ollama. It
  knows you by your browser's fingerprint ([ADR-0001](docs/adr/0001-a-bot-that-remembers-visitors.md)).

## Develop

The server needs a Postgres with pgvector and an Ollama with the two models:

```sh
docker run -d -e POSTGRES_USER=agents -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=agents \
  -p 127.0.0.1:55432:5432 pgvector/pgvector:pg17
ollama pull qwen3.5:2b && ollama pull embeddinggemma:300m

pnpm install
export DATABASE_URL=postgres://agents:dev@127.0.0.1:55432/agents
export OLLAMA_URL=http://127.0.0.1:11434
pnpm dev      # http://localhost:5173, API on :8788
pnpm check    # types, lint, format, tests
pnpm build
```

`CHAT_MODEL` and `EMBED_MODEL` pick other models. The embedding must have 768 dimensions.

Pushes to `master` deploy through the [lab](https://joaquincicetti.com.ar) when the
`LAB_DEPLOY_TOKEN` secret is set.
