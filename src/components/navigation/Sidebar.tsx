"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  ArrowLeftRight,
  Calculator,
  ShieldAlert,
  Compass,
  FileText,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  X,
  Settings,
  LogOut,
  Presentation,
} from "lucide-react";
import { NAV_GROUPS, NAV_ITEMS, type NavItem } from "@/lib/navigation";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const iconMap: Record<
  NavItem["icon"],
  React.ComponentType<{ className?: string }>
> = {
  dashboard: Home,
  "exchange-rates": ArrowLeftRight,
  "import-cost": Calculator,
  "risk-simulator": ShieldAlert,
  advisor: Compass,
  contracts: FileText,
  knowledge: BookOpen,
};

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenAuthModal: () => void;
  onOpenPresentationModal: () => void;
  presentationActive: boolean;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenAuthModal,
  onOpenPresentationModal,
  presentationActive,
}: SidebarProps) {
  const pathname = usePathname();
  const { user, profile, signOut } = useAuth();
  const groupKeys: NavItem["group"][] = ["main", "support"];

  const displayName = user
    ? profile?.fullName?.trim() || user.email?.split("@")[0] || "Người dùng"
    : "Thu Trang";
  const displayEmail = user
    ? user.email ?? "Tài khoản Supabase"
    : "thutrang@import.vn";
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(-2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "TT";

  const handleActionClick = (fn: () => void, isMobile: boolean) => {
    if (isMobile) onCloseMobile();
    fn();
  };

  const renderSidebarContent = (isCollapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-300 select-none">
      {/* Khu vực Logo thương hiệu */}
      <div
        className={cn(
          "flex h-[72px] shrink-0 items-center border-b border-[#E2E8F0] dark:border-slate-800 px-4",
          isCollapsed ? "justify-center" : "justify-between"
        )}
      >
        <Link
          href="/dashboard"
          onClick={isMobile ? onCloseMobile : undefined}
          className="flex items-center gap-2.5 min-w-0"
        >
          {/* Biểu tượng thương hiệu gọn gàng kiểu Wise / Stripe */}
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-white shadow-xs">
            <ArrowLeftRight className="h-4.5 w-4.5" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="truncate text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
                FX Supply Chain
              </div>
            </div>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Đóng thanh điều hướng"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !isCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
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
        <div className="flex justify-center border-b border-[#E2E8F0] dark:border-slate-800 py-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
            title="Mở rộng thanh bên"
            aria-label="Mở rộng thanh bên"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Danh sách các nhóm điều hướng */}
      <nav
        className="min-h-0 flex-1 overflow-y-auto px-3 pt-4 pb-4 space-y-4"
        aria-label="Điều hướng chính"
      >
        {groupKeys.map((groupKey) => {
          const items = NAV_ITEMS.filter((item) => item.group === groupKey);
          return (
            <div key={groupKey}>
              {!isCollapsed ? (
                <div className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {NAV_GROUPS[groupKey]}
                </div>
              ) : (
                <div className="mx-auto mb-2 h-px w-6 bg-slate-200 dark:bg-slate-800" />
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
                          "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150",
                          isCollapsed && "justify-center px-0",
                          isActive
                            ? "bg-[#2563EB] text-white shadow-xs"
                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-[18px] w-[18px] shrink-0 transition-colors",
                            isActive
                              ? "text-white"
                              : "text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-200"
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

      {/* Khu vực tài khoản & cài đặt ở chân sidebar giống mockup */}
      <div className="shrink-0 border-t border-[#E2E8F0] dark:border-slate-800 p-3 space-y-1.5">
        <button
          type="button"
          onClick={() => handleActionClick(onOpenAuthModal, isMobile)}
          title={isCollapsed ? `${displayName} (${displayEmail})` : undefined}
          className={cn(
            "w-full flex items-center gap-3 rounded-xl p-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer",
            isCollapsed && "justify-center p-1.5"
          )}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-xs font-bold text-white">
            {initials}
          </div>
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {displayName}
                </span>
                {!user && (
                  <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                    DEMO
                  </span>
                )}
              </div>
              <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                {displayEmail}
              </div>
            </div>
          )}
        </button>

        {!isCollapsed && (
          <div className="space-y-0.5 pt-1">
            <button
              type="button"
              onClick={() => handleActionClick(onOpenAuthModal, isMobile)}
              className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5 text-slate-400" />
              <span>{user ? "Cài đặt hồ sơ" : "Cài đặt & Đăng nhập"}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleActionClick(onOpenPresentationModal, isMobile)
              }
              className={cn(
                "w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                presentationActive
                  ? "bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-300"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              )}
            >
              <Presentation className="h-3.5 w-3.5 text-[#0D9488]" />
              <span>
                {presentationActive ? "Đang trình diễn DEMO" : "Chế độ DEMO"}
              </span>
            </button>

            {user && (
              <button
                type="button"
                onClick={() => handleActionClick(() => void signOut(), isMobile)}
                className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-[#EF4444] dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Đăng xuất</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          "hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col border-r border-[#E2E8F0] dark:border-slate-800 transition-all duration-200",
          collapsed ? "lg:w-[76px]" : "lg:w-64"
        )}
      >
        {renderSidebarContent(collapsed, false)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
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
