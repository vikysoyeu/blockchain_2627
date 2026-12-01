import { useCallback, useEffect, useState } from "react";
import { isAddress, ZeroAddress } from "ethers";
import { FastForward, KeyRound, PauseCircle, PlayCircle, Sliders, TrendingUp, Users, Wallet } from "lucide-react";
import { PageTransition } from "../components/ui/PageTransition";
import { RoleGuard } from "../components/ui/RoleGuard";
import { useToast } from "../context/ToastContext";
import { useWeb3 } from "../context/Web3Context";
import { apiFetch } from "../lib/api";
import { DEPLOYED, getContractSet, parseWeb3Error } from "../lib/contracts";

interface AdminOverview {
  rentalFeeBps: number;
  saleFeeBps: number;
  treasuryEth: string;
  treasuryVusd: string;
  paused: boolean;
  ethUsdPrice: number;
  totalRentalVolumeUsd: string;
  totalSaleVolumeUsd: string;
  counts: { devices: number; rentals: number; consignments: number; openDisputes: number };
}

export function AdminDashboard() {
  const { account, signer, token, signIn, refreshBalances, syncBackend } = useWeb3();
  const { pushToast, updateToast } = useToast();

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [rentalBps, setRentalBps] = useState("500");
  const [saleBps, setSaleBps] = useState("250");
  const [oraclePrice, setOraclePrice] = useState("3000");
  const [targetAddr, setTargetAddr] = useState("");
  const [roleType, setRoleType] = useState<"inspector" | "arbitrator">("inspector");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<AdminOverview>("/api/admin/overview", {}, token);
      setOverview(data);
      setRentalBps(String(data.rentalFeeBps));
      setSaleBps(String(data.saleFeeBps));
      setOraclePrice(String(data.ethUsdPrice));
    } catch {
      // ignore if token expired
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function runTx(title: string, fn: () => Promise<void>) {
    setBusy(true);
    const id = pushToast({ type: "pending", title });
    try {
      await fn();
      await syncBackend();
      await refreshBalances();
      await load();
      updateToast(id, { type: "success", title: "Thành công" });
    } catch (err) {
      updateToast(id, { type: "error", title: "Thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  async function advanceEvmDays(days: number) {
    if (!token) return;
    setBusy(true);
    const id = pushToast({ type: "pending", title: `Đang chuyển thêm ${days} ngày...` });
    try {
      const res = await apiFetch<{ blockTimestamp: number }>(
        "/api/admin/evm-time",
        { method: "POST", body: JSON.stringify({ days }) },
        token
      );
      await load();
      updateToast(id, {
        type: "success",
        title: `Đã thêm ${days} ngày`,
        description: new Date(res.blockTimestamp * 1000).toLocaleString("vi-VN"),
      });
    } catch (err) {
      updateToast(id, { type: "error", title: "Thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageTransition>
      <RoleGuard require="admin">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-4xl font-display font-semibold tracking-tight text-slate-900">Quản trị.</h1>
            {!token && (
              <button
                onClick={signIn}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#EB2F33] hover:bg-[#D12327] text-white text-sm font-medium"
              >
                <KeyRound className="w-4 h-4" /> Xác thực phiên
              </button>
            )}
          </div>

          {!overview ? (
            <div className="rounded-[24px] border border-slate-200/70 bg-white p-10 text-center text-sm text-slate-500">
              {token ? "Đang tải..." : "Xác thực ví để truy cập bảng điều khiển."}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-[24px] border border-slate-200/75 bg-white p-5 hover-lift-sm">
                  <span className="text-xs text-slate-400">Quỹ ETH</span>
                  <p className="text-2xl font-mono font-semibold text-[#3290D2] mt-1">
                    {Number(overview.treasuryEth).toFixed(4)}
                  </p>
                </div>
                <div className="rounded-[24px] border border-slate-200/75 bg-white p-5 hover-lift-sm">
                  <span className="text-xs text-slate-400">Quỹ VUSD</span>
                  <p className="text-2xl font-mono font-semibold text-[#3290D2] mt-1">
                    {Number(overview.treasuryVusd).toFixed(2)}
                  </p>
                </div>
                <div className="rounded-[24px] border border-slate-200/75 bg-white p-5 hover-lift-sm">
                  <span className="text-xs text-slate-400">Thiết bị / Đơn hàng</span>
                  <p className="text-2xl font-mono font-semibold text-slate-900 mt-1">
                    {overview.counts.devices} / {overview.counts.rentals + overview.counts.consignments}
                  </p>
                </div>
                <div className="rounded-[24px] border border-slate-200/75 bg-white p-5 hover-lift-sm">
                  <span className="text-xs text-slate-400">Tranh chấp mở</span>
                  <p className="text-2xl font-mono font-semibold text-[#EB2F33] mt-1">{overview.counts.openDisputes}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-[28px] border border-slate-200/75 bg-white p-7 space-y-6 hover-lift">
                  <div className="space-y-4">
                    <h2 className="font-display font-semibold text-lg text-slate-900 flex items-center gap-2">
                      <Wallet className="w-5 h-5 text-[#3290D2]" /> Ngân quỹ &amp; Trạng thái
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      <button
                        disabled={busy || Number(overview.treasuryEth) === 0}
                        onClick={() =>
                          runTx("Đang rút ETH...", async () => {
                            await (await getContractSet(signer!).escrow.withdrawTreasury(ZeroAddress, account)).wait();
                          })
                        }
                        className="px-4 py-2 rounded-full bg-[#3290D2] hover:bg-[#2576B0] disabled:opacity-40 text-white font-medium text-xs"
                      >
                        Rút ETH
                      </button>
                      <button
                        disabled={busy || Number(overview.treasuryVusd) === 0}
                        onClick={() =>
                          runTx("Đang rút VUSD...", async () => {
                            await (
                              await getContractSet(signer!).escrow.withdrawTreasury(DEPLOYED.contracts.VaultUSD, account)
                            ).wait();
                          })
                        }
                        className="px-4 py-2 rounded-full bg-[#3290D2] hover:bg-[#2576B0] disabled:opacity-40 text-white font-medium text-xs"
                      >
                        Rút VUSD
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          runTx(overview.paused ? "Đang mở lại..." : "Đang tạm dừng...", async () => {
                            const { escrow } = getContractSet(signer!);
                            await (overview.paused ? await escrow.unpause() : await escrow.pause()).wait();
                          })
                        }
                        className={`px-4 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                          overview.paused
                            ? "bg-[#EBF5FC] text-[#3290D2]"
                            : "bg-[#FEF2F2] text-[#EB2F33]"
                        }`}
                      >
                        {overview.paused ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
                        {overview.paused ? "Kích hoạt lại" : "Tạm dừng"}
                      </button>
                    </div>
                  </div>

                  <div className="pt-5 border-t border-slate-100 space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                      <Sliders className="w-4 h-4 text-[#3290D2]" /> Biểu phí (bps)
                    </h3>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="text-slate-500">Phí thuê</label>
                        <input
                          value={rentalBps}
                          onChange={(e) => setRentalBps(e.target.value)}
                          className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 mt-1 font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-slate-500">Phí bán</label>
                        <input
                          value={saleBps}
                          onChange={(e) => setSaleBps(e.target.value)}
                          className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 mt-1 font-mono"
                        />
                      </div>
                    </div>
                    <button
                      disabled={busy}
                      onClick={() =>
                        runTx("Đang cập nhật phí...", async () => {
                          await (await getContractSet(signer!).escrow.setFees(Number(rentalBps), Number(saleBps))).wait();
                        })
                      }
                      className="px-5 py-2 rounded-full border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-800"
                    >
                      Lưu phí
                    </button>
                  </div>

                  <div className="pt-5 border-t border-slate-100 space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                      <FastForward className="w-4 h-4 text-[#EB2F33]" /> Thời gian mạng
                    </h3>
                    <div className="flex gap-2">
                      <button
                        disabled={busy}
                        onClick={() => advanceEvmDays(1)}
                        className="px-4 py-2 rounded-full bg-[#EBF5FC] text-[#3290D2] hover:bg-[#3290D2] hover:text-white text-xs font-medium transition-colors"
                      >
                        +1 Ngày
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => advanceEvmDays(3)}
                        className="px-4 py-2 rounded-full bg-[#FEF2F2] text-[#EB2F33] hover:bg-[#EB2F33] hover:text-white text-xs font-medium transition-colors"
                      >
                        +3 Ngày
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-[28px] border border-slate-200/75 bg-white p-7 space-y-6 hover-lift">
                  <div className="space-y-3">
                    <h2 className="font-display font-semibold text-lg text-slate-900 flex items-center gap-2">
                      <Users className="w-5 h-5 text-[#3290D2]" /> Phân quyền
                    </h2>
                    <input
                      value={targetAddr}
                      onChange={(e) => setTargetAddr(e.target.value)}
                      placeholder="Địa chỉ ví 0x..."
                      className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-xs font-mono text-slate-900"
                    />
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={roleType}
                        onChange={(e) => setRoleType(e.target.value as "inspector" | "arbitrator")}
                        className="rounded-full border border-slate-200 bg-[#F8FAFC] px-4 py-2 text-xs text-slate-900 font-medium"
                      >
                        <option value="inspector">Kiểm định viên</option>
                        <option value="arbitrator">Trọng tài</option>
                      </select>
                      <button
                        disabled={busy || !isAddress(targetAddr)}
                        onClick={() =>
                          runTx("Đang cấp quyền...", async () => {
                            const { passport, escrow } = getContractSet(signer!);
                            if (roleType === "inspector") {
                              const r1 = await passport.INSPECTOR_ROLE();
                              const r2 = await escrow.INSPECTOR_ROLE();
                              await (await passport.grantRole(r1, targetAddr)).wait();
                              await (await escrow.grantRole(r2, targetAddr)).wait();
                            } else {
                              const r = await escrow.ARBITRATOR_ROLE();
                              await (await escrow.grantRole(r, targetAddr)).wait();
                            }
                          })
                        }
                        className="px-4 py-2 rounded-full bg-[#3290D2] hover:bg-[#2576B0] disabled:opacity-40 text-white text-xs font-medium"
                      >
                        Cấp quyền
                      </button>
                      <button
                        disabled={busy || !isAddress(targetAddr)}
                        onClick={() =>
                          runTx("Đang thu hồi...", async () => {
                            const { passport, escrow } = getContractSet(signer!);
                            if (roleType === "inspector") {
                              const r1 = await passport.INSPECTOR_ROLE();
                              const r2 = await escrow.INSPECTOR_ROLE();
                              await (await passport.revokeRole(r1, targetAddr)).wait();
                              await (await escrow.revokeRole(r2, targetAddr)).wait();
                            } else {
                              const r = await escrow.ARBITRATOR_ROLE();
                              await (await escrow.revokeRole(r, targetAddr)).wait();
                            }
                          })
                        }
                        className="px-4 py-2 rounded-full border border-[#EB2F33]/40 text-[#EB2F33] hover:bg-[#FEF2F2] disabled:opacity-40 text-xs font-medium"
                      >
                        Thu hồi
                      </button>
                    </div>
                  </div>

                  <div className="pt-5 border-t border-slate-100 space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-[#3290D2]" /> Tỷ giá ETH / USD
                    </h3>
                    <div className="flex gap-2">
                      <input
                        value={oraclePrice}
                        onChange={(e) => setOraclePrice(e.target.value)}
                        className="flex-1 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm font-mono"
                      />
                      <button
                        disabled={busy}
                        onClick={() =>
                          runTx("Đang cập nhật tỷ giá...", async () => {
                            const val = BigInt(Math.round(Number(oraclePrice) * 1e8));
                            await (await getContractSet(signer!).feed.updateAnswer(val)).wait();
                          })
                        }
                        className="px-5 py-2.5 rounded-full bg-[#EB2F33] hover:bg-[#D12327] text-white text-xs font-medium"
                      >
                        Cập nhật
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </RoleGuard>
    </PageTransition>
  );
}
