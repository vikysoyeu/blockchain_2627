import { useCallback, useEffect, useState } from "react";
import { MaxUint256, parseEther, ZeroAddress } from "ethers";
import { ArrowLeft, Award, Calendar, CheckCircle2, ExternalLink, Heart, Lock, PlusCircle, ShieldCheck, ShoppingBag } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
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
        <div className="h-96 rounded-[28px] bg-white border border-slate-200/70 animate-pulse" />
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
      pushToast({ type: "success", title: `Đã thêm #${device.tokenId} vào MetaMask` });
    } catch (err) {
      pushToast({ type: "error", title: "Không thể thêm vào ví", description: parseWeb3Error(err) });
    }
  }

  async function handleRent() {
    if (!signer || !account) {
      await connect();
      return;
    }
    setBusy(true);
    const toastId = pushToast({ type: "pending", title: "Đang xử lý đơn thuê..." });
    try {
      const { escrow, vusd } = getContractSet(signer);
      const totalWeiUsd = parseEther(totalRentUsd.toString());

      if (payWithEth) {
        const requiredEth = (await escrow.usdToEth(totalWeiUsd)) as bigint;
        await (await escrow.startRental(device.tokenId, days, true, { value: requiredEth })).wait();
      } else {
        const allowance = (await vusd.allowance(account, DEPLOYED.contracts.VoltVaultEscrow)) as bigint;
        if (allowance < totalWeiUsd) {
          await (await vusd.approve(DEPLOYED.contracts.VoltVaultEscrow, MaxUint256)).wait();
        }
        await (await escrow.startRental(device.tokenId, days, false)).wait();
      }

      await syncBackend();
      await refreshBalances();
      await load();
      updateToast(toastId, { type: "success", title: "Đặt thuê thành công" });
      setTimeout(() => navigate("/renter"), 800);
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
    const toastId = pushToast({ type: "pending", title: "Đang xử lý đơn mua..." });
    try {
      const { escrow, vusd } = getContractSet(signer);
      const saleWeiUsd = parseEther(saleUsd.toString());

      if (payWithEth) {
        const requiredEth = (await escrow.usdToEth(saleWeiUsd)) as bigint;
        await (await escrow.buyConsignment(device.tokenId, true, { value: requiredEth })).wait();
      } else {
        const allowance = (await vusd.allowance(account, DEPLOYED.contracts.VoltVaultEscrow)) as bigint;
        if (allowance < saleWeiUsd) {
          await (await vusd.approve(DEPLOYED.contracts.VoltVaultEscrow, MaxUint256)).wait();
        }
        await (await escrow.buyConsignment(device.tokenId, false)).wait();
      }

      await syncBackend();
      await refreshBalances();
      await load();
      updateToast(toastId, { type: "success", title: "Đã thanh toán ký quỹ" });
      setTimeout(() => navigate("/renter"), 800);
    } catch (err) {
      updateToast(toastId, { type: "error", title: "Mua thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  const hasActiveUser = device.activeUser && device.activeUser !== ZeroAddress.toLowerCase();

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200/80 bg-white text-xs font-medium text-slate-600 hover:text-slate-900 hover-lift-sm"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Cửa hàng
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-[28px] border border-slate-200/75 bg-white overflow-hidden hover-lift">
              <img
                src={resolveAssetUrl(device.imageUrl)}
                alt={device.name}
                className="w-full aspect-[4/3] object-cover bg-[#F8FAFC]"
              />
            </div>

            <div className="rounded-[28px] border border-slate-200/75 bg-white p-7 space-y-6 hover-lift">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusBadge label={device.status} />
                  {device.locked && <StatusBadge label="Locked" />}
                  <span className="text-xs font-mono text-slate-400">#{device.tokenId}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleWatchlist(device.tokenId)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      isSaved
                        ? "bg-[#FEF2F2] text-[#EB2F33]"
                        : "bg-[#F8FAFC] text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-[#EB2F33]" : ""}`} /> {isSaved ? "Đã thích" : "Thích"}
                  </button>
                  <button
                    onClick={handleImportMetaMask}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EBF5FC] text-[#3290D2] text-xs font-medium hover:bg-[#3290D2] hover:text-white transition-colors"
                  >
                    <PlusCircle className="w-3.5 h-3.5" /> Thêm vào ví
                  </button>
                  <a
                    href={resolveAssetUrl(device.tokenUri)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F8FAFC] text-xs font-medium text-slate-600 hover:text-[#3290D2]"
                  >
                    Metadata <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div>
                <h1 className="text-3xl font-display font-semibold tracking-tight text-slate-900">{device.name}</h1>
                <p className="text-sm text-slate-500 mt-2 leading-relaxed">{device.description}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(device.specs).map(([k, v]) => (
                  <div key={k} className="rounded-2xl bg-[#F8FAFC] border border-slate-200/50 p-3.5 hover-lift-sm">
                    <span className="text-[11px] text-slate-400 font-medium">{k}</span>
                    <p className="text-xs font-semibold text-slate-900 mt-1">{v}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-[#F8FAFC] p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
                <div>
                  <span className="text-slate-400 block mb-1">Chủ sở hữu</span>
                  <span className="text-slate-900 font-medium">{shortAddr(device.owner)}</span>
                  <span className="ml-2 inline-flex items-center gap-1 text-[#3290D2]">
                    <Award className="w-3.5 h-3.5" /> {reputation.completedOrders} tốt
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">Quyền sử dụng hiện tại</span>
                  <span className="text-[#3290D2] font-medium">
                    {hasActiveUser
                      ? `${shortAddr(device.activeUser)} (${new Date(device.userExpires * 1000).toLocaleDateString("vi-VN")})`
                      : "Sẵn sàng"}
                  </span>
                </div>
              </div>
            </div>

            {inspectionReport?.checklist && (
              <div className="rounded-[28px] border border-slate-200/75 bg-white p-7 space-y-4 hover-lift">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-semibold text-lg text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#3290D2]" /> Chứng nhận kiểm định
                  </h2>
                  <a
                    href={resolveAssetUrl(device.inspectionReportCid)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-[#3290D2] hover:underline inline-flex items-center gap-1"
                  >
                    Biên bản <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CHECKLIST_LABELS.map((item) => {
                    const ok = Boolean(inspectionReport.checklist?.[item.key]);
                    return (
                      <div
                        key={item.key}
                        className="flex items-center gap-2.5 text-xs px-4 py-3 rounded-2xl bg-[#F8FAFC] border border-slate-200/50 hover-lift-sm"
                      >
                        <CheckCircle2 className={`w-4 h-4 shrink-0 ${ok ? "text-[#3290D2]" : "text-slate-300"}`} />
                        <span className={ok ? "text-slate-800 font-medium" : "text-slate-400"}>{item.label}</span>
                      </div>
                    );
                  })}
                </div>
                {inspectionReport.notes && (
                  <p className="text-xs text-slate-600 bg-[#EBF5FC] px-4 py-3 rounded-2xl">
                    {inspectionReport.notes}
                  </p>
                )}
              </div>
            )}

            <div className="rounded-[28px] border border-slate-200/75 bg-white p-7 hover-lift">
              <h2 className="font-display font-semibold text-lg text-slate-900 mb-4">Lịch sử thiết bị</h2>
              {activity.length === 0 ? (
                <p className="text-xs text-slate-400">Chưa có giao dịch.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {activity.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between text-xs py-3 px-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/40 hover-lift-sm"
                    >
                      <div>
                        <span className="font-medium text-[#3290D2]">{EVENT_VI[ev.event_name] ?? ev.event_name}</span>
                        <span className="text-slate-400 ml-2 font-mono">{shortAddr(ev.actor)}</span>
                      </div>
                      <span className="font-mono text-slate-400">#{ev.block_number}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="sticky top-20 rounded-[28px] border border-slate-200/75 bg-white p-7 space-y-6 hover-lift">
              {device.status !== "Verified" ? (
                <div className="text-center py-8 space-y-2">
                  <ShieldCheck className="w-9 h-9 text-[#3290D2] mx-auto" />
                  <h3 className="font-display font-semibold text-slate-900">Đang chờ kiểm định</h3>
                </div>
              ) : !device.listing.active ? (
                <div className="text-center py-8 space-y-2">
                  <Lock className="w-9 h-9 text-slate-300 mx-auto" />
                  <h3 className="font-display font-semibold text-slate-900">Chưa niêm yết</h3>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-full bg-[#F8FAFC]">
                    <button
                      disabled={!canRent}
                      onClick={() => setTab("rent")}
                      className={`py-2 rounded-full text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                        tab === "rent" ? "bg-[#3290D2] text-white" : "text-slate-600 disabled:opacity-35"
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5" /> Thuê
                    </button>
                    <button
                      disabled={!canBuy}
                      onClick={() => setTab("buy")}
                      className={`py-2 rounded-full text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                        tab === "buy" ? "bg-[#EB2F33] text-white" : "text-slate-600 disabled:opacity-35"
                      }`}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" /> Mua ngay
                    </button>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-500 block mb-2">Thanh toán bằng</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setPayWithEth(true)}
                        className={`py-2.5 px-3 rounded-2xl border text-xs font-medium transition-all hover-lift-sm ${
                          payWithEth
                            ? "border-[#3290D2] bg-[#EBF5FC] text-[#1D6FA8]"
                            : "border-slate-200 bg-[#F8FAFC] text-slate-600"
                        }`}
                      >
                        ETH (${ethPrice.toLocaleString()})
                      </button>
                      <button
                        onClick={() => setPayWithEth(false)}
                        className={`py-2.5 px-3 rounded-2xl border text-xs font-medium transition-all hover-lift-sm ${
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
                    <div className="space-y-5">
                      <div>
                        <div className="flex justify-between text-xs mb-2">
                          <span className="text-slate-500">Thời gian thuê</span>
                          <span className="font-mono font-semibold text-[#3290D2]">{days} ngày</span>
                        </div>
                        <input
                          type="range"
                          min={device.listing.minDays || 1}
                          max={device.listing.maxDays || 30}
                          value={days}
                          onChange={(e) => setDays(Number(e.target.value))}
                          className="w-full accent-[#3290D2]"
                        />
                        <div className="flex justify-between text-[11px] text-slate-400 font-mono mt-1">
                          <span>{device.listing.minDays} ngày</span>
                          <span>{device.listing.maxDays} ngày</span>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-[#F8FAFC] p-5 space-y-2.5 text-sm">
                        <div className="flex justify-between text-slate-600">
                          <span>Phí thuê ({days} ngày)</span>
                          <span className="font-mono font-medium text-slate-900">${rentUsd.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Tiền cọc hoàn lại</span>
                          <span className="font-mono font-medium text-slate-900">${depositUsd.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-xs text-slate-400">
                          <span>Phí trễ hạn</span>
                          <span className="font-mono">${device.listing.lateFeePerDayUsd}/ngày</span>
                        </div>
                        <div className="pt-3 border-t border-slate-200/70 flex justify-between font-semibold text-slate-900">
                          <span>Tổng cộng</span>
                          <span className="font-mono text-[#EB2F33]">
                            ${totalRentUsd.toLocaleString()}{" "}
                            <span className="text-xs text-slate-400 font-normal">
                              ({payWithEth ? `${usdToEthDisplay(totalRentUsd)} ETH` : `${totalRentUsd} VUSD`})
                            </span>
                          </span>
                        </div>
                      </div>

                      {device.locked ? (
                        <div className="p-3.5 rounded-2xl bg-[#FEF2F2] text-xs text-[#EB2F33] font-medium text-center">
                          Đang có hợp đồng thuê khác.
                        </div>
                      ) : isOwner ? (
                        <div className="p-3.5 rounded-2xl bg-[#EBF5FC] text-xs text-[#1D6FA8] font-medium text-center">
                          Thiết bị thuộc sở hữu của bạn.
                        </div>
                      ) : (
                        <button
                          disabled={busy}
                          onClick={handleRent}
                          className="w-full py-3.5 rounded-full bg-[#EB2F33] hover:bg-[#D12327] disabled:opacity-50 text-white font-medium text-sm transition-all hover:scale-[1.01]"
                        >
                          {busy ? "Đang xử lý..." : account ? "Đặt thuê ngay" : "Kết nối ví"}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <div className="rounded-2xl bg-[#F8FAFC] p-5 space-y-2.5 text-sm">
                        <div className="flex justify-between text-slate-600">
                          <span>Giá bán</span>
                          <span className="font-mono font-medium text-slate-900">${saleUsd.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-xs text-slate-400">
                          <span>Bảo hành kiểm tra</span>
                          <span className="font-mono">3 ngày</span>
                        </div>
                        <div className="pt-3 border-t border-slate-200/70 flex justify-between font-semibold text-slate-900">
                          <span>Tổng cộng</span>
                          <span className="font-mono text-[#EB2F33]">
                            {payWithEth ? `${usdToEthDisplay(saleUsd)} ETH` : `${saleUsd} VUSD`}
                          </span>
                        </div>
                      </div>

                      {device.locked ? (
                        <div className="p-3.5 rounded-2xl bg-[#FEF2F2] text-xs text-[#EB2F33] font-medium text-center">
                          Thiết bị đang được giao dịch.
                        </div>
                      ) : isOwner ? (
                        <div className="p-3.5 rounded-2xl bg-[#EBF5FC] text-xs text-[#1D6FA8] font-medium text-center">
                          Thiết bị thuộc sở hữu của bạn.
                        </div>
                      ) : (
                        <button
                          disabled={busy}
                          onClick={handleBuyout}
                          className="w-full py-3.5 rounded-full bg-[#EB2F33] hover:bg-[#D12327] disabled:opacity-50 text-white font-medium text-sm transition-all hover:scale-[1.01]"
                        >
                          {busy ? "Đang xử lý..." : account ? "Mua ngay" : "Kết nối ví"}
                        </button>
                      )}
                    </div>
                  )}

                  {!payWithEth && account && (
                    <button
                      onClick={() => navigate("/swap")}
                      className="w-full text-center text-xs text-[#3290D2] font-medium hover:underline"
                    >
                      Nhận thêm VUSD hoặc hoán đổi
                    </button>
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
