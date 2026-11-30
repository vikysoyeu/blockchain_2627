import { Check } from "lucide-react";

const STEPS = [
  { key: "PendingHandover", label: "Đã ký quỹ" },
  { key: "Active", label: "Đang thuê" },
  { key: "ReturnRequested", label: "Trả máy" },
  { key: "Completed", label: "Hoàn tất" },
];

const ORDER: Record<string, number> = {
  PendingHandover: 0,
  Active: 1,
  ReturnRequested: 2,
  Completed: 3,
};

export function OrderStepper({ status }: { status: string }) {
  if (status === "Cancelled" || status === "Disputed") {
    return (
      <div
        className={`rounded-2xl px-3.5 py-2 text-xs font-semibold ${
          status === "Disputed" ? "bg-[#FEF2F2] text-[#EB2F33]" : "bg-slate-100 text-slate-600"
        }`}
      >
        {status === "Disputed" ? "Đang tranh chấp" : "Đã hủy"}
      </div>
    );
  }

  const currentIdx = ORDER[status] ?? 0;

  return (
    <div className="grid grid-cols-4 gap-2">
      {STEPS.map((step, idx) => {
        const done = idx < currentIdx || status === "Completed";
        const active = idx === currentIdx && status !== "Completed";
        return (
          <div key={step.key} className="space-y-1.5">
            <div
              className={`h-1 rounded-full transition-colors ${
                done ? "bg-[#3290D2]" : active ? "bg-[#EB2F33]" : "bg-slate-200"
              }`}
            />
            <div className="flex items-center gap-1 text-[11px] font-medium truncate">
              {done && <Check className="w-3 h-3 text-[#3290D2] shrink-0" />}
              <span className={done ? "text-[#3290D2]" : active ? "text-[#EB2F33]" : "text-slate-400"}>
                {step.label}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
