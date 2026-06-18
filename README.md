# Astriq

An AI-powered study OS that builds a knowledge graph of your notes, tracks real understanding, and runs adaptive Socratic study sessions.

## Stack

- **Frontend**: React + Vite + Tailwind CSS + React Flow
- **Backend**: FastAPI (Python)
- **Database**: Supabase (PostgreSQL + pgvector + Auth)
- **AI**: Groq (Llama 3.3)
- **Embeddings**: sentence-transformers (`all-mpnet-base-v2`, local)
- **Transcription**: Faster-Whisper (local) + yt-dlp for YouTube

## Setup

### 1. Supabase

Create a project at [supabase.com](https://supabase.com), then run [supabase/schema.sql](supabase/schema.sql) in the SQL editor. Enable Google as an Auth provider under Authentication → Providers.

### 2. Backend

```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in SUPABASE_URL, SUPABASE_SERVICE_KEY, GROQ_API_KEY
uvicorn app.main:app --reload
```

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env   # fill in VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
npm run dev
```

Visit `http://localhost:5173`.

## How it works

1. **Ingest** — paste text, upload a PDF/DOCX/audio file, or drop a YouTube URL. Content is chunked, embedded locally (`all-mpnet-base-v2`), and concepts are extracted via Groq's Llama 3.3.
2. **Graph** — concepts become nodes; pairs with cosine similarity > 0.75 become edges. Node color reflects confidence (red → green).
3. **Study** — pick a concept and start a Socratic session. The tutor asks you to explain it, probes gaps, and never gives the answer outright. When understanding is demonstrated, confidence updates and the next review is scheduled via SM-2.
4. **Dashboard** — at-a-glance metrics and a queue of concepts due for review.

## Deployment

- Frontend → Vercel (set the `VITE_*` env vars in the project settings)
- Backend → Railway (set the backend env vars; faster-whisper and sentence-transformers both download their models on first run)
