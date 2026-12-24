# FAMILY AI

A standalone virtual-family chat experience for Android-friendly browsers. This repository is independent from Shraddha AI and Tenthouse.

## Current features
- Five family personas: Aaryan, Nayra, Rudra, adult Tara (21) and her father Aarav; the user is Tara’s adult romantic partner
- Separate individual conversation views and a family group chat; users can directly address one member or join the group
- Daily family scene starters (morning, evening tea, family meeting and weekend planning), plus individual speaker rendering in group replies
- Separate Aaryan–Nayra private bedroom conversation with alternating spouse dialogue; provider processing and local-history consent are disclosed
- Aarav’s separate father-daughter relationship with Tara; Tara’s private one-to-one chat with the user is a respectful adult romance focused on trust, consent and healthy boundaries
- In-session simulated mood indicators that react to conversation tone, with relationship labels for the user–Tara adult couple and Aaryan–Nayra couple (not persistent psychological profiles)
- Stop-generation control for an in-flight chat response
- Mobile-first Hindi interface, virtual room shortcuts, selectable browser text-to-speech voices, Hindi/English speech-to-text input (where supported), optional automatic spoken replies and a stop-speaking control
- Installable PWA manifest with a FAMILY AI app icon and offline shell caching (the live AI API remains online-only)
- Node.js server with same-origin `POST /api/chat` and `GET /api/health` endpoints for local hosting\n- Vercel serverless functions at `/api/chat` and `/api/health`, sharing the same validated provider logic
- Server-side AI Gateway / OpenAI-compatible provider adapter
- Request size limits, message validation, basic per-IP rate limiting and safe error handling (set `TRUST_PROXY=true` only when deployed behind a trusted reverse proxy that supplies `X-Forwarded-For`)
- Local demo replies remain available when the server or AI provider is not configured
- User-controlled JSON chat backup download/import with schema, speaker and size validation; importing never silently enables local storage

## Run locally
Requires Node.js 20 or newer.

```bash
npm start
```

Open http://localhost:3000. The interface works in demo fallback mode until an AI provider key is configured.

## Configure real AI
Copy `.env.example` values into your hosting provider's server-side environment settings (do not commit a real `.env` file):
- `AI_GATEWAY_API_KEY`: Vercel AI Gateway key; when present, the default endpoint is Vercel AI Gateway
- `OPENAI_API_KEY`: OpenAI API key; when used alone, the default endpoint is OpenAI Chat Completions
- `GEMINI_API_KEY`: Google Gemini API key; the default model is `gemini-2.0-flash`
- `AI_PROVIDER`: optional explicit provider selection: `gateway`, `openai`, or `gemini`; when omitted, priority is Gateway, OpenAI, then Gemini
- `AI_MODEL`: optional model override; defaults to `openai/gpt-4o-mini` for Vercel AI Gateway or `gpt-4o-mini` for OpenAI
- Optional `AI_BASE_URL`: override the OpenAI-compatible chat-completions endpoint
- `PORT`: hosting platform port, normally injected automatically

The server keeps the key out of browser code. A provider account/key is still required for live model responses. Gemini uses Google's `generateContent` request format; Gateway and OpenAI use the OpenAI-compatible Chat Completions format. On Vercel, add these values in Project Settings → Environment Variables and redeploy; API keys must remain server-side.

## Checks
```bash
npm test
npm run check
```

GitHub Actions runs these checks on pushes and pull requests to `main`. The smoke suite also checks malformed/oversized and fragmented UTF-8 requests, trusted-proxy rate-limit isolation, group speaker formatting, safe backup validation, strict external-script CSP, and mock OpenAI-compatible provider round trips without calling an external AI service.

## Product roadmap (planned in stages)
The five-character family is intended to be both user-directed and socially interactive: the user can issue requests to any one member or the whole group, while family members can also talk to one another. Group replies should keep each speaker distinct. The current group-chat feature is prompt-driven; fully autonomous, ongoing conversations and scheduled routines are future work.

Planned stages:
1. **Conversation foundation:** reliable direct commands, group participation, distinct character behavior, scene/activity flows, interruption/stop, and conversation-quality tests.
2. **Real AI and memory:** production AI provider setup, user accounts, private and shared family memory with clear opt-in, review, export and deletion controls, and stronger abuse/rate protections.
3. **Voice and presence:** dependable voice input/output, selectable voices, animated/3D avatars, expressions and lip-sync.
4. **Android app:** installable Android package, secure sign-in, app lifecycle and notification controls.
5. **Optional mobile/app control:** only after the Android app and a secure permission system exist. This may include user-approved actions in supported apps and phone settings, subject to Android APIs, device manufacturer restrictions and app policies. Each action must have a clear permission scope, visible status, an audit trail, an immediate stop/revoke option, and confirmation for sensitive actions. No hidden monitoring, permission bypass, or silent actions. Calls, messages, payments, purchases, deleting data, installing apps and changing security settings must never happen without explicit user confirmation. Some actions may not be technically available on every phone.

This is an evolving prototype, not a complete production family agent. Browser text-to-speech uses device-installed voices and per-character pitch/rate profiles; when multiple Hindi voices are installed, the app rotates them by character. The browser/device may still expose only one Hindi voice. Speech-to-text depends on browser support and microphone permission; recognized text is placed in the composer for review before sending. Local chat history is opt-in and stored only in the same browser/device; users can export or import a validated JSON backup. Cloud sync and account-based memory are not implemented. Android APK packaging and mobile/app control are not implemented.

## Safety and privacy
Never place API keys in `index.html` or other client files. Do not enable cloud memory until retention, deletion and consent controls are implemented. Rudra's flawed behavior is fictional characterization; the assistant must not encourage gambling, substance misuse, harassment or abuse.
