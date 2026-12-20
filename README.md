# ChordNote — Songwriting & Voice Sketch PWA

Mobile-first Progressive Web App for capturing lyrics, inline chords, key/BPM metadata, and pinned voice sketches in one distraction-free workspace.

## Features

- **Supabase Auth & Library Dashboard**: Email/password and Magic Link sign-in, instant search, status filters (`Idea`, `In Progress`, `Finished`), and one-tap **New Song** or **Quick Voice Sketch**.
- **Smart Lyric & Chord Workspace**:
  - Editable Title, Key selector, BPM input with **Tap Tempo**, Capo fret (`0–12`), and Status.
  - Inline `[Chord]` and `[Section]` syntax with **Preview Mode** rendering chords cleanly above the lyrics (tap any chord to hear it).
  - Live synchronized **Syllable Counter** gutter that stays aligned with wrapped lines.
  - Debounced 2-second auto-save to Supabase Postgres (plus flush on navigation).
- **Pinned Voice Sketches**:
  - Cross-browser `MediaRecorder` (`audio/webm` / `audio/mp4` fallback for Chrome & iOS Safari) with 3-minute free-tier cap and live input meter.
  - Private Supabase Storage (`voice-sketches` bucket) with signed playback URLs, scrubbable mini-cards, inline rename, and cleanup on delete.
- **Songwriting Helper Drawer**:
  - **Chords & Progressions**: Diatonic triads & 7ths and 5 transposed progression presets powered by `tonal`, with warm synth playback via `tone` and cursor insertion.
  - **Lyric & Rhyme Finder**: Perfect rhymes, slant/near rhymes, and related words powered by Datamuse.
  - **Writing Tips & Prompts**: Song structure templates, rhyme schemes, and writer's-block prompts.

## Local Development

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and configure:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
```

## Scripts

- `npm run dev` — Start Vite development server
- `npm test` — Run Vitest unit tests
- `npm run build` — Type-check (`tsc -b`) and build PWA production bundle to `dist/`

## Deployment (Netlify / Vercel)

- Vite injects `VITE_*` variables at **build time**. After adding `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in your host dashboard, trigger a fresh deploy (**Clear cache and deploy site** on Netlify).
- [netlify.toml](netlify.toml) configures `npm run build` -> `dist`, SPA routing, `Cache-Control` for `/sw.js`, and `SECRETS_SCAN_OMIT_KEYS` so Netlify Secrets Scanning does not block the public Supabase publishable key bundled into the frontend.
