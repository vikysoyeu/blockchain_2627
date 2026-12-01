import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeftRight, ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, PlusCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { DeviceCard } from "../components/ui/DeviceCard";
import { PageTransition } from "../components/ui/PageTransition";
import { apiFetch, resolveAssetUrl, shortAddr } from "../lib/api";
import { DEVICE_CATEGORIES, EVENT_VI } from "../lib/i18n";
import { ActivityLog, Device, PublicStats } from "../types";

const SHELF_SUBTITLES: Record<string, string> = {
  Laptop: "Hiệu năng vượt trội cho công việc và sáng tạo.",
  "Điện thoại": "Flagship mới nhất, sẵn sàng trải nghiệm.",
  "Máy ảnh & Quay phim": "Ghi lại từng khoảnh khắc sắc nét.",
  "Âm thanh": "Chất âm nguyên bản, chống ồn đỉnh cao.",
  "Tablet & Thiết bị đeo": "Linh hoạt di chuyển mọi nơi.",
  "Flycam, XR & Workstation": "Khám phá không gian và sức mạnh đồ họa.",
};

function CategoryShelf({
  category,
  items,
  featuredFirst,
}: {
  category: string;
  items: Device[];
  featuredFirst: boolean;
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  function scrollByCard(dir: -1 | 1) {
    scrollerRef.current?.scrollBy({ left: dir * 340, behavior: "smooth" });
  }

  return (
    <section className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold tracking-tight text-slate-900">
            <span className="text-[#3290D2]">{category}.</span>{" "}
            <span className="text-slate-400 font-medium">{SHELF_SUBTITLES[category] ?? "Sẵn sàng trên sàn."}</span>
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            aria-label="Cuộn trái"
            className="w-9 h-9 rounded-full border border-slate-200/80 bg-white text-slate-600 hover:text-slate-900 hover-lift-sm flex items-center justify-center"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            aria-label="Cuộn phải"
            className="w-9 h-9 rounded-full border border-slate-200/80 bg-white text-slate-600 hover:text-slate-900 hover-lift-sm flex items-center justify-center"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <Link
            to={`/marketplace?category=${encodeURIComponent(category)}`}
            className="hidden sm:inline-flex items-center gap-1 ml-2 text-xs font-medium text-[#3290D2] hover:underline"
          >
            Xem hết ({items.length}) <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="flex gap-5 overflow-x-auto no-scrollbar pb-4 pt-2 -mx-1 px-1 snap-x snap-mandatory"
      >
        {featuredFirst && (
          <Link
            to={`/marketplace?category=${encodeURIComponent(category)}`}
            className="snap-start shrink-0 w-[260px] sm:w-[290px] rounded-[28px] bg-gradient-to-br from-[#3290D2] to-[#1D6FA8] p-7 text-white flex flex-col justify-between hover-lift"
          >
            <div className="space-y-3">
              <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-[11px] font-medium">
                {items.length} sản phẩm
              </span>
              <h3 className="font-display font-semibold text-2xl tracking-tight leading-snug">
                Khám phá bộ sưu tập {category}
              </h3>
            </div>
            <div className="flex items-center justify-between pt-8">
              <span className="text-xs font-medium text-white/85">Thuê hoặc mua ngay</span>
              <span className="w-9 h-9 rounded-full bg-[#EB2F33] text-white flex items-center justify-center">
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </Link>
        )}

        {items.map((device, idx) => (
          <DeviceCard
            key={device.tokenId}
            device={device}
            index={idx}
            className="snap-start shrink-0 w-[270px] sm:w-[296px]"
          />
        ))}
      </div>
    </section>
  );
}

export function HomePage() {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);

  useEffect(() => {
    void apiFetch<PublicStats>("/api/stats/public").then(setStats).catch(() => {});
    void apiFetch<{ items: Device[] }>("/api/devices?status=Verified&mode=listed")
      .then((res) => setDevices(res.items))
      .catch(() => {});
    void apiFetch<{ items: ActivityLog[] }>("/api/orders/activity")
      .then((res) => setActivities(res.items.slice(0, 4)))
      .catch(() => {});
  }, []);

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, Device[]>();
    for (const cat of DEVICE_CATEGORIES) {
      map.set(cat, []);
    }
    for (const d of devices) {
      const arr = map.get(d.category) ?? [];
      arr.push(d);
      map.set(d.category, arr);
    }
    return Array.from(map.entries()).filter(([, list]) => list.length > 0);
  }, [devices]);

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-16">
        <section className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#3290D2] via-[#2A84C6] to-[#1D6CA6] px-8 py-14 sm:px-14 sm:py-18 text-white text-center shadow-lg shadow-[#3290D2]/15">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="max-w-3xl mx-auto space-y-5"
          >
            <h1 className="font-display font-semibold text-4xl sm:text-6xl tracking-tight leading-[1.08]">
              Mọi thiết bị công nghệ.
              <br />
              Thuê linh hoạt hoặc sở hữu ngay.
            </h1>
            <p className="text-white/85 text-base sm:text-lg font-normal leading-relaxed">
              Laptop, điện thoại flagship, máy ảnh, âm thanh, kính XR và phần cứng hiệu năng cao từ cộng đồng người dùng.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#EB2F33] hover:bg-[#D12327] text-white font-medium text-sm transition-all hover:scale-[1.03]"
              >
                Khám phá cửa hàng <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/lessor"
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-white text-slate-900 hover:bg-[#F8FAFC] font-medium text-sm transition-all hover:scale-[1.03]"
              >
                Ký gửi thiết bị
              </Link>
            </div>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mt-12 pt-8 border-t border-white/20 max-w-4xl mx-auto text-left">
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/15 px-5 py-4 hover-lift-sm">
              <span className="text-[11px] text-white/75 font-medium">ETH / USD</span>
              <p className="text-xl font-display font-semibold mt-1">
                ${stats ? stats.ethUsdPrice.toLocaleString() : "3,000"}
              </p>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/15 px-5 py-4 hover-lift-sm">
              <span className="text-[11px] text-white/75 font-medium">Thiết bị đang sẵn</span>
              <p className="text-xl font-display font-semibold mt-1">{stats?.verifiedDevices ?? devices.length}</p>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/15 px-5 py-4 hover-lift-sm">
              <span className="text-[11px] text-white/75 font-medium">Đơn đang thuê</span>
              <p className="text-xl font-display font-semibold mt-1">{stats?.activeRentals ?? 0}</p>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/15 px-5 py-4 hover-lift-sm">
              <span className="text-[11px] text-white/75 font-medium">Tổng giao dịch</span>
              <p className="text-xl font-display font-semibold mt-1">
                ${stats ? Number(stats.totalVolumeUsd).toLocaleString() : "0"}
              </p>
            </div>
          </div>
        </section>

        {groupedByCategory.length > 0 && (
          <section className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {groupedByCategory.map(([cat, list]) => (
                <Link
                  key={cat}
                  to={`/marketplace?category=${encodeURIComponent(cat)}`}
                  className="group rounded-[24px] border border-slate-200/75 bg-white p-4 text-center hover-lift flex flex-col items-center gap-3"
                >
                  <div className="w-full aspect-[4/3] rounded-2xl bg-[#F8FAFC] overflow-hidden">
                    {list[0]?.imageUrl && (
                      <img
                        src={resolveAssetUrl(list[0].imageUrl)}
                        alt={cat}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900 group-hover:text-[#3290D2] transition-colors">
                      {cat}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{list.length} thiết bị</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="space-y-14">
          {groupedByCategory.map(([cat, list], idx) => (
            <CategoryShelf key={cat} category={cat} items={list} featuredFirst={idx === 0} />
          ))}
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Link
            to="/lessor"
            className="lg:col-span-4 rounded-[28px] border border-slate-200/75 bg-white p-7 flex flex-col justify-between gap-6 hover-lift"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FEF2F2] text-[#EB2F33] flex items-center justify-center">
                <PlusCircle className="w-5 h-5" />
              </div>
              <h3 className="font-display font-semibold text-xl text-slate-900">Ký gửi &amp; Cho thuê</h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                Đưa thiết bị nhàn rỗi lên sàn để tạo thu nhập mỗi ngày hoặc chuyển nhượng nhanh chóng.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#EB2F33]">
              Bắt đầu ngay <ArrowRight className="w-4 h-4" />
            </span>
          </Link>

          <Link
            to="/swap"
            className="lg:col-span-4 rounded-[28px] border border-slate-200/75 bg-white p-7 flex flex-col justify-between gap-6 hover-lift"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-[#EBF5FC] text-[#3290D2] flex items-center justify-center">
                <ArrowLeftRight className="w-5 h-5" />
              </div>
              <h3 className="font-display font-semibold text-xl text-slate-900">Hoán đổi ETH / VUSD</h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                Chuyển đổi linh hoạt giữa ETH và VUSD để đặt cọc thuê hoặc thanh toán mọi thiết bị.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3290D2]">
              Mở cổng hoán đổi <ArrowRight className="w-4 h-4" />
            </span>
          </Link>

          <div className="lg:col-span-4 rounded-[28px] border border-slate-200/75 bg-white p-7 flex flex-col justify-between gap-4 hover-lift">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-xl text-slate-900">Vừa giao dịch</h3>
              <Link to="/activity" className="text-xs font-medium text-[#3290D2] hover:underline">
                Tất cả
              </Link>
            </div>
            <div className="space-y-2">
              {activities.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">Chưa có giao dịch mới.</p>
              ) : (
                activities.map((ev) => (
                  <Link
                    key={ev.id}
                    to={ev.token_id !== null ? `/device/${ev.token_id}` : "/activity"}
                    className="flex items-center justify-between text-xs px-3.5 py-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-[#EBF5FC]/60 transition-colors"
                  >
                    <div className="truncate pr-2">
                      <span className="font-medium text-slate-900">{EVENT_VI[ev.event_name] ?? ev.event_name}</span>
                      <span className="text-slate-400 ml-2 font-mono">{shortAddr(ev.actor)}</span>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#3290D2] shrink-0" />
                  </Link>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </PageTransition>
  );
}
