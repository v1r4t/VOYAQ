import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const TARGETS = [
  { family: "Syne", weight: 700, file: "syne-700.woff2" },
  { family: "Syne", weight: 800, file: "syne-800.woff2" },
  { family: "Space Grotesk", weight: 400, file: "space-grotesk-400.woff2" },
  { family: "Space Grotesk", weight: 500, file: "space-grotesk-500.woff2" },
  { family: "Space Grotesk", weight: 600, file: "space-grotesk-600.woff2" },
  { family: "Space Grotesk", weight: 700, file: "space-grotesk-700.woff2" },
  { family: "JetBrains Mono", weight: 500, file: "jetbrains-mono-500.woff2" },
  { family: "JetBrains Mono", weight: 700, file: "jetbrains-mono-700.woff2" },
];

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const outDir = path.resolve("public/presentation/assets/fonts");
await mkdir(outDir, { recursive: true });

for (const target of TARGETS) {
  const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(
    target.family,
  )}:wght@${target.weight}&display=swap`;
  const cssResponse = await fetch(cssUrl, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!cssResponse.ok) {
    throw new Error(`${target.family} ${target.weight}: CSS ${cssResponse.status}`);
  }
  const css = await cssResponse.text();
  const blocks = [...css.matchAll(/@font-face\s*\{([\s\S]*?)\}/g)].map((m) => m[1]);
  const latinBlocks = blocks.filter((block) =>
    /unicode-range:[^;]*U\+0000-00FF/i.test(block),
  );
  const block = latinBlocks.at(-1) ?? blocks.at(-1);
  if (!block) throw new Error(`${target.family} ${target.weight}: no @font-face`);

  const src = block.match(/src:\s*url\((['"]?)([^'")]+\.woff2)\1\)/i);
  if (!src) throw new Error(`${target.family} ${target.weight}: no WOFF2 URL`);

  const fontResponse = await fetch(src[2], {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!fontResponse.ok) {
    throw new Error(`${target.file}: font ${fontResponse.status}`);
  }
  const bytes = Buffer.from(await fontResponse.arrayBuffer());
  await writeFile(path.join(outDir, target.file), bytes);
  console.log(`${target.file}  ${(bytes.length / 1024).toFixed(1)} KB`);
}
