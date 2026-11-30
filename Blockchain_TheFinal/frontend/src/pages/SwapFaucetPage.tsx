import { useCallback, useEffect, useState } from "react";
import { formatEther, MaxUint256, parseEther } from "ethers";
import { ArrowDownUp, Droplets, RefreshCw } from "lucide-react";
import { PageTransition } from "../components/ui/PageTransition";
import { useToast } from "../context/ToastContext";
import { useWeb3 } from "../context/Web3Context";
import { DEPLOYED, getContractSet, getReadOnlyProvider, parseWeb3Error } from "../lib/contracts";

export function SwapFaucetPage() {
  const { account, signer, connect, ethBalance, vusdBalance, refreshBalances } = useWeb3();
  const { pushToast, updateToast } = useToast();

  const [direction, setDirection] = useState<"ethToVusd" | "vusdToEth">("ethToVusd");
  const [inputAmount, setInputAmount] = useState("1");
  const [quote, setQuote] = useState("0");
  const [reserves, setReserves] = useState({ eth: "0", vusd: "0" });
  const [busy, setBusy] = useState(false);

  const loadPool = useCallback(async () => {
    try {
      const prov = getReadOnlyProvider();
      const { dex } = getContractSet(prov);
      const [ethR, vusdR] = (await dex.getReserves()) as [bigint, bigint];
      setReserves({
        eth: Number(formatEther(ethR)).toFixed(3),
        vusd: Number(formatEther(vusdR)).toFixed(2),
      });
    } catch {
      // ignore if node offline
    }
  }, []);

  useEffect(() => {
    void loadPool();
  }, [loadPool]);

  useEffect(() => {
    const val = Number(inputAmount);
    if (!val || val <= 0) {
      setQuote("0");
      return;
    }
    void (async () => {
      try {
        const { dex } = getContractSet(getReadOnlyProvider());
        const amt = parseEther(inputAmount);
        const out = (direction === "ethToVusd"
          ? await dex.getEthToVusdQuote(amt)
          : await dex.getVusdToEthQuote(amt)) as bigint;
        setQuote(Number(formatEther(out)).toFixed(4));
      } catch {
        setQuote("0");
      }
    })();
  }, [inputAmount, direction]);

  async function handleFaucet() {
    if (!signer) return connect();
    setBusy(true);
    const id = pushToast({ type: "pending", title: "Đang nhận 5,000 VUSD từ Vòi Testnet..." });
    try {
      const { vusd } = getContractSet(signer);
      await (await vusd.faucet()).wait();
      await refreshBalances();
      updateToast(id, { type: "success", title: "Đã nhận 5,000 VUSD!" });
    } catch (err) {
      updateToast(id, { type: "error", title: "Nhận VUSD thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleSwap() {
    if (!signer || !account) return connect();
    if (!inputAmount || Number(inputAmount) <= 0) return;
    setBusy(true);
    const id = pushToast({ type: "pending", title: "Đang hoán đổi qua AMM Pool..." });
    try {
      const { dex, vusd } = getContractSet(signer);
      const amt = parseEther(inputAmount);
      if (direction === "ethToVusd") {
        await (await dex.ethToVusd({ value: amt })).wait();
      } else {
        const allowance = (await vusd.allowance(account, DEPLOYED.contracts.VoltSwapDEX)) as bigint;
        if (allowance < amt) {
          updateToast(id, { title: "Đang cấp quyền VUSD cho DEX..." });
          await (await vusd.approve(DEPLOYED.contracts.VoltSwapDEX, MaxUint256)).wait();
        }
        updateToast(id, { title: "Xác nhận đổi VUSD sang ETH..." });
        await (await dex.vusdToEth(amt)).wait();
      }
      await refreshBalances();
      await loadPool();
      updateToast(id, { type: "success", title: "Hoán đổi thành công!", description: `Nhận ~${quote}` });
    } catch (err) {
      updateToast(id, { type: "error", title: "Hoán đổi thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageTransition>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-display font-extrabold text-slate-900">Sàn Swap AMM (ETH &harr; VUSD)</h1>
              <p className="text-xs text-slate-500">Bể thanh khoản hằng tích x*y=k (phí LP 0.3%)</p>
            </div>
            <button
              onClick={loadPool}
              className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2">
            <div className="flex justify-between text-xs text-slate-500">
              <span>Từ ({direction === "ethToVusd" ? "ETH" : "VUSD"})</span>
              <span className="font-mono">
                Số dư: {direction === "ethToVusd" ? `${ethBalance} ETH` : `${vusdBalance} VUSD`}
              </span>
            </div>
            <input
              type="number"
              min="0"
              step="0.1"
              value={inputAmount}
              onChange={(e) => setInputAmount(e.target.value)}
              className="w-full bg-transparent text-2xl font-mono font-bold text-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex justify-center -my-2 relative z-10">
            <button
              onClick={() => setDirection((d) => (d === "ethToVusd" ? "vusdToEth" : "ethToVusd"))}
              className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#3290D2] text-[#3290D2] shadow-sm transition-colors"
            >
              <ArrowDownUp className="w-4 h-4" />
            </button>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2">
            <div className="flex justify-between text-xs text-slate-500">
              <span>Ước tính nhận ({direction === "ethToVusd" ? "VUSD" : "ETH"})</span>
              <span className="font-mono">
                Số dư: {direction === "ethToVusd" ? `${vusdBalance} VUSD` : `${ethBalance} ETH`}
              </span>
            </div>
            <p className="text-2xl font-mono font-bold text-[#3290D2]">{quote}</p>
          </div>

          <button
            disabled={busy}
            onClick={handleSwap}
            className="w-full py-3 rounded-xl bg-[#EB2F33] hover:bg-[#D12327] disabled:opacity-50 text-white font-bold text-sm transition-colors shadow-md shadow-[#EB2F33]/20"
          >
            {account ? (busy ? "Đang hoán đổi..." : "Hoán đổi ngay") : "Kết nối ví để Swap"}
          </button>

          <div className="pt-3 border-t border-slate-100 flex justify-between text-xs font-mono text-slate-500">
            <span>Thanh khoản ETH: {reserves.eth}</span>
            <span>Thanh khoản VUSD: {reserves.vusd}</span>
          </div>
        </div>

        <div className="md:col-span-5 rounded-2xl border border-[#3290D2]/30 bg-white p-6 flex flex-col justify-between space-y-5 shadow-sm">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#EBF5FC] border border-[#3290D2]/30 text-[#3290D2] flex items-center justify-center">
              <Droplets className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-display font-bold text-slate-900">Vòi cấp VUSD Testnet</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Nhận ngay <strong>5,000 VUSD</strong> (stablecoin nội bộ chuẩn ERC-20) trực tiếp về ví MetaMask để đặt cọc
              thuê thiết bị hoặc mua đứt ký gửi.
            </p>
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 text-xs font-mono space-y-1">
              <div className="text-slate-500">Số dư VUSD hiện tại</div>
              <div className="text-lg font-bold text-[#3290D2]">{vusdBalance} VUSD</div>
            </div>
          </div>

          <button
            disabled={busy}
            onClick={handleFaucet}
            className="w-full py-3 rounded-xl bg-[#3290D2] hover:bg-[#2576B0] disabled:opacity-50 text-white font-bold text-sm transition-colors"
          >
            {account ? "Nhận 5,000 VUSD miễn phí" : "Kết nối ví để nhận"}
          </button>
        </div>
      </div>
    </PageTransition>
  );
}
