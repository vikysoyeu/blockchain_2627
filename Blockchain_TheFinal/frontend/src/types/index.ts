export type ListingMode = "None" | "RentOnly" | "SaleOnly" | "RentAndSale";
export type VerificationStatus = "Pending" | "Verified" | "Rejected";

export interface Listing {
  lessor: string;
  mode: ListingMode;
  modeId: number;
  dailyRentUsd: string;
  depositUsd: string;
  lateFeePerDayUsd: string;
  salePriceUsd: string;
  minDays: number;
  maxDays: number;
  active: boolean;
}

export interface Device {
  tokenId: number;
  owner: string;
  serialHash: string;
  category: string;
  tokenUri: string;
  name: string;
  description: string;
  imageUrl: string;
  specs: Record<string, string>;
  status: VerificationStatus;
  inspectionReportCid: string;
  activeUser: string;
  userExpires: number;
  locked: boolean;
  listing: Listing;
  registeredAt: number;
  updatedAt: number;
}

export interface InspectionReport {
  tokenId?: number;
  inspector?: string;
  approved?: boolean;
  notes?: string;
  timestamp?: number;
  checklist?: {
    ngoaiQuan?: boolean;
    serialMatch?: boolean;
    pinHieuNang?: boolean;
    manHinhCamBien?: boolean;
    phuKien?: boolean;
  };
}

export interface RentalOrder {
  order_id: number;
  token_id: number;
  lessor: string;
  renter: string;
  payment_token: string;
  rental_days: number;
  rent_amount: string;
  deposit_amount: string;
  late_fee_per_day: string;
  status: "PendingHandover" | "Active" | "ReturnRequested" | "Completed" | "Disputed" | "Cancelled";
  created_at: number;
  start_time: number;
  due_time: number;
  return_requested_at: number;
  handover_evidence_cid: string;
  return_evidence_cid: string;
  device_name?: string;
  device_image?: string;
  device_category?: string;
}

export interface ConsignmentOrder {
  order_id: number;
  token_id: number;
  seller: string;
  buyer: string;
  payment_token: string;
  price: string;
  created_at: number;
  inspection_deadline: number;
  status: "Escrowed" | "Completed" | "Disputed" | "Refunded";
  device_name?: string;
  device_image?: string;
  device_category?: string;
}

export interface DisputeItem {
  disputeId: number;
  target: "Rental" | "Consignment";
  orderId: number;
  initiator: string;
  evidenceCid: string;
  counterEvidenceCid: string;
  resolved: boolean;
  awardBps: number;
  resolvedBy: string;
  order: (RentalOrder & ConsignmentOrder) | null;
}

export interface ActivityLog {
  id: number;
  tx_hash: string;
  event_name: string;
  actor: string;
  token_id: number | null;
  payload_json: string;
  block_number: number;
}

export interface WalletRoles {
  address: string;
  isAdmin: boolean;
  isInspector: boolean;
  isArbitrator: boolean;
  primaryRole: "ADMIN" | "INSPECTOR" | "MEMBER";
}

export interface UserProfile {
  address: string;
  displayName: string;
  contactInfo: string;
  preferredRole: "RENTER" | "LESSOR";
  updatedAt: number;
}

export interface PublicStats {
  ethUsdPrice: number;
  verifiedDevices: number;
  activeRentals: number;
  totalVolumeUsd: string;
}
