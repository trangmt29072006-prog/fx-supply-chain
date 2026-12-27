import * as React from "react";
import { AlertTriangle, Inbox, Info, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./Button";

/**
 * Biểu ngữ thông báo dữ liệu minh họa (DEMO) nổi bật, dùng đầu trang hoặc đầu khối dữ liệu.
 */
export function DemoBanner({
  title = "Dữ liệu minh họa (DEMO)",
  message = "Các số liệu, tỷ giá và hợp đồng dưới đây chỉ mang tính chất minh họa cho giai đoạn dựng nền tảng giao diện, không phải dữ liệu thị trường trực tiếp.",
  className,
}: {
  title?: string;
  message?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl border border-amber-200/90 bg-amber-50/75 px-4 py-3 text-amber-950",
        className
      )}
      role="status"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
      <div className="text-xs sm:text-sm leading-relaxed">
        <span className="font-semibold">{title}: </span>
        <span className="text-amber-900/90">{message}</span>
      </div>
    </div>
  );
}

/**
 * Trạng thái trống (Empty State) chuyên nghiệp khi không có bản ghi hoặc bộ lọc không khớp.
 */
export function EmptyState({
  icon,
  title = "Chưa có dữ liệu hiển thị",
  description = "Không tìm thấy bản ghi phù hợp với điều kiện lọc hiện tại. Hãy thử thay đổi từ khóa hoặc đặt lại bộ lọc.",
  action,
  className,
}: {
  icon?: React.ReactNode;
  title?: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-12 text-center",
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-slate-200 text-slate-400 shadow-2xs">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="mt-4 text-sm font-semibold text-navy-900">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/**
 * Trạng thái lỗi (Error State) dùng chung cho error.tsx và các khối dữ liệu.
 */
export function ErrorState({
  title = "Không thể tải dữ liệu",
  description = "Đã xảy ra sự cố tạm thời trong quá trình hiển thị nội dung. Vui lòng thử lại hoặc quay về trang tổng quan.",
  onRetry,
  retryLabel = "Thử tải lại",
  className,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/50 px-6 py-12 text-center",
        className
      )}
      role="alert"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-rose-200 text-rose-600 shadow-2xs">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-rose-950">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-rose-800/80">
        {description}
      </p>
      {onRetry && (
        <div className="mt-5">
          <Button
            variant="secondary"
            size="sm"
            onClick={onRetry}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Khung xương tải dữ liệu (Loading Skeleton) nhất quán cho thẻ, bảng và toàn trang.
 */
export function LoadingState({
  variant = "page",
  className,
}: {
  variant?: "page" | "table" | "cards";
  className?: string;
}) {
  if (variant === "cards") {
    return (
      <div
        className={cn(
          "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 animate-pulse",
          className
        )}
      >
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-28 rounded bg-slate-200" />
              <div className="h-9 w-9 rounded-xl bg-slate-100" />
            </div>
            <div className="h-7 w-36 rounded bg-slate-200" />
            <div className="h-3 w-full rounded bg-slate-100" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === "table") {
    return (
      <div
        className={cn(
          "rounded-2xl border border-slate-200 bg-white p-5 space-y-3 animate-pulse",
          className
        )}
      >
        <div className="h-4 w-48 rounded bg-slate-200" />
        <div className="space-y-2.5 pt-2">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-10 w-full rounded-lg bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-6 animate-pulse", className)}>
      <div className="space-y-2 border-b border-slate-200 pb-5">
        <div className="h-3 w-36 rounded bg-slate-200" />
        <div className="h-7 w-64 rounded bg-slate-200" />
        <div className="h-4 w-96 max-w-full rounded bg-slate-100" />
      </div>
      <LoadingState variant="cards" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-72 rounded-2xl border border-slate-200 bg-white p-5" />
        <div className="h-72 rounded-2xl border border-slate-200 bg-white p-5" />
      </div>
    </div>
  );
}
