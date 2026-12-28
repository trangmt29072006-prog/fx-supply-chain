"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  Calculator,
  Calendar,
  Database,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Select } from "@/components/ui/Form";
import { ErrorState } from "@/components/ui/States";
import {
  convertCurrency,
  formatCurrencyAmount,
  formatExchangeRate,
  type RateRecord,
} from "@/lib/calculations";
import { formatObservationDateVi } from "@/lib/fx/client";
import type { ReferenceRateQuote } from "@/lib/fx/types";

const CONVERTER_CURRENCIES = [
  { code: "USD", label: "USD — Đô la Mỹ" },
  { code: "VND", label: "VND — Đồng Việt Nam" },
  { code: "EUR", label: "EUR — Đồng Euro" },
  { code: "CNY", label: "CNY — Nhân dân tệ" },
  { code: "JPY", label: "JPY — Yên Nhật" },
  { code: "KRW", label: "KRW — Won Hàn Quốc" },
] as const;

interface CurrencyConverterCardProps {
  quotes: ReferenceRateQuote[];
  sourceName: string;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

const METHOD_BADGES = {
  direct: { label: "Tỷ giá trực tiếp", variant: "teal" as const },
  inverse: { label: "Quy đổi ngược (1 ÷ tỷ giá)", variant: "navy" as const },
  cross: { label: "Tỷ giá chéo (Cross-rate)", variant: "warning" as const },
  identity: { label: "Cùng đồng tiền (1:1)", variant: "neutral" as const },
};

export function CurrencyConverterCard({
  quotes,
  sourceName,
  loading,
  error,
  onRefresh,
}: CurrencyConverterCardProps) {
  const [amountInput, setAmountInput] = React.useState("10000");
  const [fromCurrency, setFromCurrency] = React.useState("USD");
  const [toCurrency, setToCurrency] = React.useState("VND");

  const availableRates: RateRecord[] = React.useMemo(() => {
    return quotes
      .filter((q) => q.status === "available" && q.rate !== null)
      .map((q) => ({
        base: q.base,
        quote: q.quote,
        rate: q.rate as number,
        observationDate: q.observationDate,
        source: sourceName,
      }));
  }, [quotes, sourceName]);

  const parsedAmount = React.useMemo(() => {
    const cleaned = amountInput.trim().replace(",", ".");
    if (cleaned === "") return Number.NaN;
    return Number(cleaned);
  }, [amountInput]);

  const conversion = React.useMemo(() => {
    return convertCurrency({
      amount: parsedAmount,
      fromCurrency,
      toCurrency,
      availableRates,
      preferredPivots: ["VND", "USD", "EUR"],
    });
  }, [parsedAmount, fromCurrency, toCurrency, availableRates]);

  const handleReverse = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  };

  const amountValidationError =
    !conversion.ok && conversion.code === "INVALID_INPUT"
      ? conversion.errors.find((e) => e.field === "amount")?.message
      : undefined;

  return (
    <Card>
      <CardHeader>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Calculator className="h-4 w-4 text-teal-600" />
            <CardTitle>Công cụ quy đổi ngoại tệ tham chiếu</CardTitle>
            <Badge variant="teal" dot>
              Frankfurter API v2
            </Badge>
          </div>
          <CardDescription className="mt-1">
            Quy đổi trực tiếp, đảo chiều cặp tiền hoặc tính tỷ giá chéo khi đủ các cặp tỷ giá thành phần. Hiển thị đầy đủ nguồn, ngày quan sát và công thức.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {loading && availableRates.length === 0 ? (
          <div className="h-32 rounded-xl border border-slate-100 bg-slate-50/70 animate-pulse flex items-center justify-center text-xs text-slate-400">
            Đang tải tỷ giá tham chiếu từ Frankfurter API v2 để kích hoạt bộ quy đổi...
          </div>
        ) : error && availableRates.length === 0 ? (
          <ErrorState
            title="Không thể tải tỷ giá cho công cụ quy đổi"
            description={error}
            onRetry={onRefresh}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Cột trái: Ô nhập số tiền & chọn cặp ngoại tệ */}
            <div className="lg:col-span-6 space-y-4">
              <FormField
                label="Số tiền cần quy đổi"
                htmlFor="converter-amount"
                required
                error={amountValidationError}
                helperText="Không chấp nhận số âm. Dùng dấu chấm (.) hoặc dấu phẩy (,) cho số thập phân."
              >
                <Input
                  id="converter-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="VD: 10000"
                  className="font-mono tabular-nums"
                />
              </FormField>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-11 items-end">
                <FormField
                  label="Từ đồng tiền (Gốc)"
                  htmlFor="converter-from"
                  className="sm:col-span-5"
                >
                  <Select
                    id="converter-from"
                    value={fromCurrency}
                    onChange={(e) => setFromCurrency(e.target.value)}
                  >
                    {CONVERTER_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <div className="sm:col-span-1 flex justify-center pb-0.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleReverse}
                    title="Đảo chiều cặp tiền tệ"
                    aria-label="Đảo chiều cặp tiền tệ"
                    className="h-10 w-full sm:w-10 px-0"
                  >
                    <ArrowLeftRight className="h-4 w-4 text-slate-700 dark:text-slate-200" />
                  </Button>
                </div>

                <FormField
                  label="Sang đồng tiền (Đích)"
                  htmlFor="converter-to"
                  className="sm:col-span-5"
                >
                  <Select
                    id="converter-to"
                    value={toCurrency}
                    onChange={(e) => setToCurrency(e.target.value)}
                  >
                    {CONVERTER_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-medium text-slate-500 mr-1">
                  Cặp phổ biến:
                </span>
                {[
                  ["USD", "VND"],
                  ["VND", "USD"],
                  ["EUR", "KRW"],
                  ["CNY", "JPY"],
                ].map(([f, t]) => (
                  <Button
                    key={`${f}-${t}`}
                    size="sm"
                    variant={
                      fromCurrency === f && toCurrency === t
                        ? "primary"
                        : "secondary"
                    }
                    onClick={() => {
                      setFromCurrency(f);
                      setToCurrency(t);
                    }}
                  >
                    {f} → {t}
                  </Button>
                ))}
              </div>
            </div>

            {/* Cột phải: Kết quả quy đổi + Nguồn + Ngày quan sát + Công thức */}
            <div className="lg:col-span-6">
              {conversion.ok ? (
                <div className="h-full rounded-2xl border border-[#E2E8F0] bg-slate-50/70 p-5 flex flex-col justify-between space-y-4 dark:border-slate-800 dark:bg-slate-800/40">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Kết quả quy đổi tham chiếu
                      </span>
                      <Badge variant={METHOD_BADGES[conversion.method].variant}>
                        {METHOD_BADGES[conversion.method].label}
                        {conversion.pivotCurrency
                          ? ` qua ${conversion.pivotCurrency}`
                          : ""}
                      </Badge>
                    </div>

                    <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums break-words">
                      {formatCurrencyAmount(
                        conversion.convertedAmount,
                        conversion.toCurrency
                      )}
                    </div>

                    <div className="mt-1 font-mono text-xs text-[#0D9488] dark:text-teal-400 tabular-nums">
                      1 {conversion.fromCurrency} ={" "}
                      {formatExchangeRate(
                        conversion.effectiveRate,
                        conversion.toCurrency
                      )}{" "}
                      {conversion.toCurrency}
                    </div>
                  </div>

                  {/* Chi tiết công thức tính */}
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-2 text-xs dark:border-slate-700 dark:bg-slate-900">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Công thức & Diễn giải từng bước
                    </div>
                    <div className="rounded-lg bg-[#EFF6FF] px-3 py-2 font-mono text-[11px] text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-300 break-words">
                      {conversion.formula}
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                      {conversion.steps.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Nguồn và ngày quan sát */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] dark:border-slate-700 pt-3 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Database className="h-3.5 w-3.5 text-[#0D9488]" />
                      <span>{conversion.source}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        Ngày quan sát:{" "}
                        <strong className="font-mono text-slate-700 dark:text-slate-200">
                          {formatObservationDateVi(conversion.observationDate)}
                        </strong>
                      </span>
                    </span>
                  </div>
                </div>
              ) : (
                <div className="h-full rounded-2xl border border-amber-200 bg-amber-50/60 p-5 flex items-start gap-3 dark:border-amber-800/70 dark:bg-amber-950/40">
                  <AlertCircle className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400 mt-0.5" />
                  <div className="space-y-1.5 text-xs">
                    <div className="font-semibold text-amber-950 dark:text-amber-200">
                      {conversion.code === "INVALID_INPUT"
                        ? "Dữ liệu đầu vào chưa hợp lệ"
                        : "Không đủ tỷ giá để quy đổi"}
                    </div>
                    <p className="text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                      {conversion.message}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
