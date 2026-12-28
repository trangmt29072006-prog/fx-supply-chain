"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Info, Play, Presentation, Square, X } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { AuthProfileModal } from "@/components/auth/AuthProfileModal";
import { ContractFormModal } from "@/components/contracts/ContractFormModal";
import { useContracts } from "@/hooks/useContracts";
import {
  disableDemoPresentationMode,
  enableDemoPresentationMode,
  isDemoPresentationActive,
  PRESENTATION_EVENT,
  PRESENTATION_SCENARIOS,
} from "@/lib/demo/presentationMode";
import type { ContractInput } from "@/lib/contracts";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { createContract } = useContracts();

  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [presentationActive, setPresentationActive] = React.useState(false);
  const [authModalOpen, setAuthModalOpen] = React.useState(false);
  const [presentationModalOpen, setPresentationModalOpen] =
    React.useState(false);
  const [createContractOpen, setCreateContractOpen] = React.useState(false);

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

  const handleTogglePresentation = () => {
    if (presentationActive) {
      disableDemoPresentationMode();
    } else {
      enableDemoPresentationMode();
    }
  };

  const handleLaunchScenario = (targetPath: string) => {
    if (!presentationActive) {
      enableDemoPresentationMode();
    }
    setPresentationModalOpen(false);
    router.push(targetPath);
  };

  const handleQuickCreateContract = async (input: ContractInput) => {
    await createContract(input);
    window.dispatchEvent(new Event(PRESENTATION_EVENT));
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100 transition-colors duration-150">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onOpenPresentationModal={() => setPresentationModalOpen(true)}
        presentationActive={presentationActive}
      />

      <div
        className={cn(
          "flex min-h-screen flex-col transition-all duration-200",
          sidebarCollapsed ? "lg:pl-[76px]" : "lg:pl-64"
        )}
      >
        <Topbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenCreateContract={() => setCreateContractOpen(true)}
        />

        {/* Thanh biểu ngữ rõ ràng khi bật Chế độ Trình diễn (DEMO) */}
        {presentationActive && (
          <div
            className="border-b border-amber-300 bg-amber-50 px-4 py-2.5 sm:px-6 lg:px-8 dark:border-amber-800/70 dark:bg-amber-950/50"
            role="status"
          >
            <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-200">
              <div className="flex flex-wrap items-center gap-2">
                <Presentation className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0" />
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
                  className="text-amber-900 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-900/50"
                >
                  Tắt trình diễn
                </Button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1400px]">{children}</div>
        </main>

        <footer className="border-t border-[#E2E8F0] bg-white px-4 py-3.5 text-xs text-slate-500 sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          <div className="mx-auto flex w-full max-w-[1400px] flex-col items-start justify-between gap-1 sm:flex-row sm:items-center">
            <span>
              © 2026{" "}
              <strong className="text-slate-900 dark:text-white">
                FX Supply Chain
              </strong>{" "}
              — Quản trị tỷ giá & chi phí chuỗi cung ứng xuất nhập khẩu.
            </span>
            <span>
              Tỷ giá Vietcombank:{" "}
              <strong className="text-[#2563EB] dark:text-blue-400">Live</strong>{" "}
              · Liên ngân hàng:{" "}
              <strong className="text-[#0D9488]">Frankfurter API v2</strong> ·
              Hợp đồng mẫu:{" "}
              <strong className="text-amber-700 dark:text-amber-400">DEMO</strong>
            </span>
          </div>
        </footer>
      </div>

      {/* Modal Tài khoản & Đăng nhập Supabase */}
      <AuthProfileModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />

      {/* Modal tạo hợp đồng nhanh từ nút + Tạo hợp đồng trên Topbar */}
      <ContractFormModal
        open={createContractOpen}
        onClose={() => setCreateContractOpen(false)}
        initialContract={null}
        onSubmit={handleQuickCreateContract}
      />

      {/* Modal Chế độ Trình diễn (Demo Presentation Mode) */}
      <Modal
        open={presentationModalOpen}
        onClose={() => setPresentationModalOpen(false)}
        size="lg"
        title="Chế độ Trình diễn (Demo Presentation Mode)"
        description="Nạp nhanh bộ 8 hợp đồng xuất nhập khẩu thực tế và các kịch bản trình diễn mẫu (luôn gắn nhãn DEMO)."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setPresentationModalOpen(false)}
            >
              Đóng
            </Button>
            <Button
              variant={presentationActive ? "danger" : "teal"}
              onClick={handleTogglePresentation}
              leftIcon={
                presentationActive ? (
                  <Square className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )
              }
            >
              {presentationActive
                ? "Tắt trình diễn & Khôi phục dữ liệu"
                : "Bật Chế độ Trình diễn (8 HĐ DEMO)"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
            <Info className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
            <div className="text-xs sm:text-sm leading-relaxed">
              <strong>Minh bạch dữ liệu:</strong> Khi bật Chế độ Trình diễn, hệ
              thống nạp 8 hợp đồng mẫu (gắn tiền tố{" "}
              <code className="font-mono">DEMO-</code>) và sao lưu dữ liệu cục bộ
              hiện có của bạn để khôi phục khi tắt. Tỷ giá tham chiếu vẫn lấy
              trực tiếp từ <strong>Frankfurter API v2</strong>.
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
              Kịch bản trình diễn nhanh (nhấn để mở kèm thông số DEMO)
            </div>

            {PRESENTATION_SCENARIOS.map((scenario) => (
              <div
                key={scenario.id}
                className="rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-3.5 space-y-2.5 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {scenario.title}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant={scenario.tradeType === "import" ? "navy" : "teal"}
                    >
                      {scenario.badgeLabel}
                    </Badge>
                    <DemoBadge label="DEMO" />
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {scenario.description}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {scenario.tradeType === "import" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        handleLaunchScenario(`/import-cost?demo=${scenario.id}`)
                      }
                    >
                      Mở Tính giá nhập
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      handleLaunchScenario(`/risk-simulator?demo=${scenario.id}`)
                    }
                  >
                    Mở Mô phỏng rủi ro
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() =>
                      handleLaunchScenario(`/advisor?demo=${scenario.id}`)
                    }
                  >
                    Mở Tư vấn phòng vệ
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
