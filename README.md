# Alaska Cruise Decision Tracker

A shareable Next.js web app for comparing Alaska cruise options, tracking cabin-specific price snapshots, estimating total trip cost, and exporting/importing JSON state.

## Features

- Compare Celebrity Edge vs Celebrity Solstice side by side
- Track price snapshots over time (cruise fare, airfare, hotel, transfers)
- Track cabin numbers and cabin categories
- Weighted scoring across 5 decision dimensions
- Line charts for cruise price and total trip cost trends
- Target price alerts with trigger status
- Data persisted in browser localStorage
- JSON export/import for sharing
- Fully client-side, no backend required

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Build

```bash
npm run build
npm start
```

## Deploy to Vercel

### Option A: GitHub (recommended)

1. Push this project to a GitHub repository
2. Go to [vercel.com/new](https://vercel.com/new)
3. Import the repository
4. Click Deploy — no configuration needed

### Option B: Vercel CLI

```bash
npx vercel          # preview deployment
npx vercel --prod   # production deployment
```

## Tech Stack

- Next.js 15 (App Router)
- React 19
- TypeScript
- Tailwind CSS 3
- Recharts (charts)
- Lucide React (icons)

## Data

All data is stored in the browser's localStorage under the key `alaska-cruise-nextjs-app-v1`. Use the Import/Export tab to share data between browsers or users via JSON files.
