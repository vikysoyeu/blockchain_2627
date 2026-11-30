import { useEffect, useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { PageTransition } from "../components/ui/PageTransition";
import { apiFetch, shortAddr } from "../lib/api";
import { EVENT_VI } from "../lib/i18n";
import { ActivityLog } from "../types";

export function ActivityPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: ActivityLog[] }>("/api/orders/activity");
      setLogs(res.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const eventTypes = ["ALL", ...Array.from(new Set(logs.map((l) => l.event_name)))];
  const visible = filter === "ALL" ? logs : logs.filter((l) => l.event_name === filter);

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-4xl font-display font-semibold tracking-tight text-slate-900">Giao dịch.</h1>
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200/80 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Làm mới
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {eventTypes.map((ev) => (
            <button
              key={ev}
              onClick={() => setFilter(ev)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                filter === ev
                  ? "bg-[#3290D2] text-white"
                  : "bg-white border border-slate-200/80 text-slate-600 hover:text-slate-900"
              }`}
            >
              {ev === "ALL" ? "Tất cả" : EVENT_VI[ev] ?? ev}
            </button>
          ))}
        </div>

        <div className="rounded-[24px] border border-slate-200/70 bg-white overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Đang tải...</div>
          ) : visible.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">Chưa có giao dịch.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] border-b border-slate-200/70 text-slate-500 font-medium">
                  <tr>
                    <th className="py-3.5 px-5">Sự kiện</th>
                    <th className="py-3.5 px-5">Thiết bị</th>
                    <th className="py-3.5 px-5">Địa chỉ</th>
                    <th className="py-3.5 px-5">Mã giao dịch</th>
                    <th className="py-3.5 px-5 text-right">Block</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((ev) => (
                    <tr key={ev.id} className="hover:bg-[#F8FAFC]/60 transition-colors">
                      <td className="py-3.5 px-5 font-medium text-[#3290D2]">{EVENT_VI[ev.event_name] ?? ev.event_name}</td>
                      <td className="py-3.5 px-5 font-mono">
                        {ev.token_id !== null ? (
                          <Link
                            to={`/device/${ev.token_id}`}
                            className="inline-flex items-center gap-1 text-slate-900 font-medium hover:text-[#3290D2]"
                          >
                            #{ev.token_id} <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-slate-600">{shortAddr(ev.actor)}</td>
                      <td className="py-3.5 px-5 font-mono text-slate-400">
                        {ev.tx_hash.slice(0, 10)}...{ev.tx_hash.slice(-6)}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-right text-slate-500">#{ev.block_number}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
