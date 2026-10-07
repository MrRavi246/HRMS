import fs from 'fs';
import path from 'path';
import jpeg from 'jpeg-js';
import { FaceRecognitionService } from '../services/face/FaceRecognitionService.js';

async function main() {
  const dir = path.resolve(process.cwd(), 'test_lfw');
  const files = fs.readdirSync(dir);
  console.log('Files in test_lfw:', files);

  for (const f of files) {
    const p = path.join(dir, f);
    const stat = fs.statSync(p);
    if (stat.size === 0) continue;
    try {
      const buf = fs.readFileSync(p);
      const res = await FaceRecognitionService.extractFace(buf);
      console.log(`[${f}] (${(stat.size / 1024).toFixed(1)} KB) - Valid: ${res.quality.isValid}, Conf: ${(res.confidence * 100).toFixed(1)}%, Box: ${res.quality.box ? Math.round(res.quality.box.w) + 'x' + Math.round(res.quality.box.h) : 'none'}, Brightness: ${res.quality.brightness}, Feedback: ${res.quality.feedback}`);
    } catch (e: any) {
      console.log(`[${f}] (${(stat.size / 1024).toFixed(1)} KB) - Error: ${e.message}`);
    }
  }
}

main().catch(console.error);
