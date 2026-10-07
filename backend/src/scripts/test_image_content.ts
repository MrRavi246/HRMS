import fs from 'fs';
import path from 'path';
import jpeg from 'jpeg-js';
import * as ort from 'onnxruntime-node';

async function main() {
  const yunetPath = path.resolve(process.cwd(), 'models/face/face_detection_yunet_2023mar.onnx');
  const session = await ort.InferenceSession.create(yunetPath, { executionProviders: ['cpu'] });

  const dir = path.resolve(process.cwd(), '../images');
  const f = 'WhatsApp Image 2026-08-28 at 13.48.12.jpeg';
  const buf = fs.readFileSync(path.join(dir, f));
  const decoded = jpeg.decode(buf, { useTArray: true });
  console.log('Image dimensions:', decoded.width, 'x', decoded.height);

  const inputW = 640, inputH = 640;
  const inputData = new Float32Array(1 * 3 * inputH * inputW);
  const plane = inputH * inputW;
  const scaleX = decoded.width / inputW, scaleY = decoded.height / inputH;

  for (let y = 0; y < inputH; y++) {
    const srcY = Math.min(decoded.height - 1, Math.floor(y * scaleY));
    for (let x = 0; x < inputW; x++) {
      const srcX = Math.min(decoded.width - 1, Math.floor(x * scaleX));
      const idx = (srcY * decoded.width + srcX) * 4;
      inputData[0 * plane + y * inputW + x] = decoded.data[idx + 2];
      inputData[1 * plane + y * inputW + x] = decoded.data[idx + 1];
      inputData[2 * plane + y * inputW + x] = decoded.data[idx];
    }
  }

  const tensor = new ort.Tensor('float32', inputData, [1, 3, inputH, inputW]);
  const out = await session.run({ input: tensor });

  let maxScore = 0;
  for (const stride of [8, 16, 32]) {
    const cls = out[`cls_${stride}`].data as Float32Array;
    const obj = out[`obj_${stride}`].data as Float32Array;
    for (let i = 0; i < cls.length; i++) {
      const score = Math.sqrt(Math.max(0, Math.min(1, cls[i])) * Math.max(0, Math.min(1, obj[i])));
      if (score > maxScore) maxScore = score;
    }
  }
  console.log('Max YuNet score in this image:', maxScore);

  // Check what color dominant is (e.g. is it white paper with black text?)
  let totalR = 0, totalG = 0, totalB = 0;
  const sampleCount = 5000;
  for (let i = 0; i < sampleCount; i++) {
    const idx = Math.floor(Math.random() * (decoded.width * decoded.height)) * 4;
    totalR += decoded.data[idx];
    totalG += decoded.data[idx + 1];
    totalB += decoded.data[idx + 2];
  }
  console.log('Average RGB:', totalR / sampleCount, totalG / sampleCount, totalB / sampleCount);
}

main().catch(console.error);
