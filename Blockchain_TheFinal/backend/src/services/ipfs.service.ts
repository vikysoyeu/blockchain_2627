import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ENV } from "../config/env";

const ipfsDir = path.resolve(__dirname, "../../storage/ipfs");
fs.mkdirSync(ipfsDir, { recursive: true });

export interface PinResult {
  cid: string;
  ipfsUri: string;
  gatewayPath: string;
  pinataCid?: string;
}

function sanitizeCid(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "");
}

async function pinToPinata(buf: Buffer, filename: string, contentType: string): Promise<string | undefined> {
  if (!ENV.PINATA_JWT) return undefined;
  try {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(buf)], { type: contentType }), filename);
    const res = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
      method: "POST",
      headers: { Authorization: `Bearer ${ENV.PINATA_JWT}` },
      body: form,
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as { IpfsHash?: string };
    return data.IpfsHash;
  } catch {
    return undefined;
  }
}

export async function pinBytes(buf: Buffer, contentType: string, filename = "asset"): Promise<PinResult> {
  const cid = "bafk" + crypto.createHash("sha256").update(buf).digest("hex").slice(0, 52);
  fs.writeFileSync(path.join(ipfsDir, cid), buf);
  fs.writeFileSync(path.join(ipfsDir, `${cid}.meta.json`), JSON.stringify({ contentType }));

  const pinataCid = await pinToPinata(buf, filename, contentType);
  return {
    cid,
    ipfsUri: `ipfs://${cid}`,
    gatewayPath: `/ipfs/${cid}`,
    pinataCid,
  };
}

export async function pinJson(payload: unknown, filename = "metadata.json"): Promise<PinResult> {
  const buf = Buffer.from(JSON.stringify(payload, null, 2), "utf8");
  return pinBytes(buf, "application/json", filename);
}

export function readCid(rawCid: string): { buffer: Buffer; contentType: string } | null {
  const cid = sanitizeCid(rawCid);
  if (!cid) return null;
  const filePath = path.join(ipfsDir, cid);
  if (!fs.existsSync(filePath)) return null;

  let contentType = "application/octet-stream";
  const metaPath = path.join(ipfsDir, `${cid}.meta.json`);
  if (fs.existsSync(metaPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as { contentType?: string };
      if (meta.contentType) contentType = meta.contentType;
    } catch {
      // keep default
    }
  }
  return { buffer: fs.readFileSync(filePath), contentType };
}

export function readIpfsJson<T = Record<string, unknown>>(uriOrCid: string): T | null {
  if (!uriOrCid) return null;
  const cid = uriOrCid.startsWith("ipfs://") ? uriOrCid.slice(7) : uriOrCid.replace(/^\/ipfs\//, "");
  const entry = readCid(cid);
  if (!entry) return null;
  try {
    return JSON.parse(entry.buffer.toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function ipfsUriToGatewayPath(uri: string): string {
  if (!uri) return "";
  if (uri.startsWith("ipfs://")) return `/ipfs/${uri.slice(7)}`;
  return uri;
}
