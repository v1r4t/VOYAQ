import sharp from "sharp";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const svgPath = resolve(root, "src", "app", "icon.svg");

const svg = readFileSync(svgPath, "utf-8");

const ogSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#F5F0EB"/>
  <rect width="1200" height="18" fill="#A8512E"/>
  <g transform="rotate(-6 600 190)">
    <rect x="490" y="150" width="220" height="88" fill="#2D2A24" rx="10"/>
    <text x="600" y="210" font-family="Space Grotesk, Arial, sans-serif" font-size="56" font-weight="700" fill="#F5F0EB" text-anchor="middle">V</text>
  </g>
  <text x="600" y="340" font-family="Space Grotesk, Arial, sans-serif" font-size="150" font-weight="800" fill="#2D2A24" text-anchor="middle" letter-spacing="6">VOYAQ</text>
  <text x="600" y="420" font-family="Space Grotesk, Arial, sans-serif" font-size="48" font-weight="600" fill="#A8512E" text-anchor="middle">Plan trips. Together.</text>
  <rect x="520" y="452" width="160" height="6" fill="#A8512E" rx="3"/>
  <text x="600" y="510" font-family="Space Grotesk, Arial, sans-serif" font-size="26" fill="#6B6459" text-anchor="middle">Collaborative group travel planner for Indian students</text>
</svg>
`;

await Promise.all([
  sharp(Buffer.from(svg)).resize(192, 192).png().toFile(resolve(root, "public", "icon-192x192.png")),
  sharp(Buffer.from(svg)).resize(512, 512).png().toFile(resolve(root, "public", "icon-512x512.png")),
  sharp(Buffer.from(svg)).resize(180, 180).png().toFile(resolve(root, "public", "icon-180x180.png")),
  sharp(Buffer.from(ogSvg)).resize(1200, 630).png().toFile(resolve(root, "public", "og-image.png")),
]);

console.log("PWA icons + OG image generated");