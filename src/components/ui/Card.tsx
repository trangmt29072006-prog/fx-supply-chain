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
        "rounded-2xl border border-slate-200/90 bg-white shadow-2xs",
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
      className={cn("text-base font-semibold text-navy-900", className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-xs text-slate-500", className)} {...props} />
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
        "flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-5 py-3 rounded-b-2xl",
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
      ? "rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 border border-teal-200/90 shrink-0"
      : "rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200/80 shrink-0";

  return (
    <Card className="p-5 flex flex-col justify-between transition-shadow hover:shadow-sm">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium leading-snug text-slate-500">
              {title}
            </span>
            <span className={tagClasses}>{demoTag}</span>
          </div>
          <div className="mt-2 font-mono text-xl font-bold tracking-tight text-navy-900 tabular-nums whitespace-nowrap">
            {value}
          </div>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-900 border border-navy-100">
          {icon}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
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
