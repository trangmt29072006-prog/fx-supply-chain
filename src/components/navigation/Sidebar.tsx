"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  TrendingUp,
  Calculator,
  Activity,
  ShieldCheck,
  FileText,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  X,
  ArrowRight,
  BarChart3,
} from "lucide-react";
import { NAV_ITEMS, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const iconMap: Record<
  NavItem["icon"],
  React.ComponentType<{ className?: string }>
> = {
  dashboard: LayoutDashboard,
  "exchange-rates": TrendingUp,
  "import-cost": Calculator,
  "risk-simulator": Activity,
  advisor: ShieldCheck,
  contracts: FileText,
  knowledge: BookOpen,
};

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();

  const renderSidebarContent = (isCollapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-white dark:bg-[#0D1526] text-slate-700 dark:text-slate-200 select-none">
      {/* Khu vực Logo thương hiệu */}
      <div
        className={cn(
          "flex h-16 items-center px-4 border-b border-slate-100 dark:border-slate-800/80",
          isCollapsed ? "justify-center" : "justify-between"
        )}
      >
        <Link
          href="/dashboard"
          onClick={isMobile ? onCloseMobile : undefined}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
            <BarChart3 className="h-5 w-5" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="truncate text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
                FX Supply Chain
              </div>
              <div className="truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Manage FX Risk. Optimize Trade.
              </div>
            </div>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            aria-label="Đóng thanh điều hướng"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !isCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer"
              aria-label="Thu gọn thanh điều hướng"
              title="Thu gọn"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Danh sách điều hướng 7 phân hệ theo phong cách Modern SaaS */}
      <nav
        aria-label="Điều hướng chính"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = iconMap[item.icon];
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" &&
              pathname?.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={isMobile ? onCloseMobile : undefined}
              title={isCollapsed ? item.label : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all duration-150",
                isCollapsed && "justify-center px-2",
                isActive
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
              )}
            >
              <Icon
                className={cn(
                  "h-[18px] w-[18px] shrink-0 transition-colors",
                  isActive
                    ? "text-white"
                    : "text-slate-400 group-hover:text-blue-600 dark:text-slate-400 dark:group-hover:text-blue-400"
                )}
              />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Thẻ tri thức nổi bật ở chân Sidebar (khớp tinh thần ảnh tham chiếu) */}
      {!isCollapsed ? (
        <div className="p-3">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#132B52] via-[#1B3D74] to-[#0F2342] p-4 text-white shadow-sm">
            <div className="relative z-10 space-y-1.5">
              <div className="text-xs font-bold tracking-tight">
                Quản trị rủi ro tỷ giá
              </div>
              <p className="text-[11px] leading-relaxed text-blue-100/85">
                Kiến tạo chuỗi cung ứng bền vững với cẩm nang phòng vệ FX.
              </p>
              <Link
                href="/knowledge"
                onClick={isMobile ? onCloseMobile : undefined}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/25 transition-colors"
              >
                <span>Tìm hiểu thêm</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="border-t border-slate-100 dark:border-slate-800 p-3 flex justify-center">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer"
            aria-label="Mở rộng thanh điều hướng"
            title="Mở rộng"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Sidebar cố định cho Desktop */}
      <aside
        className={cn(
          "hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col border-r border-slate-200/80 dark:border-slate-800 transition-all duration-200",
          collapsed ? "lg:w-[76px]" : "lg:w-64"
        )}
      >
        {renderSidebarContent(collapsed, false)}
      </aside>

      {/* Ngăn kéo di động (Mobile Drawer) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col shadow-2xl">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
