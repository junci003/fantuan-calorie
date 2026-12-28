// Offline accuracy audit of the exact label vectors + vision tower shipped in the app.
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { env, AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import { FOOD_BY_ID } from '../src/data.ts';

const fixtureDir = path.resolve('qa', 'fixtures');
const manifest = JSON.parse(await readFile(path.join(fixtureDir, 'manifest.json'), 'utf8'));
const embedding = JSON.parse(await readFile('src/labelEmbeddings.json', 'utf8'));

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = path.resolve('.model-cache') + path.sep;
env.useBrowserCache = false;

const processor = await AutoProcessor.from_pretrained('mobileclip_s0');
const vision = await CLIPVisionModelWithProjection.from_pretrained('mobileclip_s0', { dtype: 'fp16' });

const rows = [];
for (const sample of manifest) {
  const image = await RawImage.read(path.join(fixtureDir, sample.name));
  const inputs = await processor(image);
  const embeds = (await (await vision(inputs)).image_embeds.normalize().tolist())[0];
  const ranked = embedding.labels
    .map((label) => ({ ...label, score: Math.max(...label.vectors.map((v) => embeds.reduce((sum, x, i) => sum + x * v[i], 0))) }))
    .sort((a, b) => b.score - a.score);
  const food = ranked.filter((l) => l.foodId);
  const top1 = ranked[0];
  const foodTop = food.slice(0, 3).map((f) => FOOD_BY_ID.get(f.foodId)?.name || f.foodId);
  const top1Name = top1.foodId ? FOOD_BY_ID.get(top1.foodId)?.name : '非食物';
  const expected = sample.expected;
  const passTop1 = expected.includes('__non_food__') ? top1.foodId === null : expected.includes(top1Name);
  const passTop3 = expected.includes('__non_food__') ? ranked.slice(0, 3).some((r) => r.foodId === null) : foodTop.some((name) => name && expected.includes(name));
  rows.push({ image: sample.name, expected, top1: top1Name, foodTop3: foodTop, passTop1, passTop3, ranked: ranked.slice(0, 8).map((r) => ({ label: r.foodId || 'NONFOOD', score: Number(r.score.toFixed(3)) })) });
  console.log(`${passTop1 ? 'TOP1 ' : passTop3 ? 'TOP3 ' : 'MISS '} ${sample.name} → ${top1Name} | top3: ${foodTop.join('、')} | expected: ${expected.join('/')}`);
}
const total = rows.length;
const top1 = rows.filter((r) => r.passTop1).length;
const top3 = rows.filter((r) => r.passTop3).length;
console.log(`\nTop-1 ${top1}/${total} (${Math.round((top1 / total) * 100)}%) · Top-3 ${top3}/${total} (${Math.round((top3 / total) * 100)}%)`);
await writeFile('qa/vision-benchmark.json', JSON.stringify({ total, top1, top3, rows }, null, 2));
