"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import SetupGuard from "@/components/SetupGuard";
import SpeakButton from "@/components/SpeakButton";
import type { Language } from "@/lib/languages";

type Analysis = {
  document_type?: string;
  summary?: string;
  criticality?: {
    label?: string;
    score?: number;
    time_window?: string;
    local_model_score?: number;
    local_model_label?: string;
    reasons?: string[];
  };
  key_dates?: string[];
  money_amounts?: string[];
  phone_numbers?: string[];
  action_plan?: string[];
  resource_search_terms?: string[];
  disclaimer?: string;
};

type DocumentResponse = {
  ok: boolean;
  analysis: Analysis;
  english_markdown: string;
  translated_markdown: string;
  translation_method: string;
  translation_warning?: string;
  analysis_source: string;
  ai_error?: string;
  ocr?: {
    filename?: string;
    method?: string;
    pages_processed?: number;
    warnings?: string[];
  } | null;
  warnings?: string[];
  extracted_text?: string;
  report_markdown?: string;
};

export default function DocumentPage() {
  return (
    <SetupGuard>
      {({ heritage, mainstream, heritageLang, mainstreamLang }) => (
        <DocumentHelp
          heritage={heritage}
          mainstream={mainstream}
          heritageLang={heritageLang}
          mainstreamLang={mainstreamLang}
        />
      )}
    </SetupGuard>
  );
}

function DocumentHelp({
  heritage,
  mainstream,
  heritageLang,
  mainstreamLang,
}: {
  heritage: string;
  mainstream: string;
  heritageLang?: Language;
  mainstreamLang?: Language;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [manualText, setManualText] = useState("");
  const [maxPages, setMaxPages] = useState(5);
  const [useAi, setUseAi] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentResponse | null>(null);
  const canAnalyze = Boolean(file || manualText.trim());

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canAnalyze) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const body = new FormData();
      if (file) body.append("file", file);
      body.append("manual_text", manualText);
      body.append("heritage_language", heritage);
      body.append("mainstream_language", mainstream);
      body.append("heritage_code", heritageLang?.code || "en");
      body.append("ocr_mode", "Auto");
      body.append("max_pages", String(maxPages));
      body.append("use_ai_analysis", String(useAi));

      const res = await fetch("/api/document", {
        method: "POST",
        body,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not analyze the document.");
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const downloadHref = useMemo(() => {
    if (!result?.report_markdown) return "";
    const blob = new Blob([result.report_markdown], { type: "text/markdown" });
    return URL.createObjectURL(blob);
  }, [result?.report_markdown]);

  return (
    <div>
      <Link href="/" className="back-link">
        ← Home
      </Link>

      <span className="pill-tag">🧭 Document Help · {heritage} ⇄ {mainstream}</span>
      <h1 style={{ marginTop: 4 }}>Understand an important document</h1>
      <p className="hint">
        Upload a hospital bill, eviction notice, utility shutoff notice, insurance denial,
        debt collection letter, or any confusing paperwork. Ori extracts the text,
        explains the urgency, and gives next steps.
      </p>

      <form className="card document-form" onSubmit={submit}>
        <div className="document-upload-box">
          <div>
            <label className="field" style={{ marginTop: 0 }}>
              Upload a file
            </label>
            <p className="hint" style={{ marginTop: 0 }}>
              PDF, image, DOCX, TXT, or CSV. You can also paste text below.
            </p>
          </div>
          <input
            className="file-input"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.tif,.tiff,.bmp,.txt,.csv,.docx"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
          />
          {file && <span className="pill-tag">Selected: {file.name}</span>}
        </div>

        <label className="field">Or paste document text</label>
        <textarea
          value={manualText}
          onChange={(event) => setManualText(event.target.value)}
          placeholder="Paste the document text here if upload extraction fails or you want to test the demo quickly."
          rows={7}
        />

        <div className="document-options">
          <label className="check-row">
            <input
              type="checkbox"
              checked={useAi}
              onChange={(event) => setUseAi(event.target.checked)}
            />
            Use AI summary if an OpenAI key is configured
          </label>
          <label className="range-row">
            Max pages to process
            <input
              type="range"
              min={1}
              max={15}
              value={maxPages}
              onChange={(event) => setMaxPages(Number(event.target.value))}
            />
            <strong>{maxPages}</strong>
          </label>
        </div>

        <button className="btn btn--document" disabled={!canAnalyze || loading}>
          {loading ? <span className="spinner" /> : "Analyze document"}
        </button>

        {error && <p className="error-text">{error}</p>}
      </form>

      {loading && (
        <div className="loading-block">
          <span className="spinner" /> Reading and triaging your document…
        </div>
      )}

      {result && (
        <DocumentResult
          result={result}
          heritage={heritage}
          heritageLang={heritageLang}
          mainstream={mainstream}
          mainstreamLang={mainstreamLang}
          downloadHref={downloadHref}
        />
      )}

      {!result && !loading && (
        <section className="card safety-card" style={{ marginTop: 18 }}>
          <h2 className="section" style={{ marginTop: 0 }}>What Ori looks for</h2>
          <div className="mini-grid">
            <div><strong>Deadlines</strong><span> court dates, appeal dates, shutoff dates</span></div>
            <div><strong>Money</strong><span> balances, claims, bills, past due amounts</span></div>
            <div><strong>Contacts</strong><span> phone numbers and organizations to call</span></div>
            <div><strong>Urgency</strong><span> critical, high, moderate, or low next-step timing</span></div>
          </div>
          <p className="hint">
            Safety note: this is not legal, medical, financial, or insurance advice. It helps people understand what may need attention first.
          </p>
        </section>
      )}
    </div>
  );
}

function DocumentResult({
  result,
  heritage,
  heritageLang,
  mainstream,
  mainstreamLang,
  downloadHref,
}: {
  result: DocumentResponse;
  heritage: string;
  heritageLang?: Language;
  mainstream: string;
  mainstreamLang?: Language;
  downloadHref: string;
}) {
  const criticality = result.analysis?.criticality || {};
  const label = criticality.label || "Unknown";
  const score = criticality.score ?? "N/A";
  const urgencyClass = `urgency-${String(label).toLowerCase()}`;

  return (
    <section className="result-stack">
      <div className={`card triage-summary ${urgencyClass}`}>
        <div>
          <span className="pill-tag">Analysis complete</span>
          <h2 className="section" style={{ marginTop: 8 }}>Triage result</h2>
        </div>
        <div className="metric-grid">
          <Metric label="Document type" value={result.analysis?.document_type || "Unknown"} />
          <Metric label="Urgency" value={label} />
          <Metric label="Score" value={`${score}/100`} />
          <Metric label="Time window" value={criticality.time_window || "Review soon"} />
        </div>
        <div className="meta-line">
          Source: {result.analysis_source} · OCR: {result.ocr?.method || "Pasted text"} · Translation: {result.translation_method}
        </div>
        {result.translation_warning && <p className="warning-text">{result.translation_warning}</p>}
        {result.ai_error && <p className="warning-text">AI was unavailable, so Ori used the local triage model.</p>}
      </div>

      <div className="bilingual-result-grid">
        <div className="card markdown-card">
          <h2 className="section" style={{ marginTop: 0 }}>
            {mainstream || "English"}{" "}
            <SpeakButton
              text={result.english_markdown}
              lang={mainstreamLang?.bcp47 || "en-US"}
              size="sm"
            />
          </h2>
          <MarkdownView text={result.english_markdown} />
        </div>
        <div className="card markdown-card">
          <h2 className="section" style={{ marginTop: 0 }}>
            {heritage}{" "}
            <SpeakButton
              text={result.translated_markdown}
              lang={heritageLang?.bcp47 || null}
              size="sm"
            />
          </h2>
          <MarkdownView text={result.translated_markdown} />
        </div>
      </div>

      <div className="card">
        <h2 className="section" style={{ marginTop: 0 }}>Details</h2>
        <details>
          <summary>Show extracted text</summary>
          <pre className="extracted-text">{result.extracted_text}</pre>
        </details>
        {result.warnings && result.warnings.length > 0 && (
          <details style={{ marginTop: 12 }}>
            <summary>Show OCR warnings</summary>
            <ul>
              {result.warnings.map((warning, index) => (
                <li key={`${warning}-${index}`}>{warning}</li>
              ))}
            </ul>
          </details>
        )}
        {downloadHref && (
          <a className="btn secondary-download" href={downloadHref} download="ori-document-help-report.md">
            Download Markdown report
          </a>
        )}
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function MarkdownView({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="markdown-view">
      {lines.map((raw, index) => {
        const line = raw.trim();
        if (!line) return <div key={index} className="md-space" />;
        if (line.startsWith("# ")) return <h3 key={index}>{line.slice(2)}</h3>;
        if (line.startsWith("## ")) return <h4 key={index}>{line.slice(3)}</h4>;
        if (/^\d+\.\s/.test(line)) return <p key={index} className="md-number">{line}</p>;
        if (line.startsWith("- ")) return <p key={index} className="md-bullet">{line.slice(2)}</p>;
        return <p key={index}>{stripMarkdownBold(line)}</p>;
      })}
    </div>
  );
}

function stripMarkdownBold(value: string) {
  return value.replace(/\*\*/g, "");
}
