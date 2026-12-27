"use client";

import * as React from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  getUserProfile,
  upsertUserProfile,
  type UserProfile,
  type UserProfileUpdateInput,
} from "@/lib/supabase/profileService";

export interface AuthActionResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export interface AuthContextValue {
  isConfigured: boolean;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (params: {
    email: string;
    password: string;
    fullName: string;
    companyName: string;
  }) => Promise<AuthActionResult>;
  signOut: () => Promise<AuthActionResult>;
  saveProfile: (input: UserProfileUpdateInput) => Promise<AuthActionResult>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const isConfigured = isSupabaseConfigured();
  const [user, setUser] = React.useState<User | null>(null);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [loading, setLoading] = React.useState<boolean>(isConfigured);

  const loadProfileForUser = React.useCallback(async (authUser: User) => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    try {
      const loaded = await getUserProfile(client, authUser.id);
      setProfile(loaded);
    } catch {
      setProfile(null);
    }
  }, []);

  React.useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      setLoading(false);
      return;
    }

    let active = true;

    client.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        const currentUser = data.session?.user ?? null;
        setUser(currentUser);
        if (currentUser) {
          await loadProfileForUser(currentUser);
        } else {
          setProfile(null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const { data: subscription } = client.auth.onAuthStateChange(
      async (_event, session) => {
        const nextUser = session?.user ?? null;
        setUser(nextUser);
        if (nextUser) {
          await loadProfileForUser(nextUser);
        } else {
          setProfile(null);
        }
      }
    );

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadProfileForUser]);

  const signIn = React.useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const client = getSupabaseBrowserClient();
      if (!client) {
        return {
          ok: false,
          error:
            "Chưa cấu hình biến môi trường Supabase (.env.local). Bạn vẫn có thể sử dụng Chế độ Trình diễn DEMO.",
        };
      }

      const trimmedEmail = email.trim();
      if (!trimmedEmail || !password) {
        return {
          ok: false,
          error: "Vui lòng nhập đầy đủ email và mật khẩu.",
        };
      }

      const { data, error } = await client.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        return {
          ok: false,
          error:
            error.message === "Invalid login credentials"
              ? "Email hoặc mật khẩu chưa chính xác."
              : error.message,
        };
      }

      if (data.user) {
        setUser(data.user);
        await loadProfileForUser(data.user);
      }

      return {
        ok: true,
        message: "Đăng nhập Supabase thành công. Dữ liệu của bạn đã được đồng bộ.",
      };
    },
    [loadProfileForUser]
  );

  const signUp = React.useCallback(
    async (params: {
      email: string;
      password: string;
      fullName: string;
      companyName: string;
    }): Promise<AuthActionResult> => {
      const client = getSupabaseBrowserClient();
      if (!client) {
        return {
          ok: false,
          error:
            "Chưa cấu hình biến môi trường Supabase (.env.local). Hãy xem hướng dẫn cài đặt Supabase.",
        };
      }

      const trimmedEmail = params.email.trim();
      const trimmedName = params.fullName.trim();
      const trimmedCompany = params.companyName.trim();

      if (!trimmedEmail || !trimmedName) {
        return {
          ok: false,
          error: "Vui lòng nhập họ tên và địa chỉ email hợp lệ.",
        };
      }
      if (params.password.length < 6) {
        return {
          ok: false,
          error: "Mật khẩu phải có ít nhất 6 ký tự.",
        };
      }

      const { data, error } = await client.auth.signUp({
        email: trimmedEmail,
        password: params.password,
        options: {
          data: {
            full_name: trimmedName,
            company_name: trimmedCompany,
          },
        },
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      // Nếu Supabase tự tạo session ngay (không bắt xác nhận email), đồng bộ profile ngay
      if (data.session?.user) {
        setUser(data.session.user);
        try {
          const saved = await upsertUserProfile(
            client,
            data.session.user.id,
            trimmedEmail,
            {
              fullName: trimmedName,
              companyName: trimmedCompany,
              roleTitle: "Quản lý Tài chính XNK",
              defaultCurrency: "USD",
            }
          );
          setProfile(saved);
        } catch {
          // Trigger DB đã tạo bản ghi cơ bản nếu upsert gặp trễ
        }
        return {
          ok: true,
          message: "Đăng ký và đăng nhập thành công!",
        };
      }

      return {
        ok: true,
        message:
          "Đăng ký thành công! Vui lòng kiểm tra hộp thư email để xác nhận tài khoản trước khi đăng nhập.",
      };
    },
    []
  );

  const signOut = React.useCallback(async (): Promise<AuthActionResult> => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      setUser(null);
      setProfile(null);
      return { ok: true, message: "Đã thoát phiên làm việc." };
    }

    const { error } = await client.auth.signOut();
    if (error) {
      return { ok: false, error: error.message };
    }

    setUser(null);
    setProfile(null);
    return {
      ok: true,
      message: "Đã đăng xuất tài khoản Supabase. Hệ thống chuyển về Chế độ DEMO cục bộ.",
    };
  }, []);

  const saveProfile = React.useCallback(
    async (input: UserProfileUpdateInput): Promise<AuthActionResult> => {
      const client = getSupabaseBrowserClient();
      if (!client || !user) {
        return {
          ok: false,
          error: "Bạn cần đăng nhập tài khoản Supabase để cập nhật hồ sơ.",
        };
      }

      try {
        const updated = await upsertUserProfile(
          client,
          user.id,
          user.email ?? "",
          input
        );
        setProfile(updated);
        return {
          ok: true,
          message: "Đã cập nhật hồ sơ doanh nghiệp trên Supabase.",
        };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : "Không thể cập nhật hồ sơ người dùng.",
        };
      }
    },
    [user]
  );

  const value = React.useMemo<AuthContextValue>(
    () => ({
      isConfigured,
      user,
      profile,
      loading,
      signIn,
      signUp,
      signOut,
      saveProfile,
    }),
    [isConfigured, user, profile, loading, signIn, signUp, signOut, saveProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth phải được gọi bên trong AuthProvider.");
  }
  return ctx;
}
