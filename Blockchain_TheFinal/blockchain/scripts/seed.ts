import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ethers, network } from "hardhat";

const ipfsDir = path.join(__dirname, "..", "..", "backend", "storage", "ipfs");
const assetsDir = path.join(__dirname, "..", "assets", "products");

function detectMime(buf: Buffer): string {
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return "image/jpeg";
}

function pinLocal(content: string | Buffer, contentType: string): string {
  fs.mkdirSync(ipfsDir, { recursive: true });
  const buf = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
  const cid = "bafk" + crypto.createHash("sha256").update(buf).digest("hex").slice(0, 52);
  fs.writeFileSync(path.join(ipfsDir, cid), buf);
  fs.writeFileSync(path.join(ipfsDir, `${cid}.meta.json`), JSON.stringify({ contentType }));
  return cid;
}

interface SeedDevice {
  slug: string;
  serial: string;
  ownerIdx: number;
  category: string;
  name: string;
  description: string;
  specs: Record<string, string>;
  verify: boolean;
  mode: number;
  dailyRentUsd: string;
  depositUsd: string;
  lateFeeUsd: string;
  salePriceUsd: string;
  minDays: number;
  maxDays: number;
}

const DEVICES: SeedDevice[] = [
  // Laptop (0..4)
  {
    slug: "macbook-pro-16-m4-max",
    serial: "VV-MBP16-M4MAX-01",
    ownerIdx: 1,
    category: "Laptop",
    name: 'MacBook Pro 16" M4 Max',
    description: "Apple M4 Max 16-core, 64GB Unified Memory, 2TB NVMe SSD, Space Black.",
    specs: { Chip: "M4 Max", RAM: "64GB", SSD: "2TB", "Tình trạng": "99% Loại A+" },
    verify: true,
    mode: 3,
    dailyRentUsd: "45",
    depositUsd: "1200",
    lateFeeUsd: "90",
    salePriceUsd: "3199",
    minDays: 1,
    maxDays: 30,
  },
  {
    slug: "macbook-air-15-m3",
    serial: "VV-MBA15-M3-02",
    ownerIdx: 4,
    category: "Laptop",
    name: 'MacBook Air 15" M3',
    description: "Siêu mỏng nhẹ 15.3 inch Liquid Retina, chip Apple M3, 24GB RAM, pin 18 giờ.",
    specs: { Chip: "Apple M3", RAM: "24GB", SSD: "1TB", "Tình trạng": "Như mới" },
    verify: true,
    mode: 1,
    dailyRentUsd: "25",
    depositUsd: "650",
    lateFeeUsd: "50",
    salePriceUsd: "0",
    minDays: 1,
    maxDays: 30,
  },
  {
    slug: "dell-xps-15-oled",
    serial: "VV-XPS15-OLED-03",
    ownerIdx: 5,
    category: "Laptop",
    name: "Dell XPS 15 OLED",
    description: "Màn hình 3.5K OLED cảm ứng, Intel Core i9, RTX 4070 8GB, 32GB DDR5.",
    specs: { CPU: "Core i9", GPU: "RTX 4070", RAM: "32GB", "Màn hình": '15.6" 3.5K OLED' },
    verify: true,
    mode: 3,
    dailyRentUsd: "32",
    depositUsd: "800",
    lateFeeUsd: "65",
    salePriceUsd: "1990",
    minDays: 1,
    maxDays: 30,
  },
  {
    slug: "thinkpad-x1-carbon-g12",
    serial: "VV-X1C-G12-04",
    ownerIdx: 6,
    category: "Laptop",
    name: "ThinkPad X1 Carbon Gen 12",
    description: "Laptop doanh nhân sợi carbon 1.09kg, Intel Core Ultra 7, màn hình 2.8K OLED.",
    specs: { CPU: "Core Ultra 7", RAM: "32GB", SSD: "1TB", "Trọng lượng": "1.09 kg" },
    verify: true,
    mode: 3,
    dailyRentUsd: "28",
    depositUsd: "700",
    lateFeeUsd: "55",
    salePriceUsd: "1790",
    minDays: 1,
    maxDays: 30,
  },
  {
    slug: "rog-zephyrus-g16",
    serial: "VV-ROG-G16-05",
    ownerIdx: 1,
    category: "Laptop",
    name: "ASUS ROG Zephyrus G16",
    description: "Màn hình Nebula OLED 240Hz, RTX 4080 12GB, vỏ nhôm CNC siêu gọn.",
    specs: { GPU: "RTX 4080", "Màn hình": "240Hz OLED", RAM: "32GB", SSD: "2TB" },
    verify: true,
    mode: 2,
    dailyRentUsd: "0",
    depositUsd: "0",
    lateFeeUsd: "0",
    salePriceUsd: "2350",
    minDays: 0,
    maxDays: 0,
  },

  // Điện thoại (5..9)
  {
    slug: "iphone-16-pro-max",
    serial: "VV-IP16PM-512-06",
    ownerIdx: 4,
    category: "Điện thoại",
    name: "iPhone 16 Pro Max 512GB",
    description: "Khung Titan Tự nhiên, chip A18 Pro, quay Dolby Vision 4K 120fps, Camera Control.",
    specs: { Chip: "A18 Pro", "Dung lượng": "512GB", Camera: "48MP Fusion", "Vật liệu": "Titan" },
    verify: true,
    mode: 3,
    dailyRentUsd: "22",
    depositUsd: "550",
    lateFeeUsd: "45",
    salePriceUsd: "1350",
    minDays: 1,
    maxDays: 21,
  },
  {
    slug: "iphone-16-plus",
    serial: "VV-IP16PL-256-07",
    ownerIdx: 5,
    category: "Điện thoại",
    name: "iPhone 16 Plus 256GB",
    description: "Màn hình Super Retina XDR 6.7 inch, chip A18, nút Tác Vụ, màu Ultramarine.",
    specs: { Chip: "A18", "Dung lượng": "256GB", "Màn hình": '6.7" OLED', Pin: "100%" },
    verify: true,
    mode: 1,
    dailyRentUsd: "16",
    depositUsd: "400",
    lateFeeUsd: "35",
    salePriceUsd: "0",
    minDays: 1,
    maxDays: 30,
  },
  {
    slug: "galaxy-s24-ultra",
    serial: "VV-S24U-512-08",
    ownerIdx: 5,
    category: "Điện thoại",
    name: "Samsung Galaxy S24 Ultra",
    description: "Camera 200MP zoom quang 5x, bút S Pen tích hợp, khung Titan Xám.",
    specs: { Chip: "SD 8 Gen 3", Camera: "200MP", "Dung lượng": "512GB", Bút: "S Pen" },
    verify: true,
    mode: 3,
    dailyRentUsd: "20",
    depositUsd: "500",
    lateFeeUsd: "40",
    salePriceUsd: "1120",
    minDays: 1,
    maxDays: 21,
  },
  {
    slug: "pixel-9-pro-xl",
    serial: "VV-PX9PXL-256-09",
    ownerIdx: 6,
    category: "Điện thoại",
    name: "Google Pixel 9 Pro XL",
    description: "Camera AI hàng đầu, màn hình Super Actua 6.8 inch 3000 nits, Tensor G4.",
    specs: { Chip: "Tensor G4", RAM: "16GB", "Bộ nhớ": "256GB", Camera: "Triple Pro" },
    verify: true,
    mode: 3,
    dailyRentUsd: "18",
    depositUsd: "450",
    lateFeeUsd: "35",
    salePriceUsd: "990",
    minDays: 1,
    maxDays: 21,
  },
  {
    slug: "xiaomi-14-ultra",
    serial: "VV-XM14U-512-10",
    ownerIdx: 1,
    category: "Điện thoại",
    name: "Xiaomi 14 Ultra Leica",
    description: "Ống kính Leica Summilux khẩu độ biến thiên F1.63-F4.0, kèm báng chụp ảnh.",
    specs: { "Ống kính": "Leica Summilux", "Cảm biến": "1-inch LYT-900", RAM: "16GB", SSD: "512GB" },
    verify: true,
    mode: 2,
    dailyRentUsd: "0",
    depositUsd: "0",
    lateFeeUsd: "0",
    salePriceUsd: "980",
    minDays: 0,
    maxDays: 0,
  },

  // Máy ảnh & Quay phim (10..14)
  {
    slug: "sony-a7rv-2470gm2",
    serial: "VV-A7RV-GM2-11",
    ownerIdx: 6,
    category: "Máy ảnh & Quay phim",
    name: "Sony Alpha A7R V + 24-70 GM II",
    description: "Cảm biến Full-Frame 61MP, chống rung 8 stop, kèm ống kính G Master thế hệ II.",
    specs: { "Cảm biến": "61MP Exmor R", "Ống kính": "24-70 GM II", Quay: "8K 24p", Shot: "1,420" },
    verify: true,
    mode: 3,
    dailyRentUsd: "60",
    depositUsd: "1500",
    lateFeeUsd: "120",
    salePriceUsd: "4299",
    minDays: 1,
    maxDays: 21,
  },
  {
    slug: "canon-eos-r5-m2",
    serial: "VV-EOSR5M2-12",
    ownerIdx: 1,
    category: "Máy ảnh & Quay phim",
    name: "Canon EOS R5 Mark II",
    description: "Cảm biến Stacked 45MP, quay RAW 8K 60p nội bộ, lấy nét Dual Pixel II.",
    specs: { "Cảm biến": "45MP Stacked", Video: "8K 60p RAW", Ngàm: "RF Mount", "Tình trạng": "Như mới" },
    verify: true,
    mode: 3,
    dailyRentUsd: "58",
    depositUsd: "1450",
    lateFeeUsd: "110",
    salePriceUsd: "3890",
    minDays: 1,
    maxDays: 21,
  },
  {
    slug: "fujifilm-x100vi",
    serial: "VV-FUJI-X100VI-13",
    ownerIdx: 4,
    category: "Máy ảnh & Quay phim",
    name: "Fujifilm X100VI Silver",
    description: "Máy ảnh compact 40.2MP kèm chống rung IBIS 5 trục và 20 giả lập màu phim.",
    specs: { "Cảm biến": "40.2MP X-Trans", "Ống kính": "23mm f/2", IBIS: "6 stop", Màu: "Bạc" },
    verify: true,
    mode: 1,
    dailyRentUsd: "28",
    depositUsd: "650",
    lateFeeUsd: "55",
    salePriceUsd: "0",
    minDays: 1,
    maxDays: 14,
  },
  {
    slug: "leica-q3",
    serial: "VV-LEICA-Q3-14",
    ownerIdx: 5,
    category: "Máy ảnh & Quay phim",
    name: "Leica Q3 Full-Frame",
    description: "Ống kính cố định Summilux 28mm f/1.7 ASPH, cảm biến 60MP Maestro IV.",
    specs: { "Ống kính": "Summilux 28mm f/1.7", "Cảm biến": "60MP Full-Frame", Quay: "8K", "Xuất xứ": "Đức" },
    verify: true,
    mode: 3,
    dailyRentUsd: "85",
    depositUsd: "2200",
    lateFeeUsd: "160",
    salePriceUsd: "5450",
    minDays: 1,
    maxDays: 14,
  },
  {
    slug: "dji-osmo-pocket-3",
    serial: "VV-OSMO-P3-15",
    ownerIdx: 4,
    category: "Máy ảnh & Quay phim",
    name: "DJI Osmo Pocket 3 Creator",
    description: "Cảm biến CMOS 1 inch, gimbal 3 trục chống rung cơ học, kèm DJI Mic 2.",
    specs: { "Cảm biến": "1-inch CMOS", Quay: "4K 120fps", Màn: "OLED xoay 2\"", Mic: "DJI Mic 2" },
    verify: true,
    mode: 3,
    dailyRentUsd: "15",
    depositUsd: "300",
    lateFeeUsd: "30",
    salePriceUsd: "590",
    minDays: 1,
    maxDays: 30,
  },

  // Âm thanh (15..19)
  {
    slug: "airpods-max-usbc",
    serial: "VV-APM-USBC-16",
    ownerIdx: 5,
    category: "Âm thanh",
    name: "Apple AirPods Max USB-C",
    description: "Tai nghe chụp tai nhôm nguyên khối, chống ồn chủ động Pro và Spatial Audio.",
    specs: { "Cổng sạc": "USB-C Lossless", "Chống ồn": "ANC Pro", Pin: "20 giờ", Màu: "Midnight" },
    verify: true,
    mode: 3,
    dailyRentUsd: "12",
    depositUsd: "260",
    lateFeeUsd: "25",
    salePriceUsd: "499",
    minDays: 1,
    maxDays: 30,
  },
  {
    slug: "airpods-pro-2",
    serial: "VV-APP2-USBC-17",
    ownerIdx: 1,
    category: "Âm thanh",
    name: "Apple AirPods Pro 2",
    description: "Chip H2 khử ồn gấp 2 lần, âm thanh thích ứng và hộp sạc MagSafe USB-C.",
    specs: { Chip: "Apple H2", "Chống nước": "IP54", Pin: "30 giờ", Sạc: "USB-C / MagSafe" },
    verify: true,
    mode: 3,
    dailyRentUsd: "8",
    depositUsd: "140",
    lateFeeUsd: "15",
    salePriceUsd: "219",
    minDays: 1,
    maxDays: 30,
  },
  {
    slug: "sony-wh1000xm5",
    serial: "VV-SONY-XM5-18",
    ownerIdx: 4,
    category: "Âm thanh",
    name: "Sony WH-1000XM5",
    description: "8 micro chống ồn đa điểm, hỗ trợ LDAC Hi-Res Audio, thời lượng pin 30 giờ.",
    specs: { Driver: "30mm Carbon", Codec: "LDAC / AAC", Pin: "30 giờ", "Trọng lượng": "250g" },
    verify: true,
    mode: 1,
    dailyRentUsd: "10",
    depositUsd: "190",
    lateFeeUsd: "20",
    salePriceUsd: "0",
    minDays: 1,
    maxDays: 30,
  },
  {
    slug: "bose-qc-ultra",
    serial: "VV-BOSE-QCU-19",
    ownerIdx: 6,
    category: "Âm thanh",
    name: "Bose QuietComfort Ultra",
    description: "Công nghệ âm thanh không gian Bose Immersive Audio và đệm tai da mềm.",
    specs: { "Chế độ": "Immersive Audio", Pin: "24 giờ", Bluetooth: "5.3", "Tình trạng": "99%" },
    verify: true,
    mode: 3,
    dailyRentUsd: "11",
    depositUsd: "220",
    lateFeeUsd: "22",
    salePriceUsd: "359",
    minDays: 1,
    maxDays: 30,
  },
  {
    slug: "marshall-stanmore-iii",
    serial: "VV-MARSHALL-S3-20",
    ownerIdx: 6,
    category: "Âm thanh",
    name: "Marshall Stanmore III",
    description: "Loa Bluetooth 80W thiết kế cổ điển, cổng RCA & 3.5mm, âm trường rộng.",
    specs: { "Công suất": "80W Class D", "Kết nối": "BT 5.2 / RCA", "Kích thước": "350x203mm", Màu: "Đen" },
    verify: true,
    mode: 2,
    dailyRentUsd: "0",
    depositUsd: "0",
    lateFeeUsd: "0",
    salePriceUsd: "349",
    minDays: 0,
    maxDays: 0,
  },

  // Tablet & Thiết bị đeo (20..24)
  {
    slug: "ipad-pro-13-m4",
    serial: "VV-IPAD-M4-21",
    ownerIdx: 4,
    category: "Tablet & Thiết bị đeo",
    name: 'iPad Pro 13" M4 OLED',
    description: "Màn hình Tandem OLED Ultra Retina XDR 120Hz, chip M4, kèm Magic Keyboard.",
    specs: { Chip: "Apple M4", "Màn hình": '13" Tandem OLED', "Bộ nhớ": "1TB", "Độ mỏng": "5.1mm" },
    verify: true,
    mode: 3,
    dailyRentUsd: "30",
    depositUsd: "800",
    lateFeeUsd: "60",
    salePriceUsd: "1699",
    minDays: 1,
    maxDays: 30,
  },
  {
    slug: "ipad-air-11-m2",
    serial: "VV-IPAD-AIRM2-22",
    ownerIdx: 5,
    category: "Tablet & Thiết bị đeo",
    name: 'iPad Air 11" M2',
    description: "Chip Apple M2 mạnh mẽ, hỗ trợ Apple Pencil Pro, màu Blue, dung lượng 256GB.",
    specs: { Chip: "Apple M2", "Màn hình": '11" Liquid Retina', "Bộ nhớ": "256GB", Kết_nối: "Wi-Fi 6E" },
    verify: true,
    mode: 3,
    dailyRentUsd: "18",
    depositUsd: "420",
    lateFeeUsd: "35",
    salePriceUsd: "680",
    minDays: 1,
    maxDays: 30,
  },
  {
    slug: "galaxy-tab-s9-ultra",
    serial: "VV-TABS9U-512-23",
    ownerIdx: 6,
    category: "Tablet & Thiết bị đeo",
    name: "Samsung Galaxy Tab S9 Ultra",
    description: "Màn hình Dynamic AMOLED 2X khổng lồ 14.6 inch, chống nước IP68, kèm S Pen.",
    specs: { "Màn hình": '14.6" AMOLED', Chip: "SD 8 Gen 2", "Bộ nhớ": "512GB", Kháng_nước: "IP68" },
    verify: true,
    mode: 1,
    dailyRentUsd: "22",
    depositUsd: "520",
    lateFeeUsd: "40",
    salePriceUsd: "0",
    minDays: 1,
    maxDays: 30,
  },
  {
    slug: "apple-watch-ultra-2",
    serial: "VV-AWU2-TITAN-24",
    ownerIdx: 1,
    category: "Tablet & Thiết bị đeo",
    name: "Apple Watch Ultra 2 Titanium",
    description: "Vỏ Titan chuẩn hàng không 49mm, GPS băng tần kép, lặn sâu 100m, dây Alpine.",
    specs: { Vỏ: "49mm Titan", "Độ sáng": "3000 nits", Pin: "36-72 giờ", GPS: "Đa băng tần" },
    verify: true,
    mode: 3,
    dailyRentUsd: "14",
    depositUsd: "320",
    lateFeeUsd: "28",
    salePriceUsd: "729",
    minDays: 1,
    maxDays: 21,
  },
  {
    slug: "steam-deck-oled",
    serial: "VV-STEAM-OLED1T-25",
    ownerIdx: 1,
    category: "Tablet & Thiết bị đeo",
    name: "Steam Deck OLED 1TB",
    description: "Máy chơi game cầm tay màn hình HDR OLED 90Hz, SSD 1TB, kính chống chói.",
    specs: { "Màn hình": '7.4" HDR OLED', SSD: "1TB NVMe", Pin: "50Whr", "Trạng thái": "Chờ kiểm định" },
    verify: false,
    mode: 0,
    dailyRentUsd: "15",
    depositUsd: "350",
    lateFeeUsd: "30",
    salePriceUsd: "649",
    minDays: 1,
    maxDays: 30,
  },

  // Flycam, XR & Workstation (25..29)
  {
    slug: "apple-vision-pro",
    serial: "VV-AVP-512-26",
    ownerIdx: 1,
    category: "Flycam, XR & Workstation",
    name: "Apple Vision Pro 512GB",
    description: "Kính điện toán không gian Dual 4K Micro-OLED, chip M2 + R1, Fullbox phụ kiện.",
    specs: { "Màn hình": "23MP Micro-OLED", Chip: "M2 + R1", "Dung lượng": "512GB", Pin: "2.5 giờ" },
    verify: true,
    mode: 1,
    dailyRentUsd: "75",
    depositUsd: "1800",
    lateFeeUsd: "150",
    salePriceUsd: "0",
    minDays: 2,
    maxDays: 14,
  },
  {
    slug: "meta-quest-3",
    serial: "VV-QUEST3-512-27",
    ownerIdx: 4,
    category: "Flycam, XR & Workstation",
    name: "Meta Quest 3 512GB",
    description: "Thấu kính Pancake sắc nét, Mixed Reality màu 4K+, kèm tay cầm Touch Plus.",
    specs: { Chip: "XR2 Gen 2", "Bộ nhớ": "512GB", Tần_số: "120Hz", Tay_cầm: "Touch Plus" },
    verify: true,
    mode: 3,
    dailyRentUsd: "18",
    depositUsd: "380",
    lateFeeUsd: "35",
    salePriceUsd: "599",
    minDays: 1,
    maxDays: 21,
  },
  {
    slug: "dji-mavic-3-pro",
    serial: "VV-MAVIC3P-CINE-28",
    ownerIdx: 5,
    category: "Flycam, XR & Workstation",
    name: "DJI Mavic 3 Pro Cine Combo",
    description: "3 Camera Hasselblad ProRes 5.1K, SSD 1TB tích hợp, tay cầm DJI RC Pro.",
    specs: { Camera: "Hasselblad 4/3", SSD: "1TB", "Thời gian bay": "43 phút/pin", Combo: "3 Pin" },
    verify: true,
    mode: 3,
    dailyRentUsd: "65",
    depositUsd: "1600",
    lateFeeUsd: "130",
    salePriceUsd: "3290",
    minDays: 1,
    maxDays: 14,
  },
  {
    slug: "mac-studio-m2-ultra",
    serial: "VV-MSTUDIO-M2U-29",
    ownerIdx: 6,
    category: "Flycam, XR & Workstation",
    name: "Apple Mac Studio M2 Ultra",
    description: "Máy trạm để bàn 24-core CPU, 76-core GPU, 192GB RAM chuyên AI & VFX.",
    specs: { Chip: "M2 Ultra 76-GPU", RAM: "192GB", SSD: "4TB", Cổng: "6x Thunderbolt 4" },
    verify: true,
    mode: 3,
    dailyRentUsd: "80",
    depositUsd: "2000",
    lateFeeUsd: "150",
    salePriceUsd: "4650",
    minDays: 2,
    maxDays: 30,
  },
  {
    slug: "rtx-5090-egpu",
    serial: "VV-RTX5090-EGPU-30",
    ownerIdx: 4,
    category: "Flycam, XR & Workstation",
    name: "NVIDIA RTX 5090 eGPU Dock",
    description: "Dock đồ họa 32GB GDDR7 kết nối Thunderbolt 5, nguồn SFX 850W tích hợp.",
    specs: { GPU: "RTX 5090 32GB", Giao_tiếp: "Thunderbolt 5", Nguồn: "850W Gold", "Trạng thái": "Chờ kiểm định" },
    verify: false,
    mode: 0,
    dailyRentUsd: "55",
    depositUsd: "1400",
    lateFeeUsd: "110",
    salePriceUsd: "2699",
    minDays: 1,
    maxDays: 30,
  },
];

async function main() {
  const deploymentPath = path.join(__dirname, "..", "deployments", `${network.name}.json`);
  const deployed = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));

  const signers = await ethers.getSigners();
  const inspector = signers[3] ?? signers[0];

  const passport = await ethers.getContractAt("DevicePassport", deployed.contracts.DevicePassport, inspector);
  const escrow = await ethers.getContractAt("VoltVaultEscrow", deployed.contracts.VoltVaultEscrow, inspector);
  const dex = await ethers.getContractAt("VoltSwapDEX", deployed.contracts.VoltSwapDEX, inspector);

  const currentSupply = await passport.totalSupply();
  if (currentSupply > 0n) {
    console.log(`Already seeded (${currentSupply} devices found). Skipping.`);
    return;
  }

  const approvedOwners = new Set<number>();
  for (const d of DEVICES) {
    if (!approvedOwners.has(d.ownerIdx)) {
      const ownerSigner = signers[d.ownerIdx];
      await (await passport.connect(ownerSigner).setApprovalForAll(deployed.contracts.VoltVaultEscrow, true)).wait();
      approvedOwners.add(d.ownerIdx);
    }
  }

  for (let i = 0; i < DEVICES.length; i++) {
    const d = DEVICES[i];
    const ownerSigner = signers[d.ownerIdx];
    const imgPath = path.join(assetsDir, `${d.slug}.jpg`);
    const imgBuf = fs.readFileSync(imgPath);
    const imgCid = pinLocal(imgBuf, detectMime(imgBuf));

    const metaJson = JSON.stringify(
      {
        name: d.name,
        description: d.description,
        image: `ipfs://${imgCid}`,
        category: d.category,
        serialNumber: d.serial,
        attributes: Object.entries(d.specs).map(([trait_type, value]) => ({ trait_type, value })),
      },
      null,
      2
    );
    const metaCid = pinLocal(metaJson, "application/json");
    const serialHash = ethers.keccak256(ethers.toUtf8Bytes(d.serial));

    await (await passport.connect(ownerSigner).registerDevice(serialHash, d.category, `ipfs://${metaCid}`)).wait();

    if (d.verify) {
      const reportCid = pinLocal(
        JSON.stringify(
          {
            tokenId: i,
            inspector: inspector.address,
            approved: true,
            notes: "Đã kiểm tra ngoại quan, đối chiếu serial vật lý và đo hiệu năng đạt chuẩn.",
            checklist: {
              ngoaiQuan: true,
              serialMatch: true,
              pinHieuNang: true,
              manHinhCamBien: true,
              phuKien: true,
            },
            timestamp: Date.now(),
          },
          null,
          2
        ),
        "application/json"
      );
      await (await passport.connect(inspector).verifyDevice(i, reportCid)).wait();
      await (
        await escrow.connect(ownerSigner).createListing(
          i,
          d.mode,
          ethers.parseEther(d.dailyRentUsd),
          ethers.parseEther(d.depositUsd),
          ethers.parseEther(d.lateFeeUsd),
          ethers.parseEther(d.salePriceUsd),
          d.minDays,
          d.maxDays
        )
      ).wait();
    }
    console.log(`Seeded #${i}: ${d.name} (${d.verify ? "Verified" : "Pending"})`);
  }

  const handoverCid = pinLocal(
    JSON.stringify({ note: "Bàn giao thiết bị nguyên vẹn, đủ phụ kiện.", timestamp: Date.now() }),
    "application/json"
  );
  const returnCid = pinLocal(
    JSON.stringify({ note: "Hoàn trả thiết bị đúng hạn, tình trạng tốt.", timestamp: Date.now() }),
    "application/json"
  );

  async function rentAndFlow(tokenId: number, renterIdx: number, days: number, stage: "pending" | "active" | "completed") {
    const dev = DEVICES[tokenId];
    const ownerSigner = signers[dev.ownerIdx];
    const renterSigner = signers[renterIdx];
    const totalUsd = BigInt(Number(dev.dailyRentUsd) * days + Number(dev.depositUsd));
    const reqEth = (await escrow.usdToEth(ethers.parseEther(totalUsd.toString()))) as bigint;

    await (await escrow.connect(renterSigner).startRental(tokenId, days, true, { value: reqEth })).wait();
    const orderId = Number(await escrow.nextRentalId()) - 1;
    if (stage === "pending") return;

    await (await escrow.connect(ownerSigner).confirmHandover(orderId, handoverCid)).wait();
    if (stage === "active") return;

    await (await escrow.connect(renterSigner).requestReturn(orderId, returnCid)).wait();
    await (await escrow.connect(ownerSigner).completeReturn(orderId)).wait();
  }

  await rentAndFlow(0, 2, 3, "completed");
  await rentAndFlow(5, 7, 5, "completed");
  await rentAndFlow(15, 8, 2, "completed");

  await rentAndFlow(10, 2, 4, "active");
  await rentAndFlow(25, 9, 3, "active");
  await rentAndFlow(20, 7, 7, "active");

  await rentAndFlow(1, 8, 3, "pending");

  async function buyFlow(tokenId: number, buyerIdx: number, complete: boolean) {
    const dev = DEVICES[tokenId];
    const buyerSigner = signers[buyerIdx];
    const reqEth = (await escrow.usdToEth(ethers.parseEther(dev.salePriceUsd))) as bigint;
    await (await escrow.connect(buyerSigner).buyConsignment(tokenId, true, { value: reqEth })).wait();
    const orderId = Number(await escrow.nextConsignmentId()) - 1;
    if (complete) {
      await (await escrow.connect(buyerSigner).confirmConsignmentDelivery(orderId)).wait();
    }
  }

  await buyFlow(7, 2, true);
  await buyFlow(19, 9, false);

  await (await dex.connect(signers[7]).ethToVusd({ value: ethers.parseEther("1.5") })).wait();

  console.log("Seeded 30 real products and live transaction history.");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
