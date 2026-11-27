import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1024 * 1024; // 1 MiB
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");

if (!existsSync(source)) {
  console.error(`entry.png not found next to main.ts: ${source}`);
  process.exit(1);
}

const sourceSize = statSync(source).size;
if (sourceSize > MAX_BYTES) {
  console.error(
    `entry.png is ${sourceSize} bytes, over the 1 MiB limit (${MAX_BYTES} bytes)`,
  );
  process.exit(1);
}

// Guard: refuse anything that is not actually a PNG.
const head = readFileSync(source).subarray(0, PNG_MAGIC.length);
if (!head.equals(PNG_MAGIC)) {
  console.error("entry.png does not start with the PNG magic bytes");
  process.exit(1);
}

const sourceHash = sha256(source);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });

const dest = join(outDir, "entry.png");
copyFileSync(source, dest);

const destSize = statSync(dest).size;
if (destSize !== sourceSize) {
  console.error(
    `size mismatch after copy: source ${sourceSize} bytes, copy ${destSize} bytes`,
  );
  process.exit(1);
}

// Stronger verification: the copy must be byte-identical, not just same size.
const destHash = sha256(dest);
if (destHash !== sourceHash) {
  console.error(
    `sha256 mismatch after copy: source ${sourceHash}, copy ${destHash}`,
  );
  process.exit(1);
}

console.log(`wrote ${dest} (${destSize} bytes, sha256 ${destHash})`);
