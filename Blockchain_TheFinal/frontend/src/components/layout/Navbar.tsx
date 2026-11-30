import { motion } from "framer-motion";
import { Cpu, KeyRound, LogOut, Wallet } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useWeb3 } from "../../context/Web3Context";
import { shortAddr } from "../../lib/api";

export function Navbar() {
  const { pathname } = useLocation();
  const { account, roles, profile, token, ethBalance, vusdBalance, isConnecting, connect, signIn, logout } = useWeb3();

  const navLinks = [
    { to: "/marketplace", label: "Cửa hàng", visible: true },
    { to: "/swap", label: "Hoán đổi", visible: true },
    { to: "/activity", label: "Giao dịch", visible: true },
    { to: "/renter", label: "Thuê & Mua", visible: Boolean(account) },
    { to: "/lessor", label: "Ký gửi", visible: Boolean(account) },
    { to: "/inspector", label: "Kiểm định", visible: Boolean(roles?.isInspector || roles?.isArbitrator) },
    { to: "/admin", label: "Quản trị", visible: Boolean(roles?.isAdmin) },
  ].filter((item) => item.visible);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-[#3290D2] flex items-center justify-center">
            <Cpu className="w-4 h-4 text-white" />
          </div>
          <span className="font-display font-semibold text-base tracking-tight text-slate-900">VoltVault</span>
        </Link>

        <nav className="flex items-center gap-5 overflow-x-auto no-scrollbar py-1">
          {navLinks.map((item) => {
            const active = pathname === item.to || (item.to !== "/" && pathname.startsWith(item.to));
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative py-2 text-[13px] font-medium whitespace-nowrap transition-colors ${
                  active ? "text-[#3290D2]" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[#3290D2]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {!account ? (
            <button
              onClick={connect}
              disabled={isConnecting}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#EB2F33] hover:bg-[#D12327] text-white font-medium text-xs transition-colors"
            >
              <Wallet className="w-3.5 h-3.5" />
              {isConnecting ? "Đang nối..." : "Kết nối ví"}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-[#F8FAFC] border border-slate-200/80 text-[11px] font-mono">
                <span className="text-slate-700 font-medium">{ethBalance} ETH</span>
                <span className="text-slate-300">·</span>
                <span className="text-[#3290D2] font-medium">{vusdBalance} VUSD</span>
              </div>

              {!token && (
                <button
                  onClick={signIn}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#3290D2] hover:bg-[#2576B0] text-white text-xs font-medium transition-colors"
                >
                  <KeyRound className="w-3 h-3" /> Xác thực
                </button>
              )}

              <div className="flex items-center gap-2 pl-3 pr-2 py-1 rounded-full border border-slate-200/80 bg-white">
                <span className="font-mono text-xs font-medium text-slate-800">
                  {profile?.displayName ? profile.displayName : shortAddr(account)}
                </span>
                <button
                  onClick={logout}
                  title="Ngắt kết nối"
                  className="p-1 rounded-full text-slate-400 hover:text-[#EB2F33] hover:bg-slate-100 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
