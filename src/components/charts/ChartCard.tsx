import * as React from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { DemoBadge } from "@/components/ui/Badge";

export interface ChartCardProps {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  footerNote?: string;
  className?: string;
}

export function ChartCard({
  title,
  description,
  badge,
  rightSlot,
  children,
  footerNote,
  className,
}: ChartCardProps) {
  return (
    <Card className={className}>
      <CardHeader>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{title}</CardTitle>
            {badge ?? <DemoBadge label="DEMO" />}
          </div>
          {description && (
            <CardDescription className="mt-1">{description}</CardDescription>
          )}
        </div>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </CardHeader>
      <CardContent>
        {children}
        {footerNote && (
          <p className="mt-3 text-[11px] text-slate-400">{footerNote}</p>
        )}
      </CardContent>
    </Card>
  );
}
