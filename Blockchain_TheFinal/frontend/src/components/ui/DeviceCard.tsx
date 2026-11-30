import { motion } from "framer-motion";
import { Heart, Lock, ShieldCheck } from "lucide-react";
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
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: Math.min(index * 0.04, 0.24) }}
      whileHover={{ y: -4 }}
      className="group relative rounded-[24px] border border-slate-200/70 bg-white hover:shadow-xl hover:shadow-slate-900/[0.06] transition-all duration-300 overflow-hidden flex flex-col"
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          void toggleWatchlist(device.tokenId);
        }}
        title={isSaved ? "Bỏ yêu thích" : "Yêu thích"}
        className={`absolute top-4 right-4 z-20 p-2 rounded-full backdrop-blur-md transition-colors ${
          isSaved
            ? "bg-[#EB2F33] text-white"
            : "bg-white/90 text-slate-400 hover:text-[#EB2F33]"
        }`}
      >
        <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-white" : ""}`} />
      </button>

      <Link to={`/device/${device.tokenId}`} className="flex-1 flex flex-col">
        <div className="relative aspect-[4/3] bg-[#F8FAFC] overflow-hidden">
          {device.imageUrl ? (
            <img
              src={resolveAssetUrl(device.imageUrl)}
              alt={device.name}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">Chưa có ảnh</div>
          )}
          <div className="absolute top-4 left-4 flex items-center gap-1.5">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/90 backdrop-blur-md text-slate-700">
              {device.category}
            </span>
            {device.status === "Verified" ? (
              <span
                title="Đã kiểm định"
                className="w-6 h-6 rounded-full bg-[#3290D2] text-white flex items-center justify-center shadow-sm"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
              </span>
            ) : (
              <StatusBadge label={device.status} />
            )}
          </div>
          {device.locked && (
            <div className="absolute bottom-3 left-4 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#EB2F33] text-white">
              <Lock className="w-3 h-3" /> Đang ký quỹ
            </div>
          )}
        </div>

        <div className="p-6 flex-1 flex flex-col justify-between gap-4">
          <div>
            <h3 className="font-display font-semibold text-lg tracking-tight text-slate-900 group-hover:text-[#3290D2] transition-colors truncate">
              {device.name}
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">{device.description}</p>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-baseline justify-between gap-2">
            {canRent ? (
              <div>
                <p className="text-lg font-display font-semibold text-slate-900">
                  ${Number(device.listing.dailyRentUsd).toLocaleString()}
                  <span className="text-xs font-normal text-slate-500"> / ngày</span>
                </p>
              </div>
            ) : (
              <p className="text-xs font-medium text-slate-500">
                {device.listing.active ? "Chỉ bán" : "Chưa niêm yết"}
              </p>
            )}

            {canBuy && (
              <p className="text-sm font-medium text-[#3290D2]">
                Mua ${Number(device.listing.salePriceUsd).toLocaleString()}
              </p>
            )}
            {!canBuy && canRent && (
              <p className="text-xs text-slate-400">
                Cọc ${Number(device.listing.depositUsd).toLocaleString()}
              </p>
            )}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
