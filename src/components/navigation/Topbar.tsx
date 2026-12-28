"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarClock,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { NAV_ITEMS } from "@/lib/navigation";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { cn } from "@/lib/utils";

interface TopbarProps {
  onOpenMobileMenu: () => void;
  onOpenCreateContract: () => void;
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
    title: "Tỷ giá Vietcombank trực tiếp (/api/fx/vcb) đã sẵn sàng",
    detail:
      "Đối chiếu trực tiếp giá mua chuyển khoản, giá bán ra Vietcombank với tỷ giá tham chiếu Frankfurter API v2.",
    time: "Hôm nay",
  },
  {
    id: "ntf-3",
    title: "Tỷ giá tham chiếu trực tiếp Frankfurter API v2 đang hoạt động",
    detail:
      "Hỗ trợ USD, VND, EUR, CNY, JPY và KRW kèm dữ liệu lịch sử 7N / 1T / 3T.",
    time: "Hôm nay",
  },
];

function formatVietnameseToday(): string {
  const now = new Date();
  const weekdays = [
    "Chủ Nhật",
    "Thứ Hai",
    "Thứ Ba",
    "Thứ Tư",
    "Thứ Năm",
    "Thứ Sáu",
    "Thứ Bảy",
  ];
  const wd = weekdays[now.getDay()];
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  return `Hôm nay: ${wd}, ${dd}/${mm}/${yyyy}`;
}

export function Topbar({
  onOpenMobileMenu,
  onOpenCreateContract,
}: TopbarProps) {
  const pathname = usePathname();
  const { user, profile } = useAuth();
  const { theme, setTheme } = useTheme();
  const [notifModalOpen, setNotifModalOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchFocused, setSearchFocused] = React.useState(false);
  const [todayLabel, setTodayLabel] = React.useState("Hôm nay");

  // Chỉ giữ 1 nút hành động chính màu xanh nổi bật trên mỗi màn hình
  const hasPagePrimaryCta =
    pathname === "/contracts" ||
    pathname === "/import-cost" ||
    pathname === "/risk-simulator" ||
    pathname === "/exchange-rates";

  React.useEffect(() => {
    setTodayLabel(formatVietnameseToday());
  }, []);

  const displayName = user
    ? profile?.fullName?.trim() || user.email?.split("@")[0] || "Người dùng"
    : "Thu Trang";

  const matchedRoutes = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  return (
    <>
      <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-2 sm:gap-4 border-b border-[#E2E8F0] bg-white/95 px-3.5 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/95">
        {/* Bên trái: Nút menu mobile + Lời chào người dùng & ngày hiện tại */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden cursor-pointer"
            aria-label="Mở thanh điều hướng"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <div className="truncate text-sm sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              <span className="hidden sm:inline">Xin chào, </span>
              {displayName}
            </div>
            <div className="hidden sm:block truncate text-xs text-slate-500 dark:text-slate-400">
              {todayLabel}
            </div>
          </div>
        </div>

        {/* Bên phải: Tìm kiếm + Chuyển đổi Light/Dark Mode + Thông báo + Nút + Tạo hợp đồng */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <div className="relative hidden md:block w-64 xl:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Tìm kiếm hợp đồng, tỷ giá, đơn hàng..."
              className="h-9.5 w-full rounded-xl border border-[#E2E8F0] bg-slate-50/90 pl-9.5 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900 transition-all"
            />

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-11 z-40 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                {matchedRoutes.length > 0 ? (
                  matchedRoutes.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSearchQuery("")}
                      className="flex flex-col rounded-lg px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <span className="text-sm font-medium text-slate-900 dark:text-white">
                        {item.label}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.description}
                      </span>
                    </Link>
                  ))
                ) : (
                  <div className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                    Không tìm thấy phân hệ phù hợp với &ldquo;{searchQuery}&rdquo;.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Nút chuyển Light / Dark Mode đồng bộ toàn ứng dụng */}
          <div
            className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
            role="group"
            aria-label="Chuyển đổi giao diện Sáng / Tối"
          >
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={cn(
                "inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors cursor-pointer",
                theme === "light"
                  ? "bg-white text-[#2563EB] shadow-2xs"
                  : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              )}
              title="Chế độ Sáng (Light Mode)"
              aria-label="Bật chế độ Sáng"
              aria-pressed={theme === "light"}
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={cn(
                "inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors cursor-pointer",
                theme === "dark"
                  ? "bg-slate-900 text-blue-400 shadow-2xs"
                  : "text-slate-400 hover:text-slate-700"
              )}
              title="Chế độ Tối (Dark Mode)"
              aria-label="Bật chế độ Tối"
              aria-pressed={theme === "dark"}
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Thông báo */}
          <button
            type="button"
            onClick={() => setNotifModalOpen(true)}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Xem thông báo minh họa"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#EF4444] ring-2 ring-white dark:ring-slate-900" />
          </button>

          {/* Ẩn nút Tạo hợp đồng trên Topbar khi đang ở /contracts để tránh trùng với nút "+ Thêm hợp đồng mới" */}
          {pathname !== "/contracts" && (
            <Button
              variant={hasPagePrimaryCta ? "secondary" : "primary"}
              size="sm"
              onClick={onOpenCreateContract}
              leftIcon={<Plus className="h-4 w-4" />}
              className="h-9.5 px-3.5 sm:px-4 rounded-xl font-semibold"
            >
              <span className="hidden sm:inline">Tạo hợp đồng</span>
              <span className="sm:hidden">Tạo HĐ</span>
            </Button>
          )}
        </div>
      </header>

      {/* Hộp thoại thông báo mẫu */}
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
              className="rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/60"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-white">
                  <CalendarClock className="h-4 w-4 text-[#0D9488] shrink-0" />
                  <span>{item.title}</span>
                </div>
                <span className="text-xs text-slate-400 whitespace-nowrap">
                  {item.time}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}
