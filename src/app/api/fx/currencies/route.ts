import { NextRequest, NextResponse } from "next/server";
import { getSupportedCurrencies } from "@/lib/fx/frankfurterService";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const forceRefresh = request.nextUrl.searchParams.get("refresh") === "1";
    const data = await getSupportedCurrencies({ forceRefresh });

    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Không thể truy vấn danh sách tiền tệ từ Frankfurter API v2.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
