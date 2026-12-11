# real-time-chat

A small chat that updates live in every open window. Type `\name Ana` to rename yourself, paste an
image link to send a picture, press a message twice to delete it.

## History

- **2019.** Built to try Firebase: each message was a Firestore document and a snapshot listener
  pushed changes to every window. Create React App, React 16, node-sass, react-pose. Published on
  GitHub Pages.
- **Later.** The Firebase project was shut down and the chat stopped working.
- **2026.** Rebuilt on Vite, React 19 and Motion. Messages now live in the browser
  (`localStorage`) and tabs sync through `BroadcastChannel`, behind the `MessageStore` interface
  in `src/data/messageStore.ts`, so a real backend can replace it later. Also new: a typing notice,
  remembered name, keyboard access, unit tests.

It is not a shared chat any more: you only see messages written in your own browser.

## Develop

```sh
pnpm install
pnpm dev      # http://localhost:5173
pnpm check    # types, lint, format, tests
pnpm build
```

Pushes to `master` publish `dist/` to the [lab](https://joaquincicetti.com.ar) when the
`LAB_DEPLOY_TOKEN` secret is set.
