import { NextRequest, NextResponse } from "next/server";
import { generateJSON } from "@/lib/gemini";
import type { JobMatch } from "@/lib/types";

export const runtime = "nodejs";

function fallbackJobs(skills: string, heritage: string, mainstream: string): JobMatch[] {
  return [
    {
      title: `Kitchen or food prep helper (${mainstream})`,
      whyHeritage: `Demo fallback: based on your skills, this may be a practical first job. Add GEMINI_API_KEY for a full explanation in ${heritage}.`,
      whyMainstream: "This can fit people with cooking, cleaning, farming, or family food preparation experience. It may require less customer-facing language at first.",
      nextStepHeritage: "Write down your work experience and ask a local community center about nearby openings.",
    },
    {
      title: `Cleaning or facilities helper (${mainstream})`,
      whyHeritage: `Demo fallback: this can be steady entry-level work while learning ${mainstream}.`,
      whyMainstream: "Facilities roles often value reliability, physical stamina, and attention to detail.",
      nextStepHeritage: "Prepare your phone number, availability, and past work examples before applying.",
    },
    {
      title: `Community aide or cultural guide (${mainstream})`,
      whyHeritage: `Your language and cultural knowledge are real strengths, especially for helping elders or families.`,
      whyMainstream: `Speaking ${heritage} can help clinics, schools, nonprofits, or local services reach people they otherwise miss.`,
      nextStepHeritage: "Ask a local nonprofit, library, school, clinic, or cultural center if they need language help.",
    },
  ];
}

export async function POST(req: NextRequest) {
  const { skills, heritage, mainstream } = await req.json();
  if (!skills || !heritage || !mainstream) {
    return NextResponse.json(
      { error: "skills, heritage, and mainstream are required." },
      { status: 400 }
    );
  }

  try {
    const data = await generateJSON<{ jobs: JobMatch[] }>({
      system:
        "You are a kind employment counselor for people who have just moved from a rural area to a city and speak " +
        "an endangered language. You suggest realistic, dignified entry-level jobs that match their existing skills " +
        "and require limited mainstream-language fluency to start. You explain everything simply and encouragingly.",
      prompt:
        `The person describes their skills/experience like this: """${skills}"""\n` +
        `Their heritage language: ${heritage}\n` +
        `The city's mainstream language: ${mainstream}\n\n` +
        `Suggest 3 realistic jobs. Respond as JSON:\n` +
        `{ "jobs": [ {\n` +
        `  "title": "the job title in ${mainstream}",\n` +
        `  "whyHeritage": "1-2 warm sentences in ${heritage} on why this fits them",\n` +
        `  "whyMainstream": "the same explanation in ${mainstream}",\n` +
        `  "nextStepHeritage": "one concrete next step today, in ${heritage}"\n` +
        `} ] }`,
      temperature: 0.6,
      maxOutputTokens: 1500,
    });

    return NextResponse.json({ jobs: data.jobs ?? [] });
  } catch (err) {
    console.warn("[/api/jobs] Gemini unavailable, using fallback.", err);
    return NextResponse.json({ jobs: fallbackJobs(skills, heritage, mainstream), fallback: true });
  }
}
