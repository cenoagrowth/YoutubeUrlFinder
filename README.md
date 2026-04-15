# YT URL Finder

Internal tool for finding YouTube video/channel URLs for Google Ads placement targeting.

## What it does
Topic + language → LLM proposes keywords → user reviews → searches YouTube per keyword → export as Excel.

## Stack
- Backend: Python FastAPI + SQLite (port 8001)
- Frontend: React + Vite + Tailwind (port 5174)

## Setup

### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then fill in your keys
uvicorn main:app --reload --port 8001
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Config

All secrets are read from environment variables (see `backend/.env.example`):

| Variable | Required | Notes |
|---|---|---|
| `OPENAI_API_KEY` | yes | Used for keyword generation via GPT-4o |
| `BRAVE_API_KEY` | no | Reserved for future Brave Search integration |
| `CORS_ORIGINS` | no | Comma-separated list of allowed origins; `*` in dev |

The frontend reads `VITE_API_BASE` (defaults to `http://localhost:8001/api`).

## Export format
Excel file with 3 sheets:
1. All URLs — flat list of all unique URLs
2. Videos by Keyword — keyword → video title + URL
3. Channels — channel name + URL

## Status
🔧 Find URLs flow being stabilized.
