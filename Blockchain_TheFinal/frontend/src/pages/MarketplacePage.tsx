import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Heart, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { DeviceCard } from "../components/ui/DeviceCard";
import { PageTransition } from "../components/ui/PageTransition";
import { useWeb3 } from "../context/Web3Context";
import { apiFetch } from "../lib/api";
import { DEVICE_CATEGORIES } from "../lib/i18n";
import { Device } from "../types";

const CATEGORIES = ["Tất cả", ...DEVICE_CATEGORIES];
const MODES = [
  { id: "listed", label: "Đang mở bán" },
  { id: "rent", label: "Cho thuê" },
  { id: "sale", label: "Mua ngay" },
  { id: "watchlist", label: "Yêu thích" },
  { id: "", label: "Tất cả" },
];

export function MarketplacePage() {
  const { watchlist } = useWeb3();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = searchParams.get("category") || "Tất cả";

  const [devices, setDevices] = useState<Device[]>([]);
  const [category, setCategory] = useState(CATEGORIES.includes(initialCat) ? initialCat : "Tất cả");
  const [mode, setMode] = useState("listed");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const paramCat = searchParams.get("category") || "Tất cả";
    if (CATEGORIES.includes(paramCat)) setCategory(paramCat);
  }, [searchParams]);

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

  function selectCategory(cat: string) {
    setCategory(cat);
    if (cat === "Tất cả") {
      searchParams.delete("category");
    } else {
      searchParams.set("category", cat);
    }
    setSearchParams(searchParams, { replace: true });
  }

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <h1 className="text-4xl font-display font-semibold tracking-tight text-slate-900">Cửa hàng.</h1>
            {!loading && <span className="text-sm font-medium text-slate-400">{devices.length} thiết bị</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative hover-lift-sm rounded-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm thiết bị..."
                className="pl-10 pr-4 py-2 rounded-full border border-slate-200/80 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#3290D2] w-60"
              />
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="px-4 py-2 rounded-full border border-slate-200/80 bg-white text-sm text-slate-700 font-medium focus:outline-none focus:border-[#3290D2] hover-lift-sm"
            >
              <option value="newest">Mới nhất</option>
              <option value="rent_asc">Giá thuê tăng dần</option>
              <option value="rent_desc">Giá thuê giảm dần</option>
              <option value="sale_asc">Giá mua tăng dần</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  onClick={() => selectCategory(cat)}
                  className={`relative px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    active ? "text-white" : "text-slate-600 hover:text-slate-900 bg-white border border-slate-200/80 hover-lift-sm"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="market-cat-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#3290D2]"
                    />
                  )}
                  <span className="relative z-10">{cat}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-full bg-white border border-slate-200/80 flex-wrap">
            {MODES.map((m) => (
              <button
                key={m.label}
                onClick={() => setMode(m.id)}
                className={`px-3.5 py-1 rounded-full text-xs font-medium transition-colors inline-flex items-center gap-1 ${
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-80 rounded-[28px] bg-white border border-slate-200/70 animate-pulse" />
            ))}
          </div>
        ) : devices.length === 0 ? (
          <div className="rounded-[28px] border border-slate-200/70 bg-white p-14 text-center text-sm text-slate-500">
            Không tìm thấy thiết bị phù hợp.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {devices.map((d, idx) => (
              <DeviceCard key={d.tokenId} device={d} index={idx} />
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
