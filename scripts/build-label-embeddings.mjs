// Precompute text embeddings for the zero-shot food labels.
// The browser then only needs the 11 MB vision tower; no text encoder ships to users.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env, AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers';

const groups = JSON.parse(await readFile('src/visionLabels.json', 'utf8'));
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = path.resolve('.model-cache') + path.sep;
env.useBrowserCache = false;

const modelId = 'mobileclip_s0';
console.log('Loading tokenizer and text tower…');
const tokenizer = await AutoTokenizer.from_pretrained(modelId);
// fp16: the q8 text/vision exports produced collapsed, inaccurate embeddings.
const textModel = await CLIPTextModelWithProjection.from_pretrained(modelId, { dtype: 'fp16' });

// Prompt ensemble: encode several phrasings per food. At runtime we take the best
// matching phrasing per food (max pooling), which was more accurate than averaging.
const flatPrompts = groups.flatMap((g) => g.prompts);
const inputs = tokenizer(flatPrompts, { padding: 'max_length', truncation: true });
const { text_embeds } = await textModel(inputs);
const vectors = await text_embeds.normalize().tolist();

let cursor = 0;
const labels = groups.map((g) => {
  const promptVectors = [];
  for (let p = 0; p < g.prompts.length; p++) {
    const v = vectors[cursor++];
    promptVectors.push(Array.from(v, (val) => Math.round(val * 1e6) / 1e6));
  }
  return {
    foodId: g.foodId,
    prompt: g.prompts[0],
    vectors: promptVectors,
  };
});

const out = { model: modelId, dim: labels[0]?.vectors[0]?.length ?? 0, labels };
await writeFile('src/labelEmbeddings.json', JSON.stringify(out));
console.log(`Wrote ${out.labels.length} grouped label vectors from ${flatPrompts.length} prompts → src/labelEmbeddings.json`);
