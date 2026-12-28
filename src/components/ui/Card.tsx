import * as React from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "./Badge";

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-none",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 border-b border-slate-100 dark:border-slate-800 px-6 py-4.5 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn(
        "text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100",
        className
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-xs text-slate-500 dark:text-slate-400", className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-6", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-6 py-3.5 rounded-b-2xl dark:border-slate-800 dark:bg-slate-900/60",
        className
      )}
      {...props}
    />
  );
}

export interface KpiCardProps {
  title: string;
  value: string;
  subtitle: string;
  delta?: string;
  trend?: "up" | "down" | "neutral";
  trendTone?: "positive" | "negative" | "neutral";
  icon: React.ReactNode;
  demoTag?: string;
  tagVariant?: "demo" | "live";
}

export function KpiCard({
  title,
  value,
  subtitle,
  delta,
  trend = "neutral",
  trendTone = "neutral",
  icon,
  demoTag = "DEMO",
  tagVariant = "demo",
}: KpiCardProps) {
  const badgeVariant =
    trendTone === "positive"
      ? "success"
      : trendTone === "negative"
        ? "danger"
        : "neutral";

  const tagClasses =
    tagVariant === "live"
      ? "rounded-md bg-[#F0FDFA] px-1.5 py-0.5 text-[10px] font-semibold text-[#0F766E] border border-[#99F6E4] shrink-0 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800"
      : "rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200/80 shrink-0 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800";

  return (
    <Card className="p-5 flex flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium leading-snug text-slate-500 dark:text-slate-400">
              {title}
            </span>
            <span className={tagClasses}>{demoTag}</span>
          </div>
          <div className="mt-2 font-mono text-xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
            {value}
          </div>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] border border-[#DBEAFE] dark:bg-blue-950/60 dark:text-blue-400 dark:border-blue-900/70">
          {icon}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
        <span className="text-xs leading-snug text-slate-500 dark:text-slate-400">
          {subtitle}
        </span>
        {delta && (
          <Badge variant={badgeVariant} className="gap-1 shrink-0">
            {trend === "up" && <ArrowUpRight className="h-3 w-3" />}
            {trend === "down" && <ArrowDownRight className="h-3 w-3" />}
            {trend === "neutral" && <Minus className="h-3 w-3" />}
            <span className="tabular-nums">{delta}</span>
          </Badge>
        )}
      </div>
    </Card>
  );
}
