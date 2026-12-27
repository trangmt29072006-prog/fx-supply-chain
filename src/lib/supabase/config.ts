/**
 * Đọc cấu hình Supabase phía trình duyệt từ biến môi trường công khai.
 * BẢO MẬT:
 * - Chỉ sử dụng NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY.
 * - Tuyệt đối KHÔNG dùng khóa bí mật đặc quyền (service role) ở bất kỳ tệp frontend nào.
 */

export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

export function getSupabasePublicConfig(): SupabasePublicConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) return null;
  if (!/^https?:\/\//i.test(url)) return null;

  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicConfig() !== null;
}
