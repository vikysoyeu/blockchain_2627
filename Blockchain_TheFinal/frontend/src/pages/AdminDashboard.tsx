import { useCallback, useEffect, useState } from "react";
import { isAddress, ZeroAddress } from "ethers";
import { FastForward, KeyRound, PauseCircle, PlayCircle, Shield, Sliders, TrendingUp, Users, Wallet } from "lucide-react";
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
  demoAccounts: Record<string, string>;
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
      updateToast(id, { type: "success", title: "Thao tác Quản trị thành công!" });
    } catch (err) {
      updateToast(id, { type: "error", title: "Thao tác thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  async function advanceEvmDays(days: number) {
    if (!token) return;
    setBusy(true);
    const id = pushToast({ type: "pending", title: `Đang tua nhanh thời gian chuỗi thêm ${days} ngày...` });
    try {
      const res = await apiFetch<{ blockTimestamp: number }>(
        "/api/admin/evm-time",
        { method: "POST", body: JSON.stringify({ days }) },
        token
      );
      await load();
      updateToast(id, {
        type: "success",
        title: `Đã tua thêm ${days} ngày!`,
        description: `Block time mới: ${new Date(res.blockTimestamp * 1000).toLocaleString("vi-VN")}`,
      });
    } catch (err) {
      updateToast(id, { type: "error", title: "Tua thời gian thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageTransition>
      <RoleGuard require="admin">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-display font-extrabold text-slate-900">Trung Tâm Quản Trị Chủ Sàn</h1>
              <p className="text-sm text-slate-600 mt-1">
                Dành riêng cho <span className="font-mono font-bold text-[#EB2F33]">DEFAULT_ADMIN_ROLE</span> — Quỹ phí
                Treasury, Phân quyền, Oracle và Tua nhanh thời gian kiểm thử.
              </p>
            </div>
            {!token && (
              <button
                onClick={signIn}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] text-white text-sm font-bold"
              >
                <KeyRound className="w-4 h-4" /> Ký SIWE để mở bảng Quản trị
              </button>
            )}
          </div>

          {!overview ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
              {token ? "Đang tải dữ liệu quản trị..." : "Vui lòng bấm nút Ký SIWE ở trên để xác thực phiên Chủ sàn."}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <span className="text-xs text-slate-500">Quỹ phí sàn (ETH)</span>
                  <p className="text-2xl font-mono font-bold text-[#3290D2] mt-1">
                    {Number(overview.treasuryEth).toFixed(4)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <span className="text-xs text-slate-500">Quỹ phí sàn (VUSD)</span>
                  <p className="text-2xl font-mono font-bold text-[#3290D2] mt-1">
                    {Number(overview.treasuryVusd).toFixed(2)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <span className="text-xs text-slate-500">Thiết bị / Tổng đơn</span>
                  <p className="text-2xl font-mono font-bold text-slate-900 mt-1">
                    {overview.counts.devices} / {overview.counts.rentals + overview.counts.consignments}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <span className="text-xs text-slate-500">Tranh chấp đang mở</span>
                  <p className="text-2xl font-mono font-bold text-[#EB2F33] mt-1">{overview.counts.openDisputes}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-sm">
                  <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
                    <Wallet className="w-5 h-5 text-[#3290D2]" /> Quỹ Treasury &amp; Ngắt khẩn cấp
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    <button
                      disabled={busy || Number(overview.treasuryEth) === 0}
                      onClick={() =>
                        runTx("Đang rút phí ETH...", async () => {
                          await (await getContractSet(signer!).escrow.withdrawTreasury(ZeroAddress, account)).wait();
                        })
                      }
                      className="px-4 py-2 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] disabled:opacity-40 text-white font-bold text-xs"
                    >
                      Rút phí ETH
                    </button>
                    <button
                      disabled={busy || Number(overview.treasuryVusd) === 0}
                      onClick={() =>
                        runTx("Đang rút phí VUSD...", async () => {
                          await (
                            await getContractSet(signer!).escrow.withdrawTreasury(DEPLOYED.contracts.VaultUSD, account)
                          ).wait();
                        })
                      }
                      className="px-4 py-2 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] disabled:opacity-40 text-white font-bold text-xs"
                    >
                      Rút phí VUSD
                    </button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        runTx(overview.paused ? "Đang mở lại sàn..." : "Đang tạm dừng khẩn cấp...", async () => {
                          const { escrow } = getContractSet(signer!);
                          await (overview.paused ? await escrow.unpause() : await escrow.pause()).wait();
                        })
                      }
                      className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                        overview.paused
                          ? "bg-[#EBF5FC] text-[#3290D2] border border-[#3290D2]/40"
                          : "bg-[#FEF2F2] text-[#EB2F33] border border-[#EB2F33]/40"
                      }`}
                    >
                      {overview.paused ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
                      {overview.paused ? "Mở lại hợp đồng" : "Tạm dừng khẩn cấp (Pause)"}
                    </button>
                  </div>

                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                      <Sliders className="w-4 h-4 text-[#3290D2]" /> Biểu phí nền tảng (bps, 100 = 1%)
                    </h3>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="text-slate-500">Phí thuê (bps)</label>
                        <input
                          value={rentalBps}
                          onChange={(e) => setRentalBps(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 mt-1 font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-slate-500">Phí mua ký gửi (bps)</label>
                        <input
                          value={saleBps}
                          onChange={(e) => setSaleBps(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 mt-1 font-mono"
                        />
                      </div>
                    </div>
                    <button
                      disabled={busy}
                      onClick={() =>
                        runTx("Đang cập nhật biểu phí...", async () => {
                          await (await getContractSet(signer!).escrow.setFees(Number(rentalBps), Number(saleBps))).wait();
                        })
                      }
                      className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-800"
                    >
                      Lưu cấu hình phí
                    </button>
                  </div>

                  <div className="pt-4 border-t border-slate-100 space-y-2.5">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                      <FastForward className="w-4 h-4 text-[#EB2F33]" /> Tua nhanh thời gian Hardhat (Kiểm thử trễ hạn)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Dùng để test logic phạt trả máy trễ hạn hoặc hết hạn bảo hành 3 ngày ngay lập tức.
                    </p>
                    <div className="flex gap-2">
                      <button
                        disabled={busy}
                        onClick={() => advanceEvmDays(1)}
                        className="px-4 py-2 rounded-xl bg-[#EBF5FC] text-[#3290D2] hover:bg-[#3290D2] hover:text-white text-xs font-bold transition-colors"
                      >
                        +1 Ngày EVM
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => advanceEvmDays(3)}
                        className="px-4 py-2 rounded-xl bg-[#FEF2F2] text-[#EB2F33] hover:bg-[#EB2F33] hover:text-white text-xs font-bold transition-colors"
                      >
                        +3 Ngày EVM
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-sm">
                  <div className="space-y-3">
                    <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
                      <Users className="w-5 h-5 text-[#3290D2]" /> Quản lý Phân quyền On-Chain
                    </h2>
                    <input
                      value={targetAddr}
                      onChange={(e) => setTargetAddr(e.target.value)}
                      placeholder="Nhập địa chỉ ví 0x..."
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-mono text-slate-900"
                    />
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={roleType}
                        onChange={(e) => setRoleType(e.target.value as "inspector" | "arbitrator")}
                        className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 font-semibold"
                      >
                        <option value="inspector">INSPECTOR_ROLE (Kiểm định)</option>
                        <option value="arbitrator">ARBITRATOR_ROLE (Trọng tài)</option>
                      </select>
                      <button
                        disabled={busy || !isAddress(targetAddr)}
                        onClick={() =>
                          runTx(`Đang cấp quyền ${roleType.toUpperCase()}...`, async () => {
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
                        className="px-4 py-2 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] disabled:opacity-40 text-white text-xs font-bold"
                      >
                        Cấp quyền
                      </button>
                      <button
                        disabled={busy || !isAddress(targetAddr)}
                        onClick={() =>
                          runTx(`Đang thu hồi quyền ${roleType.toUpperCase()}...`, async () => {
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
                        className="px-4 py-2 rounded-xl border border-[#EB2F33]/40 text-[#EB2F33] hover:bg-[#FEF2F2] disabled:opacity-40 text-xs font-bold"
                      >
                        Thu hồi
                      </button>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-[#3290D2]" /> Cập nhật Tỷ giá Oracle ETH/USD
                    </h3>
                    <div className="flex gap-2">
                      <input
                        value={oraclePrice}
                        onChange={(e) => setOraclePrice(e.target.value)}
                        className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm font-mono"
                      />
                      <button
                        disabled={busy}
                        onClick={() =>
                          runTx("Đang cập nhật tỷ giá Oracle...", async () => {
                            const val = BigInt(Math.round(Number(oraclePrice) * 1e8));
                            await (await getContractSet(signer!).feed.updateAnswer(val)).wait();
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] text-white text-xs font-bold"
                      >
                        Cập nhật giá
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3 text-[11px] font-mono text-slate-600 space-y-1">
                    <div className="flex items-center gap-1 text-slate-900 font-bold">
                      <Shield className="w-3.5 h-3.5 text-[#EB2F33]" /> Danh sách ví mặc định khi Deploy
                    </div>
                    {Object.entries(overview.demoAccounts).map(([k, v]) => (
                      <div key={k} className="flex justify-between">
                        <span className="uppercase">{k}:</span>
                        <span className="text-slate-800">{v}</span>
                      </div>
                    ))}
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
