# Swensen's Wallet Analytics Dashboard

An interactive analytics dashboard for the Swensen's digital wallet program, built with React, TypeScript, Recharts, and TailwindCSS.

## Features

- **Market Overview** — monthly revenue & transaction trends
- **Predictive Insights** — customer adoption probability model
- **Promotion Simulator** — real-time financial impact modeling with interactive controls

## Live Demo

> Deployed via GitHub Pages: `https://<your-username>.github.io/<repo-name>/`

## Run Locally

**Prerequisites:** Node.js ≥ 18

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env.local` file (only needed if Gemini AI features are used):
   ```bash
   cp .env.example .env.local
   # Then edit .env.local and set GEMINI_API_KEY
   ```

3. Start the dev server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000)

## Build for Production

```bash
npm run build
# Output is in the dist/ folder
```

## Deploy to GitHub Pages

Deployment is automated via GitHub Actions (`.github/workflows/deploy.yml`).

Every push to the `main` branch automatically:
1. Installs dependencies
2. Runs `npm run build`
3. Publishes the `dist/` folder to the `gh-pages` branch

**To enable:**
1. Go to your repo → **Settings → Pages**
2. Set **Source** to `Deploy from a branch`
3. Set **Branch** to `gh-pages` / `root`

## Tech Stack

| Tool | Version |
|---|---|
| React | 19 |
| TypeScript | ~5.8 |
| Vite | 6 |
| TailwindCSS | 4 |
| Recharts | 3 |
| Framer Motion | 12 |
