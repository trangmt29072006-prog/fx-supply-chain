"use client";

import * as React from "react";
import { Presentation, X } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { Button, LinkButton } from "@/components/ui/Button";
import { DemoBadge } from "@/components/ui/Badge";
import {
  disableDemoPresentationMode,
  isDemoPresentationActive,
  PRESENTATION_EVENT,
} from "@/lib/demo/presentationMode";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [presentationActive, setPresentationActive] = React.useState(false);

  React.useEffect(() => {
    const sync = () => setPresentationActive(isDemoPresentationActive());
    sync();
    window.addEventListener(PRESENTATION_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PRESENTATION_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div
        className={cn(
          "flex min-h-screen flex-col transition-all duration-200",
          sidebarCollapsed ? "lg:pl-[76px]" : "lg:pl-64"
        )}
      >
        <Topbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        {/* Thanh biểu ngữ rõ ràng khi đang bật Chế độ Trình diễn (DEMO) */}
        {presentationActive && (
          <div
            className="border-b border-amber-300 bg-amber-50 px-4 py-2.5 sm:px-6 lg:px-8"
            role="status"
          >
            <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
              <div className="flex flex-wrap items-center gap-2">
                <Presentation className="h-4 w-4 text-amber-700 shrink-0" />
                <DemoBadge label="CHẾ ĐỘ TRÌNH DIỄN (DEMO)" />
                <span>
                  Đang sử dụng bộ 8 hợp đồng mẫu và kịch bản trình diễn. Tỷ giá
                  tham chiếu vẫn lấy trực tiếp từ Frankfurter API v2.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <LinkButton href="/contracts" size="sm" variant="secondary">
                  Xem 8 HĐ DEMO
                </LinkButton>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={disableDemoPresentationMode}
                  leftIcon={<X className="h-3.5 w-3.5" />}
                  className="text-amber-900 hover:bg-amber-100"
                >
                  Tắt trình diễn
                </Button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>

        <footer className="border-t border-slate-200/80 bg-white px-4 py-3.5 text-xs text-slate-500 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col items-start justify-between gap-1 sm:flex-row sm:items-center">
            <span>
              © 2026 <strong className="text-navy-900">FX Supply Chain</strong>{" "}
              — Nền tảng quản trị rủi ro tỷ giá & thanh toán xuất nhập khẩu.
            </span>
            <span className="text-slate-500">
              Tỷ giá tham chiếu:{" "}
              <strong className="text-teal-700">Frankfurter API v2</strong> ·
              Vietcombank XML:{" "}
              <strong className="text-teal-700">Trực tiếp</strong> ·
              Nhật ký & 6T:{" "}
              <strong className="text-amber-700">DEMO</strong>
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
