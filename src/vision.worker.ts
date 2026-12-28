/// <reference lib="webworker" />
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage, env } from '@huggingface/transformers';
import embeddingData from './labelEmbeddings.json';

type Label = { foodId: string | null; prompt: string; vectors: number[][] };
type Incoming =
  | { type: 'warmup'; baseUrl: string }
  | { type: 'classify'; id: string; dataUrl: string; baseUrl: string };

const MODEL_ID = 'mobileclip_s0';
const LABELS = (embeddingData as { labels: Label[] }).labels;
let ready: Promise<{ processor: Awaited<ReturnType<typeof AutoProcessor.from_pretrained>>; model: Awaited<ReturnType<typeof CLIPVisionModelWithProjection.from_pretrained>> }> | null = null;
let activeBase = '';

function post(message: Record<string, unknown>) {
  (self as unknown as Worker).postMessage(message);
}

async function init(baseUrl: string) {
  if (ready) return ready;
  activeBase = baseUrl;
  ready = (async () => {
    const modelRoot = new URL('models/', baseUrl).href;
    const ortRoot = new URL('ort/', baseUrl).href;
    env.allowRemoteModels = false;
    env.allowLocalModels = true;
    env.localModelPath = modelRoot;
    env.useBrowserCache = true;

    const onnx: any = (env.backends as any)?.onnx;
    if (onnx?.wasm) {
      onnx.wasm.wasmPaths = {
        mjs: `${ortRoot}ort-wasm-simd-threaded.mjs`,
        wasm: `${ortRoot}ort-wasm-simd-threaded.wasm`,
      };
      onnx.wasm.numThreads = 1;
      onnx.wasm.proxy = false;
    }

    const progress = (info: any) => {
      if (info?.status === 'progress' && typeof info.progress === 'number') {
        const isWeights = String(info.file || '').includes('vision_model');
        post({ type: 'progress', stage: isWeights ? 'weights' : 'config', pct: Math.round(info.progress) });
      }
    };

    const processor = await AutoProcessor.from_pretrained(MODEL_ID, { progress_callback: progress });
    const model = await CLIPVisionModelWithProjection.from_pretrained(MODEL_ID, {
      dtype: 'fp16',
      device: 'wasm',
      progress_callback: progress,
    });
    post({ type: 'progress', stage: 'ready', pct: 100 });
    return { processor, model };
  })();
  try {
    return await ready;
  } catch (err) {
    ready = null;
    throw err;
  }
}

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) dot += a[i] * b[i];
  return dot;
}

async function classify(id: string, dataUrl: string, baseUrl: string) {
  try {
    if (!ready || activeBase !== baseUrl) await init(baseUrl);
    const { processor, model } = await ready!;
    post({ type: 'stage', id, stage: 'look' });
    const image = await RawImage.read(dataUrl);
    const inputs = await processor(image);
    const { image_embeds } = await model(inputs as any);
    const vector = (await image_embeds.normalize().tolist())[0] as number[];
    const scored = LABELS.map((label) => ({
      foodId: label.foodId,
      prompt: label.prompt,
      score: Math.max(...label.vectors.map((candidate) => cosine(vector, candidate))),
    })).sort((a, b) => b.score - a.score);

    // Softmax over cosine similarities; temperature 100 is the CLIP convention.
    const max = scored[0].score;
    const exps = scored.map((s) => Math.exp((s.score - max) * 100));
    const sum = exps.reduce((a, b) => a + b, 0);
    const results = scored.slice(0, 8).map((s, i) => ({
      foodId: s.foodId,
      prompt: s.prompt,
      score: s.score,
      probability: exps[i] / sum,
    }));
    post({ type: 'result', id, results });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[vision worker]', message);
    post({ type: 'error', id, message });
  }
}

self.onmessage = (event: MessageEvent<Incoming>) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'warmup') {
    activeBase = '';
    init(data.baseUrl).catch(() => { /* classify will report a friendly error */ });
  } else if (data.type === 'classify') {
    void classify(data.id, data.dataUrl, data.baseUrl);
  }
};
