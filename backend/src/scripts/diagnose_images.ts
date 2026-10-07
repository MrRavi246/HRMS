import fs from 'fs';
import path from 'path';
import jpeg from 'jpeg-js';
import { FaceRecognitionService } from '../services/face/FaceRecognitionService.js';

async function main() {
  const dir = path.resolve(process.cwd(), '../images');
  if (!fs.existsSync(dir)) {
    console.log('Images dir not found:', dir);
    return;
  }
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.jpeg'));
  console.log(`Analyzing ${files.length} images from ${dir}...`);

  const results: any[] = [];
  for (const f of files) {
    const p = path.join(dir, f);
    const buf = fs.readFileSync(p);
    try {
      const decoded = jpeg.decode(buf, { useTArray: true });
      const res = await FaceRecognitionService.extractFace(buf);
      results.push({
        file: f.replace('WhatsApp Image 2026-08-28 at ', ''),
        dims: `${decoded.width}x${decoded.height}`,
        valid: res.quality.isValid,
        faces: res.quality.faceCount,
        conf: res.confidence ? (res.confidence * 100).toFixed(1) + '%' : '0%',
        box: res.quality.box ? `${Math.round(res.quality.box.w)}x${Math.round(res.quality.box.h)}` : 'none',
        brightness: res.quality.brightness,
        feedback: res.quality.feedback,
      });
    } catch (err: any) {
      results.push({
        file: f.replace('WhatsApp Image 2026-08-28 at ', ''),
        dims: 'ERR',
        valid: false,
        faces: 0,
        feedback: `ERR: ${err.message}`,
      });
    }
  }

  console.table(results);
}

main().catch(console.error);
