import { describe, expect, it } from "vitest";
import { parseVcbXml } from "@/lib/fx/vcbService";

const SAMPLE_VCB_XML = `
<!--For reference only. Only one request every 5 minutes!-->
<ExrateList>
  <DateTime>12/28/2026 9:46:02 PM</DateTime>
  <Exrate CurrencyCode="USD" CurrencyName="US DOLLAR" Buy="25,820.00" Transfer="25,850.00" Sell="26,100.00" />
  <Exrate CurrencyCode="EUR" CurrencyName="EURO" Buy="27,030.95" Transfer="27,303.99" Sell="28,456.58" />
  <Exrate CurrencyCode="CNY" CurrencyName="YUAN RENMINBI" Buy="3,787.29" Transfer="3,825.55" Sell="3,948.14" />
  <Exrate CurrencyCode="JPY" CurrencyName="YEN" Buy="153.51" Transfer="155.06" Sell="164.08" />
  <Exrate CurrencyCode="KRW" CurrencyName="KOREAN WON" Buy="16.75" Transfer="18.61" Sell="20.19" />
</ExrateList>
`;

describe("parseVcbXml", () => {
  it("parses core trade currencies and computes spread accurately", () => {
    const parsed = parseVcbXml(SAMPLE_VCB_XML);
    expect(parsed.updatedAtVcb).toBe("12/28/2026 9:46:02 PM");
    expect(parsed.rates).toHaveLength(5);

    const usd = parsed.rates.find((r) => r.code === "USD");
    expect(usd?.buyTransfer).toBe(25850);
    expect(usd?.sell).toBe(26100);
    expect(usd?.spreadVnd).toBe(250);
    expect(usd?.spreadPercent).toBe(0.97);
    expect(usd?.spreadLevel).toBe("low");

    const krw = parsed.rates.find((r) => r.code === "KRW");
    expect(krw?.buyTransfer).toBe(18.61);
    expect(krw?.sell).toBe(20.19);
    expect(krw?.spreadLevel).toBe("high");
  });
});
