# 0001. A bot that remembers visitors by browser fingerprint

Status: accepted (2026-12-14).

## Context

The 2019 chat was a shared room on Firebase. Since the 2026 rebuild it only synced between one person's tabs. The lab now has a VM that runs small open models and a Postgres with pgvector, so the chat can have someone on the other side again.

## Alternatives

- A shared public room with the bot in it. It needs moderation, and a 2-core model becomes a queue when several people talk.
- A random id in `localStorage` to recognise the visitor. Exact, and the visitor can drop it, but it is lost with the storage.
- A summary of each visitor, rewritten by the model after every visit. A 2B model drops and invents facts when it summarises; quoting what the visitor said does not.

## Decision

- Each visitor texts privately with Eco, a bot that says it is a bot.
- The browser sends a FingerprintJS id with every request. The server keeps only its SHA-256.
- Every message is stored. Visitor messages are stored with an embedding.
- A visit after 30 quiet minutes starts a new conversation: the model writes a welcome back from the visitor's last messages.
- Each reply gets the current conversation plus the nearest earlier messages of that visitor, by cosine distance.
- `\forget` deletes the visitor and every message. Pressing a message twice deletes that one.
- The server answers as server-sent events, so the reply appears as it is written.

## Consequences

- Two devices with the same fingerprint share one memory and can read each other's conversation. The same person on a second browser is a stranger.
- Anyone who learns a fingerprint can read that conversation. The chat says what it keeps and how to erase it.
- The model answers one visitor at a time. Limits per address and per visitor keep one person from holding it.
- The model gets things wrong. It is told it is not Joaquin and to point to the portfolio for what it does not know.
- The tab-sync store and its tests were removed. `MessageStore` now has one implementation again.
