# YT URL Finder — Technical Documentation

## What It Does

The YT URL Finder is an internal Cenoa tool that automates YouTube research. Given a topic and a target language, it uses Claude AI to generate a list of YouTube search keywords, searches YouTube via `yt-dlp` to find matching videos and channel URLs, deduplicates the results, and exports everything as a formatted Excel spreadsheet. The workflow is organized as "runs" — each research session is tracked independently with its own keywords and results.

---

## Stack

| Layer | Technology |
|---|---|
| Backend | Python 3, FastAPI, Uvicorn |
| Frontend | React 18, Vite, TailwindCSS, React Router v6 |
| Database | SQLite via SQLAlchemy ORM |
| AI / LLM | Anthropic Claude (`claude-sonnet-4-5`) |
| YouTube search | `yt-dlp` library (no API key required) |
| Web search | Brave Search API (key included in code) |
| Excel export | `openpyxl` |
| Toast notifications | `react-hot-toast` |

---

## Architecture Overview

```
Browser (React SPA)
        │  REST / JSON
        ▼
FastAPI backend (main.py)
  ├── Keyword generation  ← Claude AI proposes keywords
  ├── URL search          ← yt-dlp searches YouTube (background task)
  └── Export              ← openpyxl streams .xlsx file
        │
        ▼
SQLite (via SQLAlchemy)
  ├── runs           (each research session)
  ├── keywords       (AI-generated + manual keywords)
  ├── video_results  (found YouTube video URLs)
  └── channel_results (found YouTube channel URLs)
```

The URL search runs as a **FastAPI background task** — when you click "Find URLs", the API returns immediately and the search continues in the background. The frontend polls the run status until it reaches `done`.

---

## API Endpoints

### Runs

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/runs` | List all runs (summary — no keywords/results) |
| `POST` | `/api/runs` | Create a new run |
| `GET` | `/api/runs/{id}` | Get a run with all keywords and results |
| `POST` | `/api/runs/{id}/propose-keywords` | Ask Claude to generate keywords for this run |
| `POST` | `/api/runs/{id}/find-urls` | Start YouTube URL search (background task) |
| `GET` | `/api/runs/{id}/export` | Download results as `.xlsx` file |

**`POST /api/runs` request body:**
```json
{
  "topic": "freelancer payment platforms",
  "language": "english"
}
```
Language options: `"english"`, `"turkish"`, `"both"`

**`GET /api/runs` response:**
```json
[
  {
    "id": 1,
    "topic": "freelancer payment platforms",
    "language": "english",
    "status": "done",
    "created_at": "2025-02-17T10:00:00",
    "keyword_count": 18,
    "result_count": 65
  }
]
```

**Run statuses:** `pending` → `keywords_ready` → `searching` → `done` | `failed`

---

### Keywords

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/runs/{id}/keywords` | Add a keyword manually |
| `PATCH` | `/api/keywords/{id}` | Edit keyword text or toggle approved/rejected |
| `DELETE` | `/api/keywords/{id}` | Delete a keyword |

**`PATCH /api/keywords/{id}` request body:**
```json
{
  "keyword": "best way to receive USD as a freelancer",
  "approved": false
}
```

---

### Health

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Returns `{"status":"ok"}` |

---

## Database Schema

### `runs` table

| Column | Type | Notes |
|---|---|---|
| `id` | Integer PK | Auto-increment |
| `topic` | String | The research topic entered by the user |
| `language` | String | `english`, `turkish`, or `both` |
| `status` | String | `pending`, `keywords_ready`, `searching`, `done`, `failed` |
| `created_at` | DateTime | When the run was created |
| `updated_at` | DateTime | Last status change |

---

### `keywords` table

| Column | Type | Notes |
|---|---|---|
| `id` | Integer PK | Auto-increment |
| `run_id` | Integer FK | References `runs.id` |
| `keyword` | String | The search phrase |
| `source` | String | `ai` (Claude-generated) or `manual` (user-added) |
| `approved` | Boolean | Whether to include in the search (default: `True`) |

---

### `video_results` table

| Column | Type | Notes |
|---|---|---|
| `id` | Integer PK | Auto-increment |
| `run_id` | Integer FK | References `runs.id` |
| `keyword_id` | Integer FK | The keyword that produced this result |
| `title` | String | YouTube video title |
| `url` | String | Full YouTube video URL (`youtube.com/watch?v=...`) |
| `source_keyword` | String | The keyword text (denormalized for export) |
| `created_at` | DateTime | When the result was found |

---

### `channel_results` table

| Column | Type | Notes |
|---|---|---|
| `id` | Integer PK | Auto-increment |
| `run_id` | Integer FK | References `runs.id` |
| `channel_name` | String | Channel display name |
| `channel_url` | String | Channel URL (`youtube.com/@username`) |
| `source_keyword` | String | Keyword that surfaced this channel |
| `created_at` | DateTime | When the result was found |

---

## Excel Export Format

The export (`GET /api/runs/{id}/export`) produces a 3-sheet `.xlsx` file:

| Sheet | Columns | Contents |
|---|---|---|
| **All URLs** | URL, Type, Source Keyword | Deduplicated list of all video and channel URLs |
| **Videos by Keyword** | Keyword, Video Title, URL | All videos organized by which keyword found them |
| **Channels** | Channel Name, URL | Deduplicated list of unique channels |

Headers are styled blue (`#2563EB`) with white bold text.

---

## Configuration / Environment Variables

API keys are **hardcoded in `main.py`** (not in `.env`):

```python
ANTHROPIC_API_KEY = "sk-ant-api03-..."   # Claude AI for keyword generation
BRAVE_API_KEY = "BSAh7oHNFicX..."        # Brave Search (not currently used in search flow)
```

> **Note:** The Brave Search API key is imported but the current search flow uses `yt-dlp` directly rather than Brave. It may be used in a future search path.

The SQLite database file is created automatically in the backend directory on first run.

---

## How to Start

### Backend
```bash
cd cenoa/yt-url-finder/backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
API available at: `http://localhost:8000`

### Frontend
```bash
cd cenoa/yt-url-finder/frontend
npm install
npm run dev
```
App available at: `http://localhost:5173`

---

## Known Limitations

- **API keys hardcoded:** Both the Anthropic and Brave API keys are embedded directly in `main.py`. Rotating them requires a code edit and redeploy.
- **yt-dlp can break:** YouTube occasionally changes their internal APIs, causing `yt-dlp` to fail. If searches return 0 results, try updating `yt-dlp` (`pip install -U yt-dlp`).
- **No rate limiting:** The search fires one `yt-dlp` request per keyword sequentially. For a run with 20 keywords that returns 5 videos each, that's 20 separate YouTube search requests. This can be slow (2–5 minutes).
- **5 results per keyword:** `yt-dlp` is configured to return a maximum of 5 videos per keyword. This is hardcoded in `search_youtube_ytdlp()`.
- **No authentication:** No login/auth layer. Anyone with access to port 8000 can run searches and view all results.
- **Brave Search unused:** The `BRAVE_API_KEY` is defined but the current URL search uses `yt-dlp` exclusively. The Brave integration may be incomplete.
- **Background task polling:** The frontend must poll the run status repeatedly to detect when the search completes. There is no WebSocket/push mechanism.
