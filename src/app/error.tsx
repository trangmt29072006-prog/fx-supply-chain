"use client";

import * as React from "react";
import { ErrorState } from "@/components/ui/States";
import { LinkButton } from "@/components/ui/Button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("FX Supply Chain route error:", error);
  }, [error]);

  return (
    <div className="py-10 max-w-xl mx-auto space-y-4">
      <ErrorState
        title="Đã xảy ra lỗi khi hiển thị trang"
        description="Hệ thống gặp sự cố ngoài dự kiến trong quá trình kết xuất giao diện. Bạn có thể thử tải lại trang hoặc quay về bảng điều khiển chính."
        onRetry={reset}
        retryLabel="Tải lại trang"
      />
      <div className="flex justify-center">
        <LinkButton href="/dashboard" variant="ghost" size="sm">
          Quay về Tổng quan
        </LinkButton>
      </div>
    </div>
  );
}
