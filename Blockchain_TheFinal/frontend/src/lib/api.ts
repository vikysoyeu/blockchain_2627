import { formatEther, ZeroAddress } from "ethers";

export const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "";

export function resolveAssetUrl(pathOrUri: string): string {
  if (!pathOrUri) return "";
  if (pathOrUri.startsWith("http://") || pathOrUri.startsWith("https://")) return pathOrUri;
  if (pathOrUri.startsWith("ipfs://")) return `${API_BASE}/ipfs/${pathOrUri.slice(7)}`;
  if (pathOrUri.startsWith("/")) return `${API_BASE}${pathOrUri}`;
  return `${API_BASE}/ipfs/${pathOrUri}`;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (!(options.body instanceof FormData) && options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${API_BASE}${url}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export function shortAddr(addr: string): string {
  if (!addr || addr === ZeroAddress) return "Chưa có";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function formatTokenAmount(weiStr: string, paymentToken: string): string {
  try {
    const val = Number(formatEther(BigInt(weiStr || "0")));
    const unit = paymentToken.toLowerCase() === ZeroAddress.toLowerCase() ? "ETH" : "VUSD";
    return `${val.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${unit}`;
  } catch {
    return "0";
  }
}

export function formatTime(unixSec: number): string {
  if (!unixSec) return "—";
  return new Date(unixSec * 1000).toLocaleString("vi-VN");
}
