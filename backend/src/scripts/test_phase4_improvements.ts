import fs from 'fs';
import path from 'path';
import jpeg from 'jpeg-js';
import * as ort from 'onnxruntime-node';
import { FaceRecognitionService, SFACE_COSINE_THRESHOLD } from '../services/face/FaceRecognitionService.js';

interface BenchmarkSample {
  subject: string;
  condition: string;
  buffer: Buffer;
}

// Extract with current direct stretch
async function extractWithStretch(buf: Buffer) {
  return await FaceRecognitionService.extractFace(buf);
}
 
// Extract with letterboxed preprocessing
async function extractWithLetterbox(buf: Buffer) {
  const decoded = jpeg.decode(buf, { useTArray: true });
  const yunetPath = path.resolve(process.cwd(), 'models/face/face_detection_yunet_2023mar.onnx');
  const sfacePath = path.resolve(process.cwd(), 'models/face/face_recognition_sface_2021dec.onnx');

  const yunet = await ort.InferenceSession.create(yunetPath, { executionProviders: ['cpu'] });
  const sface = await ort.InferenceSession.create(sfacePath, { executionProviders: ['cpu'] });

  const inputW = 640, inputH = 640;
  const inputData = new Float32Array(1 * 3 * inputH * inputW);
  const plane = inputH * inputW;

  const scale = Math.min(inputW / decoded.width, inputH / decoded.height);
  const padX = (inputW - decoded.width * scale) / 2;
  const padY = (inputH - decoded.height * scale) / 2;

  inputData.fill(128);

  const scaledW = Math.round(decoded.width * scale);
  const scaledH = Math.round(decoded.height * scale);
  const startX = Math.round(padX);
  const startY = Math.round(padY);

  for (let y = 0; y < scaledH; y++) {
    const srcY = Math.min(decoded.height - 1, Math.floor(y / scale));
    const targetY = startY + y;
    if (targetY < 0 || targetY >= inputH) continue;

    for (let x = 0; x < scaledW; x++) {
      const srcX = Math.min(decoded.width - 1, Math.floor(x / scale));
      const targetX = startX + x;
      if (targetX < 0 || targetX >= inputW) continue;

      const idx = (srcY * decoded.width + srcX) * 4;
      inputData[0 * plane + targetY * inputW + targetX] = decoded.data[idx + 2]; // B
      inputData[1 * plane + targetY * inputW + targetX] = decoded.data[idx + 1]; // G
      inputData[2 * plane + targetY * inputW + targetX] = decoded.data[idx];     // R
    }
  }

  const yunetTensor = new ort.Tensor('float32', inputData, [1, 3, inputH, inputW]);
  const yunetOutputs = await yunet.run({ input: yunetTensor });

  const strides = [8, 16, 32];
  const candidates: any[] = [];

  for (const stride of strides) {
    const cols = Math.floor(inputW / stride);
    const rows = Math.floor(inputH / stride);
    const cls = yunetOutputs[`cls_${stride}`].data as Float32Array;
    const obj = yunetOutputs[`obj_${stride}`].data as Float32Array;
    const bbox = yunetOutputs[`bbox_${stride}`].data as Float32Array;
    const kps = yunetOutputs[`kps_${stride}`].data as Float32Array;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const score = Math.sqrt(Math.max(0, Math.min(1, cls[idx])) * Math.max(0, Math.min(1, obj[idx])));
        if (score > 0.6) {
          const w = (Math.exp(bbox[idx * 4 + 2]) * stride) / scale;
          const h = (Math.exp(bbox[idx * 4 + 3]) * stride) / scale;
          const cx = ((c + bbox[idx * 4 + 0]) * stride - padX) / scale;
          const cy = ((r + bbox[idx * 4 + 1]) * stride - padY) / scale;
          const x = cx - w / 2;
          const y = cy - h / 2;
          const landmarks: [number, number][] = [];
          for (let n = 0; n < 5; n++) {
            landmarks.push([
              ((c + kps[idx * 10 + 2 * n + 0]) * stride - padX) / scale,
              ((r + kps[idx * 10 + 2 * n + 1]) * stride - padY) / scale,
            ]);
          }
          candidates.push({ score, x, y, w, h, landmarks });
        }
      }
    }
  }

  // NMS
  candidates.sort((a, b) => b.score - a.score);
  const faces: any[] = [];
  for (const cand of candidates) {
    let keep = true;
    for (const kept of faces) {
      const x1 = Math.max(cand.x, kept.x);
      const y1 = Math.max(cand.y, kept.y);
      const x2 = Math.min(cand.x + cand.w, kept.x + kept.w);
      const y2 = Math.min(cand.y + cand.h, kept.y + kept.h);
      const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
      const union = cand.w * cand.h + kept.w * kept.h - inter;
      if (inter / (union || 1) > 0.45) {
        keep = false;
        break;
      }
    }
    if (keep) faces.push(cand);
  }

  if (faces.length === 0) return null;

  const primaryFace = faces[0];
  // Estimate similarity transform
  const REFERENCE_LANDMARKS_112: [number, number][] = [
    [38.2946, 51.6963],
    [73.5318, 51.5014],
    [56.0252, 71.7366],
    [41.5493, 92.3655],
    [70.7299, 92.2041],
  ];

  let srcMeanX = 0, srcMeanY = 0, dstMeanX = 0, dstMeanY = 0;
  for (let i = 0; i < 5; i++) {
    srcMeanX += primaryFace.landmarks[i][0]; srcMeanY += primaryFace.landmarks[i][1];
    dstMeanX += REFERENCE_LANDMARKS_112[i][0]; dstMeanY += REFERENCE_LANDMARKS_112[i][1];
  }
  srcMeanX /= 5; srcMeanY /= 5; dstMeanX /= 5; dstMeanY /= 5;

  let srcVar = 0, covXX = 0, covXY = 0, covYX = 0, covYY = 0;
  for (let i = 0; i < 5; i++) {
    const sX = primaryFace.landmarks[i][0] - srcMeanX, sY = primaryFace.landmarks[i][1] - srcMeanY;
    const dX = REFERENCE_LANDMARKS_112[i][0] - dstMeanX, dY = REFERENCE_LANDMARKS_112[i][1] - dstMeanY;
    srcVar += sX * sX + sY * sY;
    covXX += sX * dX; covXY += sX * dY;
    covYX += sY * dX; covYY += sY * dY;
  }

  const a = (covXX + covYY) / (srcVar || 1e-6);
  const b = (covXY - covYX) / (srcVar || 1e-6);
  const tx = dstMeanX - (a * srcMeanX - b * srcMeanY);
  const ty = dstMeanY - (b * srcMeanX + a * srcMeanY);

  const det = a * a + b * b || 1e-6;
  const invA = a / det;
  const invB = -b / det;
  const invTx = (-a * tx - b * ty) / det;
  const invTy = (b * tx - a * ty) / det;

  // Warp 112
  const outW = 112, outH = 112;
  const tensorData = new Float32Array(1 * 3 * outH * outW);
  const outPlane = outH * outW;

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const srcX = invA * x - invB * y + invTx;
      const srcY = invB * x + invA * y + invTy;
      const x0 = Math.floor(srcX), y0 = Math.floor(srcY);
      const x1 = Math.min(decoded.width - 1, Math.max(0, x0 + 1));
      const y1 = Math.min(decoded.height - 1, Math.max(0, y0 + 1));
      const wx = srcX - x0, wy = srcY - y0;

      let r = 128, g = 128, b = 128;
      if (x0 >= 0 && x0 < decoded.width && y0 >= 0 && y0 < decoded.height) {
        const idx00 = (y0 * decoded.width + x0) * 4;
        const idx01 = (y0 * decoded.width + x1) * 4;
        const idx10 = (y1 * decoded.width + x0) * 4;
        const idx11 = (y1 * decoded.width + x1) * 4;
        const r00 = decoded.data[idx00], r01 = decoded.data[idx01], r10 = decoded.data[idx10], r11 = decoded.data[idx11];
        const g00 = decoded.data[idx00 + 1], g01 = decoded.data[idx01 + 1], g10 = decoded.data[idx10 + 1], g11 = decoded.data[idx11 + 1];
        const b00 = decoded.data[idx00 + 2], b01 = decoded.data[idx01 + 2], b10 = decoded.data[idx10 + 2], b11 = decoded.data[idx11 + 2];
        r = (r00 * (1 - wx) + r01 * wx) * (1 - wy) + (r10 * (1 - wx) + r11 * wx) * wy;
        g = (g00 * (1 - wx) + g01 * wx) * (1 - wy) + (g10 * (1 - wx) + g11 * wx) * wy;
        b = (b00 * (1 - wx) + b01 * wx) * (1 - wy) + (b10 * (1 - wx) + b11 * wx) * wy;
      }

      const outIdx = y * outW + x;
      tensorData[0 * outPlane + outIdx] = b;
      tensorData[1 * outPlane + outIdx] = g;
      tensorData[2 * outPlane + outIdx] = r;
    }
  }

  const sfaceTensor = new ort.Tensor('float32', tensorData, [1, 3, 112, 112]);
  const sfaceOutput = await sface.run({ data: sfaceTensor });
  const rawOutput = Array.from(sfaceOutput.fc1.data as Float32Array);

  let norm = 0;
  for (const v of rawOutput) norm += v * v;
  norm = Math.sqrt(norm) || 1;
  const embedding = rawOutput.map((v) => v / norm);

  return {
    embedding,
    confidence: primaryFace.score,
    box: { x: primaryFace.x, y: primaryFace.y, w: primaryFace.w, h: primaryFace.h },
  };
}

async function main() {
  console.log('=== TESTING PHASE 4: STRETCH VS LETTERBOX COMPARISON ===');

  const david1 = fs.readFileSync(path.resolve(process.cwd(), 'test_lfw/david1.jpg'));
  const david2 = fs.readFileSync(path.resolve(process.cwd(), 'test_lfw/david2.jpg'));
  const lena = fs.readFileSync(path.resolve(process.cwd(), 'test_lfw/lena.jpg'));

  // 1. Stretch Results
  const strD1 = await extractWithStretch(david1);
  const strD2 = await extractWithStretch(david2);
  const strLena = await extractWithStretch(lena);

  const strGenSim = FaceRecognitionService.computeSimilarity(strD1.embedding, strD2.embedding);
  const strImpSim = FaceRecognitionService.computeSimilarity(strD1.embedding, strLena.embedding);

  // 2. Letterbox Results
  const lbD1 = await extractWithLetterbox(david1);
  const lbD2 = await extractWithLetterbox(david2);
  const lbLena = await extractWithLetterbox(lena);

  const lbGenSim = FaceRecognitionService.computeSimilarity(lbD1!.embedding, lbD2!.embedding);
  const lbImpSim = FaceRecognitionService.computeSimilarity(lbD1!.embedding, lbLena!.embedding);

  console.log('\n--- DETECTION CONFIDENCE COMPARISON ---');
  console.log(`david1.jpg (320x240):  Stretch = ${(strD1.confidence * 100).toFixed(2)}% | Letterbox = ${(lbD1!.confidence * 100).toFixed(2)}%  [+${((lbD1!.confidence - strD1.confidence) * 100).toFixed(2)}%]`);
  console.log(`david2.jpg (320x240):  Stretch = ${(strD2.confidence * 100).toFixed(2)}% | Letterbox = ${(lbD2!.confidence * 100).toFixed(2)}%  [+${((lbD2!.confidence - strD2.confidence) * 100).toFixed(2)}%]`);
  console.log(`lena.jpg (512x512):    Stretch = ${(strLena.confidence * 100).toFixed(2)}% | Letterbox = ${(lbLena!.confidence * 100).toFixed(2)}%  [${((lbLena!.confidence - strLena.confidence) * 100).toFixed(2)}%]`);

  console.log('\n--- RECOGNITION SIMILARITY COMPARISON ---');
  console.log(`Genuine Match (david1 vs david2):`);
  console.log(`  Stretch Similarity:   ${strGenSim.toFixed(4)}`);
  console.log(`  Letterbox Similarity: ${lbGenSim.toFixed(4)}  (${lbGenSim > strGenSim ? '+' : ''}${(lbGenSim - strGenSim).toFixed(4)})`);

  console.log(`Impostor Match (david1 vs lena):`);
  console.log(`  Stretch Similarity:   ${strImpSim.toFixed(4)}`);
  console.log(`  Letterbox Similarity: ${lbImpSim.toFixed(4)}  (${lbImpSim < strImpSim ? '-' : '+'}${Math.abs(lbImpSim - strImpSim).toFixed(4)})`);

  const strMargin = strGenSim - strImpSim;
  const lbMargin = lbGenSim - lbImpSim;
  console.log(`\nSeparation Clearance Margin:`);
  console.log(`  Stretch Clearance Margin:   ${strMargin.toFixed(4)}`);
  console.log(`  Letterbox Clearance Margin: ${lbMargin.toFixed(4)}  (+${(lbMargin - strMargin).toFixed(4)} improvement!)`);
}

main().catch(console.error);
