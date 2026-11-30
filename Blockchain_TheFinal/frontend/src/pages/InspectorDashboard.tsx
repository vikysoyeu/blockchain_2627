import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, Gavel, ShieldCheck, XCircle } from "lucide-react";
import { PageTransition } from "../components/ui/PageTransition";
import { RoleGuard } from "../components/ui/RoleGuard";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../context/ToastContext";
import { useWeb3 } from "../context/Web3Context";
import { apiFetch, resolveAssetUrl, shortAddr } from "../lib/api";
import { getContractSet, parseWeb3Error } from "../lib/contracts";
import { CHECKLIST_LABELS } from "../lib/i18n";
import { Device, DisputeItem } from "../types";

export function InspectorDashboard() {
  const { account, signer, token, signIn, syncBackend } = useWeb3();
  const { pushToast, updateToast } = useToast();

  const [tab, setTab] = useState<"qa" | "disputes">("qa");
  const [pendingDevices, setPendingDevices] = useState<Device[]>([]);
  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [checklists, setChecklists] = useState<Record<number, Record<string, boolean>>>({});
  const [qaNotes, setQaNotes] = useState<Record<number, string>>({});
  const [awardPct, setAwardPct] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [dRes, dispRes] = await Promise.all([
      apiFetch<{ items: Device[] }>("/api/devices?status=Pending"),
      apiFetch<{ items: DisputeItem[] }>("/api/disputes"),
    ]);
    setPendingDevices(dRes.items);
    setDisputes(dispRes.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function getChecklist(tokenId: number) {
    return (
      checklists[tokenId] ?? {
        ngoaiQuan: true,
        serialMatch: true,
        pinHieuNang: true,
        manHinhCamBien: true,
        phuKien: true,
      }
    );
  }

  function toggleCheck(tokenId: number, key: string) {
    const cur = getChecklist(tokenId);
    setChecklists({ ...checklists, [tokenId]: { ...cur, [key]: !cur[key] } });
  }

  async function ensureJwt(): Promise<string> {
    if (token) return token;
    const issued = await signIn();
    if (!issued) throw new Error("Cần ký xác thực SIWE");
    return issued;
  }

  async function handleInspect(device: Device, approve: boolean) {
    if (!signer || !account) return;
    setBusy(true);
    const id = pushToast({
      type: "pending",
      title: approve ? "Đang lưu biên bản QA lên IPFS & Phê duyệt..." : "Đang từ chối thiết bị...",
    });
    try {
      const jwt = await ensureJwt();
      const checklist = getChecklist(device.tokenId);
      const notes =
        qaNotes[device.tokenId]?.trim() ||
        (approve ? "Đã kiểm tra đủ 5 hạng mục kỹ thuật, phần cứng đạt chuẩn." : "Không đạt kiểm tra kỹ thuật.");
      const report = await apiFetch<{ cid: string }>(
        "/api/ipfs/metadata",
        {
          method: "POST",
          body: JSON.stringify({
            tokenId: device.tokenId,
            inspector: account,
            approved: approve,
            notes,
            checklist,
            timestamp: Date.now(),
          }),
        },
        jwt
      );
      const { passport } = getContractSet(signer);
      if (approve) {
        await (await passport.verifyDevice(device.tokenId, report.cid)).wait();
      } else {
        await (await passport.rejectDevice(device.tokenId, report.cid)).wait();
      }
      await syncBackend();
      await load();
      updateToast(id, { type: "success", title: approve ? "Đã phê duyệt đạt chuẩn QA!" : "Đã từ chối thiết bị" });
    } catch (err) {
      updateToast(id, { type: "error", title: "Kiểm định thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleResolve(disputeId: number) {
    if (!signer) return;
    setBusy(true);
    const pct = awardPct[disputeId] ?? 50;
    const bps = pct * 100;
    const id = pushToast({ type: "pending", title: `Đang thực thi phán quyết #${disputeId} (${pct}% về Khách)...` });
    try {
      await (await getContractSet(signer).escrow.resolveDispute(disputeId, bps)).wait();
      await syncBackend();
      await load();
      updateToast(id, { type: "success", title: "Đã phân xử tranh chấp On-Chain!" });
    } catch (err) {
      updateToast(id, { type: "error", title: "Phân xử thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageTransition>
      <RoleGuard require="inspector">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-display font-extrabold text-slate-900">Bàn Kiểm Định QA &amp; Trọng Tài</h1>
              <p className="text-sm text-slate-600 mt-1">
                Khu vực riêng dành cho <span className="font-mono font-semibold text-[#3290D2]">INSPECTOR_ROLE</span> &amp;{" "}
                <span className="font-mono font-semibold text-[#3290D2]">ARBITRATOR_ROLE</span>.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-slate-200 shadow-sm">
              <button
                onClick={() => setTab("qa")}
                className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                  tab === "qa" ? "bg-[#3290D2] text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ShieldCheck className="w-4 h-4" /> Hàng đợi QA ({pendingDevices.length})
              </button>
              <button
                onClick={() => setTab("disputes")}
                className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                  tab === "disputes" ? "bg-[#EB2F33] text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Gavel className="w-4 h-4" /> Tranh chấp ({disputes.filter((d) => !d.resolved).length})
              </button>
            </div>
          </div>

          {tab === "qa" ? (
            pendingDevices.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Tất cả thiết bị đã được kiểm định xong.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {pendingDevices.map((d) => {
                  const cur = getChecklist(d.tokenId);
                  return (
                    <div key={d.tokenId} className="rounded-2xl border border-[#3290D2]/30 bg-white p-5 space-y-4 shadow-sm">
                      <div className="flex items-start gap-4">
                        {d.imageUrl && (
                          <img
                            src={resolveAssetUrl(d.imageUrl)}
                            alt={d.name}
                            className="w-24 h-20 rounded-xl object-cover bg-[#F8FAFC] border border-slate-200 shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display font-bold text-lg text-slate-900 truncate">{d.name}</h3>
                            <StatusBadge label={d.status} />
                          </div>
                          <p className="text-xs text-slate-600 mt-1">{d.description}</p>
                          <p className="text-[11px] font-mono text-slate-500 mt-2 break-all">
                            Chủ máy: {shortAddr(d.owner)} · Serial Hash: {d.serialHash.slice(0, 18)}...
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 space-y-2">
                        <span className="text-xs font-bold text-slate-800 block">Checklist Kiểm Định 5 Hạng Mục</span>
                        {CHECKLIST_LABELS.map((item) => (
                          <label key={item.key} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(cur[item.key])}
                              onChange={() => toggleCheck(d.tokenId, item.key)}
                              className="accent-[#3290D2] w-4 h-4 rounded"
                            />
                            <span>{item.label}</span>
                          </label>
                        ))}
                        <input
                          value={qaNotes[d.tokenId] || ""}
                          onChange={(e) => setQaNotes({ ...qaNotes, [d.tokenId]: e.target.value })}
                          placeholder="Ghi chú biên bản kiểm định (lưu lên IPFS)..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs mt-1"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-3">
                        <a
                          href={resolveAssetUrl(d.tokenUri)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-mono text-[#3290D2] font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          Xem Metadata IPFS <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <div className="flex gap-2">
                          <button
                            disabled={busy}
                            onClick={() => handleInspect(d, false)}
                            className="px-3.5 py-2 rounded-xl border border-[#EB2F33]/40 text-[#EB2F33] hover:bg-[#FEF2F2] text-xs font-bold inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Từ chối
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => handleInspect(d, true)}
                            className="px-4 py-2 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white text-xs font-bold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Phê duyệt QA
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : disputes.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Chưa có vụ tranh chấp nào trên hợp đồng.
            </div>
          ) : (
            <div className="space-y-4">
              {disputes.map((disp) => {
                const pct = awardPct[disp.disputeId] ?? 50;
                return (
                  <div key={disp.disputeId} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-lg text-slate-900">
                          Tranh chấp #{disp.disputeId} · {disp.target === "Rental" ? "Đơn thuê" : "Ký gửi"} #{disp.orderId}
                        </h3>
                        <p className="text-xs font-mono text-slate-500">
                          Bên mở khiếu nại: {shortAddr(disp.initiator)} · {disp.order?.device_name || ""}
                        </p>
                      </div>
                      <StatusBadge label={disp.resolved ? "Completed" : "Disputed"} />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono bg-[#F8FAFC] p-4 rounded-xl border border-slate-200">
                      <div>
                        <span className="text-slate-500 block">Bằng chứng Khiếu nại</span>
                        <a
                          href={resolveAssetUrl(disp.evidenceCid)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#EB2F33] font-semibold hover:underline inline-flex items-center gap-1 mt-1"
                        >
                          {disp.evidenceCid.slice(0, 16)}... <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Bằng chứng Phản hồi</span>
                        {disp.counterEvidenceCid ? (
                          <a
                            href={resolveAssetUrl(disp.counterEvidenceCid)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#3290D2] font-semibold hover:underline inline-flex items-center gap-1 mt-1"
                          >
                            {disp.counterEvidenceCid.slice(0, 16)}... <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400 mt-1 block">Chưa nộp</span>
                        )}
                      </div>
                      <div>
                        <span className="text-slate-500 block">Ảnh bàn giao ban đầu</span>
                        {disp.order?.handover_evidence_cid ? (
                          <a
                            href={resolveAssetUrl(disp.order.handover_evidence_cid)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#3290D2] font-semibold hover:underline inline-flex items-center gap-1 mt-1"
                          >
                            {disp.order.handover_evidence_cid.slice(0, 16)}... <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400 mt-1 block">—</span>
                        )}
                      </div>
                    </div>

                    {disp.resolved ? (
                      <div className="text-xs font-mono text-[#3290D2] font-semibold">
                        Đã phân xử bởi {shortAddr(disp.resolvedBy)}: {(disp.awardBps / 100).toFixed(0)}% hoàn về Khách hàng.
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                        <div className="flex-1">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-600 font-medium">Tỷ lệ chia tiền ký quỹ</span>
                            <span className="font-mono font-bold text-[#EB2F33]">
                              {pct}% Người thuê/mua · {100 - pct}% Chủ máy
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={pct}
                            onChange={(e) => setAwardPct({ ...awardPct, [disp.disputeId]: Number(e.target.value) })}
                            className="w-full accent-[#EB2F33]"
                          />
                        </div>
                        <button
                          disabled={busy}
                          onClick={() => handleResolve(disp.disputeId)}
                          className="px-5 py-2.5 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] text-white font-bold text-xs shrink-0"
                        >
                          Thi hành Phán quyết On-Chain
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </RoleGuard>
    </PageTransition>
  );
}
