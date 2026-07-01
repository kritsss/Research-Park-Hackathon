from __future__ import annotations

from datetime import date
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from modules.ai_client import ai_analyze_document, ai_ocr_image, ai_translate_text, openai_available
from modules.ocr import extract_text_from_file
from modules.renderer import analysis_to_markdown
from modules.translator import translate_text
from modules.triage_model import criticality_score, deterministic_analysis
from modules.utils import truncate

load_dotenv()

app = FastAPI(
    title="Ori Document Triage API",
    description="OCR, document triage, action planning, and translation service for Ori.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"ok": True, "openai_available": openai_available()}


@app.post("/analyze-document")
async def analyze_document_endpoint(
    file: Optional[UploadFile] = File(default=None),
    manual_text: str = Form(default=""),
    heritage_language: str = Form(default="English"),
    mainstream_language: str = Form(default="English"),
    heritage_code: str = Form(default="en"),
    ocr_mode: str = Form(default="Auto"),
    max_pages: int = Form(default=5),
    use_ai_analysis: bool = Form(default=True),
):
    """Analyze an uploaded crisis document or pasted text.

    This endpoint is intentionally defensive for hackathon demos:
    - it works with pasted text even if OCR/Tesseract is not installed,
    - it falls back to deterministic triage if AI is unavailable,
    - it falls back to English if translation is unavailable.
    """
    if max_pages < 1:
        max_pages = 1
    if max_pages > 15:
        max_pages = 15

    extracted_text = ""
    ocr_details = None
    warnings: list[str] = []

    if file is not None:
        file_bytes = await file.read()
        if file_bytes:
            ai_ocr_func = ai_ocr_image if openai_available() else None
            ocr_result = extract_text_from_file(
                filename=file.filename or "uploaded-document",
                file_bytes=file_bytes,
                mode=ocr_mode,
                ai_ocr_func=ai_ocr_func,
                max_pages=max_pages,
            )
            extracted_text = ocr_result.text or ""
            warnings.extend(ocr_result.warnings or [])
            ocr_details = {
                "filename": file.filename,
                "method": ocr_result.method,
                "pages_processed": ocr_result.pages_processed,
                "warnings": ocr_result.warnings,
            }

    if manual_text.strip():
        extracted_text = (
            extracted_text + "\n\n[User pasted text / correction]\n" + manual_text.strip()
            if extracted_text.strip()
            else manual_text.strip()
        )

    extracted_text = extracted_text.strip()
    if not extracted_text:
        raise HTTPException(
            status_code=422,
            detail=(
                "I could not extract readable text. Try a clearer image/PDF, "
                "or paste the document text into the text box."
            ),
        )

    local_score = criticality_score(extracted_text, today=date.today())

    ai_used = False
    ai_error = ""
    analysis = None
    if use_ai_analysis and openai_available():
        try:
            analysis = ai_analyze_document(extracted_text)
            ai_used = analysis is not None
        except Exception as exc:  # pragma: no cover - protects demos from API failures
            ai_error = str(exc)

    if analysis is None:
        analysis = deterministic_analysis(extracted_text)

    analysis.setdefault("criticality", {})
    analysis["criticality"]["local_model_score"] = local_score["score"]
    analysis["criticality"]["local_model_label"] = local_score["label"]

    english_markdown = analysis_to_markdown(analysis)

    target_code = (heritage_code or "en").strip()
    target_name = (heritage_language or "English").strip()
    translated_markdown = english_markdown
    translation_method = "No translation needed"
    translation_warning = ""

    if target_code != "en" and target_name.lower() not in {"english", "english only"}:
        translated_markdown, translation_method, translation_warning = translate_text(
            english_markdown,
            target_language_name=target_name,
            target_code=target_code,
            prefer="Auto",
            ai_translate_func=ai_translate_text if openai_available() else None,
        )

    report_markdown = (
        f"# Ori Document Help Report\n\n"
        f"## Document\n\n"
        f"- Heritage language: {target_name}\n"
        f"- Mainstream language: {mainstream_language}\n"
        f"- OCR method: {ocr_details.get('method') if ocr_details else 'Pasted text'}\n"
        f"- Analysis source: {'AI + local triage model' if ai_used else 'Local deterministic triage model'}\n\n"
        f"## English\n\n{english_markdown}\n\n"
        f"## {target_name}\n\n{translated_markdown}\n\n"
        f"## Extracted text\n\n{truncate(extracted_text, 20000)}"
    )

    return {
        "ok": True,
        "analysis": analysis,
        "english_markdown": english_markdown,
        "translated_markdown": translated_markdown,
        "translation_method": translation_method,
        "translation_warning": translation_warning,
        "analysis_source": "AI + local triage model" if ai_used else "Local deterministic triage model",
        "ai_error": ai_error,
        "ocr": ocr_details,
        "warnings": warnings,
        "extracted_text": truncate(extracted_text, 20000),
        "report_markdown": report_markdown,
    }
