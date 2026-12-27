"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  CalendarClock,
  Info,
  Menu,
  Monitor,
  Moon,
  Play,
  Presentation,
  Search,
  Square,
  Sun,
} from "lucide-react";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { NAV_ITEMS } from "@/lib/navigation";
import { AuthProfileModal } from "@/components/auth/AuthProfileModal";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import {
  disableDemoPresentationMode,
  enableDemoPresentationMode,
  isDemoPresentationActive,
  PRESENTATION_EVENT,
  PRESENTATION_SCENARIOS,
} from "@/lib/demo/presentationMode";

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

const DEMO_NOTIFICATIONS = [
  {
    id: "ntf-1",
    title: "Sắp đến hạn thanh toán L/C — Hợp đồng HD-2026-014 (DEMO)",
    detail: "Giá trị 85.000 USD cần thanh toán trong 3 ngày tới (dữ liệu mẫu).",
    time: "15 phút trước",
  },
  {
    id: "ntf-2",
    title: "Cập nhật bảng tỷ giá ngân hàng thương mại (DEMO)",
    detail:
      "Tỷ giá bán ra minh họa của ngân hàng thương mại (DEMO) tăng +0,35% — tách biệt với tỷ giá tham chiếu Frankfurter API v2.",
    time: "2 giờ trước",
  },
  {
    id: "ntf-3",
    title: "Tỷ giá tham chiếu trực tiếp đã kích hoạt",
    detail:
      "Frankfurter API v2 đang cung cấp tỷ giá tham chiếu và lịch sử cho USD, VND, EUR, CNY, JPY và KRW.",
    time: "Hôm nay",
  },
];

export function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const router = useRouter();
  const { user, profile } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const [presentationModalOpen, setPresentationModalOpen] =
    React.useState(false);
  const [authModalOpen, setAuthModalOpen] = React.useState(false);
  const [notifModalOpen, setNotifModalOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchFocused, setSearchFocused] = React.useState(false);
  const [presentationActive, setPresentationActive] = React.useState(false);

  const displayName = user
    ? profile?.fullName?.trim() || user.email?.split("@")[0] || "Người dùng"
    : "Nguyễn Minh Khôi";
  const displayCompany = user
    ? profile?.companyName?.trim() || "Tài khoản Supabase"
    : "Chế độ DEMO · Đăng nhập";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "FX";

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

  const matchedRoutes = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }, [searchQuery]);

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

  return (
    <>
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
        {/* Bên trái: Nút menu mobile + Thanh tìm kiếm điều hướng nhanh */}
        <div className="flex flex-1 items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden cursor-pointer"
            aria-label="Mở thanh điều hướng"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="relative hidden sm:block w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Tìm nhanh phân hệ (vd: tỷ giá, hợp đồng)..."
              className="h-9.5 w-full rounded-lg border border-slate-200 bg-slate-50/80 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition-all"
            />

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-11 z-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                {matchedRoutes.length > 0 ? (
                  matchedRoutes.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSearchQuery("")}
                      className="flex flex-col rounded-lg px-3 py-2 hover:bg-slate-50 transition-colors"
                    >
                      <span className="text-sm font-medium text-navy-900">
                        {item.label}
                      </span>
                      <span className="text-xs text-slate-500 truncate">
                        {item.description}
                      </span>
                    </Link>
                  ))
                ) : (
                  <div className="px-3 py-2.5 text-xs text-slate-500">
                    Không tìm thấy phân hệ phù hợp với &ldquo;{searchQuery}&rdquo;.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bên phải: Chế độ Trình diễn DEMO + Thông báo + Tài khoản doanh nghiệp */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setPresentationModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full hover:opacity-90 transition-opacity cursor-pointer"
            title="Mở bảng điều khiển Chế độ Trình diễn (DEMO)"
          >
            {presentationActive ? (
              <DemoBadge label="Đang trình diễn DEMO" />
            ) : (
              <Badge variant="navy" className="gap-1.5 py-1 px-3">
                <Presentation className="h-3.5 w-3.5 text-teal-600" />
                <span>Trình diễn DEMO</span>
              </Badge>
            )}
          </button>

          {/* Nút chuyển đổi Light / Dark Mode dạng pill 2 biểu tượng */}
          <div
            className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100/80 p-0.5"
            role="group"
            aria-label="Chuyển đổi giao diện Sáng / Tối"
          >
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-all cursor-pointer ${
                resolvedTheme === "light"
                  ? "bg-white text-amber-500 shadow-xs"
                  : "text-slate-400 hover:text-slate-600"
              }`}
              title="Chế độ Sáng (Light Mode)"
              aria-label="Bật chế độ Sáng"
              aria-pressed={resolvedTheme === "light"}
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-all cursor-pointer ${
                resolvedTheme === "dark"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-700"
              }`}
              title="Chế độ Tối (Dark Mode)"
              aria-label="Bật chế độ Tối"
              aria-pressed={resolvedTheme === "dark"}
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setNotifModalOpen(true)}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-navy-900 transition-colors cursor-pointer"
            aria-label="Xem thông báo minh họa"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
          </button>

          <div className="hidden md:block h-6 w-px bg-slate-200" />

          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-left hover:border-teal-500/60 hover:bg-white transition-colors cursor-pointer"
            title={
              user
                ? "Xem và chỉnh sửa hồ sơ Supabase"
                : "Đăng nhập hoặc đăng ký tài khoản Supabase"
            }
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white shadow-xs">
              {initials}
            </div>
            <div className="hidden md:block leading-tight">
              <div className="text-xs font-semibold text-navy-900 max-w-[140px] truncate">
                {displayName}
              </div>
              <div className="flex items-center gap-1 text-[11px] text-slate-500 max-w-[155px] truncate">
                <Building2 className="h-3 w-3 shrink-0" />
                <span className="truncate">{displayCompany}</span>
              </div>
            </div>
          </button>
        </div>
      </header>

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
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-amber-950">
            <Info className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
            <div className="text-xs sm:text-sm leading-relaxed">
              <strong>Minh bạch dữ liệu:</strong> Khi bật Chế độ Trình diễn, hệ
              thống nạp 8 hợp đồng mẫu (gắn tiền tố{" "}
              <code className="font-mono">DEMO-</code>) và sao lưu dữ liệu cục bộ
              hiện có của bạn để khôi phục khi tắt. Riêng{" "}
              <strong>tỷ giá tham chiếu (USD, EUR, CNY, JPY, KRW)</strong> vẫn
              lấy trực tiếp từ <strong>Frankfurter API v2</strong>.
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-navy-900">
              Kịch bản trình diễn nhanh (nhấn để mở kèm thông số DEMO)
            </div>

            {PRESENTATION_SCENARIOS.map((scenario) => (
              <div
                key={scenario.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-navy-900">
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
                <p className="text-xs text-slate-600 leading-relaxed">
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
                      Mở Chi phí NK
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      handleLaunchScenario(`/risk-simulator?demo=${scenario.id}`)
                    }
                  >
                    Mở Mô phỏng FX
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() =>
                      handleLaunchScenario(`/advisor?demo=${scenario.id}`)
                    }
                  >
                    Mở Trợ lý FX
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* Hộp thoại danh sách thông báo mẫu */}
      <Modal
        open={notifModalOpen}
        onClose={() => setNotifModalOpen(false)}
        title="Thông báo & Cảnh báo (DEMO)"
        description="Danh sách cảnh báo mẫu minh họa về lịch thanh toán và tỷ giá."
        footer={
          <Button variant="secondary" onClick={() => setNotifModalOpen(false)}>
            Đóng
          </Button>
        }
      >
        <div className="space-y-3">
          {DEMO_NOTIFICATIONS.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 font-medium text-navy-900">
                  <CalendarClock className="h-4 w-4 text-teal-600 shrink-0" />
                  <span>{item.title}</span>
                </div>
                <span className="text-xs text-slate-400 whitespace-nowrap">
                  {item.time}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </Modal>
      {/* Modal Tài khoản & Đăng nhập Supabase */}
      <AuthProfileModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </>
  );
}
