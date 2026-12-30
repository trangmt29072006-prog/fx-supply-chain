import { describe, expect, it } from "vitest";
import {
  buildLiveBankComparison,
  formatSavingsVndVi,
  validateCustomBankQuote,
} from "@/lib/calculations/bankComparison";
import {
  parseSacombankPayload,
  parseTechcombankPayload,
  parseVietinBankHtml,
  type CommercialBankData,
} from "@/lib/fx/banksService";

function makeBank(
  id: CommercialBankData["id"],
  name: string,
  shortCode: string,
  usdBuy: number | null,
  usdSell: number | null,
  status: "live" | "unavailable" = "live"
): CommercialBankData {
  const spreadVnd =
    usdBuy !== null && usdSell !== null ? usdSell - usdBuy : null;
  const spreadPercent =
    usdBuy !== null && spreadVnd !== null
      ? Math.round((spreadVnd / usdBuy) * 10000) / 100
      : null;

  const empty = (code: "EUR" | "CNY" | "JPY" | "KRW", nameVi: string) => ({
    code,
    nameVi,
    buyCash: null,
    buyTransfer: null,
    sell: null,
    spreadVnd: null,
    spreadPercent: null,
    spreadLevel: "unknown" as const,
  });

  return {
    id,
    name,
    shortCode,
    status,
    source: name,
    updatedAtDisplayVi: status === "live" ? "30/12/2026 · 15:25" : "Chưa kết nối",
    error: status === "unavailable" ? "Chưa kết nối được nguồn live" : undefined,
    rates: {
      USD: {
        code: "USD",
        nameVi: "Đô la Mỹ",
        buyCash: usdBuy,
        buyTransfer: usdBuy,
        sell: usdSell,
        spreadVnd,
        spreadPercent,
        spreadLevel:
          spreadPercent === null
            ? "unknown"
            : spreadPercent <= 2
              ? "low"
              : spreadPercent <= 5
                ? "medium"
                : "high",
      },
      EUR: empty("EUR", "Đồng Euro"),
      CNY: empty("CNY", "Nhân dân tệ"),
      JPY: empty("JPY", "Yên Nhật"),
      KRW: empty("KRW", "Won Hàn Quốc"),
    },
  };
}

describe("So sánh tỷ giá ngân hàng 100% LIVE (bankComparison & parsers)", () => {
  it("xếp hạng chính xác Bán rẻ nhất, Mua cao nhất và tiền tiết kiệm từ 4 ngân hàng Live thật", () => {
    const banks: CommercialBankData[] = [
      makeBank("vcb", "Vietcombank", "VCB", 25780, 26160),
      makeBank("vietinbank", "VietinBank", "CTG", 25784, 26164),
      makeBank("techcombank", "Techcombank", "TCB", 25780, 26155),
      makeBank("sacombank", "Sacombank", "STB", 25790, 26160),
    ];

    const result = buildLiveBankComparison({
      currency: "USD",
      tradeAmount: 100000,
      banks,
    });

    expect(result.validBankCount).toBe(4);
    expect(result.liveBankCount).toBe(4);
    expect(result.bestSellBank?.id).toBe("techcombank");
    expect(result.worstSellBank?.id).toBe("vietinbank");
    expect(result.bestBuyBank?.id).toBe("sacombank");
    expect(result.sellDiffPerUnit).toBe(9);
    expect(result.importSavingsVnd).toBe(900000);
    expect(formatSavingsVndVi(result.importSavingsVnd)).toBe("900.000 ₫");
  });

  it("KHÔNG tự bịa số liệu khi ngân hàng mất kết nối và cho phép người dùng tự nhập báo giá", () => {
    const banks: CommercialBankData[] = [
      makeBank("vcb", "Vietcombank", "VCB", 25780, 26160, "live"),
      makeBank("sacombank", "Sacombank", "STB", null, null, "unavailable"),
    ];

    const single = buildLiveBankComparison({
      currency: "USD",
      tradeAmount: 100000,
      banks,
    });

    expect(single.validBankCount).toBe(1);
    expect(single.rows[1].source).toBe("unavailable");
    expect(single.rows[1].sell).toBeNull();
    expect(single.singleBankTotalVnd).toBe(2616000000);

    const withCustom = buildLiveBankComparison({
      currency: "USD",
      tradeAmount: 100000,
      banks,
      customQuotes: {
        sacombank: { buyTransfer: 25810, sell: 26120 },
      },
    });

    expect(withCustom.validBankCount).toBe(2);
    expect(withCustom.rows[1].source).toBe("custom");
    expect(withCustom.bestSellBank?.id).toBe("sacombank");
    expect(withCustom.importSavingsVnd).toBe(4000000);
  });

  it("báo lỗi hợp lệ khi tỷ giá bán nhỏ hơn tỷ giá mua chuyển khoản", () => {
    const bad = validateCustomBankQuote(26200, 26000);
    expect(bad.valid).toBe(false);
    expect(validateCustomBankQuote(25780, 26140).valid).toBe(true);
  });

  it("parse chính xác payload JSON thật từ Sacombank, Techcombank và HTML SSR của VietinBank", () => {
    const sacom = parseSacombankPayload({
      statusCode: 200,
      data: [
        {
          currencyCode: "USD",
          bidInCash: 25790,
          bidInTransfer: 25790,
          offerInTransfer: 26160,
          createdDate: "12/30/2026 14:12:27 PM",
        },
        {
          currencyCode: "EUR",
          bidInCash: 27000,
          bidInTransfer: 27173,
          offerInTransfer: 28148,
          createdDate: "12/30/2026 14:12:27 PM",
        },
      ],
    });
    expect(sacom.status).toBe("live");
    expect(sacom.updatedAtDisplayVi).toBe("30/12/2026 · 14:12");
    expect(sacom.rates.USD.buyTransfer).toBe(25790);
    expect(sacom.rates.USD.sell).toBe(26160);
    expect(sacom.rates.EUR.sell).toBe(28148);

    const tcb = parseTechcombankPayload({
      exchangeRate: {
        data: [
          { sourceCurrency: "USD", label: "USD (1,2)" },
          {
            sourceCurrency: "USD",
            label: "USD (50,100)",
            bidRateCK: "25780",
            askRate: "26155",
            inputDate: "2026-12-30T14:42:24.620Z",
          },
          {
            sourceCurrency: "JPY",
            label: "JPY",
            bidRateCK: "156.72",
            askRate: "163.94",
          },
        ],
      },
    });
    expect(tcb.status).toBe("live");
    expect(tcb.rates.USD.buyTransfer).toBe(25780);
    expect(tcb.rates.USD.sell).toBe(26155);
    expect(tcb.rates.JPY.sell).toBe(163.94);

    const vtb = parseVietinBankHtml(
      `...{\\"currency_code\\":\\"USD\\",\\"apply_date\\":\\"2026-12-30T15:15:00\\",\\"cash_rate_big\\":25719,\\"transfer_rate\\":25784,\\"sell_rate\\":26164}...`
    );
    expect(vtb.status).toBe("live");
    expect(vtb.rates.USD.buyTransfer).toBe(25784);
    expect(vtb.rates.USD.sell).toBe(26164);
  });
});
