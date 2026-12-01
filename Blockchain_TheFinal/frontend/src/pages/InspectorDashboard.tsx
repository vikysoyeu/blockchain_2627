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
    if (!issued) throw new Error("Cần xác thực ví");
    return issued;
  }

  async function handleInspect(device: Device, approve: boolean) {
    if (!signer || !account) return;
    setBusy(true);
    const id = pushToast({
      type: "pending",
      title: approve ? "Đang phê duyệt..." : "Đang từ chối...",
    });
    try {
      const jwt = await ensureJwt();
      const checklist = getChecklist(device.tokenId);
      const notes =
        qaNotes[device.tokenId]?.trim() ||
        (approve ? "Đạt tiêu chuẩn kiểm định." : "Không đạt tiêu chuẩn.");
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
      updateToast(id, { type: "success", title: approve ? "Đã phê duyệt" : "Đã từ chối" });
    } catch (err) {
      updateToast(id, { type: "error", title: "Thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleResolve(disputeId: number) {
    if (!signer) return;
    setBusy(true);
    const pct = awardPct[disputeId] ?? 50;
    const bps = pct * 100;
    const id = pushToast({ type: "pending", title: `Đang phân xử #${disputeId}...` });
    try {
      await (await getContractSet(signer).escrow.resolveDispute(disputeId, bps)).wait();
      await syncBackend();
      await load();
      updateToast(id, { type: "success", title: "Đã phân xử" });
    } catch (err) {
      updateToast(id, { type: "error", title: "Thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageTransition>
      <RoleGuard require="inspector">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h1 className="text-4xl font-display font-semibold tracking-tight text-slate-900">Kiểm định.</h1>

            <div className="flex items-center gap-1 p-1.5 rounded-full bg-white border border-slate-200/80 self-start">
              <button
                onClick={() => setTab("qa")}
                className={`px-4 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  tab === "qa" ? "bg-[#3290D2] text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Chờ duyệt ({pendingDevices.length})
              </button>
              <button
                onClick={() => setTab("disputes")}
                className={`px-4 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  tab === "disputes" ? "bg-[#EB2F33] text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Gavel className="w-3.5 h-3.5" /> Tranh chấp ({disputes.filter((d) => !d.resolved).length})
              </button>
            </div>
          </div>

          {tab === "qa" ? (
            pendingDevices.length === 0 ? (
              <div className="rounded-[24px] border border-slate-200/70 bg-white p-12 text-center text-sm text-slate-500">
                Không có thiết bị chờ kiểm định.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {pendingDevices.map((d) => {
                  const cur = getChecklist(d.tokenId);
                  return (
                    <div key={d.tokenId} className="rounded-[24px] border border-slate-200/75 bg-white p-6 space-y-5 hover-lift">
                      <div className="flex items-start gap-4">
                        {d.imageUrl && (
                          <img
                            src={resolveAssetUrl(d.imageUrl)}
                            alt={d.name}
                            className="w-24 h-20 rounded-2xl object-cover bg-[#F8FAFC] shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display font-semibold text-lg text-slate-900 truncate">{d.name}</h3>
                            <StatusBadge label={d.status} />
                          </div>
                          <p className="text-xs text-slate-500 mt-1">{d.description}</p>
                          <p className="text-[11px] font-mono text-slate-400 mt-2">
                            {shortAddr(d.owner)} · {d.serialHash.slice(0, 14)}...
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-[#F8FAFC] p-4 space-y-2.5">
                        {CHECKLIST_LABELS.map((item) => (
                          <label key={item.key} className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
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
                          placeholder="Ghi chú kiểm định..."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs mt-1"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1 gap-3">
                        <a
                          href={resolveAssetUrl(d.tokenUri)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-medium text-[#3290D2] hover:underline inline-flex items-center gap-1"
                        >
                          Metadata <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <div className="flex gap-2">
                          <button
                            disabled={busy}
                            onClick={() => handleInspect(d, false)}
                            className="px-4 py-2 rounded-full border border-[#EB2F33]/40 text-[#EB2F33] hover:bg-[#FEF2F2] text-xs font-medium inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Từ chối
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => handleInspect(d, true)}
                            className="px-5 py-2 rounded-full bg-[#3290D2] hover:bg-[#2576B0] text-white text-xs font-medium inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Phê duyệt
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : disputes.length === 0 ? (
            <div className="rounded-[24px] border border-slate-200/70 bg-white p-12 text-center text-sm text-slate-500">
              Không có tranh chấp nào.
            </div>
          ) : (
            <div className="space-y-4">
              {disputes.map((disp) => {
                const pct = awardPct[disp.disputeId] ?? 50;
                return (
                  <div key={disp.disputeId} className="rounded-[24px] border border-slate-200/75 bg-white p-6 space-y-4 hover-lift">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display font-semibold text-lg text-slate-900">
                          Tranh chấp #{disp.disputeId} · #{disp.orderId}
                        </h3>
                        <p className="text-xs font-mono text-slate-400">
                          {shortAddr(disp.initiator)} · {disp.order?.device_name || ""}
                        </p>
                      </div>
                      <StatusBadge label={disp.resolved ? "Completed" : "Disputed"} />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono bg-[#F8FAFC] p-4 rounded-2xl">
                      <div>
                        <span className="text-slate-400 block mb-1">Khiếu nại</span>
                        <a
                          href={resolveAssetUrl(disp.evidenceCid)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#EB2F33] font-medium hover:underline inline-flex items-center gap-1"
                        >
                          Xem tệp <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div>
                        <span className="text-slate-400 block mb-1">Phản hồi</span>
                        {disp.counterEvidenceCid ? (
                          <a
                            href={resolveAssetUrl(disp.counterEvidenceCid)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#3290D2] font-medium hover:underline inline-flex items-center gap-1"
                          >
                            Xem tệp <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </div>
                      <div>
                        <span className="text-slate-400 block mb-1">Bàn giao</span>
                        {disp.order?.handover_evidence_cid ? (
                          <a
                            href={resolveAssetUrl(disp.order.handover_evidence_cid)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#3290D2] font-medium hover:underline inline-flex items-center gap-1"
                          >
                            Xem tệp <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </div>
                    </div>

                    {disp.resolved ? (
                      <div className="text-xs font-mono text-[#3290D2] font-medium">
                        Đã giải quyết: {(disp.awardBps / 100).toFixed(0)}% hoàn về người thuê/mua.
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                        <div className="flex-1">
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-slate-500">Tỷ lệ hoàn tiền</span>
                            <span className="font-mono font-semibold text-[#EB2F33]">
                              {pct}% Khách · {100 - pct}% Chủ máy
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
                          className="px-5 py-2.5 rounded-full bg-[#EB2F33] hover:bg-[#D12327] text-white font-medium text-xs shrink-0"
                        >
                          Xác nhận phán quyết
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
