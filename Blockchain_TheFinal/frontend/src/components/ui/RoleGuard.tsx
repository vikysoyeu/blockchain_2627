import React from "react";
import { HelpCircle, ShieldAlert, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { useWeb3 } from "../../context/Web3Context";

interface RoleGuardProps {
  require?: "connected" | "inspector" | "admin";
  children: React.ReactNode;
}

export function RoleGuard({ require = "connected", children }: RoleGuardProps) {
  const { account, roles, connect, isConnecting } = useWeb3();

  if (!account) {
    return (
      <div className="max-w-lg mx-auto my-16 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-[#EBF5FC] border border-[#3290D2]/30 text-[#3290D2] flex items-center justify-center mx-auto mb-4">
          <Wallet className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-display font-bold text-slate-900">Vui lòng kết nối ví MetaMask</h2>
        <p className="text-sm text-slate-600 mt-2">
          Nền tảng Web3 sử dụng địa chỉ ví làm tài khoản đăng nhập và tự động nhận diện vai trò trên Smart Contract.
        </p>
        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            onClick={connect}
            disabled={isConnecting}
            className="px-6 py-2.5 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] text-white font-semibold transition-colors shadow-sm"
          >
            {isConnecting ? "Đang kết nối..." : "Kết nối Ví"}
          </button>
          <Link
            to="/guide"
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-sm inline-flex items-center gap-1.5"
          >
            <HelpCircle className="w-4 h-4" /> Cách đăng nhập
          </Link>
        </div>
      </div>
    );
  }

  if (require === "inspector" && !roles?.isInspector && !roles?.isArbitrator) {
    return (
      <div className="max-w-lg mx-auto my-16 rounded-2xl border border-[#EB2F33]/30 bg-white p-8 text-center shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] border border-[#EB2F33]/30 text-[#EB2F33] flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-display font-bold text-slate-900">Giới hạn quyền: Kiểm định &amp; Trọng tài</h2>
        <p className="text-sm text-slate-600 mt-2">
          Ví đang kết nối (<span className="font-mono text-slate-900">{account.slice(0, 8)}...{account.slice(-4)}</span>)
          không nắm giữ <span className="font-mono text-[#3290D2]">INSPECTOR_ROLE</span> hoặc{" "}
          <span className="font-mono text-[#3290D2]">ARBITRATOR_ROLE</span> trên hợp đồng.
        </p>
        <Link
          to="/guide"
          className="inline-flex items-center gap-1.5 mt-5 px-5 py-2.5 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white text-sm font-semibold"
        >
          Xem ví Demo Kiểm định viên
        </Link>
      </div>
    );
  }

  if (require === "admin" && !roles?.isAdmin) {
    return (
      <div className="max-w-lg mx-auto my-16 rounded-2xl border border-[#EB2F33]/30 bg-white p-8 text-center shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] border border-[#EB2F33]/30 text-[#EB2F33] flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-display font-bold text-slate-900">Giới hạn quyền: Chủ sàn (Admin)</h2>
        <p className="text-sm text-slate-600 mt-2">
          Ví đang kết nối (<span className="font-mono text-slate-900">{account.slice(0, 8)}...{account.slice(-4)}</span>)
          không nắm giữ <span className="font-mono text-[#EB2F33]">DEFAULT_ADMIN_ROLE</span>.
        </p>
        <Link
          to="/guide"
          className="inline-flex items-center gap-1.5 mt-5 px-5 py-2.5 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white text-sm font-semibold"
        >
          Xem ví Demo Chủ sàn
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
