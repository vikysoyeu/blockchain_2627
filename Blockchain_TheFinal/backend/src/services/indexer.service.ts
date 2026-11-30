import { formatEther } from "ethers";
import { db } from "../db/database";
import { getContracts, provider } from "./blockchain.service";
import { ipfsUriToGatewayPath, readIpfsJson } from "./ipfs.service";

const VERIFICATION_STATUS = ["Pending", "Verified", "Rejected"] as const;
const LISTING_MODE = ["None", "RentOnly", "SaleOnly", "RentAndSale"] as const;
const RENTAL_STATUS = ["PendingHandover", "Active", "ReturnRequested", "Completed", "Disputed", "Cancelled"] as const;
const SALE_STATUS = ["Escrowed", "Completed", "Disputed", "Refunded"] as const;
const DISPUTE_TARGET = ["Rental", "Consignment"] as const;

interface IpfsMetadata {
  name?: string;
  description?: string;
  image?: string;
  attributes?: Array<{ trait_type: string; value: string }>;
}

let isSyncing = false;
let lastIndexedBlock = -1;

export async function syncAllFromChain(): Promise<{ synced: boolean; blockNumber: number }> {
  if (isSyncing) return { synced: false, blockNumber: Math.max(0, lastIndexedBlock) };
  isSyncing = true;

  try {
    const bundle = getContracts();
    if (!bundle) return { synced: false, blockNumber: 0 };

    const latestBlock = await provider.getBlockNumber();
    if (latestBlock < lastIndexedBlock) {
      db.exec("DELETE FROM devices; DELETE FROM rentals; DELETE FROM consignments; DELETE FROM disputes; DELETE FROM activity_logs;");
      lastIndexedBlock = -1;
    }

    const now = Date.now();
    const { passport, escrow } = bundle;

    const totalSupply = Number(await passport.totalSupply());
    const upsertDevice = db.prepare(`
      INSERT OR REPLACE INTO devices (
        token_id, owner, serial_hash, category, token_uri, name, description,
        image_url, specs_json, status, inspection_report_cid, active_user,
        user_expires, locked, listing_json, registered_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (let tokenId = 0; tokenId < totalSupply; tokenId++) {
      const [owner, tokenUri, meta, isLocked, activeUser, userExpires, listing] = await Promise.all([
        passport.ownerOf(tokenId) as Promise<string>,
        passport.tokenURI(tokenId) as Promise<string>,
        passport.getDevice(tokenId),
        passport.locked(tokenId) as Promise<boolean>,
        passport.userOf(tokenId) as Promise<string>,
        passport.userExpires(tokenId) as Promise<bigint>,
        escrow.listings(tokenId),
      ]);

      const ipfsMeta = readIpfsJson<IpfsMetadata>(tokenUri) ?? {};
      const specs: Record<string, string> = {};
      for (const attr of ipfsMeta.attributes ?? []) {
        if (attr.trait_type) specs[attr.trait_type] = String(attr.value ?? "");
      }

      const listingObj = {
        lessor: listing.lessor,
        mode: LISTING_MODE[Number(listing.mode)] ?? "None",
        modeId: Number(listing.mode),
        dailyRentUsd: formatEther(listing.dailyRentUsd),
        depositUsd: formatEther(listing.depositUsd),
        lateFeePerDayUsd: formatEther(listing.lateFeePerDayUsd),
        salePriceUsd: formatEther(listing.salePriceUsd),
        minDays: Number(listing.minDays),
        maxDays: Number(listing.maxDays),
        active: Boolean(listing.active),
      };

      upsertDevice.run(
        tokenId,
        owner.toLowerCase(),
        meta.serialHash,
        meta.category,
        tokenUri,
        ipfsMeta.name ?? `Device #${tokenId}`,
        ipfsMeta.description ?? "",
        ipfsUriToGatewayPath(ipfsMeta.image ?? ""),
        JSON.stringify(specs),
        VERIFICATION_STATUS[Number(meta.status)] ?? "Pending",
        meta.inspectionReportCid ?? "",
        activeUser.toLowerCase(),
        Number(userExpires),
        isLocked ? 1 : 0,
        JSON.stringify(listingObj),
        Number(meta.registeredAt),
        now
      );
    }
    db.prepare("DELETE FROM devices WHERE token_id >= ?").run(totalSupply);

    const nextRentalId = Number(await escrow.nextRentalId());
    const upsertRental = db.prepare(`
      INSERT OR REPLACE INTO rentals (
        order_id, token_id, lessor, renter, payment_token, rental_days,
        rent_amount, deposit_amount, late_fee_per_day, status, created_at,
        start_time, due_time, return_requested_at, handover_evidence_cid,
        return_evidence_cid, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (let id = 1; id < nextRentalId; id++) {
      const r = await escrow.rentals(id);
      upsertRental.run(
        Number(r.orderId),
        Number(r.tokenId),
        r.lessor.toLowerCase(),
        r.renter.toLowerCase(),
        r.paymentToken.toLowerCase(),
        Number(r.rentalDays),
        r.rentAmount.toString(),
        r.depositAmount.toString(),
        r.lateFeePerDay.toString(),
        RENTAL_STATUS[Number(r.status)] ?? "PendingHandover",
        Number(r.createdAt),
        Number(r.startTime),
        Number(r.dueTime),
        Number(r.returnRequestedAt),
        r.handoverEvidenceCid ?? "",
        r.returnEvidenceCid ?? "",
        now
      );
    }
    db.prepare("DELETE FROM rentals WHERE order_id >= ?").run(nextRentalId);

    const nextConsignmentId = Number(await escrow.nextConsignmentId());
    const upsertConsignment = db.prepare(`
      INSERT OR REPLACE INTO consignments (
        order_id, token_id, seller, buyer, payment_token, price,
        created_at, inspection_deadline, status, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (let id = 1; id < nextConsignmentId; id++) {
      const c = await escrow.consignments(id);
      upsertConsignment.run(
        Number(c.orderId),
        Number(c.tokenId),
        c.seller.toLowerCase(),
        c.buyer.toLowerCase(),
        c.paymentToken.toLowerCase(),
        c.price.toString(),
        Number(c.createdAt),
        Number(c.inspectionDeadline),
        SALE_STATUS[Number(c.status)] ?? "Escrowed",
        now
      );
    }
    db.prepare("DELETE FROM consignments WHERE order_id >= ?").run(nextConsignmentId);

    const nextDisputeId = Number(await escrow.nextDisputeId());
    const upsertDispute = db.prepare(`
      INSERT OR REPLACE INTO disputes (
        dispute_id, target, order_id, initiator, evidence_cid,
        counter_evidence_cid, resolved, award_bps, resolved_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (let id = 1; id < nextDisputeId; id++) {
      const d = await escrow.disputes(id);
      upsertDispute.run(
        Number(d.disputeId),
        DISPUTE_TARGET[Number(d.target)] ?? "Rental",
        Number(d.orderId),
        d.initiator.toLowerCase(),
        d.evidenceCid ?? "",
        d.counterEvidenceCid ?? "",
        d.resolved ? 1 : 0,
        Number(d.awardBps),
        d.resolvedBy.toLowerCase(),
        now
      );
    }
    db.prepare("DELETE FROM disputes WHERE dispute_id >= ?").run(nextDisputeId);

    if (latestBlock > lastIndexedBlock) {
      const fromBlock = Math.max(0, lastIndexedBlock + 1);
      const [pLogs, eLogs] = await Promise.all([
        provider.getLogs({ address: bundle.cfg.contracts.DevicePassport, fromBlock, toBlock: latestBlock }),
        provider.getLogs({ address: bundle.cfg.contracts.VoltVaultEscrow, fromBlock, toBlock: latestBlock }),
      ]);

      const insertLog = db.prepare(`
        INSERT OR IGNORE INTO activity_logs (
          tx_hash, log_index, event_name, actor, token_id, payload_json, block_number, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const raw of pLogs) {
        try {
          const parsed = passport.interface.parseLog(raw);
          if (!parsed) continue;
          const args = parsed.args;
          const tokenId = args.tokenId !== undefined ? Number(args.tokenId) : null;
          const actor = String(args.owner ?? args.inspector ?? args.user ?? args.from ?? "").toLowerCase();
          insertLog.run(
            raw.transactionHash,
            raw.index,
            parsed.name,
            actor,
            tokenId,
            JSON.stringify(
              Object.fromEntries(
                parsed.fragment.inputs.map((inp, idx) => [inp.name || `arg${idx}`, String(args[idx])])
              )
            ),
            raw.blockNumber,
            now
          );
        } catch {
          // ignore unknown logs
        }
      }

      for (const raw of eLogs) {
        try {
          const parsed = escrow.interface.parseLog(raw);
          if (!parsed) continue;
          const args = parsed.args;
          const tokenId = args.tokenId !== undefined ? Number(args.tokenId) : null;
          const actor = String(args.lessor ?? args.renter ?? args.buyer ?? args.initiator ?? args.user ?? args.arbitrator ?? "").toLowerCase();
          insertLog.run(
            raw.transactionHash,
            raw.index,
            parsed.name,
            actor,
            tokenId,
            JSON.stringify(
              Object.fromEntries(
                parsed.fragment.inputs.map((inp, idx) => [inp.name || `arg${idx}`, String(args[idx])])
              )
            ),
            raw.blockNumber,
            now
          );
        } catch {
          // ignore unknown logs
        }
      }

      lastIndexedBlock = latestBlock;
    }

    return { synced: true, blockNumber: latestBlock };
  } catch {
    return { synced: false, blockNumber: Math.max(0, lastIndexedBlock) };
  } finally {
    isSyncing = false;
  }
}

export function startIndexerLoop(intervalMs = 2500): NodeJS.Timeout {
  void syncAllFromChain();
  return setInterval(() => {
    void syncAllFromChain();
  }, intervalMs);
}
