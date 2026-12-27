import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "navy"
  | "teal"
  | "success"
  | "warning"
  | "danger"
  | "neutral"
  | "demo";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
}

const variantClasses: Record<BadgeVariant, string> = {
  navy: "bg-navy-50 text-navy-900 border-navy-200",
  teal: "bg-teal-50 text-teal-700 border-teal-200",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  danger: "bg-rose-50 text-rose-700 border-rose-200",
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
  demo: "bg-amber-50 text-amber-900 border-amber-300 font-semibold tracking-wide",
};

const dotClasses: Record<BadgeVariant, string> = {
  navy: "bg-navy-900",
  teal: "bg-teal-600",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
  neutral: "bg-slate-400",
  demo: "bg-amber-500",
};

export function Badge({
  className,
  variant = "neutral",
  dot = false,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        variantClasses[variant],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn("h-1.5 w-1.5 rounded-full shrink-0", dotClasses[variant])}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

/**
 * Nhãn chuẩn hóa để đánh dấu rõ dữ liệu minh họa (DEMO) trong toàn hệ thống.
 */
export function DemoBadge({
  label = "Dữ liệu DEMO",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <Badge variant="demo" dot className={className}>
      {label}
    </Badge>
  );
}
