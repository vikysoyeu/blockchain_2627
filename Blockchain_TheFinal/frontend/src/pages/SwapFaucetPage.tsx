import { useCallback, useEffect, useState } from "react";
import { formatEther, MaxUint256, parseEther } from "ethers";
import { ArrowDownUp, Droplets, RefreshCw } from "lucide-react";
import { PageTransition } from "../components/ui/PageTransition";
import { useToast } from "../context/ToastContext";
import { useWeb3 } from "../context/Web3Context";
import { DEPLOYED, getContractSet, getReadOnlyProvider, parseWeb3Error } from "../lib/contracts";

const PRESETS = ["0.5", "1", "2", "5"];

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
      // ignore offline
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
    const id = pushToast({ type: "pending", title: "Đang nhận 5,000 VUSD..." });
    try {
      const { vusd } = getContractSet(signer);
      await (await vusd.faucet()).wait();
      await refreshBalances();
      updateToast(id, { type: "success", title: "Đã nhận 5,000 VUSD" });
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
    const id = pushToast({ type: "pending", title: "Đang hoán đổi..." });
    try {
      const { dex, vusd } = getContractSet(signer);
      const amt = parseEther(inputAmount);
      if (direction === "ethToVusd") {
        await (await dex.ethToVusd({ value: amt })).wait();
      } else {
        const allowance = (await vusd.allowance(account, DEPLOYED.contracts.VoltSwapDEX)) as bigint;
        if (allowance < amt) {
          await (await vusd.approve(DEPLOYED.contracts.VoltSwapDEX, MaxUint256)).wait();
        }
        await (await dex.vusdToEth(amt)).wait();
      }
      await refreshBalances();
      await loadPool();
      updateToast(id, { type: "success", title: "Hoán đổi thành công", description: `Nhận ~${quote}` });
    } catch (err) {
      updateToast(id, { type: "error", title: "Hoán đổi thất bại", description: parseWeb3Error(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageTransition>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-7 rounded-[28px] border border-slate-200/75 bg-white p-7 space-y-5 hover-lift">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-display font-semibold tracking-tight text-slate-900">Hoán đổi</h1>
            <button
              onClick={loadPool}
              className="p-2 rounded-full border border-slate-200/80 text-slate-500 hover:text-slate-900 hover-lift-sm"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] p-5 space-y-3 hover-lift-sm">
            <div className="flex justify-between text-xs text-slate-500">
              <span>{direction === "ethToVusd" ? "ETH" : "VUSD"}</span>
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
              className="w-full bg-transparent text-3xl font-mono font-semibold text-slate-900 focus:outline-none"
            />
            {direction === "ethToVusd" && (
              <div className="flex gap-1.5 pt-1">
                {PRESETS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setInputAmount(v)}
                    className={`px-3 py-1 rounded-full text-xs font-mono transition-colors ${
                      inputAmount === v ? "bg-[#3290D2] text-white" : "bg-white text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {v} ETH
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-center -my-3 relative z-10">
            <button
              onClick={() => setDirection((d) => (d === "ethToVusd" ? "vusdToEth" : "ethToVusd"))}
              className="p-2.5 rounded-full bg-white border border-slate-200 text-[#3290D2] shadow-sm hover:scale-110 transition-transform"
            >
              <ArrowDownUp className="w-4 h-4" />
            </button>
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] p-5 space-y-2 hover-lift-sm">
            <div className="flex justify-between text-xs text-slate-500">
              <span>{direction === "ethToVusd" ? "VUSD" : "ETH"}</span>
              <span className="font-mono">
                Số dư: {direction === "ethToVusd" ? `${vusdBalance} VUSD` : `${ethBalance} ETH`}
              </span>
            </div>
            <p className="text-3xl font-mono font-semibold text-[#3290D2]">{quote}</p>
          </div>

          <button
            disabled={busy}
            onClick={handleSwap}
            className="w-full py-3.5 rounded-full bg-[#EB2F33] hover:bg-[#D12327] disabled:opacity-50 text-white font-medium text-sm transition-all hover:scale-[1.01]"
          >
            {account ? (busy ? "Đang xử lý..." : "Hoán đổi ngay") : "Kết nối ví"}
          </button>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="flex justify-between text-xs font-mono text-slate-400">
              <span>Pool ETH: {reserves.eth}</span>
              <span>Pool VUSD: {reserves.vusd}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#F8FAFC] overflow-hidden flex">
              <div className="h-full bg-[#3290D2] w-1/2" />
              <div className="h-full bg-[#EB2F33]/80 w-1/2" />
            </div>
          </div>
        </div>

        <div className="md:col-span-5 rounded-[28px] border border-slate-200/75 bg-white p-7 flex flex-col justify-between space-y-6 hover-lift">
          <div className="space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-[#EBF5FC] text-[#3290D2] flex items-center justify-center">
              <Droplets className="w-5 h-5" />
            </div>
            <h2 className="text-2xl font-display font-semibold tracking-tight text-slate-900">Nhận VUSD</h2>
            <div className="rounded-2xl bg-[#F8FAFC] p-5 space-y-1 hover-lift-sm">
              <div className="text-xs text-slate-500">Số dư hiện tại</div>
              <div className="text-2xl font-mono font-semibold text-[#3290D2]">{vusdBalance} VUSD</div>
            </div>
          </div>

          <button
            disabled={busy}
            onClick={handleFaucet}
            className="w-full py-3.5 rounded-full bg-[#3290D2] hover:bg-[#2576B0] disabled:opacity-50 text-white font-medium text-sm transition-all hover:scale-[1.01]"
          >
            {account ? "Nhận 5,000 VUSD" : "Kết nối ví"}
          </button>
        </div>
      </div>
    </PageTransition>
  );
}
