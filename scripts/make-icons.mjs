// Generates the PWA icons from an inline SVG. Run: node scripts/make-icons.mjs
import sharp from "sharp";
import { mkdirSync } from "fs";

const house = (pad) => {
  const s = 512, inner = s - pad * 2, k = inner / 512;
  const t = (x, y) => `${pad + x * k},${pad + y * k}`;
  return `<path d="M${t(256, 96)} L${t(432, 240)} L${t(392, 240)} L${t(392, 416)} L${t(296, 416)} L${t(296, 312)} L${t(216, 312)} L${t(216, 416)} L${t(120, 416)} L${t(120, 240)} L${t(80, 240)} Z" fill="#fff"/>
  <text x="${pad + 256 * k}" y="${pad + 290 * k}" font-family="Arial, sans-serif" font-weight="700" font-size="${96 * k}" text-anchor="middle" fill="#d97706">₹</text>`;
};
const svg = (pad, round) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" rx="${round ? 112 : 0}" fill="#d97706"/>${house(pad)}</svg>`;

mkdirSync("public/icons", { recursive: true });
const any = Buffer.from(svg(24, true));
const maskable = Buffer.from(svg(96, false)); // content inside the 80% safe zone
await sharp(any).resize(192).png().toFile("public/icons/icon-192.png");
await sharp(any).resize(512).png().toFile("public/icons/icon-512.png");
await sharp(maskable).resize(512).png().toFile("public/icons/icon-maskable-512.png");
await sharp(Buffer.from(svg(40, false))).resize(180).png().toFile("public/icons/apple-touch-icon.png");
console.log("icons written");
