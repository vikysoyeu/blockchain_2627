import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { getAddress, verifyMessage } from "ethers";
import { ENV } from "../config/env";
import { db } from "../db/database";
import { getWalletRoles, WalletRoles } from "./blockchain.service";

export interface SessionPayload extends WalletRoles {
  iat?: number;
  exp?: number;
}

export function createNonceMessage(rawAddress: string): { address: string; message: string; nonce: string } {
  const address = getAddress(rawAddress);
  const nonce = crypto.randomBytes(16).toString("hex");
  const issuedAt = new Date().toISOString();
  const message = [
    "VoltVault wants you to sign in with your Ethereum account:",
    address,
    "",
    "Sign to verify wallet ownership and load your on-chain role.",
    "",
    `Chain ID: ${ENV.CHAIN_ID}`,
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
  ].join("\n");

  const expiresAt = Date.now() + 5 * 60 * 1000;
  db.prepare("INSERT OR REPLACE INTO nonces (address, message, expires_at) VALUES (?, ?, ?)").run(
    address.toLowerCase(),
    message,
    expiresAt
  );

  return { address, message, nonce };
}

export async function verifySignatureAndIssueJwt(
  rawAddress: string,
  signature: string
): Promise<{ token: string; user: WalletRoles }> {
  const address = getAddress(rawAddress);
  const row = db.prepare("SELECT message, expires_at FROM nonces WHERE address = ?").get(address.toLowerCase()) as
    | { message: string; expires_at: number }
    | undefined;

  if (!row || row.expires_at < Date.now()) {
    throw new Error("Nonce expired or missing. Please request a fresh sign-in nonce.");
  }

  const recovered = verifyMessage(row.message, signature);
  if (recovered.toLowerCase() !== address.toLowerCase()) {
    throw new Error("Invalid wallet signature.");
  }

  db.prepare("DELETE FROM nonces WHERE address = ?").run(address.toLowerCase());

  const user = await getWalletRoles(address);
  const token = jwt.sign(user, ENV.JWT_SECRET, { expiresIn: "24h" });
  return { token, user };
}
