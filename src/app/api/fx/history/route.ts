import { NextRequest, NextResponse } from "next/server";
import { getHistoricalReferenceRates } from "@/lib/fx/frankfurterService";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const base = searchParams.get("base")?.trim().toUpperCase() ?? "";
  const quote = searchParams.get("quote")?.trim().toUpperCase() ?? "";
  const daysRaw = Number(searchParams.get("days") ?? "30");
  const provider = searchParams.get("provider")?.trim() || undefined;
  const forceRefresh = searchParams.get("refresh") === "1";

  if (!base || !quote) {
    return NextResponse.json(
      {
        error:
          "Thiếu tham số bắt buộc base và quote (VD: ?base=USD&quote=VND&days=30).",
      },
      { status: 400 }
    );
  }

  const days = Number.isFinite(daysRaw) ? daysRaw : 30;

  try {
    const data = await getHistoricalReferenceRates(base, quote, days, {
      forceRefresh,
      provider,
    });

    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Không thể tải dữ liệu lịch sử tỷ giá từ Frankfurter API v2.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
