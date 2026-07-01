import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

function getOcrApiUrl() {
  return (
    process.env.OCR_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_OCR_API_URL ||
    "http://127.0.0.1:8000"
  ).replace(/\/$/, "");
}

export async function POST(req: NextRequest) {
  try {
    const incoming = await req.formData();
    const backend = `${getOcrApiUrl()}/analyze-document`;

    const res = await fetch(backend, {
      method: "POST",
      body: incoming,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            data.detail ||
            data.error ||
            "The document service could not analyze this file.",
        },
        { status: res.status }
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error.";
    return NextResponse.json(
      {
        error:
          "The document service is not running yet. Start the full app with Docker, or run the Python OCR API on port 8000.",
        details: message,
      },
      { status: 503 }
    );
  }
}
