import { motion } from "framer-motion";
import { ChevronRight, Heart, Lock, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useWeb3 } from "../../context/Web3Context";
import { resolveAssetUrl } from "../../lib/api";
import { Device } from "../../types";
import { StatusBadge } from "./StatusBadge";

export function DeviceCard({
  device,
  index = 0,
  className = "",
}: {
  device: Device;
  index?: number;
  className?: string;
}) {
  const { watchlist, toggleWatchlist } = useWeb3();
  const isSaved = watchlist.includes(device.tokenId);
  const canRent = device.listing.active && (device.listing.mode === "RentOnly" || device.listing.mode === "RentAndSale");
  const canBuy = device.listing.active && (device.listing.mode === "SaleOnly" || device.listing.mode === "RentAndSale");

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.2) }}
      className={`group relative rounded-[28px] border border-slate-200/75 bg-white hover-lift overflow-hidden flex flex-col ${className}`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          void toggleWatchlist(device.tokenId);
        }}
        title={isSaved ? "Bỏ yêu thích" : "Yêu thích"}
        className={`absolute top-4 right-4 z-20 p-2 rounded-full backdrop-blur-md transition-all ${
          isSaved
            ? "bg-[#EB2F33] text-white shadow-sm"
            : "bg-white/85 text-slate-400 hover:text-[#EB2F33] hover:scale-110"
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
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">Chưa có ảnh</div>
          )}
          <div className="absolute top-4 left-4 flex items-center gap-1.5">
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
            <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/90 backdrop-blur-md text-slate-700">
              {device.category}
            </span>
          </div>
          {device.locked && (
            <div className="absolute bottom-3 left-4 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#EB2F33] text-white shadow-sm">
              <Lock className="w-3 h-3" /> Đang ký quỹ
            </div>
          )}
        </div>

        <div className="p-6 flex-1 flex flex-col justify-between gap-4">
          <div>
            <h3 className="font-display font-semibold text-[17px] tracking-tight text-slate-900 group-hover:text-[#3290D2] transition-colors truncate">
              {device.name}
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">{device.description}</p>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
            <div>
              {canRent ? (
                <p className="text-base font-display font-semibold text-slate-900">
                  Từ ${Number(device.listing.dailyRentUsd).toLocaleString()}
                  <span className="text-xs font-normal text-slate-500">/ngày</span>
                </p>
              ) : (
                <p className="text-xs font-medium text-slate-500">
                  {device.listing.active ? "Chỉ bán" : "Chờ kiểm định"}
                </p>
              )}
              {canBuy && (
                <p className="text-xs font-medium text-[#3290D2] mt-0.5">
                  Mua ${Number(device.listing.salePriceUsd).toLocaleString()}
                </p>
              )}
            </div>

            <span className="w-8 h-8 rounded-full bg-[#F8FAFC] group-hover:bg-[#3290D2] text-slate-500 group-hover:text-white flex items-center justify-center transition-colors shrink-0">
              <ChevronRight className="w-4 h-4" />
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
