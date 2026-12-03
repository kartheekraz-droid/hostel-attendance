// Copies the face-api.js model files used by the app into public/models
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', '@vladmandic', 'face-api', 'model');
const dest = join(root, 'public', 'models');
const models = ['tiny_face_detector_model', 'face_landmark_68_model', 'face_recognition_model'];

if (!existsSync(src)) {
  console.warn('[copy-models] @vladmandic/face-api not installed yet – skipping');
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
for (const m of models) {
  for (const ext of ['-weights_manifest.json', '.bin']) {
    copyFileSync(join(src, m + ext), join(dest, m + ext));
  }
}
console.log(`[copy-models] copied ${models.length} face models to public/models`);
