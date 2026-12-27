import { Compass } from "lucide-react";
import { EmptyState } from "@/components/ui/States";
import { LinkButton } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="py-12 max-w-xl mx-auto">
      <EmptyState
        icon={<Compass className="h-6 w-6 text-navy-900" />}
        title="Không tìm thấy trang yêu cầu (404)"
        description="Đường dẫn bạn truy cập hiện không tồn tại trong hệ thống FX Supply Chain. Vui lòng quay lại trang Tổng quan hoặc chọn phân hệ từ thanh điều hướng."
        action={
          <LinkButton href="/dashboard" variant="primary" size="sm">
            Về trang Tổng quan
          </LinkButton>
        }
      />
    </div>
  );
}
