import { BrowserProvider, Contract, InterfaceAbi, JsonRpcProvider, Signer } from "ethers";
import deployedJson from "../config/deployed.json";

export interface DeployedInfo {
  network: string;
  chainId: number;
  demoAccounts: Record<string, string>;
  contracts: {
    DevicePassport: string;
    VoltVaultEscrow: string;
    VaultUSD: string;
    VoltSwapDEX: string;
    MockEthUsdFeed: string;
  };
  abis: {
    DevicePassport: InterfaceAbi;
    VoltVaultEscrow: InterfaceAbi;
    VaultUSD: InterfaceAbi;
    VoltSwapDEX: InterfaceAbi;
    MockEthUsdFeed: InterfaceAbi;
  };
}

export const DEPLOYED = deployedJson as DeployedInfo;

export function getReadOnlyProvider() {
  const rpcUrl = (import.meta.env.VITE_RPC_URL as string | undefined) || "http://127.0.0.1:8545";
  return new JsonRpcProvider(rpcUrl);
}

export function getContractSet(runner: Signer | BrowserProvider | JsonRpcProvider) {
  const c = DEPLOYED.contracts;
  const a = DEPLOYED.abis;
  return {
    passport: new Contract(c.DevicePassport, a.DevicePassport, runner),
    escrow: new Contract(c.VoltVaultEscrow, a.VoltVaultEscrow, runner),
    vusd: new Contract(c.VaultUSD, a.VaultUSD, runner),
    dex: new Contract(c.VoltSwapDEX, a.VoltSwapDEX, runner),
    feed: new Contract(c.MockEthUsdFeed, a.MockEthUsdFeed, runner),
  };
}

export async function switchToTargetChain() {
  const eth = (window as unknown as { ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> } }).ethereum;
  if (!eth) throw new Error("MetaMask not detected");

  const targetChainId = Number((import.meta.env.VITE_CHAIN_ID as string | undefined) || DEPLOYED.chainId || 31337);
  const hexChainId = `0x${targetChainId.toString(16)}`;
  const rpcUrl = (import.meta.env.VITE_RPC_URL as string | undefined) || "http://127.0.0.1:8545";

  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hexChainId }] });
  } catch (err: unknown) {
    if ((err as { code?: number }).code === 4902) {
      await eth.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: hexChainId,
            chainName: targetChainId === 31337 ? "VoltVault Hardhat Local" : `VoltVault Chain (${targetChainId})`,
            rpcUrls: [rpcUrl],
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

export function parseWeb3Error(err: unknown): string {
  const e = err as { reason?: string; shortMessage?: string; message?: string };
  if (e?.reason) return e.reason;
  if (e?.shortMessage) return e.shortMessage.replace("execution reverted: ", "");
  return e?.message || "Transaction failed";
}
