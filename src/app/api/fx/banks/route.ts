import { NextRequest, NextResponse } from "next/server";
import { getCommercialBanksRates } from "@/lib/fx/banksService";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const refreshParam = request.nextUrl.searchParams.get("refresh");
    const forceRefresh = refreshParam === "1" || refreshParam === "true";

    const data = await getCommercialBanksRates(forceRefresh);

    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": forceRefresh
          ? "no-store"
          : "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Không thể kết nối nguồn tỷ giá ngân hàng thương mại.";
    return NextResponse.json(
      {
        error: message,
      },
      { status: 502 }
    );
  }
}
