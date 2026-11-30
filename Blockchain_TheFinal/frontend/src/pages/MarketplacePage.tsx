import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Heart, Search, SlidersHorizontal } from "lucide-react";
import { DeviceCard } from "../components/ui/DeviceCard";
import { PageTransition } from "../components/ui/PageTransition";
import { useWeb3 } from "../context/Web3Context";
import { apiFetch } from "../lib/api";
import { Device } from "../types";

const CATEGORIES = ["Tất cả", "Laptop", "Máy ảnh", "Kính XR / VR", "Workstation GPU", "Flycam", "Tablet"];
const MODES = [
  { id: "listed", label: "Đang niêm yết" },
  { id: "rent", label: "Cho thuê" },
  { id: "sale", label: "Mua ký gửi" },
  { id: "watchlist", label: "Đã lưu" },
  { id: "", label: "Tất cả hộ chiếu" },
];

export function MarketplacePage() {
  const { watchlist } = useWeb3();
  const [devices, setDevices] = useState<Device[]>([]);
  const [category, setCategory] = useState("Tất cả");
  const [mode, setMode] = useState("listed");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (category !== "Tất cả") params.set("category", category);
    if (mode && mode !== "watchlist") params.set("mode", mode);
    if (search.trim()) params.set("search", search.trim());
    params.set("sort", sort);

    void apiFetch<{ items: Device[] }>(`/api/devices?${params.toString()}`)
      .then((res) => {
        const list =
          mode === "watchlist" ? res.items.filter((d) => watchlist.includes(d.tokenId)) : res.items;
        setDevices(list);
      })
      .finally(() => setLoading(false));
  }, [category, mode, search, sort, watchlist]);

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-extrabold text-slate-900">Sàn Thiết Bị Công Nghệ</h1>
            <p className="text-sm text-slate-600 mt-1">
              Thuê kèm đặt cọc bảo chứng hoặc mua đứt ký gửi qua hợp đồng thông minh.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm MacBook, Sony, RTX..."
                className="pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#3290D2] w-64 shadow-sm"
              />
            </div>
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white shadow-sm">
              <SlidersHorizontal className="w-4 h-4 text-slate-500" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="bg-transparent text-sm text-slate-700 font-medium focus:outline-none"
              >
                <option value="newest">Mới nhất</option>
                <option value="rent_asc">Giá thuê: Thấp đến Cao</option>
                <option value="rent_desc">Giá thuê: Cao đến Thấp</option>
                <option value="sale_asc">Giá mua: Thấp đến Cao</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`relative px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    active ? "text-white" : "text-slate-600 hover:text-slate-900 bg-white border border-slate-200"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="market-cat-pill"
                      transition={{ type: "spring", stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-xl bg-[#3290D2]"
                    />
                  )}
                  <span className="relative z-10">{cat}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-slate-200 shadow-sm flex-wrap">
            {MODES.map((m) => (
              <button
                key={m.label}
                onClick={() => setMode(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1 ${
                  mode === m.id ? "bg-[#EB2F33] text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {m.id === "watchlist" && <Heart className="w-3 h-3" />}
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-80 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : devices.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
            Không tìm thấy thiết bị nào phù hợp bộ lọc hiện tại.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {devices.map((d, idx) => (
              <DeviceCard key={d.tokenId} device={d} index={idx} />
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
