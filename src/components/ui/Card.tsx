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
        "rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(13,31,51,0.04)]",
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
        "flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between",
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
      className={cn("text-[15px] font-semibold tracking-tight text-navy-900", className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-xs leading-relaxed text-slate-500", className)} {...props} />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-5 py-3 rounded-b-xl",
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
      ? "rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 border border-teal-200/80 shrink-0"
      : "rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200/80 shrink-0";

  return (
    <Card className="p-4 sm:p-5 flex flex-col justify-between transition-colors hover:border-slate-300">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {title}
            </span>
            <span className={tagClasses}>{demoTag}</span>
          </div>
          <div className="mt-2 font-mono text-lg sm:text-xl font-bold tracking-tight text-navy-900 tabular-nums truncate">
            {value}
          </div>
        </div>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100/90 text-navy-800">
          {icon}
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
        <span className="text-xs leading-snug text-slate-500">{subtitle}</span>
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
