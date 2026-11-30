import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const dbDir = path.resolve(__dirname, "../../storage/db");
fs.mkdirSync(dbDir, { recursive: true });

export const db = new DatabaseSync(path.join(dbDir, "voltvault.db"));

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS nonces (
    address TEXT PRIMARY KEY,
    message TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_profiles (
    address TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    contact_info TEXT NOT NULL,
    preferred_role TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS watchlist (
    address TEXT NOT NULL,
    token_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (address, token_id)
  );

  CREATE TABLE IF NOT EXISTS devices (
    token_id INTEGER PRIMARY KEY,
    owner TEXT NOT NULL,
    serial_hash TEXT NOT NULL,
    category TEXT NOT NULL,
    token_uri TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    image_url TEXT NOT NULL,
    specs_json TEXT NOT NULL,
    status TEXT NOT NULL,
    inspection_report_cid TEXT NOT NULL,
    active_user TEXT NOT NULL,
    user_expires INTEGER NOT NULL,
    locked INTEGER NOT NULL,
    listing_json TEXT NOT NULL,
    registered_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS rentals (
    order_id INTEGER PRIMARY KEY,
    token_id INTEGER NOT NULL,
    lessor TEXT NOT NULL,
    renter TEXT NOT NULL,
    payment_token TEXT NOT NULL,
    rental_days INTEGER NOT NULL,
    rent_amount TEXT NOT NULL,
    deposit_amount TEXT NOT NULL,
    late_fee_per_day TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    start_time INTEGER NOT NULL,
    due_time INTEGER NOT NULL,
    return_requested_at INTEGER NOT NULL,
    handover_evidence_cid TEXT NOT NULL,
    return_evidence_cid TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS consignments (
    order_id INTEGER PRIMARY KEY,
    token_id INTEGER NOT NULL,
    seller TEXT NOT NULL,
    buyer TEXT NOT NULL,
    payment_token TEXT NOT NULL,
    price TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    inspection_deadline INTEGER NOT NULL,
    status TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS disputes (
    dispute_id INTEGER PRIMARY KEY,
    target TEXT NOT NULL,
    order_id INTEGER NOT NULL,
    initiator TEXT NOT NULL,
    evidence_cid TEXT NOT NULL,
    counter_evidence_cid TEXT NOT NULL,
    resolved INTEGER NOT NULL,
    award_bps INTEGER NOT NULL,
    resolved_by TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tx_hash TEXT NOT NULL,
    log_index INTEGER NOT NULL,
    event_name TEXT NOT NULL,
    actor TEXT NOT NULL,
    token_id INTEGER,
    payload_json TEXT NOT NULL,
    block_number INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    UNIQUE(tx_hash, log_index)
  );
`);
