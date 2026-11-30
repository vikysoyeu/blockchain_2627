import React from "react";
import { ShieldAlert, Wallet } from "lucide-react";
import { useWeb3 } from "../../context/Web3Context";

interface RoleGuardProps {
  require?: "connected" | "inspector" | "admin";
  children: React.ReactNode;
}

export function RoleGuard({ require = "connected", children }: RoleGuardProps) {
  const { account, roles, connect, isConnecting } = useWeb3();

  if (!account) {
    return (
      <div className="max-w-md mx-auto my-20 rounded-[28px] border border-slate-200/80 bg-white p-10 text-center shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-[#EBF5FC] text-[#3290D2] flex items-center justify-center mx-auto mb-5">
          <Wallet className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-display font-semibold tracking-tight text-slate-900">Kết nối ví</h2>
        <p className="text-sm text-slate-500 mt-2">Kết nối ví MetaMask để truy cập không gian làm việc.</p>
        <button
          onClick={connect}
          disabled={isConnecting}
          className="mt-7 px-7 py-3 rounded-full bg-[#EB2F33] hover:bg-[#D12327] text-white text-sm font-semibold transition-colors"
        >
          {isConnecting ? "Đang kết nối..." : "Kết nối ví"}
        </button>
      </div>
    );
  }

  if (require === "inspector" && !roles?.isInspector && !roles?.isArbitrator) {
    return (
      <div className="max-w-md mx-auto my-20 rounded-[28px] border border-slate-200/80 bg-white p-10 text-center shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] text-[#EB2F33] flex items-center justify-center mx-auto mb-5">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-display font-semibold tracking-tight text-slate-900">Không có quyền truy cập</h2>
        <p className="text-sm text-slate-500 mt-2">
          Tài khoản <span className="font-mono text-slate-800">{account.slice(0, 6)}...{account.slice(-4)}</span> không thuộc bộ phận Kiểm định.
        </p>
      </div>
    );
  }

  if (require === "admin" && !roles?.isAdmin) {
    return (
      <div className="max-w-md mx-auto my-20 rounded-[28px] border border-slate-200/80 bg-white p-10 text-center shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] text-[#EB2F33] flex items-center justify-center mx-auto mb-5">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-display font-semibold tracking-tight text-slate-900">Không có quyền truy cập</h2>
        <p className="text-sm text-slate-500 mt-2">
          Tài khoản <span className="font-mono text-slate-800">{account.slice(0, 6)}...{account.slice(-4)}</span> không có quyền Quản trị.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
