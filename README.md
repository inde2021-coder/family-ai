# FAMILY AI

A standalone virtual-family chat experience for Android-friendly browsers. This repository is independent from Shraddha AI and Tenthouse.

## Current features
- Four distinct family personas: Aaryan, Nayra, Rudra and Tara
- Separate individual conversation views and a family group chat
- Mobile-first Hindi interface, virtual room shortcuts, browser text-to-speech and Hindi speech-to-text input (where supported)
- Node.js server with a same-origin `POST /api/chat` endpoint
- Server-side AI Gateway / OpenAI-compatible provider adapter
- Request size limits, message validation, basic per-IP rate limiting and safe error handling
- Local demo replies remain available when the server or AI provider is not configured

## Run locally
Requires Node.js 20 or newer.

```bash
npm start
```

Open http://localhost:3000. The interface works in demo fallback mode until an AI provider key is configured.

## Configure real AI
Copy `.env.example` values into your hosting provider's server-side environment settings (do not commit a real `.env` file):
- `AI_GATEWAY_API_KEY`: Vercel AI Gateway key (or `OPENAI_API_KEY` for an OpenAI-compatible endpoint)
- `AI_MODEL`: model identifier, default `openai/gpt-4o-mini`
- Optional `AI_BASE_URL`: override the OpenAI-compatible chat-completions endpoint
- `PORT`: hosting platform port, normally injected automatically

The server keeps the key out of browser code. A provider account/key is still required for live model responses. The endpoint currently uses the OpenAI-compatible Chat Completions request format.

## Checks
```bash
npm test
npm run check
```

GitHub Actions runs these checks on pushes and pull requests to `main`.

## Important remaining work
This is an evolving prototype, not yet a complete production family agent. Persistent private/group history, account authentication, consent-based memory, robust distributed rate limiting, moderation/evaluation, selectable character voices, animated/3D avatars, and Android APK packaging are not implemented yet. Browser text-to-speech uses device-installed voices and per-character pitch/rate profiles; when multiple Hindi voices are installed, the app rotates them by character. The browser/device may still expose only one Hindi voice. Speech-to-text depends on browser support and microphone permission; recognized text is placed in the composer for review before sending. Do not claim the app remembers conversations across refreshes.

## Safety and privacy
Never place API keys in `index.html` or other client files. Do not enable cloud memory until retention, deletion and consent controls are implemented. Rudra's flawed behavior is fictional characterization; the assistant must not encourage gambling, substance misuse, harassment or abuse.
