import { motion } from "framer-motion";
import {
  Activity,
  ArrowLeftRight,
  BookOpen,
  Cpu,
  KeyRound,
  LogOut,
  Shield,
  ShieldCheck,
  Store,
  UserCheck,
  Wallet,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useWeb3 } from "../../context/Web3Context";
import { shortAddr } from "../../lib/api";
import { ROLE_VI } from "../../lib/i18n";

export function Navbar() {
  const { pathname } = useLocation();
  const { account, roles, profile, token, ethBalance, vusdBalance, isConnecting, connect, signIn, logout } = useWeb3();

  const navLinks = [
    { to: "/marketplace", label: "Sàn thiết bị", icon: Store, visible: true },
    { to: "/activity", label: "Hoạt động", icon: Activity, visible: true },
    { to: "/swap", label: "Swap & Faucet", icon: ArrowLeftRight, visible: true },
    { to: "/guide", label: "Hướng dẫn", icon: BookOpen, visible: true },
    { to: "/renter", label: "Người thuê", icon: UserCheck, visible: Boolean(account) },
    { to: "/lessor", label: "Chủ máy", icon: Cpu, visible: Boolean(account) },
    {
      to: "/inspector",
      label: "Kiểm định",
      icon: ShieldCheck,
      visible: Boolean(roles?.isInspector || roles?.isArbitrator),
    },
    { to: "/admin", label: "Chủ sàn", icon: Shield, visible: Boolean(roles?.isAdmin) },
  ].filter((item) => item.visible);

  const roleBadgeCls =
    roles?.primaryRole === "ADMIN"
      ? "bg-[#FEF2F2] text-[#EB2F33] border-[#EB2F33]/30"
      : roles?.primaryRole === "INSPECTOR"
      ? "bg-[#EBF5FC] text-[#3290D2] border-[#3290D2]/30"
      : "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-xl shadow-sm shadow-slate-900/[0.03]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-[#3290D2] flex items-center justify-center shadow-md shadow-[#3290D2]/25">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <div className="hidden sm:block">
            <span className="font-display font-extrabold text-base tracking-tight text-slate-900">VoltVault</span>
            <span className="block text-[10px] font-mono font-bold uppercase tracking-widest text-[#3290D2]">
              Thuê &amp; Ký gửi Web3
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1">
          {navLinks.map((item) => {
            const active = pathname === item.to || (item.to !== "/" && pathname.startsWith(item.to));
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative px-2.5 py-2 text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  active ? "text-[#3290D2]" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
                {active && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[#EB2F33]"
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
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] text-white font-semibold text-sm transition-colors shadow-md shadow-[#EB2F33]/25"
            >
              <Wallet className="w-4 h-4" />
              {isConnecting ? "Đang nối..." : "Kết nối Ví"}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-mono">
                <span className="text-slate-800 font-semibold">{ethBalance} ETH</span>
                <span className="text-slate-300">|</span>
                <span className="text-[#3290D2] font-semibold">{vusdBalance} VUSD</span>
              </div>

              {!token && (
                <button
                  onClick={signIn}
                  title="Ký xác thực SIWE để lưu hồ sơ, tải ảnh IPFS và thao tác phân quyền"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white text-xs font-semibold transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" /> Ký SIWE
                </button>
              )}

              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-white shadow-sm">
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${roleBadgeCls}`}>
                  {ROLE_VI[roles?.primaryRole || "MEMBER"] ?? "Thành viên"}
                </span>
                <span className="font-mono text-xs font-semibold text-slate-800">
                  {profile?.displayName ? profile.displayName : shortAddr(account)}
                </span>
                <button
                  onClick={logout}
                  title="Ngắt kết nối"
                  className="text-slate-400 hover:text-[#EB2F33] transition-colors ml-0.5"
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
