"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  HERITAGE_LANGUAGES,
  MAINSTREAM_LANGUAGES,
} from "@/lib/languages";
import { useLangs } from "@/lib/useLangs";

export default function Home() {
  const { langs, ready, save } = useLangs();
  const [heritage, setHeritage] = useState("");
  const [mainstream, setMainstream] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (langs) {
      setHeritage(langs.heritage);
      setMainstream(langs.mainstream);
    }
  }, [langs]);

  const selected = heritage && mainstream;

  const onSave = () => {
    if (selected) save({ heritage, mainstream });
  };

  const goTo = (path: string) => {
    if (!heritage || !mainstream) return;
    save({ heritage, mainstream });
    router.push(path);
  };

  return (
    <div className="stack">
      <section className="hero">
        <span className="eyebrow">RP 2026 Hackathon</span>
        <h1>Ori helps people navigate a new world without losing their own.</h1>
        <p className="lead">
          Ori supports heritage-language speakers who need help with documents,
          services, and everyday phrases — while also helping younger generations
          reconnect through recipes, myths, histories, songs, and culture.
        </p>
      </section>

      <section className="card">
        <h2 className="section" style={{ marginTop: 0 }}>
          1 · Choose your languages
        </h2>
        <div className="row">
          <div>
            <label className="field">Heritage language</label>
            <select
              value={heritage}
              onChange={(e) => setHeritage(e.target.value)}
            >
              <option value="">Select a language…</option>
              {HERITAGE_LANGUAGES.map((l) => (
                <option key={l.code} value={l.name}>
                  {l.name}
                  {l.endonym ? ` — ${l.endonym}` : ""} ({l.region})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field">Mainstream language</label>
            <select
              value={mainstream}
              onChange={(e) => setMainstream(e.target.value)}
            >
              <option value="">Select a language…</option>
              {MAINSTREAM_LANGUAGES.map((l) => (
                <option key={l.code} value={l.name}>
                  {l.name}
                  {l.endonym ? ` — ${l.endonym}` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div style={{ marginTop: 16 }}>
          <button className="btn" onClick={onSave} disabled={!selected}>
            Save my languages
          </button>
          {ready && langs && (
            <span className="pill-tag" style={{ marginLeft: 12 }}>
              ✓ {langs.heritage} ⇄ {langs.mainstream}
            </span>
          )}
        </div>
      </section>

      <section>
        <h2 className="section">2 · Choose how Ori helps</h2>
        <div className="mode-grid">
          <button
            type="button"
            className="mode-card mode-card--document"
            onClick={() => goTo("/document")}
            disabled={!heritage || !mainstream}
          >
            <div className="mode-icon">🧭</div>
            <h3>Document Help</h3>
            <p>
              Upload bills, eviction notices, insurance denials, utility shutoff
              notices, or debt letters. Ori explains what it means, urgency,
              deadlines, and next steps.
            </p>
            <span className="who">Understand paperwork →</span>
          </button>

          <button
            type="button"
            className="mode-card mode-card--resources"
            onClick={() => goTo("/resources")}
            disabled={!heritage || !mainstream}
          >
            <div className="mode-icon">📍</div>
            <h3>Find Local Help</h3>
            <p>
              Find nearby legal aid, banks, food banks, transit, clinics,
              schools, and care facilities. Get practical tips in your selected
              language.
            </p>
            <span className="who">Find help nearby →</span>
          </button>

          <button
            type="button"
            className="mode-card mode-card--bridge"
            onClick={() => goTo("/speaker")}
            disabled={!heritage || !mainstream}
          >
            <div className="mode-icon">🌉</div>
            <h3>Phrase Bridge</h3>
            <p>
              Translate by voice or text, practice survival phrases for doctors,
              markets, transit, work, emergencies, and government offices.
            </p>
            <span className="who">Speak with confidence →</span>
          </button>

          <button
            type="button"
            className="mode-card mode-card--roots"
            onClick={() => goTo("/heritage")}
            disabled={!heritage || !mainstream}
          >
            <div className="mode-icon">🌱</div>
            <h3>Culture Roots</h3>
            <p>
              Learn recipes, myths, histories, proverbs, and songs from your
              culture with bilingual lessons, vocabulary, quizzes, and a cooking
              game.
            </p>
            <span className="who">Reconnect with culture →</span>
          </button>
        </div>
        {!langs && (
          <p className="hint" style={{ marginTop: 12 }}>
            Tip: pick your languages first so every feature is personalized.
          </p>
        )}
      </section>
    </div>
  );
}
