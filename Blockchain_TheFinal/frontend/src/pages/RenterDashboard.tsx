import { useCallback, useEffect, useState } from "react";
import { formatEther, ZeroAddress } from "ethers";
import { AlertTriangle, Award, CheckCircle2, PackageCheck, Upload, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { Modal } from "../components/ui/Modal";
import { OrderStepper } from "../components/ui/OrderStepper";
import { PageTransition } from "../components/ui/PageTransition";
import { RoleGuard } from "../components/ui/RoleGuard";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../context/ToastContext";
import { useWeb3 } from "../context/Web3Context";
import { apiFetch, formatTime, formatTokenAmount, resolveAssetUrl } from "../lib/api";
import { DEPLOYED, getContractSet, parseWeb3Error } from "../lib/contracts";
import { ConsignmentOrder, RentalOrder } from "../types";

export function RenterDashboard() {
  const { account, signer, token, watchlist, signIn, refreshBalances, syncBackend } = useWeb3();
  const { pushToast, updateToast } = useToast();

  const [rentals, setRentals] = useState<RentalOrder[]>([]);
  const [consignments, setConsignments] = useState<ConsignmentOrder[]>([]);
  const [claimable, setClaimable] = useState({ eth: "0", vusd: "0" });
  const [rep, setRep] = useState({ completed: 0, lost: 0, trustScore: 95 });
  const [modal, setModal] = useState<{ type: "return" | "dispute"; target: 0 | 1; orderId: number } | null>(null);
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!account || !signer) return;
    const [rRes, cRes, profRes] = await Promise.all([
      apiFetch<{ items: RentalOrder[] }>(`/api/orders/rentals?address=${account}&role=renter`),
      apiFetch<{ items: ConsignmentOrder[] }>(`/api/orders/consignments?address=${account}&role=buyer`),
      apiFetch<{ reputation: { completedOrders: number; disputesLost: number; trustScore: number } }>(
        `/api/profile/${account}`
      ),
    ]);
    setRentals(rRes.items);
    setConsignments(cRes.items);
    setRep({
      completed: profRes.reputation.completedOrders,
      lost: profRes.reputation.disputesLost,
      trustScore: profRes.reputation.trustScore,
    });

    try {
      const { escrow } = getContractSet(signer);
      const [ethC, vusdC] = await Promise.all([
        escrow.claimable(account, ZeroAddress) as Promise<bigint>,
        escrow.claimable(account, DEPLOYED.contracts.VaultUSD) as Promise<bigint>,
      ]);
      setClaimable({ eth: formatEther(ethC), vusd: formatEther(vusdC) });
    } catch {
      // ignore
    }
  }, [account, signer]);

  useEffect(() => {
    void load();
  }, [load]);

  async function pinEvidence(): Promise<string> {
    let jwt = token;
    if (!jwt) jwt = await signIn();
    if (!jwt) throw new Error("Cần xác thực ví trước khi gửi");

    let fileCid = "";
    if (file) {
      const form = new FormData();
      form.append("file", file);
      const uploaded = await apiFetch<{ cid: string }>("/api/ipfs/upload", { method: "POST", body: form }, jwt);
      fileCid = uploaded.cid;
    }
    const meta = await apiFetch<{ cid: string }>(
      "/api/ipfs/metadata",
      {
        method: "POST",
        body: JSON.stringify({ note: note || "Bằng chứng thiết bị", fileCid, timestamp: Date.now() }),
      },
      jwt
    );
    return meta.cid;
  }

  async function submitModal() {
    if (!signer || !modal) return;
    setBusy(true);
    const id = pushToast({ type: "pending", title: "Đang tải bằng chứng..." });
    try {
      const cid = await pinEvidence();
      const { escrow } = getContractSet(signer);
      if (modal.type === "return") {
        await (await escrow.requestReturn(modal.orderId, cid)).wait();
      } else {
        await (await escrow.raiseDispute(modal.target, modal.orderId, cid)).wait();
      }
      await syncBackend();
      await load();
      setModal(null);
      setNote("");
      setFile(null);
      updateToast(id, {
        type: "success",
        title: modal.type === "return" ? "Đã gửi yêu cầu trả máy" : "Đã gửi khiếu nại",
      });
    } catch (err) {
      updateToast(id, { type: "error", title: "Thao tác thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleAction(label: string, fn: () => Promise<void>) {
    setBusy(true);
    const id = pushToast({ type: "pending", title: label });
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

  return (
    <PageTransition>
      <RoleGuard require="connected">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h1 className="text-4xl font-display font-semibold tracking-tight text-slate-900">Thuê &amp; Mua.</h1>
            <div className="flex items-center gap-3 flex-wrap">
              <Link
                to="/marketplace"
                className="px-4 py-2 rounded-full border border-slate-200/80 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover-lift-sm"
              >
                Đã thích ({watchlist.length})
              </Link>
              <div className="rounded-full border border-slate-200/80 bg-white px-4 py-2 text-xs font-mono flex items-center gap-2 hover-lift-sm">
                <Award className="w-3.5 h-3.5 text-[#3290D2]" />
                <span className="font-semibold text-slate-900">{rep.trustScore}/100</span>
                <span className="text-slate-400">· {rep.completed} hoàn tất</span>
              </div>
            </div>
          </div>

          <div className="rounded-[24px] border border-slate-200/75 bg-white p-6 flex flex-wrap items-center justify-between gap-4 hover-lift">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-[#EBF5FC] text-[#3290D2] flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs text-slate-500">Hoàn tiền khả dụng</span>
                <p className="text-sm font-mono font-semibold text-slate-900">
                  {Number(claimable.eth).toFixed(4)} ETH · <span className="text-[#3290D2]">{Number(claimable.vusd).toFixed(2)} VUSD</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={busy || Number(claimable.eth) === 0}
                onClick={() =>
                  handleAction("Đang rút ETH...", async () => {
                    await (await getContractSet(signer!).escrow.withdraw(ZeroAddress)).wait();
                  })
                }
                className="px-4 py-2 rounded-full bg-[#3290D2] hover:bg-[#2576B0] disabled:opacity-40 text-white font-medium text-xs"
              >
                Rút ETH
              </button>
              <button
                disabled={busy || Number(claimable.vusd) === 0}
                onClick={() =>
                  handleAction("Đang rút VUSD...", async () => {
                    await (await getContractSet(signer!).escrow.withdraw(DEPLOYED.contracts.VaultUSD)).wait();
                  })
                }
                className="px-4 py-2 rounded-full bg-[#EB2F33] hover:bg-[#D12327] disabled:opacity-40 text-white font-medium text-xs"
              >
                Rút VUSD
              </button>
            </div>
          </div>

          <section className="space-y-4">
            <h2 className="text-xl font-display font-semibold text-slate-900">Đơn thuê ({rentals.length})</h2>
            {rentals.length === 0 ? (
              <div className="rounded-[24px] border border-slate-200/70 bg-white p-10 text-center text-sm text-slate-500">
                Chưa có đơn thuê nào.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {rentals.map((r) => (
                  <div key={r.order_id} className="rounded-[24px] border border-slate-200/75 bg-white p-6 space-y-4 hover-lift">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        {r.device_image && (
                          <img
                            src={resolveAssetUrl(r.device_image)}
                            alt={r.device_name}
                            className="w-16 h-12 rounded-xl object-cover bg-[#F8FAFC]"
                          />
                        )}
                        <div>
                          <h3 className="font-display font-semibold text-slate-900">
                            {r.device_name || `Thiết bị #${r.token_id}`}
                          </h3>
                          <p className="text-xs font-mono text-slate-400">
                            #{r.order_id} · {r.rental_days} ngày
                          </p>
                        </div>
                      </div>
                      <StatusBadge label={r.status} />
                    </div>

                    <OrderStepper status={r.status} />

                    <div className="grid grid-cols-2 gap-3 text-xs font-mono bg-[#F8FAFC] p-4 rounded-2xl">
                      <div>
                        <span className="text-slate-400 block mb-0.5">Phí thuê</span>
                        <span className="text-slate-900 font-medium">{formatTokenAmount(r.rent_amount, r.payment_token)}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block mb-0.5">Tiền cọc</span>
                        <span className="text-[#3290D2] font-medium">{formatTokenAmount(r.deposit_amount, r.payment_token)}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-400 block mb-0.5">Hạn trả</span>
                        <span className="text-slate-700">{formatTime(r.due_time)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {r.status === "PendingHandover" && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            handleAction("Đang hủy đơn...", async () => {
                              await (await getContractSet(signer!).escrow.cancelPendingRental(r.order_id)).wait();
                            })
                          }
                          className="px-4 py-2 rounded-full border border-[#EB2F33]/40 text-[#EB2F33] hover:bg-[#FEF2F2] text-xs font-medium"
                        >
                          Hủy đơn
                        </button>
                      )}
                      {r.status === "Active" && (
                        <button
                          disabled={busy}
                          onClick={() => setModal({ type: "return", target: 0, orderId: r.order_id })}
                          className="px-4 py-2 rounded-full bg-[#3290D2] hover:bg-[#2576B0] text-white text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <Upload className="w-3.5 h-3.5" /> Trả thiết bị
                        </button>
                      )}
                      {(r.status === "Active" || r.status === "ReturnRequested") && (
                        <button
                          disabled={busy}
                          onClick={() => setModal({ type: "dispute", target: 0, orderId: r.order_id })}
                          className="px-4 py-2 rounded-full border border-[#EB2F33]/40 text-[#EB2F33] hover:bg-[#FEF2F2] text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" /> Khiếu nại
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-display font-semibold text-slate-900">Đơn mua ({consignments.length})</h2>
            {consignments.length === 0 ? (
              <div className="rounded-[24px] border border-slate-200/70 bg-white p-10 text-center text-sm text-slate-500">
                Chưa có đơn mua nào.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {consignments.map((c) => (
                  <div key={c.order_id} className="rounded-[24px] border border-slate-200/75 bg-white p-6 space-y-4 hover-lift">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display font-semibold text-slate-900">
                          {c.device_name || `Thiết bị #${c.token_id}`}
                        </h3>
                        <p className="text-xs font-mono text-slate-400">
                          #{c.order_id} · {formatTokenAmount(c.price, c.payment_token)}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Hạn kiểm tra: {formatTime(c.inspection_deadline)}
                        </p>
                      </div>
                      <StatusBadge label={c.status} />
                    </div>

                    {c.status === "Escrowed" && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          disabled={busy}
                          onClick={() =>
                            handleAction("Đang xác nhận nhận hàng...", async () => {
                              await (await getContractSet(signer!).escrow.confirmConsignmentDelivery(c.order_id)).wait();
                            })
                          }
                          className="px-4 py-2 rounded-full bg-[#3290D2] hover:bg-[#2576B0] text-white text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <PackageCheck className="w-3.5 h-3.5" /> Xác nhận nhận hàng
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => setModal({ type: "dispute", target: 1, orderId: c.order_id })}
                          className="px-4 py-2 rounded-full border border-[#EB2F33]/40 text-[#EB2F33] hover:bg-[#FEF2F2] text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" /> Khiếu nại
                        </button>
                      </div>
                    )}
                    {c.status === "Completed" && (
                      <div className="text-xs text-[#3290D2] font-medium inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" /> Đã hoàn tất chuyển nhượng
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <Modal
            open={Boolean(modal)}
            onClose={() => setModal(null)}
            title={modal?.type === "return" ? "Trả thiết bị" : "Mở khiếu nại"}
          >
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1.5">Ghi chú tình trạng</label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Nhập mô tả..."
                  className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-sm text-slate-900 focus:outline-none focus:border-[#3290D2]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1.5">Tệp đính kèm</label>
                <input
                  type="file"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="text-xs text-slate-600"
                />
              </div>
              <button
                disabled={busy}
                onClick={submitModal}
                className="w-full py-3 rounded-full bg-[#EB2F33] hover:bg-[#D12327] text-white font-medium text-sm"
              >
                {busy ? "Đang gửi..." : "Xác nhận"}
              </button>
            </div>
          </Modal>
        </div>
      </RoleGuard>
    </PageTransition>
  );
}
