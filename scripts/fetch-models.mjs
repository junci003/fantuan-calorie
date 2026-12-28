// Pull only the runtime files needed for on-device food recognition.
// Run: npm run fetch:models
import { mkdir, copyFile, writeFile, access } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';

const HF_HOST = process.env.HF_HOST || 'https://hf-mirror.com';
const REPO = 'Xenova/mobileclip_s0';
const cacheDir = path.resolve('.model-cache', 'mobileclip_s0');
const publicDir = path.resolve('public', 'models', 'mobileclip_s0');

const files = [
  'config.json',
  'LICENSE',
  'README.md',
  'preprocessor_config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'onnx/vision_model_fp16.onnx',
  'onnx/text_model_fp16.onnx',
];

async function exists(p) {
  try { await access(p); return true; } catch { return false; }
}

async function download(rel) {
  const dst = path.join(cacheDir, rel);
  await mkdir(path.dirname(dst), { recursive: true });
  if (await exists(dst)) return;
  const url = `${HF_HOST}/${REPO}/resolve/main/${rel}`;
  console.log('fetch', rel);
  const res = await fetch(url, { signal: AbortSignal.timeout(180_000) });
  if (!res.ok || !res.body) throw new Error(`Failed ${url}: HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dst));
}

for (const f of files) await download(f);

// Runtime payload: vision tower + preprocessing configs. Text tower stays in cache
// and is only used offline to build label embeddings.
// Note: the repo's q8 exports produced collapsed embeddings in our tests (a cat photo
// scored highest as "hamburger"); fp16 was accurate, so the web app ships fp16.
const runtime = [
  'config.json',
  'LICENSE',
  'preprocessor_config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'onnx/vision_model_fp16.onnx',
];
for (const f of runtime) {
  const dst = path.join(publicDir, f);
  await mkdir(path.dirname(dst), { recursive: true });
  await copyFile(path.join(cacheDir, f), dst);
}

// Self-host ONNX Runtime WASM so inference never depends on a third-party CDN.
const ortSrc = path.resolve('node_modules', 'onnxruntime-web', 'dist');
const ortDst = path.resolve('public', 'ort');
await mkdir(ortDst, { recursive: true });
// The non-asyncify build is ~12 MB smaller. We run a single short inference inside a
// dedicated worker and don't need asyncify's blocking-fetch shim.
for (const f of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) {
  await copyFile(path.join(ortSrc, f), path.join(ortDst, f));
}

await writeFile(path.join(publicDir, 'ATTRIBUTION.txt'),
  'MobileCLIP-S0 (Apple) converted to ONNX by Xenova for Transformers.js.\n' +
  `Source: https://huggingface.co/${REPO}\nLicense: see LICENSE in this directory.\n`, 'utf8');

console.log('Model ready:', publicDir);
