"use client";

import * as React from "react";
import { Calendar, Clock, Database, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  formatObservationDateVi,
  formatRetrievedTimeVi,
} from "@/lib/fx/client";
import type { FxRateMetadata } from "@/lib/fx/types";

interface FxSourceMetaBarProps {
  metadata: FxRateMetadata | null;
  loading?: boolean;
  onRefresh?: () => void;
  compact?: boolean;
}

/**
 * Thanh thông tin nguồn dữ liệu tỷ giá tham chiếu:
 * luôn hiển thị rõ ngày quan sát thực tế, nguồn (Frankfurter API v2),
 * thời điểm tải thành công gần nhất và trạng thái cache.
 */
export function FxSourceMetaBar({
  metadata,
  loading = false,
  onRefresh,
  compact = false,
}: FxSourceMetaBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <span className="inline-flex items-center gap-1.5 font-medium text-navy-900">
          <Database className="h-3.5 w-3.5 text-teal-600 shrink-0" />
          <span>{metadata?.source ?? "Frankfurter API v2 (Tỷ giá tham chiếu)"}</span>
        </span>

        <span className="inline-flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <span>
            Ngày quan sát:{" "}
            <strong className="font-mono text-navy-900 tabular-nums">
              {formatObservationDateVi(metadata?.observationDate ?? null)}
            </strong>
          </span>
        </span>

        {!compact && (
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>
              Tải thành công:{" "}
              <strong className="font-mono text-slate-800 tabular-nums">
                {formatRetrievedTimeVi(metadata?.retrievedAt ?? null)}
              </strong>
            </span>
          </span>
        )}

        {metadata && (
          <Badge variant={metadata.cached ? "neutral" : "teal"}>
            {metadata.cached ? "Từ bộ nhớ đệm (Cache)" : "Mới đồng bộ"}
          </Badge>
        )}
      </div>

      {onRefresh && (
        <Button
          size="sm"
          variant="secondary"
          disabled={loading}
          onClick={onRefresh}
          leftIcon={
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
          }
        >
          {loading ? "Đang tải..." : "Làm mới"}
        </Button>
      )}
    </div>
  );
}
