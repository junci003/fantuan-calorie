# Third-party notices

饭团卡路里 is an independent project. It is not affiliated with or endorsed by Apple, Hugging Face, Microsoft or Pexels/Unsplash.

## MobileCLIP-S0

- Model: Apple ML-MobileCLIP, converted to ONNX by Xenova for Transformers.js.
- Source: https://huggingface.co/Xenova/mobileclip_s0
- License: included verbatim at `public/models/mobileclip_s0/LICENSE` (Apple software licence terms, 2024).
- Runtime file used: `onnx/vision_model_fp16.onnx` (22.9 MB). The larger text tower is not shipped to browsers; it is used offline only to build frozen label vectors.

## Transformers.js

- Package: `@huggingface/transformers` v4.3.2 (Hugging Face).
- License: Apache-2.0; full text in `docs/licenses/transformers-LICENSE.txt`.

## ONNX Runtime Web

- Package: `onnxruntime-web` v1.31.0-dev.20260914-8d85527a0 (Microsoft).
- License: MIT. Copyright (c) Microsoft Corporation. Full license text in `docs/licenses/onnxruntime-LICENSE.txt`.

## QA-only photo fixtures

Photos under `qa/fixtures/` are not part of the product or the deployed site. They were downloaded from Pexels and Unsplash for local, non-commercial QA and are gitignored. Source URLs can be regenerated from `scripts/fetch-fixtures.mjs`; each photo remains the property of its author under the Pexels/Unsplash licence.

## Food nutrition values

The 76-food built-in table in `src/data.ts` is a hand-curated set of common reference estimates per 100 g/ml (not copied wholesale from a proprietary database). Values are rounded, intended for everyday logging, and are not medical or dietary advice.
