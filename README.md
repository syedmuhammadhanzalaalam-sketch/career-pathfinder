# Pathfinder — AI Career Intelligence

A Next.js conversion of the original Python (FastAPI + Vanilla HTML) career path finder project.

## What changed

| Original | Next.js |
|---|---|
| `main.py` (FastAPI backend) | `pages/api/analyze.js` (Next.js API Route) |
| `index.html` (Vanilla HTML/JS) | `pages/index.js` (React component) |
| Run separately on port 8000 | Single unified app |
| Hardcoded `http://127.0.0.1:8000/analyze` | Relative `/api/analyze` call |

All logic, UI, and API keys are **identical** to the original project.

## Local development

```bash
npm install
npm run dev
# Open http://localhost:3000
```

## Deploy to Netlify

### Option 1 — Netlify UI (recommended)

1. Push this folder to a GitHub repo
2. Go to [netlify.com](https://netlify.com) → **Add new site** → **Import from Git**
3. Select your repo
4. Build settings are auto-detected from `netlify.toml`:
   - **Build command**: `npm run build`
   - **Publish directory**: `.next`
5. Click **Deploy**

### Option 2 — Netlify CLI

```bash
npm install -g netlify-cli
netlify login
netlify init
netlify deploy --prod
```

### Environment variables (optional)

The API keys are already hardcoded as fallbacks. If you want to set them properly in Netlify:

1. Go to **Site settings → Environment variables**
2. Add:
   - `OPENROUTER_API_KEY`
   - `ADZUNA_APP_ID`
   - `ADZUNA_APP_KEY`

## Project structure

```
career-pathfinder/
├── pages/
│   ├── _app.js          # App wrapper
│   ├── _document.js     # HTML head (fonts, icons)
│   ├── index.js         # Main UI (React)
│   └── api/
│       └── analyze.js   # Backend logic (replaces main.py)
├── styles/
│   └── globals.css      # Tailwind + custom CSS
├── netlify.toml         # Netlify deploy config
├── next.config.js
├── tailwind.config.js
└── package.json
```
