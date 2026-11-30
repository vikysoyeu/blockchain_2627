import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ethers, network } from "hardhat";

const ipfsDir = path.join(__dirname, "..", "..", "backend", "storage", "ipfs");

function pinLocal(content: string | Buffer, contentType: string): string {
  fs.mkdirSync(ipfsDir, { recursive: true });
  const buf = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
  const cid = "bafk" + crypto.createHash("sha256").update(buf).digest("hex").slice(0, 52);
  fs.writeFileSync(path.join(ipfsDir, cid), buf);
  fs.writeFileSync(path.join(ipfsDir, `${cid}.meta.json`), JSON.stringify({ contentType }));
  return cid;
}

function buildDeviceSvg(title: string, subtitle: string, tag: string, verified: boolean): string {
  const badgeColor = verified ? "#3290D2" : "#EB2F33";
  const badgeText = verified ? "ĐẠT CHUẨN QA" : "CHỜ KIỂM ĐỊNH";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#EBF5FC"/>
      <stop offset="55%" stop-color="#F8FAFC"/>
      <stop offset="100%" stop-color="#E0F0FA"/>
    </linearGradient>
    <linearGradient id="accentGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#3290D2"/>
      <stop offset="100%" stop-color="#1E6FB0"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#sky)"/>
  <circle cx="540" cy="70" r="140" fill="#3290D2" fill-opacity="0.10"/>
  <circle cx="95" cy="410" r="120" fill="#EB2F33" fill-opacity="0.06"/>
  <rect x="40" y="36" width="560" height="408" rx="26" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  <rect x="68" y="64" width="136" height="30" rx="15" fill="#EBF5FC" stroke="#3290D2" stroke-opacity="0.35"/>
  <text x="136" y="84" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" font-weight="700" fill="#3290D2">${tag}</text>
  <rect x="424" y="64" width="148" height="30" rx="15" fill="${badgeColor}" fill-opacity="0.12" stroke="${badgeColor}" stroke-opacity="0.4"/>
  <text x="498" y="84" text-anchor="middle" font-family="system-ui,sans-serif" font-size="11" font-weight="700" fill="${badgeColor}">${badgeText}</text>
  <rect x="195" y="132" width="250" height="156" rx="20" fill="#F8FAFC" stroke="#3290D2" stroke-width="2.5"/>
  <rect x="213" y="148" width="214" height="114" rx="10" fill="url(#accentGrad)"/>
  <circle cx="320" cy="205" r="30" fill="#FFFFFF" fill-opacity="0.18" stroke="#FFFFFF" stroke-width="2"/>
  <path d="M308 205 L317 214 L334 196" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="275" y="294" width="90" height="6" rx="3" fill="#CBD5E1"/>
  <text x="320" y="346" text-anchor="middle" font-family="system-ui,sans-serif" font-size="22" font-weight="800" fill="#0F172A">${title}</text>
  <text x="320" y="376" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" fill="#475569">${subtitle}</text>
  <rect x="210" y="396" width="220" height="24" rx="12" fill="#FEF2F2"/>
  <text x="320" y="412" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#EB2F33">VOLTVAULT ERC-4907 PASSPORT</text>
</svg>`;
}

const DEVICES = [
  {
    serial: "VV-MBP16-M4MAX-2026-01",
    category: "Laptop",
    name: 'MacBook Pro 16" M4 Max',
    subtitle: "64GB Unified · 2TB NVMe · Space Black",
    description: "Máy trạm di động cao cấp cho kỹ sư AI, dựng phim 4K ProRes và biên dịch Smart Contract.",
    specs: { "Vi xử lý": "M4 Max 16-Core", RAM: "64GB", "Ổ cứng": "2TB SSD", "Tình trạng": "Loại A+ (99%)" },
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
    serial: "VV-SONY-A7RV-2026-02",
    category: "Máy ảnh",
    name: "Sony Alpha A7R V + 24-70 GM II",
    subtitle: "61MP Full-Frame · 8K24p · Combo Quay Phim",
    description: "Bộ máy ảnh Full-Frame kèm ống kính FE 24-70mm f/2.8 GM II và 2 thẻ CFexpress tốc độ cao.",
    specs: { "Cảm biến": "61MP Exmor R", "Ống kính": "24-70mm f/2.8 GM II", "Số shot": "1,420", "Tình trạng": "Như mới" },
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
    serial: "VV-AVP-512-2026-03",
    category: "Kính XR / VR",
    name: "Apple Vision Pro 512GB",
    subtitle: "Dual 4K Micro-OLED · Điện toán không gian",
    description: "Kính thực tế ảo hỗn hợp phục vụ dựng mẫu 3D, demo sản phẩm và kiểm thử ứng dụng XR.",
    specs: { "Dung lượng": "512GB", Chip: "M2 + R1", "Thấu kính": "ZEISS Chuẩn", "Tình trạng": "Loại A" },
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
    serial: "VV-RTX5090-EGPU-2026-04",
    category: "Workstation GPU",
    name: "RTX 5090 Thunderbolt 5 eGPU",
    subtitle: "32GB GDDR7 · Nguồn 850W · Trạm AI",
    description: "Hộp GPU gắn ngoài chuyên chạy LLM cục bộ, huấn luyện CUDA và render Unreal Engine 5.",
    specs: { GPU: "RTX 5090 32GB", "Kết nối": "Thunderbolt 5 120Gbps", "Tản nhiệt": "Buồng hơi", "Tình trạng": "Loại A+" },
    verify: true,
    mode: 3,
    dailyRentUsd: "55",
    depositUsd: "1400",
    lateFeeUsd: "110",
    salePriceUsd: "2699",
    minDays: 1,
    maxDays: 30,
  },
  {
    serial: "VV-DJI-MAVIC3C-2026-05",
    category: "Flycam",
    name: "DJI Mavic 3 Pro Cine Combo",
    subtitle: "3 Camera Hasselblad · SSD 1TB · RC Pro",
    description: "Flycam điện ảnh hỗ trợ Apple ProRes, kèm 3 pin bay, bộ lọc ND và tay cầm RC Pro.",
    specs: { Camera: "4/3 CMOS Hasselblad", "Bộ nhớ": "1TB Nội bộ", "Thời gian bay": "43 phút/pin", "Tình trạng": "Đã kiểm định" },
    verify: true,
    mode: 2,
    dailyRentUsd: "0",
    depositUsd: "0",
    lateFeeUsd: "0",
    salePriceUsd: "2899",
    minDays: 0,
    maxDays: 0,
  },
  {
    serial: "VV-IPAD-M4-2026-06",
    category: "Tablet",
    name: 'iPad Pro 13" M4 + Magic Keyboard',
    subtitle: "Tandem OLED · 1TB · Apple Pencil Pro",
    description: "Máy tính bảng màn hình Tandem OLED siêu mỏng đang chờ kiểm định viên QA phê duyệt lần đầu.",
    specs: { Chip: "Apple M4", "Màn hình": '13" Ultra Retina XDR', "Bộ nhớ": "1TB", "Tình trạng": "Chờ kiểm định" },
    verify: false,
    mode: 0,
    dailyRentUsd: "30",
    depositUsd: "800",
    lateFeeUsd: "60",
    salePriceUsd: "1699",
    minDays: 1,
    maxDays: 30,
  },
];

async function main() {
  const deploymentPath = path.join(__dirname, "..", "deployments", `${network.name}.json`);
  const deployed = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));

  const signers = await ethers.getSigners();
  const lessor = signers[1] ?? signers[0];
  const inspector = signers[3] ?? signers[0];

  const passport = await ethers.getContractAt("DevicePassport", deployed.contracts.DevicePassport, lessor);
  const escrow = await ethers.getContractAt("VoltVaultEscrow", deployed.contracts.VoltVaultEscrow, lessor);

  const currentSupply = await passport.totalSupply();
  if (currentSupply > 0n) {
    console.log(`Already seeded (${currentSupply} devices found). Skipping.`);
    return;
  }

  await (await passport.connect(lessor).setApprovalForAll(deployed.contracts.VoltVaultEscrow, true)).wait();

  for (let i = 0; i < DEVICES.length; i++) {
    const d = DEVICES[i];
    const svgCid = pinLocal(buildDeviceSvg(d.name, d.subtitle, d.category.toUpperCase(), d.verify), "image/svg+xml");
    const metaJson = JSON.stringify(
      {
        name: d.name,
        description: d.description,
        image: `ipfs://${svgCid}`,
        category: d.category,
        serialNumber: d.serial,
        attributes: Object.entries(d.specs).map(([trait_type, value]) => ({ trait_type, value })),
      },
      null,
      2
    );
    const metaCid = pinLocal(metaJson, "application/json");
    const serialHash = ethers.keccak256(ethers.toUtf8Bytes(d.serial));

    await (await passport.connect(lessor).registerDevice(serialHash, d.category, `ipfs://${metaCid}`)).wait();

    if (d.verify) {
      const reportCid = pinLocal(
        JSON.stringify(
          {
            tokenId: i,
            inspector: inspector.address,
            approved: true,
            notes: "Đã đối chiếu số Serial vật lý, đo hiệu năng và kiểm tra linh kiện nguyên bản.",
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
        await escrow.connect(lessor).createListing(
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
    console.log(`Seeded token #${i}: ${d.name} (${d.verify ? "Verified + Listed" : "Pending QA"})`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
