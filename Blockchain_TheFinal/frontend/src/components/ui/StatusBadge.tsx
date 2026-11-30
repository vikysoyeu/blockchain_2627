import { STATUS_VI } from "../../lib/i18n";

const STYLES: Record<string, string> = {
  Verified: "bg-[#EBF5FC] text-[#1D6FA8] border-[#3290D2]/30",
  Completed: "bg-[#EBF5FC] text-[#1D6FA8] border-[#3290D2]/30",
  Active: "bg-sky-100 text-sky-800 border-sky-300",
  Escrowed: "bg-sky-100 text-sky-800 border-sky-300",
  Pending: "bg-amber-50 text-amber-700 border-amber-300",
  PendingHandover: "bg-amber-50 text-amber-700 border-amber-300",
  ReturnRequested: "bg-indigo-50 text-indigo-700 border-indigo-300",
  Disputed: "bg-[#FEF2F2] text-[#EB2F33] border-[#EB2F33]/30",
  Rejected: "bg-[#FEF2F2] text-[#EB2F33] border-[#EB2F33]/30",
  Cancelled: "bg-slate-100 text-slate-600 border-slate-300",
  Refunded: "bg-slate-100 text-slate-700 border-slate-300",
  Locked: "bg-red-50 text-[#EB2F33] border-[#EB2F33]/25",
};

export function StatusBadge({ label }: { label: string }) {
  const cls = STYLES[label] || "bg-slate-100 text-slate-700 border-slate-300";
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {STATUS_VI[label] ?? label}
    </span>
  );
}
