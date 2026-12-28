export interface NavItem {
  label: string;
  shortLabel?: string;
  href: string;
  icon:
    | "dashboard"
    | "exchange-rates"
    | "import-cost"
    | "risk-simulator"
    | "advisor"
    | "contracts"
    | "knowledge";
  group: "main" | "support";
  description: string;
}

export const NAV_GROUPS: Record<NavItem["group"], string> = {
  main: "QUẢN TRỊ",
  support: "HỖ TRỢ & TRI THỨC",
};

/**
 * Danh sách điều hướng tiếng Việt ngắn gọn, trực quan cho người dùng mới.
 */
export const NAV_ITEMS: NavItem[] = [
  {
    label: "Tổng quan",
    href: "/dashboard",
    icon: "dashboard",
    group: "main",
    description: "Quy trình 3 bước, tỷ giá hôm nay và các hợp đồng cần xử lý ngay",
  },
  {
    label: "Tỷ giá",
    href: "/exchange-rates",
    icon: "exchange-rates",
    group: "main",
    description: "Theo dõi tỷ giá tham chiếu trực tiếp và quy đổi ngoại tệ",
  },
  {
    label: "Tính giá nhập",
    href: "/import-cost",
    icon: "import-cost",
    group: "main",
    description: "Ước tính tổng giá vốn hàng nhập khẩu, đơn giá và so sánh ngân sách",
  },
  {
    label: "Mô phỏng rủi ro",
    href: "/risk-simulator",
    icon: "risk-simulator",
    group: "main",
    description: "Kiểm tra kịch bản tỷ giá tăng/giảm tác động lên số tiền thanh toán",
  },
  {
    label: "Tư vấn phòng vệ",
    href: "/advisor",
    icon: "advisor",
    group: "main",
    description: "Gợi ý hành động theo quy tắc minh bạch cho nhập khẩu và xuất khẩu",
  },
  {
    label: "Hợp đồng",
    href: "/contracts",
    icon: "contracts",
    group: "main",
    description: "Quản lý danh mục đơn hàng, lịch thanh toán và xuất báo cáo CSV",
  },
  {
    label: "Kiến thức",
    href: "/knowledge",
    icon: "knowledge",
    group: "support",
    description: "Tài liệu hướng dẫn dễ hiểu về quản trị tỷ giá và thanh toán quốc tế",
  },
];
