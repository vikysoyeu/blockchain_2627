import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, CheckCircle2, Cpu, Gavel, Lock, ShieldCheck, TrendingUp, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { DeviceCard } from "../components/ui/DeviceCard";
import { PageTransition } from "../components/ui/PageTransition";
import { apiFetch } from "../lib/api";
import { DEMO_WALLETS } from "../lib/i18n";
import { Device, PublicStats } from "../types";

const TRUST_STEPS = [
  {
    icon: Cpu,
    title: "Hộ chiếu NFT ERC-4907",
    desc: "Mỗi thiết bị được đúc thành 1 NFT với mã serial băm keccak256, tách biệt chủ sở hữu (ownerOf) và người thuê (userOf).",
  },
  {
    icon: ShieldCheck,
    title: "Kiểm định QA 5 hạng mục",
    desc: "Kiểm định viên độc lập đối chiếu serial, ngoại quan, hiệu năng và lưu biên bản JSON lên IPFS trước khi mở bán/cho thuê.",
  },
  {
    icon: Lock,
    title: "Ký quỹ đa tiền tệ & Pull-Payment",
    desc: "Đặt cọc thuê hoặc mua đứt bằng ETH (theo Oracle Chainlink) hoặc VUSD; tiền rút an toàn theo cơ chế tự rút.",
  },
  {
    icon: Gavel,
    title: "Bằng chứng IPFS & Trọng tài",
    desc: "Ảnh bàn giao và trả máy lưu bất biến trên IPFS; khi có tranh chấp, Trọng tài phân xử chia tỷ lệ ký quỹ công bằng.",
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-14">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#3290D2] via-[#287FBE] to-[#1D659C] p-8 sm:p-12 text-white shadow-xl shadow-[#3290D2]/20">
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/15 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#EB2F33]/25 blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-3xl">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-white text-xs font-mono mb-5 backdrop-blur-sm"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              ERC-721 + ERC-4907 · Tỷ giá Oracle Chainlink · Ký quỹ Smart Contract
            </motion.div>

            <h1 className="font-display font-extrabold text-3xl sm:text-5xl tracking-tight leading-[1.15] uppercase">
              THUÊ &amp; KÝ GỬI CÔNG NGHỆ{" "}
              <span className="inline-block bg-white text-[#3290D2] px-2.5 py-0.5 rounded-xl mt-1">
                MINH BẠCH ON-CHAIN
              </span>
            </h1>
            <p className="text-white/90 text-base sm:text-lg mt-4 leading-relaxed font-medium">
              Nền tảng cho thuê và mua bán ký gửi thiết bị công nghệ cao (MacBook, Máy ảnh, Kính XR, GPU AI) bảo vệ bởi
              Hộ chiếu NFT, Kiểm định viên độc lập và Hợp đồng ký quỹ Escrow.
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-7">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] text-white font-bold text-sm transition-colors shadow-lg shadow-black/20"
              >
                Khám phá thiết bị <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/guide"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-[#0F172A] hover:bg-[#F8FAFC] font-bold text-sm transition-colors shadow-sm"
              >
                <BookOpen className="w-4 h-4 text-[#3290D2]" /> Hướng dẫn &amp; Ví Demo
              </Link>
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 mt-10 pt-8 border-t border-white/20">
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 p-4">
              <span className="text-xs text-white/80 font-medium">Tỷ giá Oracle ETH / USD</span>
              <p className="text-xl font-mono font-bold text-white mt-1 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4" />
                ${stats ? stats.ethUsdPrice.toLocaleString() : "3,000"}
              </p>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 p-4">
              <span className="text-xs text-white/80 font-medium">Thiết bị đạt chuẩn QA</span>
              <p className="text-xl font-mono font-bold text-white mt-1">{stats?.verifiedDevices ?? "—"}</p>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 p-4">
              <span className="text-xs text-white/80 font-medium">Đơn thuê đang chạy</span>
              <p className="text-xl font-mono font-bold text-white mt-1">{stats?.activeRentals ?? "—"}</p>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 p-4">
              <span className="text-xs text-white/80 font-medium">Tổng giá trị ký quỹ</span>
              <p className="text-xl font-mono font-bold text-white mt-1">
                ${stats ? Number(stats.totalVolumeUsd).toLocaleString() : "0"}
              </p>
            </div>
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-display font-extrabold text-slate-900">Thiết bị nổi bật</h2>
              <p className="text-sm text-slate-600">Đã qua kiểm định QA và sẵn sàng thuê hoặc mua ký gửi ngay</p>
            </div>
            <Link
              to="/marketplace"
              className="text-sm font-bold text-[#EB2F33] hover:text-[#D12327] flex items-center gap-1"
            >
              Xem tất cả <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featured.map((d, idx) => (
              <DeviceCard key={d.tokenId} device={d} index={idx} />
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-display font-extrabold text-slate-900 mb-6">Kiến trúc Niềm tin 4 Lớp</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {TRUST_STEPS.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.title}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-[#3290D2]/50 transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#EBF5FC] border border-[#3290D2]/25 text-[#3290D2] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display font-bold text-slate-900">{s.title}</h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-display font-extrabold text-slate-900 flex items-center gap-2">
                <Users className="w-6 h-6 text-[#3290D2]" /> Hệ thống phân tách vai trò rõ ràng
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Không dùng mật khẩu truyền thống — kết nối ví nào sẽ mở đúng giao diện và quyền hạn của vai trò đó.
              </p>
            </div>
            <Link
              to="/guide"
              className="px-4 py-2 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white text-xs font-bold inline-flex items-center gap-1.5 self-start"
            >
              Lấy Private Key test từng vai trò <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {DEMO_WALLETS.map((w) => (
              <div key={w.accountIndex} className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#3290D2]">{w.accountIndex}</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {w.address.slice(0, 6)}...{w.address.slice(-4)}
                  </span>
                </div>
                <h3 className="font-display font-bold text-sm text-slate-900">{w.role}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{w.permissions}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PageTransition>
  );
}
