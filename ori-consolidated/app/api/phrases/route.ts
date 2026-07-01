import { NextRequest, NextResponse } from "next/server";
import { generateJSON } from "@/lib/gemini";
import type { Phrase } from "@/lib/types";

export const runtime = "nodejs";

function fallbackPhrases(situation: string, mainstream: string, heritage: string): Phrase[] {
  const basics = [
    ["Ask for help", "Can you help me?"],
    ["Ask for language support", "Do you have someone who speaks my language?"],
    ["Say you do not understand", "I do not understand. Please speak slowly."],
    ["Ask for directions", "Where should I go?"],
    ["Ask for the cost", "How much does this cost?"],
    ["Ask for writing", "Please write that down for me."],
    ["Share a phone number", "Can you call this number?"],
    ["Emergency", "This is urgent. I need help now."],
  ];
  return basics.map(([label, phrase]) => ({
    situation: `${label} (${situation})`,
    mainstream: phrase,
    heritage: phrase,
    phonetic: phrase.toLowerCase(),
  }));
}

export async function POST(req: NextRequest) {
  const { situation, mainstream, heritage } = await req.json();
  if (!situation || !mainstream || !heritage) {
    return NextResponse.json(
      { error: "situation, mainstream, and heritage are required." },
      { status: 400 }
    );
  }

  try {
    const data = await generateJSON<{ phrases: Phrase[] }>({
      system:
        "You build practical survival phrasebooks for people who speak an endangered language and need to get by " +
        "in a city that speaks a mainstream language. Choose the most useful, real phrases for the situation. " +
        "Keep them short and spoken. Be culturally respectful and accurate.",
      prompt:
        `Situation: ${situation}\n` +
        `Mainstream language (the city): ${mainstream}\n` +
        `Heritage language (the person's own): ${heritage}\n\n` +
        `Give 8 essential phrases. Respond as JSON:\n` +
        `{ "phrases": [ {\n` +
        `  "situation": "what this phrase is for, in ${mainstream}",\n` +
        `  "mainstream": "the phrase in ${mainstream}",\n` +
        `  "heritage": "the phrase in ${heritage}",\n` +
        `  "phonetic": "simple pronunciation of the ${heritage} phrase"\n` +
        `} ] }`,
      temperature: 0.5,
      maxOutputTokens: 2048,
    });

    return NextResponse.json({ phrases: data.phrases ?? [] });
  } catch (err) {
    console.warn("[/api/phrases] Gemini unavailable, using fallback.", err);
    return NextResponse.json({
      phrases: fallbackPhrases(situation, mainstream, heritage),
      fallback: true,
      note: "Add GEMINI_API_KEY for live heritage-language phrase generation.",
    });
  }
}
