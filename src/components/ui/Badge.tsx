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
  navy: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70",
  teal: "bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4] dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800/70",
  success:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
  warning:
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70",
  danger:
    "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA] dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/70",
  neutral:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  demo: "bg-amber-50 text-amber-900 border-amber-300/90 font-semibold tracking-wide dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700/80",
};

const dotClasses: Record<BadgeVariant, string> = {
  navy: "bg-[#2563EB] dark:bg-blue-400",
  teal: "bg-[#0D9488] dark:bg-teal-400",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-[#EF4444]",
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
          className={cn(
            "h-1.5 w-1.5 rounded-full shrink-0",
            dotClasses[variant]
          )}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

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
