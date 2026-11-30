import { STATUS_VI } from "../../lib/i18n";

const STYLES: Record<string, string> = {
  Verified: "bg-[#EBF5FC] text-[#1D6FA8]",
  Completed: "bg-[#EBF5FC] text-[#1D6FA8]",
  Active: "bg-sky-50 text-[#3290D2]",
  Escrowed: "bg-sky-50 text-[#3290D2]",
  Pending: "bg-amber-50 text-amber-700",
  PendingHandover: "bg-amber-50 text-amber-700",
  ReturnRequested: "bg-indigo-50 text-indigo-700",
  Disputed: "bg-[#FEF2F2] text-[#EB2F33]",
  Rejected: "bg-[#FEF2F2] text-[#EB2F33]",
  Cancelled: "bg-slate-100 text-slate-500",
  Refunded: "bg-slate-100 text-slate-600",
  Locked: "bg-[#FEF2F2] text-[#EB2F33]",
};

export function StatusBadge({ label }: { label: string }) {
  const cls = STYLES[label] || "bg-slate-100 text-slate-600";
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold tracking-tight ${cls}`}>
      {STATUS_VI[label] ?? label}
    </span>
  );
}
