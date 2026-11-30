import { useCallback, useEffect, useState } from "react";
import { MaxUint256, parseEther, ZeroAddress } from "ethers";
import { Award, Calendar, CheckCircle2, ExternalLink, Heart, Lock, PlusCircle, ShieldCheck, ShoppingBag, Sparkles } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { PageTransition } from "../components/ui/PageTransition";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../context/ToastContext";
import { useWeb3 } from "../context/Web3Context";
import { apiFetch, resolveAssetUrl, shortAddr } from "../lib/api";
import { DEPLOYED, getContractSet, parseWeb3Error } from "../lib/contracts";
import { CHECKLIST_LABELS, EVENT_VI } from "../lib/i18n";
import { ActivityLog, Device, InspectionReport } from "../types";

interface DetailResponse {
  device: Device;
  activity: ActivityLog[];
  reputation: { completedOrders: number; disputesLost: number };
  inspectionReport: InspectionReport | null;
}

export function DeviceDetailPage() {
  const { tokenId } = useParams();
  const navigate = useNavigate();
  const { account, signer, watchlist, toggleWatchlist, connect, refreshBalances, syncBackend } = useWeb3();
  const { pushToast, updateToast } = useToast();

  const [detail, setDetail] = useState<DetailResponse | null>(null);
  const [ethPrice, setEthPrice] = useState(3000);
  const [tab, setTab] = useState<"rent" | "buy">("rent");
  const [days, setDays] = useState(3);
  const [payWithEth, setPayWithEth] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!tokenId) return;
    const [d, stats] = await Promise.all([
      apiFetch<DetailResponse>(`/api/devices/${tokenId}`),
      apiFetch<{ ethUsdPrice: number }>("/api/stats/public"),
    ]);
    setDetail(d);
    setEthPrice(stats.ethUsdPrice || 3000);
    if (d.device.listing.mode === "SaleOnly") setTab("buy");
    else setDays(Math.max(d.device.listing.minDays || 1, 3));
  }, [tokenId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!detail) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="h-96 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  const { device, activity, reputation, inspectionReport } = detail;
  const isOwner = Boolean(account && account.toLowerCase() === device.owner.toLowerCase());
  const isSaved = watchlist.includes(device.tokenId);
  const canRent = device.listing.active && (device.listing.mode === "RentOnly" || device.listing.mode === "RentAndSale");
  const canBuy = device.listing.active && (device.listing.mode === "SaleOnly" || device.listing.mode === "RentAndSale");

  const dailyUsd = Number(device.listing.dailyRentUsd || 0);
  const depositUsd = Number(device.listing.depositUsd || 0);
  const rentUsd = dailyUsd * days;
  const totalRentUsd = rentUsd + depositUsd;
  const saleUsd = Number(device.listing.salePriceUsd || 0);
  const usdToEthDisplay = (usd: number) => (usd / ethPrice).toFixed(4);

  async function handleImportMetaMask() {
    const eth = (window as unknown as { ethereum?: { request: (a: { method: string; params: unknown }) => Promise<boolean> } }).ethereum;
    if (!eth) return;
    try {
      await eth.request({
        method: "wallet_watchAsset",
        params: {
          type: "ERC721",
          options: { address: DEPLOYED.contracts.DevicePassport, tokenId: String(device.tokenId) },
        },
      });
      pushToast({ type: "success", title: `Đã thêm Hộ chiếu #${device.tokenId} vào MetaMask` });
    } catch (err) {
      pushToast({ type: "error", title: "Không thể import vào MetaMask", description: parseWeb3Error(err) });
    }
  }

  async function handleRent() {
    if (!signer || !account) {
      await connect();
      return;
    }
    setBusy(true);
    const toastId = pushToast({ type: "pending", title: "Đang chuẩn bị giao dịch ký quỹ thuê..." });
    try {
      const { escrow, vusd } = getContractSet(signer);
      const totalWeiUsd = parseEther(totalRentUsd.toString());

      if (payWithEth) {
        const requiredEth = (await escrow.usdToEth(totalWeiUsd)) as bigint;
        updateToast(toastId, { title: "Xác nhận ký quỹ ETH trên MetaMask..." });
        await (await escrow.startRental(device.tokenId, days, true, { value: requiredEth })).wait();
      } else {
        const allowance = (await vusd.allowance(account, DEPLOYED.contracts.VoltVaultEscrow)) as bigint;
        if (allowance < totalWeiUsd) {
          updateToast(toastId, { title: "Đang cấp quyền VUSD cho Escrow..." });
          await (await vusd.approve(DEPLOYED.contracts.VoltVaultEscrow, MaxUint256)).wait();
        }
        updateToast(toastId, { title: "Xác nhận thuê bằng VUSD trên MetaMask..." });
        await (await escrow.startRental(device.tokenId, days, false)).wait();
      }

      await syncBackend();
      await refreshBalances();
      await load();
      updateToast(toastId, { type: "success", title: "Ký quỹ thuê thành công!", description: "Đang chuyển sang trang Người thuê..." });
      setTimeout(() => navigate("/renter"), 900);
    } catch (err) {
      updateToast(toastId, { type: "error", title: "Thuê thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleBuyout() {
    if (!signer || !account) {
      await connect();
      return;
    }
    setBusy(true);
    const toastId = pushToast({ type: "pending", title: "Đang chuẩn bị mua ký gửi..." });
    try {
      const { escrow, vusd } = getContractSet(signer);
      const saleWeiUsd = parseEther(saleUsd.toString());

      if (payWithEth) {
        const requiredEth = (await escrow.usdToEth(saleWeiUsd)) as bigint;
        updateToast(toastId, { title: "Xác nhận thanh toán ETH trên MetaMask..." });
        await (await escrow.buyConsignment(device.tokenId, true, { value: requiredEth })).wait();
      } else {
        const allowance = (await vusd.allowance(account, DEPLOYED.contracts.VoltVaultEscrow)) as bigint;
        if (allowance < saleWeiUsd) {
          updateToast(toastId, { title: "Đang cấp quyền VUSD cho Escrow..." });
          await (await vusd.approve(DEPLOYED.contracts.VoltVaultEscrow, MaxUint256)).wait();
        }
        updateToast(toastId, { title: "Xác nhận mua bằng VUSD trên MetaMask..." });
        await (await escrow.buyConsignment(device.tokenId, false)).wait();
      }

      await syncBackend();
      await refreshBalances();
      await load();
      updateToast(toastId, { type: "success", title: "Đã ký quỹ mua thiết bị!", description: "Hãy xác nhận khi nhận hàng." });
      setTimeout(() => navigate("/renter"), 900);
    } catch (err) {
      updateToast(toastId, { type: "error", title: "Mua thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  const hasActiveUser = device.activeUser && device.activeUser !== ZeroAddress.toLowerCase();

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-sm">
              <img
                src={resolveAssetUrl(device.imageUrl)}
                alt={device.name}
                className="w-full aspect-[4/3] object-cover bg-[#F8FAFC]"
              />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusBadge label={device.status} />
                  {device.locked && <StatusBadge label="Locked" />}
                  <span className="text-xs font-mono text-slate-500">Hộ chiếu #{device.tokenId}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleWatchlist(device.tokenId)}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                      isSaved
                        ? "bg-[#FEF2F2] border-[#EB2F33]/30 text-[#EB2F33]"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-[#EB2F33]" : ""}`} /> {isSaved ? "Đã lưu" : "Lưu"}
                  </button>
                  <button
                    onClick={handleImportMetaMask}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-[#3290D2]/30 bg-[#EBF5FC] text-[#3290D2] text-xs font-semibold hover:bg-[#3290D2] hover:text-white transition-colors"
                  >
                    <PlusCircle className="w-3.5 h-3.5" /> Thêm vào MetaMask
                  </button>
                  <a
                    href={resolveAssetUrl(device.tokenUri)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-mono text-[#3290D2] hover:underline"
                  >
                    IPFS JSON <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <div>
                <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900">{device.name}</h1>
                <p className="text-sm text-slate-600 mt-2">{device.description}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {Object.entries(device.specs).map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
                    <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">{k}</span>
                    <p className="text-xs font-bold text-slate-800 mt-1">{v}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                <div>
                  <span className="text-slate-500 block">Chủ sở hữu (Chủ máy / Ký gửi)</span>
                  <span className="text-slate-900 font-semibold">{shortAddr(device.owner)}</span>
                  <span className="ml-2 inline-flex items-center gap-1 text-[#3290D2] font-semibold">
                    <Award className="w-3.5 h-3.5" /> {reputation.completedOrders} đơn tốt · {reputation.disputesLost} thua
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Người đang thuê (ERC-4907)</span>
                  <span className="text-[#3290D2] font-semibold">
                    {hasActiveUser
                      ? `${shortAddr(device.activeUser)} (đến ${new Date(device.userExpires * 1000).toLocaleDateString("vi-VN")})`
                      : "Đang trống — Sẵn sàng"}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-500 block">Mã băm Serial On-Chain (keccak256)</span>
                  <span className="text-slate-700 break-all">{device.serialHash}</span>
                </div>
              </div>
            </div>

            {inspectionReport?.checklist && (
              <div className="rounded-2xl border border-[#3290D2]/30 bg-white p-6 space-y-3 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#3290D2]" /> Hồ sơ Kiểm định Kỹ thuật (IPFS)
                  </h2>
                  <a
                    href={resolveAssetUrl(device.inspectionReportCid)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-mono text-[#3290D2] hover:underline inline-flex items-center gap-1"
                  >
                    Biên bản gốc <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CHECKLIST_LABELS.map((item) => {
                    const ok = Boolean(inspectionReport.checklist?.[item.key]);
                    return (
                      <div
                        key={item.key}
                        className="flex items-center gap-2 text-xs px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200"
                      >
                        <CheckCircle2 className={`w-4 h-4 shrink-0 ${ok ? "text-[#3290D2]" : "text-slate-300"}`} />
                        <span className={ok ? "text-slate-800 font-medium" : "text-slate-400"}>{item.label}</span>
                      </div>
                    );
                  })}
                </div>
                {inspectionReport.notes && (
                  <p className="text-xs text-slate-600 bg-[#EBF5FC] px-3 py-2 rounded-xl">
                    Ghi chú Kiểm định viên: {inspectionReport.notes}
                  </p>
                )}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-display font-bold text-lg text-slate-900 mb-3">Lịch sử Giao dịch On-Chain</h2>
              {activity.length === 0 ? (
                <p className="text-xs text-slate-500">Chưa có sự kiện nào được ghi nhận.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {activity.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between text-xs py-2.5 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200"
                    >
                      <div>
                        <span className="font-bold text-[#3290D2]">{EVENT_VI[ev.event_name] ?? ev.event_name}</span>
                        <span className="text-slate-500 ml-2 font-mono">{shortAddr(ev.actor)}</span>
                      </div>
                      <span className="font-mono text-slate-500">Block #{ev.block_number}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-lg shadow-slate-900/5">
              {device.status !== "Verified" ? (
                <div className="text-center py-6 space-y-2">
                  <ShieldCheck className="w-10 h-10 text-[#3290D2] mx-auto" />
                  <h3 className="font-display font-bold text-slate-900">Đang chờ Kiểm định viên QA</h3>
                  <p className="text-xs text-slate-600">
                    Thiết bị phải được Kiểm định viên xác thực hợp lệ trên chuỗi trước khi mở thuê hoặc ký gửi.
                  </p>
                </div>
              ) : !device.listing.active ? (
                <div className="text-center py-6 space-y-2">
                  <Lock className="w-10 h-10 text-slate-400 mx-auto" />
                  <h3 className="font-display font-bold text-slate-900">Chưa mở niêm yết</h3>
                  <p className="text-xs text-slate-600">Chủ máy hiện chưa bật trạng thái cho thuê hoặc bán ký gửi.</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F8FAFC] border border-slate-200">
                    <button
                      disabled={!canRent}
                      onClick={() => setTab("rent")}
                      className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                        tab === "rent" ? "bg-[#3290D2] text-white" : "text-slate-600 disabled:opacity-35"
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5" /> Thuê (ERC-4907)
                    </button>
                    <button
                      disabled={!canBuy}
                      onClick={() => setTab("buy")}
                      className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                        tab === "buy" ? "bg-[#EB2F33] text-white" : "text-slate-600 disabled:opacity-35"
                      }`}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" /> Mua ký gửi
                    </button>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-2">Đồng tiền thanh toán</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setPayWithEth(true)}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors ${
                          payWithEth
                            ? "border-[#3290D2] bg-[#EBF5FC] text-[#1D6FA8]"
                            : "border-slate-200 bg-[#F8FAFC] text-slate-600"
                        }`}
                      >
                        ETH (Oracle ${ethPrice.toLocaleString()})
                      </button>
                      <button
                        onClick={() => setPayWithEth(false)}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors ${
                          !payWithEth
                            ? "border-[#3290D2] bg-[#EBF5FC] text-[#1D6FA8]"
                            : "border-slate-200 bg-[#F8FAFC] text-slate-600"
                        }`}
                      >
                        VUSD (1:1 USD)
                      </button>
                    </div>
                  </div>

                  {tab === "rent" && canRent ? (
                    <div className="space-y-4">
                      <div>
                        <div className="flex justify-between text-xs mb-2">
                          <span className="text-slate-600 font-medium">Thời hạn thuê</span>
                          <span className="font-mono font-bold text-[#3290D2]">{days} ngày</span>
                        </div>
                        <input
                          type="range"
                          min={device.listing.minDays || 1}
                          max={device.listing.maxDays || 30}
                          value={days}
                          onChange={(e) => setDays(Number(e.target.value))}
                          className="w-full accent-[#3290D2]"
                        />
                        <div className="flex justify-between text-[11px] text-slate-500 font-mono mt-1">
                          <span>Tối thiểu {device.listing.minDays} ngày</span>
                          <span>Tối đa {device.listing.maxDays} ngày</span>
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2 text-sm">
                        <div className="flex justify-between text-slate-700">
                          <span>Tiền thuê (${dailyUsd} x {days} ngày)</span>
                          <span className="font-mono font-semibold">${rentUsd.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-slate-700">
                          <span>Tiền cọc thế chấp (hoàn lại khi trả)</span>
                          <span className="font-mono font-semibold">${depositUsd.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-xs text-slate-500">
                          <span>Phí phạt trễ hạn mỗi ngày</span>
                          <span className="font-mono">${device.listing.lateFeePerDayUsd}/ngày</span>
                        </div>
                        <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900">
                          <span>Tổng cần ký quỹ</span>
                          <span className="font-mono text-[#EB2F33]">
                            ${totalRentUsd.toLocaleString()}{" "}
                            <span className="text-xs text-slate-500 font-normal">
                              ({payWithEth ? `${usdToEthDisplay(totalRentUsd)} ETH` : `${totalRentUsd} VUSD`})
                            </span>
                          </span>
                        </div>
                      </div>

                      {device.locked ? (
                        <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#EB2F33]/25 text-xs text-[#EB2F33] font-medium text-center">
                          Thiết bị đang được khóa trong một hợp đồng ký quỹ khác.
                        </div>
                      ) : isOwner ? (
                        <div className="p-3 rounded-xl bg-[#EBF5FC] border border-[#3290D2]/30 text-xs text-[#1D6FA8] font-medium text-center">
                          Bạn là chủ sở hữu thiết bị này. Hãy chuyển sang ví Người thuê để đặt thuê.
                        </div>
                      ) : (
                        <button
                          disabled={busy}
                          onClick={handleRent}
                          className="w-full py-3 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] disabled:opacity-50 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-md shadow-[#EB2F33]/20"
                        >
                          <Sparkles className="w-4 h-4" />
                          {busy ? "Đang xử lý..." : account ? "Ký quỹ & Thuê ngay" : "Kết nối ví để thuê"}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2 text-sm">
                        <div className="flex justify-between text-slate-700">
                          <span>Giá mua đứt ký gửi</span>
                          <span className="font-mono font-semibold">${saleUsd.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-xs text-slate-500">
                          <span>Thời gian kiểm tra bảo hành</span>
                          <span className="font-mono">3 ngày</span>
                        </div>
                        <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900">
                          <span>Tổng thanh toán</span>
                          <span className="font-mono text-[#EB2F33]">
                            {payWithEth ? `${usdToEthDisplay(saleUsd)} ETH` : `${saleUsd} VUSD`}
                          </span>
                        </div>
                      </div>

                      {device.locked ? (
                        <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#EB2F33]/25 text-xs text-[#EB2F33] font-medium text-center">
                          Đang có giao dịch ký quỹ khác chưa hoàn tất.
                        </div>
                      ) : isOwner ? (
                        <div className="p-3 rounded-xl bg-[#EBF5FC] border border-[#3290D2]/30 text-xs text-[#1D6FA8] font-medium text-center">
                          Bạn là chủ thiết bị này. Hãy đổi sang ví Người mua để thử tính năng mua.
                        </div>
                      ) : (
                        <button
                          disabled={busy}
                          onClick={handleBuyout}
                          className="w-full py-3 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] disabled:opacity-50 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-md shadow-[#EB2F33]/20"
                        >
                          <ShoppingBag className="w-4 h-4" />
                          {busy ? "Đang xử lý..." : account ? "Mua ngay với Escrow" : "Kết nối ví để mua"}
                        </button>
                      )}
                    </div>
                  )}

                  {!payWithEth && account && (
                    <p className="text-[11px] text-slate-500 text-center">
                      Thiếu VUSD?{" "}
                      <button onClick={() => navigate("/swap")} className="text-[#3290D2] font-semibold hover:underline">
                        Nhận 5,000 VUSD miễn phí hoặc Swap ETH &rarr;
                      </button>
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
