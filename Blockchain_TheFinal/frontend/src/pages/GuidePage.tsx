import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, ShieldCheck, UserCheck, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { PageTransition } from "../components/ui/PageTransition";
import { useToast } from "../context/ToastContext";
import { useWeb3 } from "../context/Web3Context";
import { DEMO_WALLETS, ROLE_VI } from "../lib/i18n";

export function GuidePage() {
  const { account, roles, profile, token, connect, signIn, updateProfile } = useWeb3();
  const { pushToast } = useToast();

  const [displayName, setDisplayName] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [preferredRole, setPreferredRole] = useState<"RENTER" | "LESSOR">("RENTER");
  const [copied, setCopied] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || "");
      setContactInfo(profile.contactInfo || "");
      setPreferredRole(profile.preferredRole === "LESSOR" ? "LESSOR" : "RENTER");
    }
  }, [profile]);

  function copyText(value: string, label: string) {
    void navigator.clipboard.writeText(value);
    setCopied(label);
    pushToast({ type: "info", title: `Đã sao chép ${label}` });
    setTimeout(() => setCopied(""), 1500);
  }

  async function handleSaveProfile() {
    setSaving(true);
    try {
      await updateProfile({ displayName, contactInfo, preferredRole });
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        <div className="rounded-3xl bg-gradient-to-r from-[#3290D2] to-[#1D6FA8] p-8 text-white shadow-lg">
          <h1 className="text-3xl font-display font-extrabold">Hướng dẫn Đăng nhập, Phân quyền &amp; Demo</h1>
          <p className="text-white/90 text-sm sm:text-base mt-2 max-w-3xl leading-relaxed">
            Trong ứng dụng Web3 phi tập trung, không có form đăng ký mật khẩu. <strong>Địa chỉ ví MetaMask</strong> là
            tài khoản của bạn; ký thông điệp <strong>SIWE</strong> để xác thực danh tính với máy chủ và dùng{" "}
            <strong>Smart Contract AccessControl</strong> để quyết định ai được truy cập trang Quản trị hay Kiểm định.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm">
            <h2 className="text-xl font-display font-bold text-slate-900 flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#3290D2]" /> 1. Cách đăng nhập theo 2 bước
            </h2>
            <ol className="space-y-3 text-sm text-slate-700 list-decimal pl-5">
              <li>
                <strong>Kết nối Ví (Connect MetaMask):</strong> Bấm nút <span className="font-bold text-[#EB2F33]">Kết nối Ví</span> trên thanh menu. Hệ thống tự chuyển sang mạng Hardhat Local (Chain ID <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">31337</code>) và đọc ngay quyền hạn on-chain của ví.
              </li>
              <li>
                <strong>Ký xác thực SIWE (Sign-In With Ethereum):</strong> Bấm <span className="font-bold text-[#3290D2]">Ký SIWE</span> (không tốn phí gas) để nhận JWT từ Backend dùng cho lưu hồ sơ cá nhân, nút Yêu thích và tải ảnh bằng chứng lên IPFS.
              </li>
              <li>
                <strong>Đổi vai trò nhanh khi test:</strong> Mở MetaMask, chọn tài khoản khác trong danh sách ví Demo bên dưới &rarr; giao diện và thanh menu tự động đổi theo đúng quyền của ví mới!
              </li>
            </ol>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-display font-bold text-slate-900 flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#3290D2]" /> 2. Hồ sơ tài khoản Web3 của bạn
              </h2>
              {roles && (
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#EBF5FC] text-[#3290D2] border border-[#3290D2]/30">
                  {ROLE_VI[roles.primaryRole]}
                </span>
              )}
            </div>

            {!account ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-slate-600">Kết nối ví MetaMask để xem và chỉnh sửa tên hiển thị của bạn.</p>
                <button
                  onClick={connect}
                  className="px-5 py-2.5 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] text-white font-bold text-sm"
                >
                  Kết nối MetaMask ngay
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Tên hiển thị</label>
                    <input
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="VD: Minh Tech Studio"
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Thông tin liên hệ bàn giao</label>
                    <input
                      value={contactInfo}
                      onChange={(e) => setContactInfo(e.target.value)}
                      placeholder="SĐT / Telegram / Địa chỉ giao máy"
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm mt-1"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Mục đích sử dụng chính</label>
                  <select
                    value={preferredRole}
                    onChange={(e) => setPreferredRole(e.target.value as "RENTER" | "LESSOR")}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm mt-1"
                  >
                    <option value="RENTER">Người thuê / Người mua thiết bị</option>
                    <option value="LESSOR">Chủ máy / Người ký gửi thiết bị</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    disabled={saving}
                    onClick={handleSaveProfile}
                    className="px-5 py-2 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] text-white font-bold text-xs"
                  >
                    {saving ? "Đang lưu..." : "Lưu hồ sơ"}
                  </button>
                  {!token && (
                    <button
                      onClick={signIn}
                      className="px-4 py-2 rounded-xl border border-[#3290D2] text-[#3290D2] font-bold text-xs inline-flex items-center gap-1"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Ký SIWE
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <h2 className="text-2xl font-display font-extrabold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-[#EB2F33]" /> 3. Bộ 4 Ví Demo phân quyền sẵn trên Localhost
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Sao chép Private Key bên dưới &rarr; MetaMask &rarr; Import Account để vào đúng vai trò (mỗi ví đã có sẵn ETH &amp; VUSD test).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DEMO_WALLETS.map((w) => {
              const isCurrent = account?.toLowerCase() === w.address.toLowerCase();
              return (
                <div
                  key={w.accountIndex}
                  className={`rounded-2xl border p-5 space-y-3 bg-white shadow-sm ${
                    isCurrent ? "border-[#3290D2] ring-2 ring-[#3290D2]/20" : "border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono font-bold text-[#3290D2]">{w.accountIndex}</span>
                      <h3 className="font-display font-bold text-base text-slate-900">{w.role}</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      {isCurrent && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EB2F33] text-white">
                          Ví đang dùng
                        </span>
                      )}
                      <Link
                        to={w.route}
                        className="px-3 py-1 rounded-lg bg-[#EBF5FC] text-[#3290D2] text-xs font-bold hover:bg-[#3290D2] hover:text-white transition-colors"
                      >
                        Mở trang
                      </Link>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{w.permissions}</p>

                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3 space-y-2 text-xs font-mono">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Địa chỉ:</span>
                      <span className="text-slate-800 truncate">{w.address}</span>
                      <button
                        onClick={() => copyText(w.address, `Địa chỉ ${w.accountIndex}`)}
                        className="text-[#3290D2] hover:text-[#2576B0] shrink-0"
                      >
                        {copied === `Địa chỉ ${w.accountIndex}` ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Private Key:</span>
                      <span className="text-slate-600 truncate">{w.privateKey.slice(0, 18)}...{w.privateKey.slice(-8)}</span>
                      <button
                        onClick={() => copyText(w.privateKey, `Private Key ${w.accountIndex}`)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EB2F33]/10 text-[#EB2F33] font-sans font-bold shrink-0 hover:bg-[#EB2F33] hover:text-white transition-colors"
                      >
                        <Copy className="w-3 h-3" /> Copy Key
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
