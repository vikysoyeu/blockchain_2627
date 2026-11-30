import fs from "node:fs";
import path from "node:path";
import { Contract, InterfaceAbi, JsonRpcProvider, ZeroAddress } from "ethers";
import { ENV } from "../config/env";

export interface DeployedConfig {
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

export interface WalletRoles {
  address: string;
  isAdmin: boolean;
  isInspector: boolean;
  isArbitrator: boolean;
  primaryRole: "ADMIN" | "INSPECTOR" | "MEMBER";
}

const configPath = path.resolve(__dirname, "../config/deployed.json");
export const provider = new JsonRpcProvider(ENV.RPC_URL);

let cachedMtime = 0;
let cachedConfig: DeployedConfig | null = null;

export function getDeployedConfig(): DeployedConfig | null {
  if (!fs.existsSync(configPath)) return null;
  const stat = fs.statSync(configPath);
  if (!cachedConfig || stat.mtimeMs !== cachedMtime) {
    cachedConfig = JSON.parse(fs.readFileSync(configPath, "utf8")) as DeployedConfig;
    cachedMtime = stat.mtimeMs;
  }
  return cachedConfig;
}

export function getContracts() {
  const cfg = getDeployedConfig();
  if (!cfg) return null;
  return {
    cfg,
    passport: new Contract(cfg.contracts.DevicePassport, cfg.abis.DevicePassport, provider),
    escrow: new Contract(cfg.contracts.VoltVaultEscrow, cfg.abis.VoltVaultEscrow, provider),
    vusd: new Contract(cfg.contracts.VaultUSD, cfg.abis.VaultUSD, provider),
    dex: new Contract(cfg.contracts.VoltSwapDEX, cfg.abis.VoltSwapDEX, provider),
    feed: new Contract(cfg.contracts.MockEthUsdFeed, cfg.abis.MockEthUsdFeed, provider),
  };
}

export async function getWalletRoles(address: string): Promise<WalletRoles> {
  const bundle = getContracts();
  if (!bundle || !address || address === ZeroAddress) {
    return { address, isAdmin: false, isInspector: false, isArbitrator: false, primaryRole: "MEMBER" };
  }

  const [adminRole, inspectorRole, arbitratorRole] = await Promise.all([
    bundle.escrow.DEFAULT_ADMIN_ROLE(),
    bundle.passport.INSPECTOR_ROLE(),
    bundle.escrow.ARBITRATOR_ROLE(),
  ]);

  const [isAdmin, isPassportInspector, isEscrowInspector, isArbitrator] = await Promise.all([
    bundle.escrow.hasRole(adminRole, address) as Promise<boolean>,
    bundle.passport.hasRole(inspectorRole, address) as Promise<boolean>,
    bundle.escrow.hasRole(inspectorRole, address) as Promise<boolean>,
    bundle.escrow.hasRole(arbitratorRole, address) as Promise<boolean>,
  ]);

  const isInspector = Boolean(isPassportInspector || isEscrowInspector);
  const primaryRole = isAdmin ? "ADMIN" : isInspector || isArbitrator ? "INSPECTOR" : "MEMBER";
  return { address, isAdmin, isInspector, isArbitrator, primaryRole };
}

export async function getEthUsdPrice(): Promise<number> {
  const bundle = getContracts();
  if (!bundle) return 3000;
  try {
    const [, answer] = await bundle.feed.latestRoundData();
    const decimals = Number(await bundle.feed.decimals());
    return Number(answer) / 10 ** decimals;
  } catch {
    return 3000;
  }
}
