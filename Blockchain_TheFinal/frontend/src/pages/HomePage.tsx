import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { DeviceCard } from "../components/ui/DeviceCard";
import { PageTransition } from "../components/ui/PageTransition";
import { apiFetch } from "../lib/api";
import { Device, PublicStats } from "../types";

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: "Kiểm định chính hãng",
    desc: "Mỗi thiết bị đều trải qua quy trình kiểm tra 5 bước trước khi lên kệ.",
  },
  {
    icon: Lock,
    title: "Ký quỹ an toàn",
    desc: "Thanh toán và đặt cọc được bảo vệ tự động cho đến khi hoàn tất bàn giao.",
  },
  {
    icon: Sparkles,
    title: "Thuê hoặc sở hữu",
    desc: "Linh hoạt thuê ngắn ngày hoặc mua đứt thiết bị với mức giá minh bạch.",
  },
];

export function HomePage() {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [featured, setFeatured] = useState<Device[]>([]);

  useEffect(() => {
    void apiFetch<PublicStats>("/api/stats/public").then(setStats).catch(() => {});
    void apiFetch<{ items: Device[] }>("/api/devices?status=Verified&mode=listed")
      .then((res) => setFeatured(res.items.slice(0, 4)))
      .catch(() => {});
  }, []);

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-16">
        <section className="relative overflow-hidden rounded-[32px] bg-[#3290D2] px-8 py-14 sm:px-14 sm:py-20 text-white text-center shadow-sm">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="max-w-2xl mx-auto space-y-5"
          >
            <h1 className="font-display font-semibold text-4xl sm:text-6xl tracking-tight leading-[1.08]">
              Công nghệ đỉnh cao.
              <br />
              Thuê hoặc sở hữu ngay.
            </h1>
            <p className="text-white/85 text-base sm:text-lg font-normal leading-relaxed">
              MacBook Pro, máy ảnh Sony Alpha, kính XR và workstation AI được kiểm định độc lập.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#EB2F33] hover:bg-[#D12327] text-white font-medium text-sm transition-colors"
              >
                Khám phá cửa hàng <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/lessor"
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-white text-slate-900 hover:bg-[#F8FAFC] font-medium text-sm transition-colors"
              >
                Ký gửi thiết bị
              </Link>
            </div>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-14 pt-8 border-t border-white/20 max-w-4xl mx-auto text-left">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md px-5 py-4">
              <span className="text-[11px] text-white/75 font-medium">ETH / USD</span>
              <p className="text-xl font-display font-semibold mt-1">
                ${stats ? stats.ethUsdPrice.toLocaleString() : "3,000"}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md px-5 py-4">
              <span className="text-[11px] text-white/75 font-medium">Thiết bị đạt chuẩn</span>
              <p className="text-xl font-display font-semibold mt-1">{stats?.verifiedDevices ?? "—"}</p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md px-5 py-4">
              <span className="text-[11px] text-white/75 font-medium">Đơn đang thuê</span>
              <p className="text-xl font-display font-semibold mt-1">{stats?.activeRentals ?? "—"}</p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md px-5 py-4">
              <span className="text-[11px] text-white/75 font-medium">Tổng giao dịch</span>
              <p className="text-xl font-display font-semibold mt-1">
                ${stats ? Number(stats.totalVolumeUsd).toLocaleString() : "0"}
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-8">
          <div className="flex items-end justify-between">
            <h2 className="text-3xl font-display font-semibold tracking-tight text-slate-900">Nổi bật hôm nay.</h2>
            <Link
              to="/marketplace"
              className="text-sm font-medium text-[#3290D2] hover:underline inline-flex items-center gap-1"
            >
              Xem tất cả <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featured.map((d, idx) => (
              <DeviceCard key={d.tokenId} device={d} index={idx} />
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-[24px] border border-slate-200/70 bg-white p-7 space-y-3"
              >
                <Icon className="w-6 h-6 text-[#3290D2]" />
                <h3 className="font-display font-semibold text-lg text-slate-900">{item.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </section>
      </div>
    </PageTransition>
  );
}
