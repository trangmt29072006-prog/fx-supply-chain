import { NextRequest, NextResponse } from "next/server";
import { getVietcombankRates } from "@/lib/fx/vcbService";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const forceRefresh = request.nextUrl.searchParams.get("refresh") === "1";

  try {
    const data = await getVietcombankRates({ forceRefresh });
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Không thể kết nối nguồn tỷ giá XML Vietcombank.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
