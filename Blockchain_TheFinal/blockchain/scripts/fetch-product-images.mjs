import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "..", "assets", "products");
fs.mkdirSync(outDir, { recursive: true });

const PRODUCTS = [
  { slug: "macbook-pro-16-m4-max", queries: ["MacBook Pro 16", "MacBook Pro Space Black", "Apple MacBook Pro laptop"] },
  { slug: "macbook-air-15-m3", queries: ["MacBook Air M3", "MacBook Air M2", "Apple MacBook Air"] },
  { slug: "dell-xps-15-oled", queries: ["Dell XPS 15", "Dell XPS laptop", "ultrabook laptop silver"] },
  { slug: "thinkpad-x1-carbon-g12", queries: ["ThinkPad X1 Carbon", "Lenovo ThinkPad laptop", "ThinkPad black laptop"] },
  { slug: "rog-zephyrus-g16", queries: ["ASUS ROG Zephyrus", "ASUS ROG laptop", "gaming laptop rgb"] },

  { slug: "iphone-16-pro-max", queries: ["iPhone 16 Pro", "iPhone 15 Pro", "Apple iPhone Pro smartphone"] },
  { slug: "iphone-16-plus", queries: ["iPhone 16", "iPhone 15", "Apple iPhone blue"] },
  { slug: "galaxy-s24-ultra", queries: ["Samsung Galaxy S24 Ultra", "Samsung Galaxy S23 Ultra", "Samsung Galaxy Ultra phone"] },
  { slug: "pixel-9-pro-xl", queries: ["Google Pixel 9 Pro", "Google Pixel 8 Pro", "Google Pixel smartphone"] },
  { slug: "xiaomi-14-ultra", queries: ["Xiaomi 14 Ultra", "Xiaomi 13 Ultra", "Leica camera smartphone"] },

  { slug: "sony-a7rv-2470gm2", queries: ["Sony Alpha A7R", "Sony Alpha camera lens", "Sony mirrorless camera"] },
  { slug: "canon-eos-r5-m2", queries: ["Canon EOS R5", "Canon EOS R6", "Canon mirrorless camera"] },
  { slug: "fujifilm-x100vi", queries: ["Fujifilm X100VI", "Fujifilm X100V", "Fujifilm rangefinder camera"] },
  { slug: "leica-q3", queries: ["Leica Q3", "Leica Q2", "Leica camera black"] },
  { slug: "dji-osmo-pocket-3", queries: ["DJI Osmo Pocket", "DJI Osmo gimbal camera", "handheld gimbal camera"] },

  { slug: "airpods-max-usbc", queries: ["AirPods Max", "Apple AirPods Max headphones", "over ear headphones aluminum"] },
  { slug: "airpods-pro-2", queries: ["AirPods Pro", "Apple AirPods case", "wireless earbuds charging case"] },
  { slug: "sony-wh1000xm5", queries: ["Sony WH-1000XM5", "Sony WH-1000XM4", "wireless noise cancelling headphones"] },
  { slug: "bose-qc-ultra", queries: ["Bose QuietComfort", "Bose headphones", "black wireless headphones"] },
  { slug: "marshall-stanmore-iii", queries: ["Marshall Stanmore", "Marshall bluetooth speaker", "vintage guitar amp speaker"] },

  { slug: "ipad-pro-13-m4", queries: ["iPad Pro M4", "iPad Pro Magic Keyboard", "Apple iPad Pro tablet"] },
  { slug: "ipad-air-11-m2", queries: ["iPad Air", "Apple iPad tablet", "iPad Pencil"] },
  { slug: "galaxy-tab-s9-ultra", queries: ["Samsung Galaxy Tab S9", "Samsung Galaxy Tab S8", "Android tablet stylus"] },
  { slug: "apple-watch-ultra-2", queries: ["Apple Watch Ultra", "Apple Watch Titanium", "smartwatch sports band"] },
  { slug: "steam-deck-oled", queries: ["Steam Deck", "Valve Steam Deck", "handheld gaming console"] },

  { slug: "apple-vision-pro", queries: ["Apple Vision Pro", "mixed reality headset", "VR headset visor"] },
  { slug: "meta-quest-3", queries: ["Meta Quest 3", "Oculus Quest headset", "VR headset controllers"] },
  { slug: "dji-mavic-3-pro", queries: ["DJI Mavic 3", "DJI Mavic drone", "quadcopter camera drone"] },
  { slug: "mac-studio-m2-ultra", queries: ["Mac Studio", "Apple Mac Studio", "desktop workstation aluminum"] },
  { slug: "rtx-5090-egpu", queries: ["NVIDIA GeForce RTX", "graphics card GPU", "eGPU thunderbolt enclosure"] },
];

const UA = "VoltVaultMediaFetcher/1.0 (https://github.com/vikysoyeu/blockchain_2627)";

function isValidImageBuffer(buf) {
  if (!buf || buf.length < 10240) return false;
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isWebp = buf.slice(0, 4).toString("ascii") === "RIFF" && buf.slice(8, 12).toString("ascii") === "WEBP";
  return isJpeg || isPng || isWebp;
}

function isCleanTitle(title) {
  const t = title.toLowerCase();
  const bad = ["logo", "icon", "diagram", "chart", "screenshot", "flag", "map", "patent", "svg"];
  return !bad.some((b) => t.includes(b));
}

async function searchWikimedia(query) {
  const url =
    "https://commons.wikimedia.org/w/api.php?" +
    new URLSearchParams({
      action: "query",
      generator: "search",
      gsrnamespace: "6",
      gsrsearch: `${query} filetype:bitmap`,
      gsrlimit: "10",
      prop: "imageinfo",
      iiprop: "url|mime|size",
      iiurlwidth: "900",
      format: "json",
    }).toString();

  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) return [];
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {});
  const candidates = [];
  for (const p of pages) {
    const info = p.imageinfo?.[0];
    if (!info) continue;
    const mime = info.mime || "";
    if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) continue;
    if (!isCleanTitle(p.title || "")) continue;
    if ((info.width || 0) < 400 || (info.height || 0) < 300) continue;
    candidates.push(info.thumburl || info.url);
  }
  return candidates;
}

async function downloadFirstValid(urls) {
  for (const u of urls) {
    try {
      const res = await fetch(u, { headers: { "User-Agent": UA }, redirect: "follow" });
      if (!res.ok) continue;
      const arr = await res.arrayBuffer();
      const buf = Buffer.from(arr);
      if (isValidImageBuffer(buf)) return buf;
    } catch {
      // try next url
    }
  }
  return null;
}

async function main() {
  let okCount = 0;
  for (const item of PRODUCTS) {
    const filePath = path.join(outDir, `${item.slug}.jpg`);
    if (fs.existsSync(filePath)) {
      const existing = fs.readFileSync(filePath);
      if (isValidImageBuffer(existing)) {
        okCount++;
        console.log(`[skip] ${item.slug} (${existing.length} bytes)`);
        continue;
      }
    }

    let saved = false;
    for (const q of item.queries) {
      const urls = await searchWikimedia(q);
      const buf = await downloadFirstValid(urls.slice(0, 4));
      if (buf) {
        fs.writeFileSync(filePath, buf);
        okCount++;
        console.log(`[ok] ${item.slug} <- "${q}" (${buf.length} bytes)`);
        saved = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 150));
    }

    if (!saved) {
      throw new Error(`Failed to fetch valid image for ${item.slug}`);
    }
  }
  console.log(`Fetched ${okCount}/${PRODUCTS.length} product photos.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
