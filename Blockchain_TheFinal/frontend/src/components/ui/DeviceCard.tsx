import { motion } from "framer-motion";
import { Heart, Lock, ShieldCheck, Sparkles, Tag } from "lucide-react";
import { Link } from "react-router-dom";
import { useWeb3 } from "../../context/Web3Context";
import { resolveAssetUrl } from "../../lib/api";
import { Device } from "../../types";
import { StatusBadge } from "./StatusBadge";

export function DeviceCard({ device, index = 0 }: { device: Device; index?: number }) {
  const { watchlist, toggleWatchlist } = useWeb3();
  const isSaved = watchlist.includes(device.tokenId);
  const canRent = device.listing.active && (device.listing.mode === "RentOnly" || device.listing.mode === "RentAndSale");
  const canBuy = device.listing.active && (device.listing.mode === "SaleOnly" || device.listing.mode === "RentAndSale");

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: Math.min(index * 0.04, 0.24) }}
      whileHover={{ y: -4 }}
      className="group relative rounded-2xl border border-slate-200 bg-white hover:border-[#3290D2] hover:shadow-lg hover:shadow-[#3290D2]/10 transition-all overflow-hidden flex flex-col"
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          void toggleWatchlist(device.tokenId);
        }}
        title={isSaved ? "Bỏ khỏi danh sách yêu thích" : "Lưu vào yêu thích"}
        className={`absolute top-3 right-3 z-20 p-2 rounded-full border backdrop-blur-md transition-colors ${
          isSaved
            ? "bg-[#EB2F33] border-[#EB2F33] text-white"
            : "bg-white/90 border-slate-200 text-slate-500 hover:text-[#EB2F33]"
        }`}
      >
        <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-white" : ""}`} />
      </button>

      <Link to={`/device/${device.tokenId}`} className="flex-1 flex flex-col">
        <div className="relative aspect-[4/3] bg-[#F8FAFC] overflow-hidden border-b border-slate-100">
          {device.imageUrl ? (
            <img
              src={resolveAssetUrl(device.imageUrl)}
              alt={device.name}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">Chưa có ảnh</div>
          )}
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pr-10">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/95 text-slate-700 border border-slate-200 shadow-sm">
              {device.category}
            </span>
            {device.status === "Verified" ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#3290D2] text-white shadow-sm">
                <ShieldCheck className="w-3 h-3" /> Đạt chuẩn QA
              </span>
            ) : (
              <StatusBadge label={device.status} />
            )}
          </div>
          {device.locked && (
            <div className="absolute bottom-3 left-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EB2F33] text-white shadow-sm">
              <Lock className="w-3 h-3" /> Đang ký quỹ
            </div>
          )}
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base text-slate-900 group-hover:text-[#3290D2] transition-colors truncate">
                {device.name}
              </h3>
              <span className="font-mono text-xs text-slate-400 shrink-0">#{device.tokenId}</span>
            </div>
            <p className="text-xs text-slate-600 mt-1 line-clamp-2">{device.description}</p>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-end justify-between gap-2">
            {canRent ? (
              <div>
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Giá thuê từ</span>
                <p className="text-base font-display font-extrabold text-[#3290D2]">
                  ${Number(device.listing.dailyRentUsd).toLocaleString()}
                  <span className="text-xs font-medium text-slate-500">/ngày</span>
                </p>
              </div>
            ) : (
              <div>
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Hình thức</span>
                <p className="text-xs font-semibold text-slate-600">
                  {device.listing.active ? "Chỉ bán ký gửi" : "Chưa niêm yết"}
                </p>
              </div>
            )}

            {canBuy && (
              <div className="text-right">
                <span className="inline-flex items-center gap-1 text-[11px] text-[#EB2F33] font-semibold">
                  <Tag className="w-3 h-3" /> Mua đứt
                </span>
                <p className="text-sm font-mono font-bold text-slate-900">
                  ${Number(device.listing.salePriceUsd).toLocaleString()}
                </p>
              </div>
            )}
            {!canBuy && canRent && (
              <div className="text-right">
                <span className="inline-flex items-center gap-1 text-[11px] text-[#3290D2] font-semibold">
                  <Sparkles className="w-3 h-3" /> ERC-4907
                </span>
                <p className="text-xs font-mono text-slate-600">
                  Cọc ${Number(device.listing.depositUsd).toLocaleString()}
                </p>
              </div>
            )}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
