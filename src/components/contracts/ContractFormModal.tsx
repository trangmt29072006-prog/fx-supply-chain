"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Select, Textarea } from "@/components/ui/Form";
import {
  CONTRACT_CURRENCIES,
  CONTRACT_STATUS_LABELS,
  CONTRACT_STATUSES,
  TRADE_TYPE_LABELS,
  validateContractInput,
  type Contract,
  type ContractCurrency,
  type ContractInput,
  type ContractStatus,
  type ContractTradeType,
} from "@/lib/contracts";
import type { ValidationFailure } from "@/lib/calculations/validation";

interface ContractFormModalProps {
  open: boolean;
  onClose: () => void;
  initialContract?: Contract | null;
  onSubmit: (input: ContractInput) => Promise<void>;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(baseIso: string, days: number): string {
  const date = new Date(`${baseIso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function ContractFormModal({
  open,
  onClose,
  initialContract = null,
  onSubmit,
}: ContractFormModalProps) {
  const isEdit = Boolean(initialContract);

  const [contractReference, setContractReference] = React.useState("");
  const [supplier, setSupplier] = React.useState("");
  const [tradeType, setTradeType] = React.useState<ContractTradeType>("import");
  const [currency, setCurrency] = React.useState<ContractCurrency>("USD");
  const [contractAmount, setContractAmount] = React.useState("");
  const [signingDate, setSigningDate] = React.useState("");
  const [paymentDueDate, setPaymentDueDate] = React.useState("");
  const [budgetExchangeRate, setBudgetExchangeRate] = React.useState("");
  const [actualPaymentRate, setActualPaymentRate] = React.useState("");
  const [status, setStatus] = React.useState<ContractStatus>("active");
  const [notes, setNotes] = React.useState("");

  const [fieldErrors, setFieldErrors] = React.useState<ValidationFailure[]>([]);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setFieldErrors([]);
    setSubmitError(null);

    if (initialContract) {
      setContractReference(initialContract.contractReference);
      setSupplier(initialContract.supplier);
      setTradeType(initialContract.tradeType);
      setCurrency(initialContract.currency);
      setContractAmount(String(initialContract.contractAmount));
      setSigningDate(initialContract.signingDate);
      setPaymentDueDate(initialContract.paymentDueDate);
      setBudgetExchangeRate(String(initialContract.budgetExchangeRate));
      setActualPaymentRate(
        initialContract.actualPaymentRate !== null
          ? String(initialContract.actualPaymentRate)
          : ""
      );
      setStatus(initialContract.status);
      setNotes(initialContract.notes ?? "");
    } else {
      const today = getTodayIso();
      setContractReference("");
      setSupplier("");
      setTradeType("import");
      setCurrency("USD");
      setContractAmount("");
      setSigningDate(today);
      setPaymentDueDate(addDaysIso(today, 30));
      setBudgetExchangeRate("26000");
      setActualPaymentRate("");
      setStatus("active");
      setNotes("");
    }
  }, [open, initialContract]);

  const errorFor = (field: string): string | undefined =>
    fieldErrors.find((e) => e.field === field)?.message;

  const parseNumber = (raw: string): number => {
    const cleaned = raw.trim().replace(",", ".");
    if (cleaned === "") return Number.NaN;
    return Number(cleaned);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const parsedActual =
      actualPaymentRate.trim() === "" ? null : parseNumber(actualPaymentRate);

    const candidate: ContractInput = {
      contractReference,
      supplier,
      tradeType,
      currency,
      contractAmount: parseNumber(contractAmount),
      signingDate,
      paymentDueDate,
      budgetExchangeRate: parseNumber(budgetExchangeRate),
      actualPaymentRate: parsedActual,
      status,
      notes,
    };

    const validation = validateContractInput(candidate);
    if (!validation.valid || !validation.normalized) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors([]);
    setSubmitting(true);
    try {
      await onSubmit(validation.normalized);
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Không thể lưu hợp đồng."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? "Chỉnh sửa hợp đồng" : "Thêm hợp đồng ngoại thương mới"}
      description={
        isEdit
          ? `Cập nhật thông tin hợp đồng ${initialContract?.contractReference}.`
          : "Điền đầy đủ thông số hợp đồng để theo dõi hạn thanh toán và chênh lệch tỷ giá."
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button
            type="submit"
            form="contract-crud-form"
            variant="primary"
            disabled={submitting}
          >
            {submitting
              ? "Đang lưu..."
              : isEdit
                ? "Lưu thay đổi"
                : "Tạo hợp đồng"}
          </Button>
        </>
      }
    >
      <form
        id="contract-crud-form"
        onSubmit={handleSave}
        className="space-y-4"
        noValidate
      >
        {submitError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Mã tham chiếu hợp đồng"
            htmlFor="cf-ref"
            required
            error={errorFor("contractReference")}
          >
            <Input
              id="cf-ref"
              value={contractReference}
              onChange={(e) => setContractReference(e.target.value)}
              placeholder="VD: HD-2027-035"
              className="font-mono"
            />
          </FormField>

          <FormField
            label="Loại hình giao dịch"
            htmlFor="cf-trade-type"
            required
            error={errorFor("tradeType")}
          >
            <Select
              id="cf-trade-type"
              value={tradeType}
              onChange={(e) =>
                setTradeType(e.target.value as ContractTradeType)
              }
            >
              <option value="import">{TRADE_TYPE_LABELS.import}</option>
              <option value="export">{TRADE_TYPE_LABELS.export}</option>
            </Select>
          </FormField>

          <FormField
            label="Nhà cung cấp / Đối tác thương mại"
            htmlFor="cf-supplier"
            required
            error={errorFor("supplier")}
            className="sm:col-span-2"
          >
            <Input
              id="cf-supplier"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="VD: Tokyo Precision Materials Co."
            />
          </FormField>

          <FormField
            label="Đồng tiền ngoại tệ"
            htmlFor="cf-currency"
            required
            error={errorFor("currency")}
          >
            <Select
              id="cf-currency"
              value={currency}
              onChange={(e) =>
                setCurrency(e.target.value as ContractCurrency)
              }
            >
              {CONTRACT_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            label={`Giá trị hợp đồng (${currency})`}
            htmlFor="cf-amount"
            required
            error={errorFor("contractAmount")}
          >
            <Input
              id="cf-amount"
              type="text"
              inputMode="decimal"
              value={contractAmount}
              onChange={(e) => setContractAmount(e.target.value)}
              placeholder="VD: 50000"
              className="font-mono tabular-nums"
            />
          </FormField>

          <FormField
            label="Ngày ký hợp đồng"
            htmlFor="cf-signing-date"
            required
            error={errorFor("signingDate")}
          >
            <Input
              id="cf-signing-date"
              type="date"
              value={signingDate}
              onChange={(e) => setSigningDate(e.target.value)}
              className="font-mono"
            />
          </FormField>

          <FormField
            label="Ngày đến hạn thanh toán"
            htmlFor="cf-due-date"
            required
            error={errorFor("paymentDueDate")}
          >
            <Input
              id="cf-due-date"
              type="date"
              value={paymentDueDate}
              onChange={(e) => setPaymentDueDate(e.target.value)}
              className="font-mono"
            />
          </FormField>

          <FormField
            label={`Tỷ giá ngân sách (VND / 1 ${currency})`}
            htmlFor="cf-budget-rate"
            required
            error={errorFor("budgetExchangeRate")}
          >
            <Input
              id="cf-budget-rate"
              type="text"
              inputMode="decimal"
              value={budgetExchangeRate}
              onChange={(e) => setBudgetExchangeRate(e.target.value)}
              placeholder="VD: 26000"
              className="font-mono tabular-nums"
            />
          </FormField>

          <FormField
            label={`Tỷ giá thanh toán thực tế (VND — tùy chọn)`}
            htmlFor="cf-actual-rate"
            error={errorFor("actualPaymentRate")}
            helperText="Để trống nếu hợp đồng chưa thanh toán."
          >
            <Input
              id="cf-actual-rate"
              type="text"
              inputMode="decimal"
              value={actualPaymentRate}
              onChange={(e) => setActualPaymentRate(e.target.value)}
              placeholder="VD: 26120"
              className="font-mono tabular-nums"
            />
          </FormField>

          <FormField
            label="Trạng thái hợp đồng"
            htmlFor="cf-status"
            required
            error={errorFor("status")}
            className="sm:col-span-2"
          >
            <Select
              id="cf-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ContractStatus)}
            >
              {CONTRACT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {CONTRACT_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            label="Ghi chú chứng từ / điều khoản thanh toán"
            htmlFor="cf-notes"
            className="sm:col-span-2"
          >
            <Textarea
              id="cf-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="VD: L/C 60 ngày, cảng Hải Phòng..."
            />
          </FormField>
        </div>
      </form>
    </Modal>
  );
}
