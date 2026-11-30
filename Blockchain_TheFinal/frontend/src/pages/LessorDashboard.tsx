import { useCallback, useEffect, useState } from "react";
import { formatEther, keccak256, parseEther, toUtf8Bytes, ZeroAddress } from "ethers";
import { AlertTriangle, CheckCircle2, Plus, PlusCircle, Tag, Truck, Wallet } from "lucide-react";
import { Modal } from "../components/ui/Modal";
import { OrderStepper } from "../components/ui/OrderStepper";
import { PageTransition } from "../components/ui/PageTransition";
import { RoleGuard } from "../components/ui/RoleGuard";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../context/ToastContext";
import { useWeb3 } from "../context/Web3Context";
import { apiFetch, formatTokenAmount, resolveAssetUrl, shortAddr } from "../lib/api";
import { DEPLOYED, getContractSet, parseWeb3Error } from "../lib/contracts";
import { MODE_VI } from "../lib/i18n";
import { ConsignmentOrder, Device, RentalOrder } from "../types";

export function LessorDashboard() {
  const { account, signer, token, signIn, refreshBalances, syncBackend } = useWeb3();
  const { pushToast, updateToast } = useToast();

  const [devices, setDevices] = useState<Device[]>([]);
  const [rentals, setRentals] = useState<RentalOrder[]>([]);
  const [consignments, setConsignments] = useState<ConsignmentOrder[]>([]);
  const [claimable, setClaimable] = useState({ eth: "0", vusd: "0" });
  const [busy, setBusy] = useState(false);

  const [regOpen, setRegOpen] = useState(false);
  const [regForm, setRegForm] = useState({
    name: "",
    category: "Laptop",
    serial: "",
    description: "",
    condition: "Loại A+",
  });
  const [regFile, setRegFile] = useState<File | null>(null);

  const [listDevice, setListDevice] = useState<Device | null>(null);
  const [listForm, setListForm] = useState({
    modeId: 3,
    dailyRentUsd: "40",
    depositUsd: "1000",
    lateFeeUsd: "80",
    salePriceUsd: "2500",
    minDays: "1",
    maxDays: "30",
  });

  const [handoverOrder, setHandoverOrder] = useState<RentalOrder | null>(null);
  const [handoverNote, setHandoverNote] = useState("Đã kiểm tra số serial, tem niêm phong nguyên vẹn, đủ phụ kiện.");

  const load = useCallback(async () => {
    if (!account || !signer) return;
    const [dRes, rRes, cRes] = await Promise.all([
      apiFetch<{ items: Device[] }>(`/api/devices?owner=${account}`),
      apiFetch<{ items: RentalOrder[] }>(`/api/orders/rentals?address=${account}&role=lessor`),
      apiFetch<{ items: ConsignmentOrder[] }>(`/api/orders/consignments?address=${account}&role=seller`),
    ]);
    setDevices(dRes.items);
    setRentals(rRes.items);
    setConsignments(cRes.items);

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

  async function ensureJwt(): Promise<string> {
    if (token) return token;
    const issued = await signIn();
    if (!issued) throw new Error("Cần ký xác thực SIWE để tải lên IPFS");
    return issued;
  }

  async function runTx(title: string, fn: () => Promise<void>) {
    setBusy(true);
    const id = pushToast({ type: "pending", title });
    try {
      await fn();
      await syncBackend();
      await refreshBalances();
      await load();
      updateToast(id, { type: "success", title: "Giao dịch đã xác nhận!" });
    } catch (err) {
      updateToast(id, { type: "error", title: "Giao dịch thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleImportMetaMask(tokenId: number) {
    const eth = (window as unknown as { ethereum?: { request: (a: { method: string; params: unknown }) => Promise<boolean> } }).ethereum;
    if (!eth) return;
    try {
      await eth.request({
        method: "wallet_watchAsset",
        params: { type: "ERC721", options: { address: DEPLOYED.contracts.DevicePassport, tokenId: String(tokenId) } },
      });
      pushToast({ type: "success", title: `Đã thêm NFT #${tokenId} vào MetaMask` });
    } catch (err) {
      pushToast({ type: "error", title: "Không thể import vào MetaMask", description: parseWeb3Error(err) });
    }
  }

  async function handleRegisterDevice() {
    if (!signer) return;
    if (!regForm.name || !regForm.serial) {
      pushToast({ type: "error", title: "Thiếu thông tin", description: "Vui lòng nhập Tên thiết bị và Mã Serial." });
      return;
    }

    await runTx("Đang lưu IPFS & Đúc Hộ chiếu NFT...", async () => {
      const jwt = await ensureJwt();
      let imageUri = "";
      if (regFile) {
        const fd = new FormData();
        fd.append("file", regFile);
        const up = await apiFetch<{ ipfsUri: string }>("/api/ipfs/upload", { method: "POST", body: fd }, jwt);
        imageUri = up.ipfsUri;
      } else {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480"><rect width="640" height="480" fill="#EBF5FC"/><rect x="40" y="40" width="560" height="400" rx="24" fill="#FFFFFF" stroke="#3290D2" stroke-width="2"/><text x="320" y="235" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="800" fill="#0F172A">${regForm.name}</text><text x="320" y="275" text-anchor="middle" font-family="monospace" font-size="14" fill="#3290D2">${regForm.category}</text></svg>`;
        const blob = new Blob([svg], { type: "image/svg+xml" });
        const fd = new FormData();
        fd.append("file", blob, "device.svg");
        const up = await apiFetch<{ ipfsUri: string }>("/api/ipfs/upload", { method: "POST", body: fd }, jwt);
        imageUri = up.ipfsUri;
      }

      const meta = await apiFetch<{ ipfsUri: string }>(
        "/api/ipfs/metadata",
        {
          method: "POST",
          body: JSON.stringify({
            name: regForm.name,
            description: regForm.description || "Thiết bị công nghệ đăng ký trên VoltVault",
            image: imageUri,
            category: regForm.category,
            serialNumber: regForm.serial,
            attributes: [
              { trait_type: "Danh mục", value: regForm.category },
              { trait_type: "Tình trạng", value: regForm.condition },
            ],
          }),
        },
        jwt
      );

      const { passport } = getContractSet(signer);
      const serialHash = keccak256(toUtf8Bytes(regForm.serial));
      await (await passport.registerDevice(serialHash, regForm.category, meta.ipfsUri)).wait();
      setRegOpen(false);
      setRegForm({ name: "", category: "Laptop", serial: "", description: "", condition: "Loại A+" });
      setRegFile(null);
    });
  }

  async function handleCreateListing() {
    if (!signer || !account || !listDevice) return;
    await runTx("Đang cấp quyền & Đăng niêm yết...", async () => {
      const { passport, escrow } = getContractSet(signer);
      const isApproved = (await passport.isApprovedForAll(account, DEPLOYED.contracts.VoltVaultEscrow)) as boolean;
      if (!isApproved) {
        await (await passport.setApprovalForAll(DEPLOYED.contracts.VoltVaultEscrow, true)).wait();
      }
      await (
        await escrow.createListing(
          listDevice.tokenId,
          listForm.modeId,
          parseEther(listForm.dailyRentUsd || "0"),
          parseEther(listForm.depositUsd || "0"),
          parseEther(listForm.lateFeeUsd || "0"),
          parseEther(listForm.salePriceUsd || "0"),
          Number(listForm.minDays || 1),
          Number(listForm.maxDays || 30)
        )
      ).wait();
      setListDevice(null);
    });
  }

  async function handleHandover() {
    if (!signer || !handoverOrder) return;
    await runTx("Lưu bằng chứng & Cấp quyền ERC-4907...", async () => {
      const jwt = await ensureJwt();
      const meta = await apiFetch<{ cid: string }>(
        "/api/ipfs/metadata",
        {
          method: "POST",
          body: JSON.stringify({ orderId: handoverOrder.order_id, note: handoverNote, timestamp: Date.now() }),
        },
        jwt
      );
      await (await getContractSet(signer).escrow.confirmHandover(handoverOrder.order_id, meta.cid)).wait();
      setHandoverOrder(null);
    });
  }

  return (
    <PageTransition>
      <RoleGuard require="connected">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-display font-extrabold text-slate-900">Xưởng Chủ Máy &amp; Ký Gửi</h1>
              <p className="text-sm text-slate-600 mt-1">
                Đúc Hộ chiếu thiết bị NFT, niêm yết giá thuê/bán ký gửi, xác nhận bàn giao và rút doanh thu.
              </p>
            </div>
            <button
              onClick={() => setRegOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] text-white font-bold text-sm transition-colors shadow-md shadow-[#EB2F33]/20"
            >
              <Plus className="w-4 h-4" /> Đăng ký Thiết bị NFT
            </button>
          </div>

          <div className="rounded-2xl border border-[#3290D2]/30 bg-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EBF5FC] text-[#3290D2] flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-slate-900">Doanh thu chờ rút (Pull-Payment)</h2>
                <p className="text-xs text-slate-600 font-mono">
                  ETH: <strong className="text-slate-900">{Number(claimable.eth).toFixed(4)}</strong> · VUSD:{" "}
                  <strong className="text-[#3290D2]">{Number(claimable.vusd).toFixed(2)}</strong>
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                disabled={busy || Number(claimable.eth) === 0}
                onClick={() =>
                  runTx("Đang rút doanh thu ETH...", async () => {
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
                  runTx("Đang rút doanh thu VUSD...", async () => {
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
            <h2 className="text-xl font-display font-bold text-slate-900">Thiết bị của tôi ({devices.length})</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {devices.map((d) => (
                <div key={d.tokenId} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {d.imageUrl && (
                        <img
                          src={resolveAssetUrl(d.imageUrl)}
                          alt={d.name}
                          className="w-14 h-12 rounded-lg object-cover bg-[#F8FAFC] border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-slate-900 truncate">{d.name}</h3>
                        <p className="text-xs font-mono text-slate-500">
                          #{d.tokenId} · {d.category}
                        </p>
                      </div>
                    </div>
                    <StatusBadge label={d.status} />
                  </div>

                  {d.listing.active ? (
                    <div className="text-xs font-mono bg-[#F8FAFC] rounded-xl p-3 border border-slate-200 flex justify-between items-center">
                      <span className="text-[#3290D2] font-semibold">
                        {MODE_VI[d.listing.mode]} · ${d.listing.dailyRentUsd}/ng · Mua ${d.listing.salePriceUsd}
                      </span>
                      {!d.locked && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            runTx("Đang gỡ niêm yết...", async () => {
                              await (await getContractSet(signer!).escrow.cancelListing(d.tokenId)).wait();
                            })
                          }
                          className="text-[#EB2F33] font-bold hover:underline ml-2"
                        >
                          Gỡ
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-600">
                      {d.status === "Verified"
                        ? "Đã kiểm định QA — Sẵn sàng niêm yết."
                        : d.status === "Pending"
                        ? "Đang chờ Kiểm định viên QA phê duyệt."
                        : "Đã bị từ chối kiểm định."}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleImportMetaMask(d.tokenId)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-[#3290D2]" /> MetaMask
                    </button>
                    {d.status === "Verified" && !d.locked && (
                      <button
                        onClick={() => setListDevice(d)}
                        className="flex-1 py-2 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <Tag className="w-3.5 h-3.5" /> {d.listing.active ? "Cập nhật giá" : "Niêm yết thuê / bán"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-display font-bold text-slate-900">
              Đơn hàng đến ({rentals.length + consignments.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rentals.map((r) => (
                <div key={`r-${r.order_id}`} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-sm">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-display font-bold text-slate-900">
                        Đơn thuê #{r.order_id} · {r.device_name || `Token #${r.token_id}`}
                      </h3>
                      <p className="text-xs font-mono text-slate-500">
                        Người thuê: {shortAddr(r.renter)} · {r.rental_days} ngày ·{" "}
                        {formatTokenAmount(r.rent_amount, r.payment_token)}
                      </p>
                    </div>
                    <StatusBadge label={r.status} />
                  </div>

                  <OrderStepper status={r.status} />

                  {r.return_evidence_cid && (
                    <a
                      href={resolveAssetUrl(r.return_evidence_cid)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-mono text-[#3290D2] font-semibold hover:underline block"
                    >
                      Xem bằng chứng trả máy của Người thuê (IPFS)
                    </a>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {r.status === "PendingHandover" && (
                      <button
                        disabled={busy}
                        onClick={() => setHandoverOrder(r)}
                        className="px-3.5 py-2 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Truck className="w-3.5 h-3.5" /> Xác nhận Bàn giao
                      </button>
                    )}
                    {r.status === "ReturnRequested" && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() =>
                            runTx("Đang nghiệm thu & tất toán ký quỹ...", async () => {
                              await (await getContractSet(signer!).escrow.completeReturn(r.order_id)).wait();
                            })
                          }
                          className="px-3.5 py-2 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Nghiệm thu &amp; Tất toán
                        </button>
                        <button
                          disabled={busy}
                          onClick={() =>
                            runTx("Đang gửi khiếu nại hư hỏng...", async () => {
                              const jwt = await ensureJwt();
                              const meta = await apiFetch<{ cid: string }>(
                                "/api/ipfs/metadata",
                                {
                                  method: "POST",
                                  body: JSON.stringify({ orderId: r.order_id, reason: "Phát hiện hư hỏng khi trả thiết bị" }),
                                },
                                jwt
                              );
                              await (await getContractSet(signer!).escrow.raiseDispute(0, r.order_id, meta.cid)).wait();
                            })
                          }
                          className="px-3.5 py-2 rounded-xl border border-[#EB2F33]/40 text-[#EB2F33] hover:bg-[#FEF2F2] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" /> Báo hỏng / Tranh chấp
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}

              {consignments.map((c) => (
                <div key={`c-${c.order_id}`} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 shadow-sm">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-display font-bold text-slate-900">
                        Đơn bán ký gửi #{c.order_id} · {c.device_name || `Token #${c.token_id}`}
                      </h3>
                      <p className="text-xs font-mono text-slate-500">
                        Người mua: {shortAddr(c.buyer)} · {formatTokenAmount(c.price, c.payment_token)}
                      </p>
                    </div>
                    <StatusBadge label={c.status} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <Modal open={regOpen} onClose={() => setRegOpen(false)} title="Đăng ký Hộ chiếu Thiết bị NFT">
            <div className="space-y-3">
              <input
                value={regForm.name}
                onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                placeholder="Tên thiết bị (VD: Sony FX3 Cinema)"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={regForm.category}
                  onChange={(e) => setRegForm({ ...regForm, category: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-slate-900"
                >
                  {["Laptop", "Máy ảnh", "Kính XR / VR", "Workstation GPU", "Flycam", "Tablet"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <input
                  value={regForm.serial}
                  onChange={(e) => setRegForm({ ...regForm, serial: e.target.value })}
                  placeholder="Số Serial (sẽ băm keccak256)"
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 font-mono"
                />
              </div>
              <textarea
                rows={2}
                value={regForm.description}
                onChange={(e) => setRegForm({ ...regForm, description: e.target.value })}
                placeholder="Cấu hình chi tiết & phụ kiện đi kèm..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900"
              />
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Ảnh thiết bị (tùy chọn &rarr; IPFS)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setRegFile(e.target.files?.[0] ?? null)}
                  className="text-xs text-slate-600"
                />
              </div>
              <button
                disabled={busy}
                onClick={handleRegisterDevice}
                className="w-full py-2.5 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] text-white font-bold text-sm"
              >
                {busy ? "Đang đúc NFT..." : "Lưu lên IPFS & Đúc Hộ chiếu NFT"}
              </button>
            </div>
          </Modal>

          <Modal open={Boolean(listDevice)} onClose={() => setListDevice(null)} title={`Niêm yết: ${listDevice?.name}`}>
            <div className="space-y-3 text-sm">
              <label className="text-xs font-semibold text-slate-600 block">Hình thức mở bán / cho thuê</label>
              <select
                value={listForm.modeId}
                onChange={(e) => setListForm({ ...listForm, modeId: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-slate-900"
              >
                <option value={3}>Cho thuê &amp; Bán ký gửi</option>
                <option value={1}>Chỉ cho thuê</option>
                <option value={2}>Chỉ bán ký gửi</option>
              </select>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-600">Giá thuê / ngày (USD)</label>
                  <input
                    value={listForm.dailyRentUsd}
                    onChange={(e) => setListForm({ ...listForm, dailyRentUsd: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 mt-1 font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-600">Tiền cọc thế chấp (USD)</label>
                  <input
                    value={listForm.depositUsd}
                    onChange={(e) => setListForm({ ...listForm, depositUsd: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 mt-1 font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-600">Phạt trễ / ngày (USD)</label>
                  <input
                    value={listForm.lateFeeUsd}
                    onChange={(e) => setListForm({ ...listForm, lateFeeUsd: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 mt-1 font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-600">Giá mua đứt (USD)</label>
                  <input
                    value={listForm.salePriceUsd}
                    onChange={(e) => setListForm({ ...listForm, salePriceUsd: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 mt-1 font-mono"
                  />
                </div>
              </div>
              <button
                disabled={busy}
                onClick={handleCreateListing}
                className="w-full py-2.5 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white font-bold"
              >
                {busy ? "Đang đăng..." : "Đăng niêm yết On-Chain"}
              </button>
            </div>
          </Modal>

          <Modal open={Boolean(handoverOrder)} onClose={() => setHandoverOrder(null)} title="Xác nhận Bàn giao Thiết bị">
            <div className="space-y-4">
              <p className="text-xs text-slate-600">
                Xác nhận bàn giao sẽ lưu biên bản lên IPFS, bắt đầu tính thời gian thuê và kích hoạt quyền sử dụng{" "}
                <span className="font-mono font-bold text-[#3290D2]">ERC-4907</span> cho ví Người thuê.
              </p>
              <textarea
                rows={3}
                value={handoverNote}
                onChange={(e) => setHandoverNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-sm text-slate-900"
              />
              <button
                disabled={busy}
                onClick={handleHandover}
                className="w-full py-2.5 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white font-bold text-sm"
              >
                {busy ? "Đang xác nhận..." : "Xác nhận Bàn giao On-Chain"}
              </button>
            </div>
          </Modal>
        </div>
      </RoleGuard>
    </PageTransition>
  );
}
