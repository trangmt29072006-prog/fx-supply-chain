import { NextRequest, NextResponse } from "next/server";
import { getVcbCommercialRates } from "@/lib/fx/vcbService";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const forceRefresh = request.nextUrl.searchParams.get("refresh") === "1";
    const data = await getVcbCommercialRates({ forceRefresh });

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
        : "Không thể kết nối tới bảng tỷ giá công khai của Vietcombank.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
