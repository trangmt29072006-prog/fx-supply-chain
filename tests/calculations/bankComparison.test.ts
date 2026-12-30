import { describe, expect, it } from "vitest";
import {
  buildBankComparison,
  formatSavingsVndVi,
  validateCustomBankQuote,
} from "@/lib/calculations/bankComparison";
import type { VcbRateItem } from "@/lib/fx/vcbService";

const MOCK_VCB_USD: VcbRateItem = {
  code: "USD",
  nameVi: "Đô la Mỹ",
  buyCash: 25750,
  buyTransfer: 25780,
  sell: 26160,
  spreadVnd: 380,
  spreadPercent: 1.47,
  spreadLevel: "low",
};

describe("So sánh tỷ giá giữa các ngân hàng thương mại (bankComparison)", () => {
  it("gắn nhãn Live cho Vietcombank và Mẫu DEMO cho 3 ngân hàng còn lại, xếp hạng đúng Bán tốt nhất & Mua tốt nhất", () => {
    const result = buildBankComparison({
      currency: "USD",
      tradeAmount: 100000,
      vcbRate: MOCK_VCB_USD,
      isVcbLive: true,
    });

    expect(result.rows).toHaveLength(4);
    expect(result.hasLiveVcb).toBe(true);
    expect(result.customCount).toBe(0);

    const vcb = result.rows.find((r) => r.id === "vcb");
    const bidv = result.rows.find((r) => r.id === "bidv");
    const vietin = result.rows.find((r) => r.id === "vietinbank");
    const tcb = result.rows.find((r) => r.id === "techcombank");

    expect(vcb?.source).toBe("live");
    expect(vcb?.buyTransfer).toBe(25780);
    expect(vcb?.sell).toBe(26160);
    expect(bidv?.source).toBe("demo");
    expect(vietin?.source).toBe("demo");
    expect(tcb?.source).toBe("demo");

    // Techcombank có sellOffsetRatio thấp nhất (-0.14%) -> Bán tốt nhất (Nhập khẩu)
    expect(result.bestSellBank?.id).toBe("techcombank");
    expect(tcb?.isBestSell).toBe(true);

    // VietinBank có buyOffsetRatio cao nhất (+0.10%) -> Mua tốt nhất (Xuất khẩu)
    expect(result.bestBuyBank?.id).toBe("vietinbank");
    expect(vietin?.isBestBuy).toBe(true);

    // Tiết kiệm VND cho 100.000 USD phải đúng bằng (worstSell - bestSell) * 100.000
    const expectedSavings = Math.round(
      (result.worstSellBank!.sell! - result.bestSellBank!.sell!) * 100000
    );
    expect(result.importSavingsVnd).toBe(expectedSavings);
    expect(result.importSavingsVnd).toBeGreaterThan(0);
  });

  it("cập nhật nguồn thành 'custom' (Tự nhập) và tính lại xếp hạng + tiết kiệm khi người dùng nhập báo giá thực tế", () => {
    const result = buildBankComparison({
      currency: "USD",
      tradeAmount: 100000,
      vcbRate: MOCK_VCB_USD,
      isVcbLive: true,
      customQuotes: {
        bidv: { buyTransfer: 25900, sell: 26050 },
      },
    });

    const bidv = result.rows.find((r) => r.id === "bidv");
    expect(bidv?.source).toBe("custom");
    expect(bidv?.isBestSell).toBe(true);
    expect(bidv?.isBestBuy).toBe(true);
    expect(result.customCount).toBe(1);
    expect(result.bestSellBank?.id).toBe("bidv");
    expect(result.bestBuyBank?.id).toBe("bidv");
    expect(bidv?.spreadVnd).toBe(150);
  });

  it("báo lỗi hợp lệ khi người dùng nhập tỷ giá bán nhỏ hơn tỷ giá mua chuyển khoản", () => {
    const invalid = validateCustomBankQuote(26100, 26000);
    expect(invalid.valid).toBe(false);
    if (!invalid.valid) {
      expect(invalid.error).toContain("lớn hơn hoặc bằng");
    }

    const zero = validateCustomBankQuote(0, 26000);
    expect(zero.valid).toBe(false);

    const valid = validateCustomBankQuote(25800, 26100);
    expect(valid.valid).toBe(true);
  });

  it("định dạng số tiền tiết kiệm VND tự nhiên theo chuẩn tiếng Việt", () => {
    expect(formatSavingsVndVi(5300000)).toBe("5,3 triệu ₫");
    expect(formatSavingsVndVi(850000)).toBe("850.000 ₫");
    expect(formatSavingsVndVi(1250000000)).toBe("1,25 tỷ ₫");
  });
});
