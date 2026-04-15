import json
import os
import re
import io
import requests
import yt_dlp
from datetime import datetime
from typing import List, Optional
from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session, selectinload
import google.generativeai as genai
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from dotenv import load_dotenv

from database import get_db, create_tables
from models import Run, Keyword, VideoResult, ChannelResult
from schemas import (
    RunCreate, RunOut, RunListOut, KeywordOut, KeywordUpdate,
    KeywordCreate, VideoResultOut, ChannelResultOut
)

load_dotenv()

app = FastAPI(title="YouTube URL Finder API")

# CORS: comma-separated list of allowed origins via env, or "*" in dev
_cors_origins = os.getenv("CORS_ORIGINS", "*")
allow_origins = [o.strip() for o in _cors_origins.split(",")] if _cors_origins != "*" else ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
BRAVE_API_KEY = os.getenv("BRAVE_API_KEY")

if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)
else:
    print("WARNING: GEMINI_API_KEY is not set. Keyword generation will fail.")

create_tables()


# ─── Helpers ─────────────────────────────────────────────────────────────────

def search_youtube_ytdlp(keyword: str, max_results: int = 5) -> tuple[list, list]:
    """Search YouTube via yt-dlp for a keyword. Returns (videos, channels)."""
    videos = []
    channels = []

    ydl_opts = {
        "quiet": True,
        "no_warnings": True,
        "extract_flat": True,
        "skip_download": True,
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            results = ydl.extract_info(f"ytsearch{max_results}:{keyword}", download=False)
            for entry in results.get("entries", []):
                vid_id = entry.get("id")
                if vid_id:
                    video_url = f"https://www.youtube.com/watch?v={vid_id}"
                    videos.append({
                        "url": video_url,
                        "title": entry.get("title", ""),
                    })
                    # Also capture channel
                    uploader_url = entry.get("uploader_url", "")
                    uploader = entry.get("uploader", "")
                    if uploader_url and "@" in uploader_url:
                        channels.append({
                            "url": uploader_url,
                            "name": uploader,
                        })
    except Exception as e:
        print(f"yt-dlp search error for '{keyword}': {e}")

    return videos, channels


def run_url_search(run_id: int):
    """Background task: search YouTube for all approved keywords."""
    from database import SessionLocal
    db = SessionLocal()
    try:
        run = db.query(Run).filter(Run.id == run_id).first()
        if not run:
            return

        run.status = "searching"
        run.updated_at = datetime.utcnow()
        db.commit()

        keywords = db.query(Keyword).filter(
            Keyword.run_id == run_id,
            Keyword.approved == True
        ).all()

        seen_video_urls = set()
        seen_channel_urls = set()

        for kw in keywords:
            videos, channels = search_youtube_ytdlp(kw.keyword)

            for v in videos:
                if v["url"] not in seen_video_urls:
                    seen_video_urls.add(v["url"])
                    vr = VideoResult(
                        run_id=run_id,
                        keyword_id=kw.id,
                        title=v.get("title"),
                        url=v["url"],
                        source_keyword=kw.keyword,
                    )
                    db.add(vr)

            for ch in channels:
                if ch["url"] not in seen_channel_urls:
                    seen_channel_urls.add(ch["url"])
                    cr = ChannelResult(
                        run_id=run_id,
                        channel_name=ch.get("name"),
                        channel_url=ch["url"],
                        source_keyword=kw.keyword,
                    )
                    db.add(cr)

            # Commit after each keyword so partial results are saved
            db.commit()

        run = db.query(Run).filter(Run.id == run_id).first()
        run.status = "done"
        run.updated_at = datetime.utcnow()
        db.commit()

    except Exception as e:
        print(f"URL search error: {e}")
        try:
            run = db.query(Run).filter(Run.id == run_id).first()
            if run:
                run.status = "failed"
                run.updated_at = datetime.utcnow()
                db.commit()
        except:
            pass
    finally:
        db.close()


# ─── Routes ──────────────────────────────────────────────────────────────────

@app.get("/api/runs", response_model=List[RunListOut])
def list_runs(db: Session = Depends(get_db)):
    runs = db.query(Run).order_by(Run.created_at.desc()).all()
    result = []
    for r in runs:
        result.append(RunListOut(
            id=r.id,
            topic=r.topic,
            language=r.language,
            status=r.status,
            created_at=r.created_at,
            updated_at=r.updated_at,
            keyword_count=len(r.keywords),
            result_count=len(r.video_results) + len(r.channel_results),
        ))
    return result


@app.post("/api/runs", response_model=RunOut)
def create_run(payload: RunCreate, db: Session = Depends(get_db)):
    run = Run(
        topic=payload.topic,
        language=payload.language,
        status="pending",
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    return run


@app.get("/api/runs/{run_id}", response_model=RunOut)
def get_run(run_id: int, db: Session = Depends(get_db)):
    run = (
        db.query(Run)
        .options(
            selectinload(Run.keywords),
            selectinload(Run.video_results),
            selectinload(Run.channel_results),
        )
        .filter(Run.id == run_id)
        .first()
    )
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    return run


@app.post("/api/runs/{run_id}/propose-keywords")
def propose_keywords(run_id: int, db: Session = Depends(get_db)):
    run = db.query(Run).filter(Run.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")

    lang_map = {"turkish": "Turkish", "english": "English", "both": "Both Turkish and English (50/50 mix)"}
    lang_label = lang_map.get(run.language, run.language)

    if not GEMINI_API_KEY:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY is not configured on the server")

    prompt = (
        f'Given topic "{run.topic}" and language "{lang_label}", '
        f"generate 15-20 YouTube search keywords that someone would use to find videos about this topic. "
        f"Return a JSON array of strings only, no explanation. "
        f"For Turkish: use natural Turkish search phrases. "
        f"For English: use natural English phrases. "
        f"For Both: mix 50/50."
    )

    model = genai.GenerativeModel(GEMINI_MODEL)
    response = model.generate_content(
        prompt,
        generation_config={"max_output_tokens": 1024, "temperature": 0.7},
    )
    text = (response.text or "").strip()
    # Extract JSON array from response
    match = re.search(r'\[.*?\]', text, re.DOTALL)
    if not match:
        raise HTTPException(status_code=500, detail="LLM returned invalid response")

    keywords_list = json.loads(match.group())

    # Delete existing AI keywords for this run
    db.query(Keyword).filter(Keyword.run_id == run_id, Keyword.source == "ai").delete()

    for kw in keywords_list:
        keyword = Keyword(run_id=run_id, keyword=kw.strip(), source="ai", approved=True)
        db.add(keyword)

    run.status = "keywords_ready"
    run.updated_at = datetime.utcnow()
    db.commit()

    # Fresh query with explicit relationship loading (db.refresh doesn't reload collections)
    run = db.query(Run).options(selectinload(Run.keywords)).filter(Run.id == run_id).first()
    return run


@app.patch("/api/keywords/{keyword_id}", response_model=KeywordOut)
def update_keyword(keyword_id: int, payload: KeywordUpdate, db: Session = Depends(get_db)):
    kw = db.query(Keyword).filter(Keyword.id == keyword_id).first()
    if not kw:
        raise HTTPException(status_code=404, detail="Keyword not found")
    if payload.keyword is not None:
        kw.keyword = payload.keyword
    if payload.approved is not None:
        kw.approved = payload.approved
    db.commit()
    db.refresh(kw)
    return kw


@app.post("/api/runs/{run_id}/keywords", response_model=KeywordOut)
def add_keyword(run_id: int, payload: KeywordCreate, db: Session = Depends(get_db)):
    run = db.query(Run).filter(Run.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    kw = Keyword(run_id=run_id, keyword=payload.keyword, source="manual", approved=True)
    db.add(kw)
    db.commit()
    db.refresh(kw)
    return kw


@app.delete("/api/keywords/{keyword_id}")
def delete_keyword(keyword_id: int, db: Session = Depends(get_db)):
    kw = db.query(Keyword).filter(Keyword.id == keyword_id).first()
    if not kw:
        raise HTTPException(status_code=404, detail="Keyword not found")
    db.delete(kw)
    db.commit()
    return {"ok": True}


@app.post("/api/runs/{run_id}/find-urls")
def find_urls(run_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    run = db.query(Run).filter(Run.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")

    approved = db.query(Keyword).filter(
        Keyword.run_id == run_id,
        Keyword.approved == True
    ).count()

    if approved == 0:
        raise HTTPException(status_code=400, detail="No approved keywords")

    # Clear existing results
    db.query(VideoResult).filter(VideoResult.run_id == run_id).delete()
    db.query(ChannelResult).filter(ChannelResult.run_id == run_id).delete()
    run.status = "searching"
    run.updated_at = datetime.utcnow()
    db.commit()

    background_tasks.add_task(run_url_search, run_id)
    return {"ok": True, "message": "Search started"}


@app.get("/api/runs/{run_id}/export")
def export_run(run_id: int, db: Session = Depends(get_db)):
    run = (
        db.query(Run)
        .options(
            selectinload(Run.video_results),
            selectinload(Run.channel_results),
        )
        .filter(Run.id == run_id)
        .first()
    )
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")

    wb = openpyxl.Workbook()

    # ── Sheet 1: All URLs ──────────────────────────────────────────────────
    ws1 = wb.active
    ws1.title = "All URLs"
    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="2563EB", end_color="2563EB", fill_type="solid")

    headers1 = ["URL", "Type", "Source Keyword"]
    for col, h in enumerate(headers1, 1):
        cell = ws1.cell(row=1, column=col, value=h)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="center")

    row = 2
    seen_urls = set()
    for v in run.video_results:
        if v.url not in seen_urls:
            seen_urls.add(v.url)
            ws1.cell(row=row, column=1, value=v.url)
            ws1.cell(row=row, column=2, value="video")
            ws1.cell(row=row, column=3, value=v.source_keyword)
            row += 1

    for c in run.channel_results:
        if c.channel_url not in seen_urls:
            seen_urls.add(c.channel_url)
            ws1.cell(row=row, column=1, value=c.channel_url)
            ws1.cell(row=row, column=2, value="channel")
            ws1.cell(row=row, column=3, value=c.source_keyword)
            row += 1

    ws1.column_dimensions["A"].width = 60
    ws1.column_dimensions["B"].width = 12
    ws1.column_dimensions["C"].width = 35

    # ── Sheet 2: Videos by Keyword ─────────────────────────────────────────
    ws2 = wb.create_sheet("Videos by Keyword")
    headers2 = ["Keyword", "Video Title", "URL"]
    for col, h in enumerate(headers2, 1):
        cell = ws2.cell(row=1, column=col, value=h)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="center")

    row = 2
    for v in run.video_results:
        ws2.cell(row=row, column=1, value=v.source_keyword)
        ws2.cell(row=row, column=2, value=v.title)
        ws2.cell(row=row, column=3, value=v.url)
        row += 1

    ws2.column_dimensions["A"].width = 35
    ws2.column_dimensions["B"].width = 50
    ws2.column_dimensions["C"].width = 60

    # ── Sheet 3: Channels ──────────────────────────────────────────────────
    ws3 = wb.create_sheet("Channels")
    headers3 = ["Channel Name", "URL"]
    for col, h in enumerate(headers3, 1):
        cell = ws3.cell(row=1, column=col, value=h)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="center")

    row = 2
    seen_channels = set()
    for c in run.channel_results:
        if c.channel_url not in seen_channels:
            seen_channels.add(c.channel_url)
            ws3.cell(row=row, column=1, value=c.channel_name or "")
            ws3.cell(row=row, column=2, value=c.channel_url)
            row += 1

    ws3.column_dimensions["A"].width = 40
    ws3.column_dimensions["B"].width = 60

    # ── Stream response ────────────────────────────────────────────────────
    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    filename = f"yt-finder-{run.topic[:30].replace(' ', '_')}-{run.id}.xlsx"
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/health")
def health():
    return {"status": "ok"}


# ─── Serve frontend (single-page app) ────────────────────────────────────────
# The frontend build output is copied into backend/static during the Docker build.
# We serve /assets/* directly and fall back to index.html for client-side routes.

_static_dir = os.path.join(os.path.dirname(__file__), "static")

if os.path.isdir(_static_dir):
    _assets_dir = os.path.join(_static_dir, "assets")
    if os.path.isdir(_assets_dir):
        app.mount("/assets", StaticFiles(directory=_assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        # Never intercept API or health routes
        if full_path.startswith("api/") or full_path == "health":
            raise HTTPException(status_code=404, detail="Not found")

        candidate = os.path.join(_static_dir, full_path)
        if full_path and os.path.isfile(candidate):
            return FileResponse(candidate)

        index_path = os.path.join(_static_dir, "index.html")
        if os.path.isfile(index_path):
            return FileResponse(index_path)
        raise HTTPException(status_code=404, detail="Frontend not built")
