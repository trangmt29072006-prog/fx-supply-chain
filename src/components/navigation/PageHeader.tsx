import * as React from "react";
import { Breadcrumbs, type BreadcrumbItem } from "./Breadcrumbs";
import { DemoBadge } from "@/components/ui/Badge";

export interface PageHeaderProps {
  title: string;
  description?: string;
  breadcrumbs: BreadcrumbItem[];
  actions?: React.ReactNode;
  showDemoBadge?: boolean;
  badge?: React.ReactNode;
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  showDemoBadge = true,
  badge,
}: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-[#E2E8F0] dark:border-slate-800 pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <Breadcrumbs items={breadcrumbs} />
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          {badge ?? (showDemoBadge && <DemoBadge label="Dữ liệu DEMO" />)}
        </div>
        {description && (
          <p className="mt-1 max-w-xl text-sm text-slate-500 dark:text-slate-400">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
