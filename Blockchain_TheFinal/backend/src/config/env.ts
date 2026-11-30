import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

export const ENV = {
  PORT: Number(process.env.PORT || 4000),
  RPC_URL: process.env.RPC_URL || "http://127.0.0.1:8545",
  CHAIN_ID: Number(process.env.CHAIN_ID || 31337),
  JWT_SECRET: process.env.JWT_SECRET || "voltvault-dev-secret-change-in-production",
  CORS_ORIGIN: process.env.CORS_ORIGIN || "*",
  PINATA_JWT: process.env.PINATA_JWT || "",
};
