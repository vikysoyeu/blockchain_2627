export const STATUS_VI: Record<string, string> = {
  Verified: "Đạt chuẩn QA",
  Pending: "Chờ kiểm định",
  Rejected: "Từ chối QA",
  Locked: "Đang khóa ký quỹ",
  PendingHandover: "Chờ bàn giao",
  Active: "Đang thuê",
  ReturnRequested: "Đang trả máy",
  Completed: "Hoàn tất",
  Disputed: "Đang tranh chấp",
  Cancelled: "Đã hủy",
  Escrowed: "Đang ký quỹ mua",
  Refunded: "Đã hoàn tiền",
};

export const MODE_VI: Record<string, string> = {
  None: "Chưa niêm yết",
  RentOnly: "Chỉ cho thuê",
  SaleOnly: "Chỉ bán ký gửi",
  RentAndSale: "Cho thuê & Ký gửi",
};

export const ROLE_VI: Record<string, string> = {
  ADMIN: "Chủ sàn (Admin)",
  INSPECTOR: "Kiểm định & Trọng tài",
  MEMBER: "Thành viên",
};

export const EVENT_VI: Record<string, string> = {
  DeviceRegistered: "Đăng ký Hộ chiếu NFT",
  DeviceVerified: "Phê duyệt kiểm định QA",
  DeviceRejected: "Từ chối kiểm định QA",
  DeviceLockChanged: "Cập nhật khóa ký quỹ",
  UpdateUser: "Cấp quyền thuê ERC-4907",
  ListingUpdated: "Cập nhật niêm yết",
  RentalCreated: "Tạo đơn thuê ký quỹ",
  RentalHandedOver: "Bàn giao thiết bị",
  RentalReturnRequested: "Yêu cầu trả thiết bị",
  RentalCompleted: "Tất toán hợp đồng thuê",
  RentalCancelled: "Hủy đơn trước bàn giao",
  ConsignmentCreated: "Đặt mua ký gửi",
  ConsignmentCompleted: "Hoàn tất chuyển nhượng",
  DisputeRaised: "Mở tranh chấp",
  CounterEvidenceSubmitted: "Nộp bằng chứng phản hồi",
  DisputeResolved: "Phán quyết trọng tài",
  Withdrawn: "Rút tiền ký quỹ",
  FeesUpdated: "Cập nhật biểu phí sàn",
  PriceFeedUpdated: "Cập nhật tỷ giá Oracle",
};

export const CHECKLIST_LABELS: Array<{ key: "ngoaiQuan" | "serialMatch" | "pinHieuNang" | "manHinhCamBien" | "phuKien"; label: string }> = [
  { key: "ngoaiQuan", label: "Ngoại quan nguyên vẹn, không cấn móp" },
  { key: "serialMatch", label: "Khớp mã Serial vật lý với Hash on-chain" },
  { key: "pinHieuNang", label: "Pin, tản nhiệt và hiệu năng đạt chuẩn" },
  { key: "manHinhCamBien", label: "Màn hình, cổng kết nối & cảm biến ổn định" },
  { key: "phuKien", label: "Đủ phụ kiện chính hãng đi kèm" },
];

export const DEMO_WALLETS = [
  {
    role: "Chủ sàn (Admin)",
    accountIndex: "Account #0",
    address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    privateKey: "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
    permissions: "Quản trị Treasury, cấu hình phí sàn, cấp/thu hồi quyền Kiểm định & Trọng tài, cập nhật Oracle, Pause khẩn cấp.",
    route: "/admin",
  },
  {
    role: "Chủ máy / Người ký gửi (Lessor)",
    accountIndex: "Account #1",
    address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
    permissions: "Mint Hộ chiếu thiết bị NFT, niêm yết giá thuê/bán, xác nhận bàn giao (ERC-4907), nghiệm thu trả máy, rút doanh thu.",
    route: "/lessor",
  },
  {
    role: "Người thuê / Người mua (Renter)",
    accountIndex: "Account #2",
    address: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
    privateKey: "0x5de4111afa1a4b94908f83103eb2173f1a09f7ba317e9049fdbe7e1089b4b182",
    permissions: "Đặt cọc thuê bằng ETH/VUSD, mua đứt ký gửi, nộp bằng chứng trả máy lên IPFS, khiếu nại, rút cọc hoàn lại.",
    route: "/renter",
  },
  {
    role: "Kiểm định & Trọng tài (Inspector)",
    accountIndex: "Account #3",
    address: "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
    privateKey: "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
    permissions: "Kiểm tra Checklist QA và phê duyệt/từ chối thiết bị mới, phân xử chia tỷ lệ tiền ký quỹ khi có tranh chấp.",
    route: "/inspector",
  },
];
