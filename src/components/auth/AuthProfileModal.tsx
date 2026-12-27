"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  LogIn,
  LogOut,
  Play,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Select } from "@/components/ui/Form";
import { useAuth } from "@/context/AuthContext";
import {
  CONTRACT_CURRENCIES,
  type ContractCurrency,
} from "@/lib/contracts/types";
import { enableDemoPresentationMode } from "@/lib/demo/presentationMode";

interface AuthProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthProfileModal({ open, onClose }: AuthProfileModalProps) {
  const {
    isConfigured,
    user,
    profile,
    signIn,
    signUp,
    signOut,
    saveProfile,
  } = useAuth();

  const [mode, setMode] = React.useState<"login" | "signup">("login");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [roleTitle, setRoleTitle] = React.useState("Quản lý Tài chính XNK");
  const [defaultCurrency, setDefaultCurrency] =
    React.useState<ContractCurrency>("USD");

  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (profile) {
      setFullName(profile.fullName);
      setCompanyName(profile.companyName);
      setRoleTitle(profile.roleTitle);
      setDefaultCurrency(profile.defaultCurrency);
    } else if (user) {
      setFullName(
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : ""
      );
      setCompanyName(
        typeof user.user_metadata?.company_name === "string"
          ? user.user_metadata.company_name
          : ""
      );
      setRoleTitle("Quản lý Tài chính XNK");
      setDefaultCurrency("USD");
    }
  }, [open, profile, user]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const result =
        mode === "login"
          ? await signIn(email, password)
          : await signUp({ email, password, fullName, companyName });

      if (result.ok) {
        setSuccessMsg(result.message ?? "Thao tác thành công.");
        setPassword("");
      } else {
        setErrorMsg(result.error ?? "Đã xảy ra lỗi xác thực.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const result = await saveProfile({
        fullName,
        companyName,
        roleTitle,
        defaultCurrency,
      });
      if (result.ok) {
        setSuccessMsg(result.message ?? "Đã lưu hồ sơ doanh nghiệp.");
      } else {
        setErrorMsg(result.error ?? "Không thể lưu hồ sơ.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await signOut();
      if (res.ok) {
        setSuccessMsg(res.message ?? "Đã đăng xuất.");
      } else {
        setErrorMsg(res.error ?? "Không thể đăng xuất.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartDemoWithoutAccount = () => {
    enableDemoPresentationMode();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={
        user
          ? "Tài khoản & Hồ sơ doanh nghiệp (Supabase)"
          : "Đăng nhập / Đăng ký tài khoản Supabase"
      }
      description={
        user
          ? "Dữ liệu hợp đồng và lịch sử mô phỏng của bạn được đồng bộ riêng tư trên Supabase (bảo vệ bởi RLS)."
          : "Đăng nhập bằng email và mật khẩu để lưu hợp đồng & lịch sử mô phỏng trên Supabase, hoặc tiếp tục ở Chế độ DEMO."
      }
      footer={
        user ? (
          <>
            <Button
              variant="secondary"
              onClick={handleLogout}
              disabled={submitting}
              leftIcon={<LogOut className="h-4 w-4" />}
            >
              Đăng xuất
            </Button>
            <Button
              type="submit"
              form="supabase-profile-form"
              variant="primary"
              disabled={submitting}
            >
              {submitting ? "Đang lưu..." : "Lưu hồ sơ"}
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
        )
      }
    >
      <div className="space-y-4">
        {/* Trạng thái thành công / lỗi */}
        {successMsg && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {user ? (
          /* Giao diện hồ sơ khi đã đăng nhập Supabase */
          <form
            id="supabase-profile-form"
            onSubmit={handleProfileSave}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-teal-950">
                <ShieldCheck className="h-4 w-4 text-teal-700" />
                <span>
                  Email đăng nhập: <strong className="font-mono">{user.email}</strong>
                </span>
              </div>
              <Badge variant="teal" dot>
                Supabase RLS đang bật
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Họ và tên" htmlFor="prof-fullname" required>
                <Input
                  id="prof-fullname"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="VD: Nguyễn Minh Khôi"
                />
              </FormField>

              <FormField label="Chức vụ" htmlFor="prof-role">
                <Input
                  id="prof-role"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="VD: Giám đốc Tài chính"
                />
              </FormField>

              <FormField
                label="Tên doanh nghiệp XNK"
                htmlFor="prof-company"
                className="sm:col-span-2"
              >
                <Input
                  id="prof-company"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="VD: Công ty TNHH XNK Đông Hải"
                />
              </FormField>

              <FormField
                label="Ngoại tệ giao dịch mặc định"
                htmlFor="prof-currency"
                className="sm:col-span-2"
              >
                <Select
                  id="prof-currency"
                  value={defaultCurrency}
                  onChange={(e) =>
                    setDefaultCurrency(e.target.value as ContractCurrency)
                  }
                >
                  {CONTRACT_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
          </form>
        ) : (
          /* Giao diện Đăng nhập / Đăng ký bằng Email & Mật khẩu */
          <>
            {!isConfigured && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <Database className="h-4 w-4 text-amber-700 shrink-0" />
                  <span>Chưa cấu hình biến môi trường Supabase trên máy này</span>
                </div>
                <p className="leading-relaxed text-amber-900/90">
                  Để bật đăng nhập và lưu trữ đám mây, hãy tạo file{" "}
                  <code className="font-mono">.env.local</code> với{" "}
                  <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> và{" "}
                  <code className="font-mono">
                    NEXT_PUBLIC_SUPABASE_ANON_KEY
                  </code>{" "}
                  theo hướng dẫn tại{" "}
                  <code className="font-mono">docs/supabase-setup-guide.md</code>.
                </p>
                <div className="pt-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Play className="h-3.5 w-3.5" />}
                    onClick={handleStartDemoWithoutAccount}
                  >
                    Dùng Chế độ Trình diễn DEMO (không cần tài khoản)
                  </Button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <Button
                size="sm"
                variant={mode === "login" ? "primary" : "secondary"}
                leftIcon={<LogIn className="h-3.5 w-3.5" />}
                onClick={() => {
                  setMode("login");
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
              >
                Đăng nhập
              </Button>
              <Button
                size="sm"
                variant={mode === "signup" ? "primary" : "secondary"}
                leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                onClick={() => {
                  setMode("signup");
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
              >
                Đăng ký mới
              </Button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {mode === "signup" && (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <FormField label="Họ và tên" htmlFor="auth-fullname" required>
                    <Input
                      id="auth-fullname"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="VD: Nguyễn Minh Khôi"
                      disabled={submitting}
                    />
                  </FormField>
                  <FormField label="Tên doanh nghiệp" htmlFor="auth-company">
                    <Input
                      id="auth-company"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="VD: XNK Đông Hải"
                      disabled={submitting}
                    />
                  </FormField>
                </div>
              )}

              <FormField label="Email công việc" htmlFor="auth-email" required>
                <Input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ten@doanhnghiep.vn"
                  autoComplete="email"
                  disabled={submitting}
                />
              </FormField>

              <FormField
                label="Mật khẩu"
                htmlFor="auth-password"
                required
                helperText={
                  mode === "signup"
                    ? "Tối thiểu 6 ký tự."
                    : "Dùng mật khẩu tài khoản Supabase của bạn."
                }
              >
                <Input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  disabled={submitting}
                />
              </FormField>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                disabled={submitting || !isConfigured}
              >
                {submitting
                  ? "Đang xử lý..."
                  : mode === "login"
                    ? "Đăng nhập bằng Email"
                    : "Tạo tài khoản Supabase"}
              </Button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>Chỉ muốn xem thử để trình bày?</span>
              <button
                type="button"
                onClick={handleStartDemoWithoutAccount}
                className="inline-flex items-center gap-1.5 font-medium text-amber-800 hover:underline cursor-pointer"
              >
                <DemoBadge label="Chạy Chế độ DEMO" />
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
