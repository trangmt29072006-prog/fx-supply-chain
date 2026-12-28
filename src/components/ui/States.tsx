import * as React from "react";
import { AlertTriangle, Inbox, Info, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./Button";

export function DemoBanner({
  title = "Dữ liệu minh họa (DEMO)",
  message = "Các số liệu, tỷ giá và hợp đồng dưới đây chỉ mang tính chất minh họa, không phải dữ liệu thị trường trực tiếp.",
  className,
}: {
  title?: string;
  message?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl border border-amber-200/90 bg-amber-50/75 px-4 py-3 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200",
        className
      )}
      role="status"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="text-xs sm:text-sm leading-relaxed">
        <span className="font-semibold">{title}: </span>
        <span className="opacity-90">{message}</span>
      </div>
    </div>
  );
}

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
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E2E8F0] bg-slate-50/60 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/50",
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-[#E2E8F0] text-slate-400 shadow-2xs dark:bg-slate-800 dark:border-slate-700">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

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
        "flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-[#FEF2F2]/80 px-6 py-12 text-center dark:border-red-900/70 dark:bg-red-950/30",
        className
      )}
      role="alert"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-red-200 text-[#EF4444] shadow-2xs dark:bg-slate-900 dark:border-red-900">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-red-950 dark:text-red-200">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-red-800/80 dark:text-red-300/80">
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
          "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 animate-pulse",
          className
        )}
      >
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-28 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-8 w-8 rounded-xl bg-slate-100 dark:bg-slate-800" />
            </div>
            <div className="h-7 w-36 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3 w-full rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === "table") {
    return (
      <div
        className={cn(
          "rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3 animate-pulse dark:border-slate-800 dark:bg-slate-900",
          className
        )}
      >
        <div className="h-4 w-48 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="space-y-2.5 pt-2">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-10 w-full rounded-xl bg-slate-100 dark:bg-slate-800/70"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-6 animate-pulse", className)}>
      <div className="h-32 rounded-2xl border border-[#E2E8F0] bg-white dark:border-slate-800 dark:bg-slate-900" />
      <LoadingState variant="cards" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-72 lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white dark:border-slate-800 dark:bg-slate-900" />
        <div className="h-72 lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    </div>
  );
}
