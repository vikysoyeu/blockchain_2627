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
    if (!jwt) throw new Error("Cần ký xác thực SIWE để tải bằng chứng lên IPFS");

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
        body: JSON.stringify({ note: note || "Bằng chứng tình trạng thiết bị", fileCid, timestamp: Date.now() }),
      },
      jwt
    );
    return meta.cid;
  }

  async function submitModal() {
    if (!signer || !modal) return;
    setBusy(true);
    const id = pushToast({ type: "pending", title: "Đang tải bằng chứng lên IPFS..." });
    try {
      const cid = await pinEvidence();
      const { escrow } = getContractSet(signer);
      updateToast(id, { title: "Xác nhận giao dịch trên MetaMask..." });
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
        title: modal.type === "return" ? "Đã gửi yêu cầu trả máy!" : "Đã mở tranh chấp!",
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
      updateToast(id, { type: "success", title: "Giao dịch thành công!" });
    } catch (err) {
      updateToast(id, { type: "error", title: "Giao dịch thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageTransition>
      <RoleGuard require="connected">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-display font-extrabold text-slate-900">Cổng Người Thuê &amp; Người Mua</h1>
              <p className="text-sm text-slate-600 mt-1">
                Theo dõi tiến trình thuê ERC-4907, xác nhận nhận hàng ký gửi và rút tiền cọc hoàn lại.
              </p>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <Link
                to="/marketplace"
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm"
              >
                Đã lưu ({watchlist.length})
              </Link>
              <div className="rounded-xl border border-[#3290D2]/30 bg-white px-4 py-2 text-xs font-mono shadow-sm">
                <span className="text-[#3290D2] font-bold flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" /> Điểm uy tín: {rep.trustScore}/100
                </span>
                <p className="text-slate-600 mt-0.5">
                  {rep.completed} đơn hoàn tất · {rep.lost} thua tranh chấp
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#3290D2]/30 bg-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EBF5FC] text-[#3290D2] flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-slate-900">Tiền cọc / Hoàn tiền có thể rút (Pull-Payment)</h2>
                <p className="text-xs text-slate-600 font-mono">
                  ETH: <strong className="text-slate-900">{Number(claimable.eth).toFixed(4)}</strong> · VUSD:{" "}
                  <strong className="text-[#3290D2]">{Number(claimable.vusd).toFixed(2)}</strong>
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
                className="px-4 py-2 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] disabled:opacity-40 text-white font-bold text-xs"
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
                className="px-4 py-2 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] disabled:opacity-40 text-white font-bold text-xs"
              >
                Rút VUSD
              </button>
            </div>
          </div>

          <section className="space-y-4">
            <h2 className="text-xl font-display font-bold text-slate-900">Đơn thuê của tôi ({rentals.length})</h2>
            {rentals.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Bạn chưa thuê thiết bị nào. Hãy khám phá sàn để đặt lịch thuê ngay.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {rentals.map((r) => (
                  <div key={r.order_id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {r.device_image && (
                          <img
                            src={resolveAssetUrl(r.device_image)}
                            alt={r.device_name}
                            className="w-16 h-12 rounded-lg object-cover bg-[#F8FAFC] border border-slate-200"
                          />
                        )}
                        <div>
                          <h3 className="font-display font-bold text-slate-900">
                            {r.device_name || `Thiết bị #${r.token_id}`}
                          </h3>
                          <p className="text-xs font-mono text-slate-500">
                            Đơn #{r.order_id} · {r.rental_days} ngày
                          </p>
                        </div>
                      </div>
                      <StatusBadge label={r.status} />
                    </div>

                    <OrderStepper status={r.status} />

                    <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-[#F8FAFC] p-3 rounded-xl border border-slate-200">
                      <div>
                        <span className="text-slate-500 block">Phí thuê</span>
                        <span className="text-slate-900 font-semibold">{formatTokenAmount(r.rent_amount, r.payment_token)}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Tiền cọc khóa</span>
                        <span className="text-[#3290D2] font-semibold">{formatTokenAmount(r.deposit_amount, r.payment_token)}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-500 block">Hạn trả máy</span>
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
                          className="px-3.5 py-2 rounded-xl border border-[#EB2F33]/40 text-[#EB2F33] hover:bg-[#FEF2F2] text-xs font-bold"
                        >
                          Hủy trước khi nhận máy
                        </button>
                      )}
                      {r.status === "Active" && (
                        <button
                          disabled={busy}
                          onClick={() => setModal({ type: "return", target: 0, orderId: r.order_id })}
                          className="px-3.5 py-2 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Upload className="w-3.5 h-3.5" /> Nộp bằng chứng &amp; Trả máy
                        </button>
                      )}
                      {(r.status === "Active" || r.status === "ReturnRequested") && (
                        <button
                          disabled={busy}
                          onClick={() => setModal({ type: "dispute", target: 0, orderId: r.order_id })}
                          className="px-3.5 py-2 rounded-xl border border-[#EB2F33]/40 text-[#EB2F33] hover:bg-[#FEF2F2] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" /> Mở tranh chấp
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-display font-bold text-slate-900">
              Đơn mua ký gửi của tôi ({consignments.length})
            </h2>
            {consignments.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Chưa có đơn mua ký gửi nào.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {consignments.map((c) => (
                  <div key={c.order_id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display font-bold text-slate-900">
                          {c.device_name || `Thiết bị #${c.token_id}`}
                        </h3>
                        <p className="text-xs font-mono text-slate-500">
                          Đơn mua #{c.order_id} · {formatTokenAmount(c.price, c.payment_token)}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 mt-1">
                          Hạn kiểm tra bảo hành: {formatTime(c.inspection_deadline)}
                        </p>
                      </div>
                      <StatusBadge label={c.status} />
                    </div>

                    {c.status === "Escrowed" && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          disabled={busy}
                          onClick={() =>
                            handleAction("Đang xác nhận nhận hàng & chuyển NFT...", async () => {
                              await (await getContractSet(signer!).escrow.confirmConsignmentDelivery(c.order_id)).wait();
                            })
                          }
                          className="px-3.5 py-2 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <PackageCheck className="w-3.5 h-3.5" /> Đã nhận hàng &amp; Nhận NFT
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => setModal({ type: "dispute", target: 1, orderId: c.order_id })}
                          className="px-3.5 py-2 rounded-xl border border-[#EB2F33]/40 text-[#EB2F33] hover:bg-[#FEF2F2] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" /> Báo lỗi / Tranh chấp
                        </button>
                      </div>
                    )}
                    {c.status === "Completed" && (
                      <div className="text-xs text-[#3290D2] font-semibold inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" /> Quyền sở hữu NFT đã chuyển về ví của bạn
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
            title={modal?.type === "return" ? "Gửi bằng chứng trả thiết bị (IPFS)" : "Mở khiếu nại ký quỹ"}
          >
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">Mô tả tình trạng / Lý do</label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ghi chú tình trạng máy lúc trả hoặc chi tiết lỗi phát hiện..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-sm text-slate-900 focus:outline-none focus:border-[#3290D2]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                  Đính kèm ảnh / log kiểm tra (Tùy chọn &rarr; IPFS)
                </label>
                <input
                  type="file"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="text-xs text-slate-600"
                />
              </div>
              <button
                disabled={busy}
                onClick={submitModal}
                className="w-full py-2.5 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] text-white font-bold text-sm"
              >
                {busy ? "Đang gửi..." : "Lưu IPFS & Gửi lên Smart Contract"}
              </button>
            </div>
          </Modal>
        </div>
      </RoleGuard>
    </PageTransition>
  );
}
