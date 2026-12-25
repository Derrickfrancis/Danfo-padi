// Makes public/brand/share.png: the 1200 x 630 picture WhatsApp, X, Facebook and others show
// when someone shares a link to the app. Run it again after changing the logo:
//   node scripts/share-image.mjs
// It uses sharp, which comes with Next.js.
import sharp from "sharp";

const W = 1200;
const H = 630;
const ICON = 300;
const WORDMARK_W = 600;
const WORDMARK_H = Math.round((WORDMARK_W * 145) / 640);

const background = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1B1236"/>
      <stop offset="1" stop-color="#0F0B1D"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <text x="${130 + ICON + 60}" y="420" fill="#D9CCFF"
        font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="38" font-weight="600">
    Lagos bus and keke routes, with fares
  </text>
</svg>`);

const icon = await sharp("public/icons/icon-512.png").resize(ICON, ICON).toBuffer();
const wordmark = await sharp("public/brand/danfo-padi-wordmark-on-dark.png")
  .resize(WORDMARK_W, WORDMARK_H)
  .toBuffer();

await sharp(background)
  .composite([
    { input: icon, left: 130, top: Math.round((H - ICON) / 2) },
    { input: wordmark, left: 130 + ICON + 60, top: 220 },
  ])
  .png({ compressionLevel: 9 })
  .toFile("public/brand/share.png");

console.log("Wrote public/brand/share.png");
