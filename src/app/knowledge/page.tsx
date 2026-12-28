"use client";

import * as React from "react";
import { BookOpen, CheckCircle2, Clock, Search } from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { DemoBanner, EmptyState } from "@/components/ui/States";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import {
  DEMO_KNOWLEDGE_ARTICLES,
  type DemoKnowledgeArticle,
} from "@/data/demoData";

const CATEGORIES = [
  "Tất cả",
  "Quản trị tỷ giá",
  "Công cụ phòng vệ",
  "Thanh toán quốc tế",
  "Chi phí nhập khẩu",
] as const;

export default function KnowledgePage() {
  const [selectedCategory, setSelectedCategory] =
    React.useState<(typeof CATEGORIES)[number]>("Tất cả");
  const [search, setSearch] = React.useState("");
  const [activeArticle, setActiveArticle] =
    React.useState<DemoKnowledgeArticle | null>(null);

  const filteredArticles = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return DEMO_KNOWLEDGE_ARTICLES.filter((article) => {
      const matchCategory =
        selectedCategory === "Tất cả" || article.category === selectedCategory;
      const matchQuery =
        !q ||
        article.title.toLowerCase().includes(q) ||
        article.summary.toLowerCase().includes(q);
      return matchCategory && matchQuery;
    });
  }, [selectedCategory, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Thư viện kiến thức FX"
        description="Tài liệu ngoại hối và xuất nhập khẩu."
        breadcrumbs={[{ label: "Thư viện tri thức" }]}
      />

      <DemoBanner
        title="Nội dung tài liệu mẫu (DEMO)"
        message="Các bài viết tóm tắt dưới đây được biên soạn làm nội dung minh họa cho phân hệ Thư viện tri thức."
      />

      {/* Bộ lọc danh mục + Tìm kiếm */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((category) => (
            <Button
              key={category}
              size="sm"
              variant={selectedCategory === category ? "primary" : "secondary"}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </Button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm chủ đề (vd: Forward, L/C, FOB)..."
            className="h-9 pl-9"
          />
        </div>
      </div>

      {/* Lưới thẻ bài viết */}
      {filteredArticles.length === 0 ? (
        <EmptyState
          title="Không tìm thấy bài viết phù hợp"
          description="Không có tài liệu mẫu nào khớp với từ khóa hoặc chuyên mục hiện tại."
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setSelectedCategory("Tất cả");
                setSearch("");
              }}
            >
              Xem toàn bộ tài liệu
            </Button>
          }
        />
      ) : (
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredArticles.map((article) => (
            <Card
              key={article.id}
              className="flex flex-col justify-between transition-shadow hover:shadow-sm"
            >
              <CardContent className="p-5 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="teal">{article.category}</Badge>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                    <Clock className="h-3.5 w-3.5" />
                    {article.readTime}
                  </span>
                </div>

                <h3 className="mt-3.5 text-base font-semibold leading-snug text-slate-900 dark:text-white">
                  {article.title}
                </h3>

                <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {article.summary}
                </p>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3.5">
                  <Badge variant="neutral">Cấp độ: {article.level}</Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<BookOpen className="h-3.5 w-3.5" />}
                    onClick={() => setActiveArticle(article)}
                  >
                    Đọc tóm tắt
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      {/* Modal đọc nhanh nội dung tóm tắt */}
      <Modal
        open={activeArticle !== null}
        onClose={() => setActiveArticle(null)}
        size="lg"
        title={activeArticle?.title ?? "Tài liệu tri thức"}
        description={
          activeArticle
            ? `${activeArticle.category} · ${activeArticle.readTime} · Cấp độ ${activeArticle.level}`
            : undefined
        }
        footer={<Button onClick={() => setActiveArticle(null)}>Đóng</Button>}
      >
        {activeArticle && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge variant="teal">{activeArticle.category}</Badge>
              <DemoBadge label="Tóm tắt mẫu DEMO" />
            </div>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {activeArticle.summary}
            </p>
            <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-4 space-y-2.5 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
                Điểm trọng tâm cần nắm
              </div>
              {activeArticle.keyPoints.map((point, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D9488] mt-0.5" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
