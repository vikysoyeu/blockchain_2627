export const DEVICE_CATEGORIES = [
  "Laptop",
  "Điện thoại",
  "Máy ảnh & Quay phim",
  "Âm thanh",
  "Tablet & Thiết bị đeo",
  "Flycam, XR & Workstation",
] as const;

export const STATUS_VI: Record<string, string> = {
  Verified: "Đã kiểm định",
  Pending: "Chờ kiểm định",
  Rejected: "Không đạt",
  Locked: "Đang ký quỹ",
  PendingHandover: "Chờ bàn giao",
  Active: "Đang thuê",
  ReturnRequested: "Đang trả máy",
  Completed: "Hoàn tất",
  Disputed: "Tranh chấp",
  Cancelled: "Đã hủy",
  Escrowed: "Đang ký quỹ",
  Refunded: "Đã hoàn tiền",
};

export const MODE_VI: Record<string, string> = {
  None: "Chưa niêm yết",
  RentOnly: "Cho thuê",
  SaleOnly: "Mua ngay",
  RentAndSale: "Thuê & Mua",
};

export const ROLE_VI: Record<string, string> = {
  ADMIN: "Quản trị viên",
  INSPECTOR: "Kiểm định viên",
  MEMBER: "Thành viên",
};

export const EVENT_VI: Record<string, string> = {
  DeviceRegistered: "Đăng ký thiết bị",
  DeviceVerified: "Xác thực thiết bị",
  DeviceRejected: "Từ chối xác thực",
  DeviceLockChanged: "Cập nhật khóa",
  UpdateUser: "Cấp quyền sử dụng",
  ListingUpdated: "Cập nhật niêm yết",
  RentalCreated: "Đặt thuê thiết bị",
  RentalHandedOver: "Bàn giao thiết bị",
  RentalReturnRequested: "Yêu cầu trả máy",
  RentalCompleted: "Hoàn tất thuê",
  RentalCancelled: "Hủy đơn thuê",
  ConsignmentCreated: "Đặt mua thiết bị",
  ConsignmentCompleted: "Hoàn tất chuyển nhượng",
  DisputeRaised: "Mở tranh chấp",
  CounterEvidenceSubmitted: "Nộp bằng chứng",
  DisputeResolved: "Giải quyết tranh chấp",
  Withdrawn: "Rút tiền",
  FeesUpdated: "Cập nhật phí",
  PriceFeedUpdated: "Cập nhật tỷ giá",
};

export const CHECKLIST_LABELS: Array<{ key: "ngoaiQuan" | "serialMatch" | "pinHieuNang" | "manHinhCamBien" | "phuKien"; label: string }> = [
  { key: "ngoaiQuan", label: "Ngoại quan nguyên vẹn" },
  { key: "serialMatch", label: "Trùng khớp số Serial" },
  { key: "pinHieuNang", label: "Pin và hiệu năng đạt chuẩn" },
  { key: "manHinhCamBien", label: "Màn hình, cổng và cảm biến" },
  { key: "phuKien", label: "Đủ phụ kiện chính hãng" },
];
