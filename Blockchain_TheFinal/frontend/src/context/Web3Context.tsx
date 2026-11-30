import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { BrowserProvider, formatEther, Signer } from "ethers";
import { apiFetch } from "../lib/api";
import { getContractSet, parseWeb3Error, switchToTargetChain } from "../lib/contracts";
import { ROLE_VI } from "../lib/i18n";
import { UserProfile, WalletRoles } from "../types";
import { useToast } from "./ToastContext";

interface Web3ContextValue {
  account: string | null;
  signer: Signer | null;
  provider: BrowserProvider | null;
  roles: WalletRoles | null;
  profile: UserProfile | null;
  watchlist: number[];
  token: string | null;
  ethBalance: string;
  vusdBalance: string;
  isConnecting: boolean;
  connect: () => Promise<void>;
  signIn: () => Promise<string | null>;
  logout: () => void;
  refreshBalances: () => Promise<void>;
  syncBackend: () => Promise<void>;
  toggleWatchlist: (tokenId: number) => Promise<void>;
  updateProfile: (payload: { displayName: string; contactInfo: string; preferredRole: "RENTER" | "LESSOR" }) => Promise<void>;
}

const Web3Context = createContext<Web3ContextValue | null>(null);

const TOKEN_STORAGE_KEY = "voltvault_jwt";
const ADDR_STORAGE_KEY = "voltvault_addr";

type EthereumWindow = {
  ethereum?: {
    request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
    on?: (event: string, cb: (...args: unknown[]) => void) => void;
    removeListener?: (event: string, cb: (...args: unknown[]) => void) => void;
  };
};

export function Web3Provider({ children }: { children: React.ReactNode }) {
  const { pushToast } = useToast();
  const [account, setAccount] = useState<string | null>(null);
  const [signer, setSigner] = useState<Signer | null>(null);
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [roles, setRoles] = useState<WalletRoles | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [watchlist, setWatchlist] = useState<number[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [ethBalance, setEthBalance] = useState("0");
  const [vusdBalance, setVusdBalance] = useState("0");
  const [isConnecting, setIsConnecting] = useState(false);

  const loadWalletState = useCallback(async (addr: string, prov: BrowserProvider) => {
    try {
      const [ethWei, profData, watchData] = await Promise.all([
        prov.getBalance(addr),
        apiFetch<{ profile: UserProfile; roles: WalletRoles }>(`/api/profile/${addr}`),
        apiFetch<{ tokenIds: number[] }>(`/api/profile/${addr}/watchlist`),
      ]);
      setEthBalance(Number(formatEther(ethWei)).toFixed(4));
      setRoles(profData.roles);
      setProfile(profData.profile);
      setWatchlist(watchData.tokenIds);

      const { vusd } = getContractSet(prov);
      try {
        const vBal = (await vusd.balanceOf(addr)) as bigint;
        setVusdBalance(Number(formatEther(vBal)).toFixed(2));
      } catch {
        setVusdBalance("0.00");
      }
    } catch {
      // backend might be starting
    }
  }, []);

  const refreshBalances = useCallback(async () => {
    if (account && provider) await loadWalletState(account, provider);
  }, [account, provider, loadWalletState]);

  const syncBackend = useCallback(async () => {
    try {
      await apiFetch("/api/sync", { method: "POST" });
    } catch {
      // ignore
    }
  }, []);

  const connect = useCallback(async () => {
    const eth = (window as unknown as EthereumWindow).ethereum;
    if (!eth) {
      pushToast({ type: "error", title: "Chưa cài MetaMask", description: "Vui lòng cài tiện ích MetaMask để kết nối." });
      return;
    }

    setIsConnecting(true);
    try {
      await eth.request({ method: "eth_requestAccounts" });
      await switchToTargetChain();
      const prov = new BrowserProvider(eth);
      const s = await prov.getSigner();
      const addr = await s.getAddress();

      setProvider(prov);
      setSigner(s);
      setAccount(addr);

      const savedAddr = localStorage.getItem(ADDR_STORAGE_KEY);
      const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (savedAddr?.toLowerCase() === addr.toLowerCase() && savedToken) {
        setToken(savedToken);
      } else {
        setToken(null);
      }

      await loadWalletState(addr, prov);
      pushToast({ type: "success", title: "Đã kết nối ví", description: `${addr.slice(0, 8)}...${addr.slice(-4)}` });
    } catch (err) {
      pushToast({ type: "error", title: "Kết nối thất bại", description: parseWeb3Error(err) });
    } finally {
      setIsConnecting(false);
    }
  }, [loadWalletState, pushToast]);

  const signIn = useCallback(async (): Promise<string | null> => {
    if (!account || !signer) {
      await connect();
      return null;
    }
    try {
      const { message } = await apiFetch<{ message: string }>(`/api/auth/nonce?address=${account}`);
      const signature = await signer.signMessage(message);
      const res = await apiFetch<{ token: string; user: WalletRoles }>("/api/auth/verify", {
        method: "POST",
        body: JSON.stringify({ address: account, signature }),
      });
      setToken(res.token);
      setRoles(res.user);
      localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
      localStorage.setItem(ADDR_STORAGE_KEY, account);
      pushToast({
        type: "success",
        title: "Xác thực SIWE thành công",
        description: `Vai trò: ${ROLE_VI[res.user.primaryRole] ?? res.user.primaryRole}`,
      });
      return res.token;
    } catch (err) {
      pushToast({ type: "error", title: "Ký xác thực thất bại", description: parseWeb3Error(err) });
      return null;
    }
  }, [account, signer, connect, pushToast]);

  const toggleWatchlist = useCallback(
    async (tokenId: number) => {
      if (!account) {
        await connect();
        return;
      }
      let jwt = token;
      if (!jwt) jwt = await signIn();
      if (!jwt) return;
      try {
        const res = await apiFetch<{ saved: boolean; tokenIds: number[] }>(
          `/api/profile/watchlist/${tokenId}`,
          { method: "POST" },
          jwt
        );
        setWatchlist(res.tokenIds);
        pushToast({
          type: "info",
          title: res.saved ? `Đã lưu thiết bị #${tokenId} vào Yêu thích` : `Đã bỏ lưu thiết bị #${tokenId}`,
        });
      } catch (err) {
        pushToast({ type: "error", title: "Không thể cập nhật Yêu thích", description: parseWeb3Error(err) });
      }
    },
    [account, token, connect, signIn, pushToast]
  );

  const updateProfile = useCallback(
    async (payload: { displayName: string; contactInfo: string; preferredRole: "RENTER" | "LESSOR" }) => {
      let jwt = token;
      if (!jwt) jwt = await signIn();
      if (!jwt) return;
      const res = await apiFetch<{ profile: UserProfile }>(
        "/api/profile",
        { method: "PUT", body: JSON.stringify(payload) },
        jwt
      );
      setProfile(res.profile);
      pushToast({ type: "success", title: "Đã lưu hồ sơ tài khoản!" });
    },
    [token, signIn, pushToast]
  );

  const logout = useCallback(() => {
    setAccount(null);
    setSigner(null);
    setProvider(null);
    setRoles(null);
    setProfile(null);
    setWatchlist([]);
    setToken(null);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(ADDR_STORAGE_KEY);
  }, []);

  useEffect(() => {
    const eth = (window as unknown as EthereumWindow).ethereum;
    if (!eth?.request) return;

    void (async () => {
      try {
        const accounts = (await eth.request({ method: "eth_accounts" })) as string[];
        if (accounts.length > 0) {
          const prov = new BrowserProvider(eth);
          const s = await prov.getSigner();
          const addr = await s.getAddress();
          setProvider(prov);
          setSigner(s);
          setAccount(addr);
          const savedAddr = localStorage.getItem(ADDR_STORAGE_KEY);
          const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
          if (savedAddr?.toLowerCase() === addr.toLowerCase() && savedToken) setToken(savedToken);
          await loadWalletState(addr, prov);
        }
      } catch {
        // silent restore
      }
    })();

    const onAccountsChanged = async (accs: unknown) => {
      const list = accs as string[];
      if (!list || list.length === 0) {
        logout();
        return;
      }
      const prov = new BrowserProvider(eth);
      const s = await prov.getSigner();
      const addr = await s.getAddress();
      setProvider(prov);
      setSigner(s);
      setAccount(addr);
      setToken(null);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      await loadWalletState(addr, prov);
    };

    const onChainChanged = () => {
      window.location.reload();
    };

    eth.on?.("accountsChanged", onAccountsChanged);
    eth.on?.("chainChanged", onChainChanged);
    return () => {
      eth.removeListener?.("accountsChanged", onAccountsChanged);
      eth.removeListener?.("chainChanged", onChainChanged);
    };
  }, [loadWalletState, logout]);

  return (
    <Web3Context.Provider
      value={{
        account,
        signer,
        provider,
        roles,
        profile,
        watchlist,
        token,
        ethBalance,
        vusdBalance,
        isConnecting,
        connect,
        signIn,
        logout,
        refreshBalances,
        syncBackend,
        toggleWatchlist,
        updateProfile,
      }}
    >
      {children}
    </Web3Context.Provider>
  );
}

export function useWeb3() {
  const ctx = useContext(Web3Context);
  if (!ctx) throw new Error("useWeb3 must be used within Web3Provider");
  return ctx;
}
