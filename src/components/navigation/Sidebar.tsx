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
  Globe,
} from "lucide-react";
import { NAV_GROUPS, NAV_ITEMS, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const iconMap: Record<NavItem["icon"], React.ComponentType<{ className?: string }>> = {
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
  const groupKeys: NavItem["group"][] = ["overview", "planning", "operations"];

  const renderSidebarContent = (isCollapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200 select-none">
      {/* Khu vực Logo thương hiệu */}
      <div
        className={cn(
          "flex h-16 items-center border-b border-white/10 px-4",
          isCollapsed ? "justify-center" : "justify-between"
        )}
      >
        <Link
          href="/dashboard"
          onClick={isMobile ? onCloseMobile : undefined}
          className="flex items-center gap-3 min-w-0"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
            <Globe className="h-5 w-5" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-white">
                FX Supply Chain
              </div>
              <div className="truncate text-[11px] text-slate-400">
                Quản trị ngoại hối XNK
              </div>
            </div>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Đóng thanh điều hướng"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !isCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              title="Thu gọn thanh bên"
              aria-label="Thu gọn thanh bên"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Nút mở rộng khi đang thu gọn trên desktop */}
      {!isMobile && isCollapsed && (
        <div className="flex justify-center border-b border-white/10 py-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            title="Mở rộng thanh bên"
            aria-label="Mở rộng thanh bên"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Danh sách các nhóm điều hướng */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
        aria-label="Điều hướng chính"
      >
        {groupKeys.map((groupKey) => {
          const items = NAV_ITEMS.filter((item) => item.group === groupKey);
          return (
            <div key={groupKey}>
              {!isCollapsed ? (
                <div className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {NAV_GROUPS[groupKey]}
                </div>
              ) : (
                <div className="mx-auto mb-2 h-px w-6 bg-white/10" />
              )}

              <ul className="space-y-1">
                {items.map((item) => {
                  const Icon = iconMap[item.icon];
                  const isActive =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={isMobile ? onCloseMobile : undefined}
                        title={isCollapsed ? item.label : undefined}
                        className={cn(
                          "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150",
                          isCollapsed && "justify-center px-0",
                          isActive
                            ? "bg-teal-600/20 text-white ring-1 ring-teal-500/40"
                            : "text-slate-300 hover:bg-white/8 hover:text-white"
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-[18px] w-[18px] shrink-0 transition-colors",
                            isActive
                              ? "text-teal-400"
                              : "text-slate-400 group-hover:text-slate-200"
                          )}
                        />
                        {!isCollapsed && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Khối thông tin nguồn dữ liệu ở chân sidebar */}
      <div className="border-t border-white/10 p-3">
        {!isCollapsed ? (
          <div className="rounded-xl bg-navy-950/60 border border-white/10 p-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-teal-400" />
              <span className="text-xs font-semibold text-teal-200">
                Frankfurter API v2
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              Tỷ giá tham chiếu trực tiếp · Hợp đồng lưu cục bộ (sẵn sàng
              Supabase) · Tỷ giá NH thương mại là DEMO.
            </p>
          </div>
        ) : (
          <div
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-navy-950/60 border border-white/10"
            title="Tỷ giá tham chiếu trực tiếp Frankfurter API v2"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-teal-400" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Thanh bên cố định trên màn hình Desktop */}
      <aside
        className={cn(
          "hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col border-r border-navy-800 transition-all duration-200",
          collapsed ? "lg:w-[76px]" : "lg:w-64"
        )}
      >
        {renderSidebarContent(collapsed, false)}
      </aside>

      {/* Ngăn kéo điều hướng trên màn hình Mobile / Tablet */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] shadow-2xl">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
