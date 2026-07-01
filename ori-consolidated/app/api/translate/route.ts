import { NextRequest, NextResponse } from "next/server";
import { generateJSON } from "@/lib/gemini";
import type { TranslateResult } from "@/lib/types";

export const runtime = "nodejs";

function fallbackTranslate(text: string, from: string, to: string): TranslateResult {
  return {
    translation: text,
    phonetic: text,
    note: `Demo fallback: add GEMINI_API_KEY for live ${from} → ${to} translation. The original text is shown so the app still works during a demo.`,
  };
}

export async function POST(req: NextRequest) {
  const { text, from, to } = await req.json();
  if (!text || !from || !to) {
    return NextResponse.json(
      { error: "text, from, and to are required." },
      { status: 400 }
    );
  }

  try {
    const result = await generateJSON<TranslateResult>({
      system:
        "You are a careful, respectful translator specializing in endangered and Indigenous languages. " +
        "You preserve cultural nuance and never invent words you are unsure of — if a concept has no direct " +
        "equivalent, translate the meaning and explain briefly in the note. Keep translations natural and spoken, " +
        "as a kind local would actually say them.",
      prompt:
        `Translate the following from ${from} into ${to}.\n\n` +
        `TEXT: """${text}"""\n\n` +
        `Respond as JSON with exactly these keys:\n` +
        `{\n` +
        `  "translation": "the text in ${to}",\n` +
        `  "phonetic": "a simple romanized pronunciation a non-reader can sound out",\n` +
        `  "note": "a short, optional usage or cultural tip in ${from} (empty string if none)"\n` +
        `}`,
      temperature: 0.4,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.warn("[/api/translate] Gemini unavailable, using fallback.", err);
    return NextResponse.json({ ...fallbackTranslate(text, from, to), fallback: true });
  }
}
