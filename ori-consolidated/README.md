# Ori — Consolidated Hackathon App

Ori is one app that combines the three features:

1. **Document Help** — upload or paste hospital bills, eviction notices, insurance denials, utility shutoff notices, debt collection letters, or other confusing paperwork. Ori extracts text, classifies the document, scores urgency, finds dates/money/phone numbers, and gives a plain-language action plan.
2. **Find Local Help** — find nearby legal aid, banks, food banks, transit, clinics, schools, and care facilities using OpenStreetMap/Overpass. Ori also gives practical service tips.
3. **Phrase Bridge + Culture Roots** — survival phrases, custom translation, recipes, myths/tales, histories, songs/proverbs, quizzes, and a recipe cooking game.

The UI is consolidated into one Next.js app, and the old Streamlit OCR component has been converted into a Python FastAPI service.

---

## Easiest way to run

Use Docker. This avoids debugging Node, Python, Tesseract, and OCR dependencies separately.

```bash
docker compose up --build
```

Then open:

```text
http://localhost:3000
```

Pick your languages on the home page, then use any of the four cards:

- Document Help
- Find Local Help
- Phrase Bridge
- Culture Roots

---

## API keys

The app can run without API keys for demo purposes.

Without keys:

- Document Help still works using local OCR + deterministic triage.
- Roots uses the checked-in culture seed data.
- Translation/phrases/jobs show safe demo fallbacks.
- Resources still uses OpenStreetMap.

For a stronger demo, create `.env.local` from the example:

```bash
cp .env.local.example .env.local
```

Then add keys if you have them:

```env
GEMINI_API_KEY=your_key_here
OPENAI_API_KEY=your_key_here
```

Do **not** commit real keys.

---

## Test the document tool quickly

Go to **Document Help** and either upload a PDF/image/DOCX/TXT file or paste the sample text from:

```text
samples/sample-eviction-notice.txt
```

The document tool should return:

- document type,
- urgency,
- criticality score,
- deadlines/dates,
- dollar amounts,
- phone numbers,
- summary,
- action plan,
- downloadable Markdown report.

---

## Manual local development

Docker is recommended, but you can also run the two parts manually.

Terminal 1 — OCR API:

```bash
cd services/ocr-api
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Terminal 2 — Web app:

```bash
npm install
npm run dev
```

Open:

```text
http://localhost:3000
```

---

## Deploying

Use a Docker-friendly host such as Render, Railway, or Fly.io.

Set the build/deploy method to use the included `Dockerfile`.

Optional environment variables:

```env
GEMINI_API_KEY=
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
AZURE_OPENAI_API_KEY=
AZURE_OPENAI_ENDPOINT=
AZURE_OPENAI_DEPLOYMENT=
```

The Docker container starts both services:

- Next.js web app on port `3000`
- Python OCR API internally on port `8000`

---

## Project structure

```text
app/
  page.tsx                    # consolidated home page
  document/page.tsx           # OCR document triage UI
  resources/page.tsx          # local resources finder
  resources/ResourcesLeafletMap.tsx
  speaker/page.tsx            # phrase bridge, translation, jobs
  heritage/page.tsx           # recipes, myths, histories, songs, game
  api/document/route.ts       # proxy to Python OCR service
  api/resources/route.ts      # Gemini/fallback tips for resources
  api/translate/route.ts      # Gemini/fallback translation
  api/phrases/route.ts        # Gemini/fallback phrase packs
  api/heritage/route.ts       # culture seed + Gemini/fallback lessons

services/ocr-api/
  main.py                     # FastAPI version of the old Streamlit OCR workflow
  modules/ocr.py              # PDF/image/DOCX/TXT/CSV extraction
  modules/triage_model.py     # deterministic classifier + urgency scoring
  modules/ai_client.py        # optional OpenAI/Azure OpenAI
  modules/translator.py       # optional Google/OpenAI/free fallback translation
  modules/renderer.py         # Markdown report rendering
```

---

## Notes for judges/demo

Ori is not legal, medical, financial, or insurance advice. It is a triage and navigation assistant that helps users understand what may be urgent and what support to seek next.

For low-resource and Indigenous languages, production use should involve community review, verified phrasebooks, and community-recorded audio. The current app is hackathon-ready and designed to avoid breaking during a demo.
