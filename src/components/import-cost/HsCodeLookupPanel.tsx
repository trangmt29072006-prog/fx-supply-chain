"use client";

import * as React from "react";
import { Check, FileSearch, Search, Tag } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Form";
import {
  getRateForRegime,
  HS_CODE_CATALOG,
  TARIFF_REGIME_LABELS,
  type HsCodeReferenceItem,
  type TariffRegime,
} from "@/lib/calculations/hsCodes";
import { cn } from "@/lib/utils";

interface HsCodeLookupPanelProps {
  onApplyTariff: (payload: {
    hsCode: string;
    productName: string;
    tariffPercent: number;
    regimeLabel: string;
  }) => void;
}

const CATEGORIES = [
  "Tất cả",
  "Điện tử & Linh kiện",
  "Máy móc & Thiết bị",
  "Nhựa & Hóa chất",
  "Kim loại & Thép",
  "Dệt may & Da giày",
  "Nông sản & Thực phẩm",
] as const;

export function HsCodeLookupPanel({ onApplyTariff }: HsCodeLookupPanelProps) {
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<string>("Tất cả");
  const [regime, setRegime] = React.useState<TariffRegime>("mfn");
  const [appliedKey, setAppliedKey] = React.useState<string | null>(null);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return HS_CODE_CATALOG.filter((item) => {
      if (category !== "Tất cả" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const handleApply = (item: HsCodeReferenceItem) => {
    const rate = getRateForRegime(item, regime);
    onApplyTariff({
      hsCode: item.code,
      productName: `${item.name} (HS ${item.code})`,
      tariffPercent: rate,
      regimeLabel: TARIFF_REGIME_LABELS[regime].short,
    });
    setAppliedKey(`${item.code}-${regime}`);
  };

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(11,25,44,0.04)]">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <FileSearch className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-semibold text-navy-900">
              Tra cứu nhanh mã HS & Thuế suất nhập khẩu
            </h2>
            <Badge variant="navy">Biểu thuế tham khảo</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Chọn mặt hàng và hiệp định C/O để điền nhanh tỷ lệ % thuế nhập khẩu
            vào bảng tính bên dưới.
          </p>
        </div>

        {/* Bộ chọn biểu thuế MFN / FTA */}
        <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
          {(Object.keys(TARIFF_REGIME_LABELS) as TariffRegime[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setRegime(key)}
              className={cn(
                "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                regime === key
                  ? "bg-navy-900 text-white shadow-2xs"
                  : "text-slate-600 hover:text-navy-900"
              )}
            >
              {TARIFF_REGIME_LABELS[key].short}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập mã HS (VD: 8542, 3901, 7210) hoặc tên hàng..."
              className="h-9 pl-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  category === cat
                    ? "border-teal-600 bg-teal-50 text-teal-800"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200/80 divide-y divide-slate-100">
          {filtered.map((item) => {
            const activeRate = getRateForRegime(item, regime);
            const isApplied = appliedKey === `${item.code}-${regime}`;
            return (
              <div
                key={item.code}
                className="flex flex-col gap-2.5 bg-white px-4 py-3 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-navy-900">
                      <Tag className="h-3 w-3 text-slate-500" />
                      {item.code}
                    </span>
                    <span className="text-xs font-semibold text-navy-900">
                      {item.name}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">{item.note}</p>
                </div>

                <div className="flex shrink-0 items-center gap-3 self-end sm:self-center">
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold text-navy-900 tabular-nums">
                      {activeRate}%
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      MFN {item.mfnRate}% · VAT {item.vatRate}%
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={isApplied ? "teal" : "secondary"}
                    leftIcon={
                      isApplied ? <Check className="h-3.5 w-3.5" /> : undefined
                    }
                    onClick={() => handleApply(item)}
                  >
                    {isApplied ? "Đã áp dụng" : "Áp dụng"}
                  </Button>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="px-4 py-6 text-center text-xs text-slate-500">
              Không tìm thấy mã HS khớp với từ khóa &ldquo;{query}&rdquo;. Bạn vẫn
              có thể tự nhập % hoặc số tiền thuế trực tiếp ở ô bên dưới.
            </div>
          )}
        </div>

        <p className="text-[11px] text-slate-500">
          * Số liệu thuế suất trên dùng để ước tính ngân sách nhanh. Khi khai báo
          hải quan chính thức, vui lòng đối chiếu mã HS 8 số trong Biểu thuế XNK
          hiện hành và điều kiện C/O tương ứng.
        </p>
      </div>
    </div>
  );
}
