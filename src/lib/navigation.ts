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
  group: "overview" | "planning" | "operations";
  description: string;
}

export const NAV_GROUPS: Record<NavItem["group"], string> = {
  overview: "Giám sát thị trường",
  planning: "Phân tích & Phòng vệ",
  operations: "Hợp đồng & Tri thức",
};

/**
 * Danh sách điều hướng trung tâm của nền tảng FX Supply Chain.
 * Chỉnh sửa tại đây sẽ đồng bộ cả thanh bên (Sidebar) và điều hướng nhanh.
 */
export const NAV_ITEMS: NavItem[] = [
  {
    label: "Tổng quan",
    href: "/dashboard",
    icon: "dashboard",
    group: "overview",
    description: "Bảng điều khiển chỉ số tỷ giá, hợp đồng và lịch thanh toán",
  },
  {
    label: "Tỷ giá ngoại tệ",
    href: "/exchange-rates",
    icon: "exchange-rates",
    group: "overview",
    description: "Theo dõi diễn biến và so sánh tỷ giá ngoại tệ tham chiếu",
  },
  {
    label: "Chi phí nhập khẩu",
    href: "/import-cost",
    icon: "import-cost",
    group: "planning",
    description: "Cấu trúc biểu mẫu ước tính tổng chi phí lô hàng nhập khẩu",
  },
  {
    label: "Mô phỏng rủi ro FX",
    href: "/risk-simulator",
    icon: "risk-simulator",
    group: "planning",
    description: "Kịch bản độ nhạy tỷ giá đối với dòng tiền thanh toán",
  },
  {
    label: "Trợ lý tư vấn FX",
    href: "/advisor",
    icon: "advisor",
    group: "planning",
    description: "Tổng hợp gợi ý phòng vệ tỷ giá và kế hoạch thanh toán",
  },
  {
    label: "Hợp đồng & Thanh toán",
    href: "/contracts",
    icon: "contracts",
    group: "operations",
    description: "Quản lý danh mục hợp đồng mua hàng và hạn thanh toán ngoại tệ",
  },
  {
    label: "Thư viện tri thức",
    href: "/knowledge",
    icon: "knowledge",
    group: "operations",
    description: "Hướng dẫn quản trị rủi ro ngoại hối cho doanh nghiệp XNK",
  },
];
