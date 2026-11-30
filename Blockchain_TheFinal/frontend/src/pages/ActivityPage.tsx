import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, RefreshCw } from "lucide-react";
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-extrabold text-slate-900 flex items-center gap-2.5">
              <Activity className="w-7 h-7 text-[#3290D2]" /> Nhật ký Hoạt động On-Chain
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Mọi sự kiện đúc hộ chiếu, kiểm định, thuê ERC-4907, mua ký gửi và phân xử đều được đồng bộ minh bạch.
            </p>
          </div>
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Làm mới
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {eventTypes.map((ev) => (
            <button
              key={ev}
              onClick={() => setFilter(ev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                filter === ev
                  ? "bg-[#3290D2] text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
              }`}
            >
              {ev === "ALL" ? "Tất cả sự kiện" : EVENT_VI[ev] ?? ev}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Đang đồng bộ sự kiện từ chuỗi...</div>
          ) : visible.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Chưa có sự kiện nào.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Sự kiện</th>
                    <th className="py-3 px-4">Thiết bị</th>
                    <th className="py-3 px-4">Tác nhân</th>
                    <th className="py-3 px-4">Mã giao dịch</th>
                    <th className="py-3 px-4 text-right">Block</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((ev) => (
                    <tr key={ev.id} className="hover:bg-[#F8FAFC]/80">
                      <td className="py-3 px-4 font-bold text-[#3290D2]">{EVENT_VI[ev.event_name] ?? ev.event_name}</td>
                      <td className="py-3 px-4 font-mono">
                        {ev.token_id !== null ? (
                          <Link
                            to={`/device/${ev.token_id}`}
                            className="inline-flex items-center gap-1 text-[#EB2F33] font-semibold hover:underline"
                          >
                            Token #{ev.token_id} <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{shortAddr(ev.actor)}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">
                        {ev.tx_hash.slice(0, 10)}...{ev.tx_hash.slice(-6)}
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-slate-600">#{ev.block_number}</td>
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
