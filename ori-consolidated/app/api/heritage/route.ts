import { NextRequest, NextResponse } from "next/server";
import { generateJSON } from "@/lib/gemini";
import type { HeritageContent, RecipeIngredient } from "@/lib/types";
import cultureSeed from "@/data/heritage_culture_full_content_seed.json";

export const runtime = "nodejs";

type CategoryId = "recipe" | "tale" | "history" | "proverb";

type CultureSeed = (typeof cultureSeed.cultures)[number];
type SeedRecipe = CultureSeed["recipes"][number];
type SeedEntry =
  | SeedRecipe
  | CultureSeed["myths_tales"][number]
  | CultureSeed["histories"][number]
  | CultureSeed["songs_proverbs"][number];

type RecipeDraft = {
  heritageLines?: string[];
  ingredientTranslations?: { meaning: string; heritage: string }[];
  vocab?: { heritage: string; meaning: string }[];
  completeEmoji?: string;
};

const HERITAGE_TO_CULTURE_ID: Record<string, string> = {
  "kiche maya": "kiche_maya",
  "quechua": "quechua",
  "navajo": "navajo_dine",
  "hawaiian": "hawaiian",
  "cherokee": "cherokee",
  "ainu": "ainu",
  "yiddish": "yiddish",
  "ladino": "ladino_sephardic",
  "scottish gaelic": "scottish_gaelic",
  "welsh": "welsh",
  "cornish": "cornish",
  "maori": "maori",
  "sami southern": "southern_sami",
  "guarani": "guarani",
  "inuktitut": "inuktitut",
  "breton": "breton",
};

/**
 * Generates Roots lessons only from the checked-in culture seed JSON. Gemini is
 * used to translate/adapt the selected source card into the UI shape, not to
 * invent cultural content.
 */
export async function POST(req: NextRequest) {
  try {
    const { kind, categoryId, heritage, mainstream, seed } = await req.json();
    if (!kind || !categoryId || !heritage || !mainstream) {
      return NextResponse.json(
        { error: "kind, categoryId, heritage, and mainstream are required." },
        { status: 400 }
      );
    }

    const category = normalizeCategory(categoryId);
    const culture = findCulture(heritage);
    if (!category || !culture) {
      return NextResponse.json(
        { error: "No seed culture data is available for this Roots request." },
        { status: 404 }
      );
    }

    const source = chooseSourceCard(culture, category, seed || "");
    if (!source) {
      return NextResponse.json(
        { error: "No seed content card is available for this Roots category." },
        { status: 404 }
      );
    }

    if (category === "recipe") {
      const content = await buildRecipeContent(
        source as SeedRecipe,
        culture,
        heritage,
        mainstream
      );
      return NextResponse.json(content);
    }

    let content: HeritageContent;
    try {
      content = await generateJSON<HeritageContent>({
      system:
        "You transform a provided cultural seed card into a beginner language-learning lesson. " +
        "Use only SOURCE_CARD for cultural facts, names, ingredients, plot points, historical claims, and notes. " +
        "Do not invent new cultural content. You may translate, simplify wording, create short quizzes, and create learner-friendly phrasing from the source.",
      prompt:
        `Language: ${heritage}\n` +
        `Learner language: ${mainstream}\n` +
        `Category: ${category}\n` +
        `Requested lesson kind: ${kind}\n` +
        (seed ? `Learner request: ${seed}\n` : "") +
        `Culture sensitivity notes: ${JSON.stringify(culture.sensitivity_notes ?? [])}\n` +
        `SOURCE_CARD:\n${JSON.stringify(source, null, 2)}\n\n` +
        `Respond as JSON:\n` +
        `{\n` +
        `  "title": "a short title in ${mainstream} based on SOURCE_CARD",\n` +
        `  "heritage": "4-8 short beginner lines in ${heritage}, translated/adapted only from SOURCE_CARD",\n` +
        `  "translation": "line-for-line translation in ${mainstream}, same number of lines",\n` +
        `  "vocab": [ { "heritage": "a word from the lesson in ${heritage}", "meaning": "meaning in ${mainstream}" } ],\n` +
        `  "quiz": [ { "question": "question answerable only from SOURCE_CARD", "options": ["a","b","c"], "answer": 0 } ],\n` +
        `  "recipeGame": {\n` +
        `    "dish": "recipe name in ${mainstream}",\n` +
        `    "completeEmoji": "one food emoji for the finished dish",\n` +
        `    "ingredients": [ { "heritage": "ingredient word in ${heritage}", "meaning": "ingredient from SOURCE_CARD in ${mainstream}", "emoji": "ingredient emoji" } ],\n` +
        `    "decoys": [ { "heritage": "decoy ingredient word in ${heritage}", "meaning": "decoy ingredient from seed data in ${mainstream}", "emoji": "ingredient emoji" } ]\n` +
        `  }\n` +
        `}\n` +
        `If category is not recipe, omit recipeGame. Include 5 vocab items and 3 quiz questions. ` +
        `For recipes, use only SOURCE_CARD ingredients for correct recipeGame ingredients.`,
      temperature: 0.35,
      maxOutputTokens: 2048,
      });
    } catch (err) {
      console.warn("[/api/heritage] Gemini unavailable, using seed fallback.", err);
      content = fallbackHeritageContent(source, category, heritage, mainstream);
    }

    delete content.recipeGame;

    return NextResponse.json(content);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error.";
    console.error("[/api/heritage]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function buildRecipeContent(
  source: SeedRecipe,
  culture: CultureSeed,
  heritage: string,
  mainstream: string
): Promise<HeritageContent> {
  const mainstreamLines = recipeMainstreamLines(source);
  const ingredientMeanings = recipeIngredientMeanings(source, culture);
  let draft: RecipeDraft | null = null;

  try {
    draft = await generateJSON<RecipeDraft>({
      system:
        "You are only a translator for a recipe lesson. Do not add myths, tales, history, new ingredients, or new facts. " +
        "Translate the exact provided recipe lines and ingredient words into the requested heritage language.",
      prompt:
        `Heritage language: ${heritage}\n` +
        `Learner language: ${mainstream}\n` +
        `Recipe name: ${source.name}\n` +
        `Recipe kind: ${source.kind}\n` +
        `LINES_TO_TRANSLATE:\n${JSON.stringify(mainstreamLines, null, 2)}\n` +
        `INGREDIENT_WORDS_TO_TRANSLATE:\n${JSON.stringify(ingredientMeanings, null, 2)}\n\n` +
        `Return JSON with exactly:\n` +
        `{\n` +
        `  "heritageLines": ["same number of lines as LINES_TO_TRANSLATE, translated into ${heritage}"],\n` +
        `  "ingredientTranslations": [ { "meaning": "exact English ingredient from INGREDIENT_WORDS_TO_TRANSLATE", "heritage": "translated ingredient word in ${heritage}" } ],\n` +
        `  "vocab": [ { "heritage": "translated useful recipe word in ${heritage}", "meaning": "its ${mainstream} meaning from the recipe" } ],\n` +
        `  "completeEmoji": "one emoji that represents the finished dish"\n` +
        `}`,
      temperature: 0.1,
      maxOutputTokens: 1536,
    });
  } catch (err) {
    console.warn("[/api/heritage] Recipe translation unavailable, using seed fallback.", err);
  }

  const heritageLines = validTranslatedLines(draft?.heritageLines, mainstreamLines)
    ? draft!.heritageLines!
    : mainstreamLines;
  const ingredientTranslationMap = new Map(
    (draft?.ingredientTranslations ?? []).map((item) => [
      normalizeIngredient(item.meaning),
      item.heritage,
    ])
  );
  const recipeGame = buildRecipeGame(source, culture, draft, ingredientTranslationMap);
  const vocab = buildRecipeVocab(source, draft, ingredientTranslationMap);

  return {
    title: source.name,
    heritage: heritageLines.join("\n"),
    translation: mainstreamLines.join("\n"),
    vocab,
    quiz: buildRecipeQuiz(source, culture),
    recipeGame,
  };
}

function recipeMainstreamLines(source: SeedRecipe): string[] {
  const sentences = source.recipe
    .split(/(?<=[.!?])\s+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 4);

  return [
    `${source.name} is a ${source.kind}.`,
    `Important ingredients include ${source.ingredients.slice(0, 4).join(", ")}.`,
    ...sentences,
    source.notes ? `Cultural note: ${source.notes}` : "",
  ]
    .filter(Boolean)
    .slice(0, 7);
}

function recipeIngredientMeanings(source: SeedRecipe, culture: CultureSeed) {
  return [
    ...source.ingredients.slice(0, 4),
    ...decoyMeaningsForRecipe(source, culture),
  ];
}

function validTranslatedLines(lines: unknown, expectedLines: string[]) {
  return (
    Array.isArray(lines) &&
    lines.length === expectedLines.length &&
    lines.every((line) => typeof line === "string" && line.trim().length > 0)
  );
}

function buildRecipeVocab(
  source: SeedRecipe,
  draft: RecipeDraft | null,
  ingredientTranslationMap: Map<string, string>
) {
  const ingredientVocab = source.ingredients.slice(0, 4).map((meaning) => ({
    heritage: ingredientTranslationMap.get(normalizeIngredient(meaning)) || meaning,
    meaning,
  }));
  const generatedVocab = (draft?.vocab ?? []).filter(
    (item) => item.heritage?.trim() && item.meaning?.trim()
  );

  return [...ingredientVocab, ...generatedVocab]
    .filter(
      (item, index, all) =>
        all.findIndex((other) => normalizeIngredient(other.meaning) === normalizeIngredient(item.meaning)) ===
        index
    )
    .slice(0, 5);
}

function buildRecipeQuiz(source: SeedRecipe, culture: CultureSeed) {
  const decoys = decoyMeaningsForRecipe(source, culture);
  const rightIngredient = source.ingredients[0] ?? source.name;
  const wrongA = decoys[0] ?? "bus stop";
  const wrongB = decoys[1] ?? "bank form";

  return [
    {
      question: `What dish are you learning to cook?`,
      options: [source.name, wrongA, wrongB],
      answer: 0,
    },
    {
      question: `Which ingredient belongs in ${source.name}?`,
      options: [rightIngredient, wrongA, wrongB],
      answer: 0,
    },
    {
      question: "Where did this recipe information come from?",
      options: ["The checked-in culture seed dataset", "A myth card", "A map listing"],
      answer: 0,
    },
  ];
}

function fallbackHeritageContent(
  source: SeedEntry,
  category: CategoryId,
  heritage: string,
  mainstream: string
): HeritageContent {
  const sourceAny = source as Record<string, unknown>;
  const title = String(
    sourceAny.name || sourceAny.title || sourceAny.topic || `${category} lesson`
  );
  const body = String(
    sourceAny.recipe || sourceAny.text || sourceAny.notes || sourceAny.source_note || ""
  );
  const ingredients = Array.isArray(sourceAny.ingredients)
    ? (sourceAny.ingredients as string[])
    : [];
  const themes = Array.isArray(sourceAny.themes) ? (sourceAny.themes as string[]) : [];

  const heritageLines = [
    `Demo seed lesson for ${heritage}: ${title}.`,
    body || "This cultural card is available from the local seed dataset.",
    ingredients.length > 0 ? `Key ingredients: ${ingredients.join(", ")}.` : "",
  ].filter(Boolean).join("\n");

  const translationLines = [
    `${title}`,
    body || "This lesson is shown from the checked-in culture seed dataset.",
    ingredients.length > 0 ? `Ingredients: ${ingredients.join(", ")}.` : "",
    `Add GEMINI_API_KEY to translate/adapt this lesson fully into ${heritage}.`,
  ].filter(Boolean).join("\n");

  const vocabSource = (ingredients.length > 0 ? ingredients : themes.length > 0 ? themes : title.split(/\s+/))
    .filter((item) => item && item.length > 2)
    .slice(0, 5);

  const vocab = vocabSource.map((item) => ({ heritage: item, meaning: item }));

  const quiz = [
    {
      question: `What is this ${category} lesson about?`,
      options: [title, "A banking document", "A bus schedule"],
      answer: 0,
    },
    {
      question: "Where did this lesson come from?",
      options: ["A checked-in culture seed dataset", "A random web page", "A weather report"],
      answer: 0,
    },
    {
      question: `What should be added for full ${heritage} adaptation?`,
      options: ["GEMINI_API_KEY", "A new map marker", "A PDF password"],
      answer: 0,
    },
  ];

  return {
    title,
    heritage: heritageLines,
    translation: translationLines,
    vocab,
    quiz,
  };
}

function normalizeCategory(value: unknown): CategoryId | null {
  if (value === "recipe" || value === "tale" || value === "history" || value === "proverb") {
    return value;
  }
  return null;
}

function findCulture(heritage: string): CultureSeed | undefined {
  const key = normalizeName(heritage);
  const cultureId = HERITAGE_TO_CULTURE_ID[key];
  if (cultureId) return cultureSeed.cultures.find((culture) => culture.id === cultureId);

  return cultureSeed.cultures.find((culture) => {
    const english = normalizeName(culture.language.english);
    const autonym = normalizeName(culture.language.autonym || "");
    return english.includes(key) || key.includes(english) || Boolean(autonym && key.includes(autonym));
  });
}

function normalizeName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function chooseSourceCard(
  culture: CultureSeed,
  category: CategoryId,
  seed: string
): SeedEntry | undefined {
  const entries = entriesForCategory(culture, category);
  if (entries.length === 0) return undefined;

  const seedWords = normalizeName(seed)
    .split(" ")
    .filter((word) => word.length > 2);

  if (seedWords.length > 0) {
    const scored = entries
      .map((entry) => ({
        entry,
        score: seedWords.reduce((total, word) => {
          const haystack = normalizeName(JSON.stringify(entry));
          return total + (haystack.includes(word) ? 1 : 0);
        }, 0),
      }))
      .sort((a, b) => b.score - a.score);

    if (scored[0]?.score > 0) return scored[0].entry;
  }

  return entries[hash(`${culture.id}:${category}:${seed}`) % entries.length];
}

function entriesForCategory(culture: CultureSeed, category: CategoryId): SeedEntry[] {
  if (category === "recipe") return culture.recipes;
  if (category === "tale") return culture.myths_tales;
  if (category === "history") return culture.histories;
  return culture.songs_proverbs;
}

function hash(value: string) {
  let result = 0;
  for (let i = 0; i < value.length; i += 1) {
    result = (result * 31 + value.charCodeAt(i)) >>> 0;
  }
  return result;
}

function buildRecipeGame(
  source: SeedRecipe,
  culture: CultureSeed,
  draft: RecipeDraft | null,
  ingredientTranslationMap: Map<string, string>
): HeritageContent["recipeGame"] {
  const ingredients = source.ingredients.slice(0, 4).map((meaning, index) => ({
    heritage: ingredientTranslationMap.get(normalizeIngredient(meaning)) || meaning,
    meaning,
    emoji: emojiForIngredient(meaning),
  }));

  const decoyMeanings = decoyMeaningsForRecipe(source, culture);

  const decoys: RecipeIngredient[] = decoyMeanings.map((meaning, index) => ({
    heritage: ingredientTranslationMap.get(normalizeIngredient(meaning)) || meaning,
    meaning,
    emoji: emojiForIngredient(meaning),
  }));

  return {
    dish: source.name,
    completeEmoji: safeFoodEmoji(draft?.completeEmoji) || emojiForDish(source),
    ingredients,
    decoys,
  };
}

function decoyMeaningsForRecipe(source: SeedRecipe, culture: CultureSeed) {
  const sourceIngredientSet = new Set(source.ingredients.map(normalizeIngredient));
  const decoys = culture.recipes
    .flatMap((recipe) => recipe.ingredients)
    .filter((ingredient, index, all) => {
      const normalized = normalizeIngredient(ingredient);
      return (
        !sourceIngredientSet.has(normalized) &&
        all.findIndex((item) => normalizeIngredient(item) === normalized) === index
      );
    })
    .slice(0, 3);

  if (decoys.length >= 3) return decoys;
  return [...decoys, "apple", "fish", "salt"].slice(0, 3);
}

function normalizeIngredient(value: string) {
  return normalizeName(value);
}

function safeFoodEmoji(value: unknown) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 4 ? trimmed : "";
}

function emojiForDish(source: SeedRecipe) {
  const lower = `${source.name} ${source.kind}`.toLowerCase();
  if (lower.includes("drink") || lower.includes("atol") || lower.includes("tea")) return "☕";
  if (lower.includes("dumpling") || lower.includes("tamal")) return "🫔";
  if (lower.includes("bread")) return "🍞";
  return "🍲";
}

function emojiForIngredient(meaning: string) {
  const lower = meaning.toLowerCase();
  if (lower.includes("potato")) return "🥔";
  if (lower.includes("carrot")) return "🥕";
  if (lower.includes("onion")) return "🧅";
  if (lower.includes("meat") || lower.includes("beef") || lower.includes("lamb") || lower.includes("chicken") || lower.includes("turkey")) return "🥩";
  if (lower.includes("corn") || lower.includes("maize")) return "🌽";
  if (lower.includes("bean")) return "🫘";
  if (lower.includes("tomato") || lower.includes("tomatillo")) return "🍅";
  if (lower.includes("rice")) return "🍚";
  if (lower.includes("water") || lower.includes("milk")) return "💧";
  if (lower.includes("seed")) return "🌰";
  if (lower.includes("chili") || lower.includes("chile")) return "🌶️";
  if (lower.includes("leaf") || lower.includes("herb") || lower.includes("cilantro")) return "🌿";
  return "🥣";
}
