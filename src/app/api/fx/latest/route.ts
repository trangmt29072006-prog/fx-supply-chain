import { NextRequest, NextResponse } from "next/server";
import { getLatestReferenceRatesBatch } from "@/lib/fx/frankfurterService";

export const dynamic = "force-dynamic";

const DEFAULT_PAIRS = [
  { base: "USD", quote: "VND" },
  { base: "EUR", quote: "VND" },
  { base: "CNY", quote: "VND" },
  { base: "JPY", quote: "VND" },
  { base: "KRW", quote: "VND" },
];

function parsePairsParam(raw: string | null): Array<{ base: string; quote: string }> | null {
  if (!raw || !raw.trim()) return DEFAULT_PAIRS;

  const segments = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);

  if (segments.length === 0) return DEFAULT_PAIRS;

  const parsed: Array<{ base: string; quote: string }> = [];
  for (const segment of segments) {
    const parts = segment.split("/");
    if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
      return null;
    }
    parsed.push({
      base: parts[0].trim().toUpperCase(),
      quote: parts[1].trim().toUpperCase(),
    });
  }

  return parsed;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const pairs = parsePairsParam(searchParams.get("pairs"));

  if (!pairs) {
    return NextResponse.json(
      {
        error:
          "Tham số pairs không hợp lệ. Vui lòng dùng định dạng VD: pairs=USD/VND,EUR/VND.",
      },
      { status: 400 }
    );
  }

  const provider = searchParams.get("provider")?.trim() || undefined;
  const forceRefresh = searchParams.get("refresh") === "1";

  try {
    const data = await getLatestReferenceRatesBatch(pairs, {
      forceRefresh,
      provider,
    });

    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Không thể tải tỷ giá tham chiếu mới nhất từ Frankfurter API v2.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
