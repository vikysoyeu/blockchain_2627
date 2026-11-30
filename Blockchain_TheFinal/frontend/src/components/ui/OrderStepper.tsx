import { Check } from "lucide-react";

const STEPS = [
  { key: "PendingHandover", label: "1. Đã ký quỹ" },
  { key: "Active", label: "2. Đang thuê" },
  { key: "ReturnRequested", label: "3. Yêu cầu trả" },
  { key: "Completed", label: "4. Hoàn tất" },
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
        className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
          status === "Disputed"
            ? "bg-[#FEF2F2] text-[#EB2F33] border-[#EB2F33]/30"
            : "bg-slate-100 text-slate-600 border-slate-200"
        }`}
      >
        {status === "Disputed"
          ? "Đơn hàng đang tạm đóng băng để Trọng tài phân xử"
          : "Đơn hàng đã hủy trước khi bàn giao (hoàn 100% tiền)"}
      </div>
    );
  }

  const currentIdx = ORDER[status] ?? 0;

  return (
    <div className="grid grid-cols-4 gap-1.5">
      {STEPS.map((step, idx) => {
        const done = idx < currentIdx || status === "Completed";
        const active = idx === currentIdx && status !== "Completed";
        return (
          <div key={step.key} className="space-y-1">
            <div
              className={`h-1.5 rounded-full transition-colors ${
                done ? "bg-[#3290D2]" : active ? "bg-[#EB2F33]" : "bg-slate-200"
              }`}
            />
            <div className="flex items-center gap-1 text-[10px] font-semibold truncate">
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
