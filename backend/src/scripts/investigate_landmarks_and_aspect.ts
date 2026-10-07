import fs from 'fs';
import path from 'path';
import jpeg from 'jpeg-js';
import * as ort from 'onnxruntime-node';
import { FaceRecognitionService } from '../services/face/FaceRecognitionService.js';

async function main() {
  console.log('=== INVESTIGATING YUNET LANDMARK ORDERING & ALIGNMENT ===');

  const buf = fs.readFileSync(path.resolve(process.cwd(), 'test_lfw/david1.jpg'));
  const decoded = jpeg.decode(buf, { useTArray: true });
  console.log(`Image: david1.jpg (${decoded.width}x${decoded.height})`);

  // Run YuNet
  const yunetPath = path.resolve(process.cwd(), 'models/face/face_detection_yunet_2023mar.onnx');
  const session = await ort.InferenceSession.create(yunetPath, { executionProviders: ['cpu'] });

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

  const strides = [8, 16, 32];
  let bestFace: any = null;
  let bestScore = -1;

  for (const stride of strides) {
    const cols = Math.floor(inputW / stride);
    const rows = Math.floor(inputH / stride);
    const cls = out[`cls_${stride}`].data as Float32Array;
    const obj = out[`obj_${stride}`].data as Float32Array;
    const bbox = out[`bbox_${stride}`].data as Float32Array;
    const kps = out[`kps_${stride}`].data as Float32Array;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const score = Math.sqrt(Math.max(0, Math.min(1, cls[idx])) * Math.max(0, Math.min(1, obj[idx])));
        if (score > bestScore) {
          bestScore = score;
          const w = Math.exp(bbox[idx * 4 + 2]) * stride * scaleX;
          const h = Math.exp(bbox[idx * 4 + 3]) * stride * scaleY;
          const cx = (c + bbox[idx * 4 + 0]) * stride * scaleX;
          const cy = (r + bbox[idx * 4 + 1]) * stride * scaleY;
          const landmarks: [number, number][] = [];
          for (let n = 0; n < 5; n++) {
            landmarks.push([
              (c + kps[idx * 10 + 2 * n + 0]) * stride * scaleX,
              (r + kps[idx * 10 + 2 * n + 1]) * stride * scaleY,
            ]);
          }
          bestFace = { score, cx, cy, w, h, landmarks };
        }
      }
    }
  }

  console.log(`Detected Face: Confidence ${(bestFace.score * 100).toFixed(1)}%, Center: (${bestFace.cx.toFixed(1)}, ${bestFace.cy.toFixed(1)}), Size: ${bestFace.w.toFixed(1)}x${bestFace.h.toFixed(1)}`);
  console.log('\nDetected 5 Landmarks in image coordinates:');
  const landmarkNames = [
    'Point 0 (Subject Right Eye / Viewer Left Eye)',
    'Point 1 (Subject Left Eye / Viewer Right Eye)',
    'Point 2 (Nose Tip)',
    'Point 3 (Subject Right Mouth / Viewer Left Mouth)',
    'Point 4 (Subject Left Mouth / Viewer Right Mouth)',
  ];

  for (let i = 0; i < 5; i++) {
    const pt = bestFace.landmarks[i];
    console.log(`  ${landmarkNames[i]}: (${pt[0].toFixed(2)}, ${pt[1].toFixed(2)})`);
  }

  console.log('\nCanonical Reference Landmarks at 112x112:');
  console.log('  Canonical 0 (Left Eye):       (38.29, 51.70)');
  console.log('  Canonical 1 (Right Eye):      (73.53, 51.50)');
  console.log('  Canonical 2 (Nose Tip):       (56.03, 71.74)');
  console.log('  Canonical 3 (Left Mouth):     (41.55, 92.37)');
  console.log('  Canonical 4 (Right Mouth):    (70.73, 92.20)');

  // Note:
  // Viewer Left Eye (Point 0) has x = 144.33 < Viewer Right Eye (Point 1) x = 163.63
  // Canonical Left Eye (Point 0) has x = 38.29 < Canonical Right Eye (Point 1) x = 73.53
  // Both correspond to Viewer Left -> Canonical Left, Viewer Right -> Canonical Right!
  // The ordering matches 100%!

  // Now, test Letterboxed Aspect Preserving vs Direct Stretched
  console.log('\n=== TESTING LETTERBOXED (ASPECT-PRESERVING) VS DIRECT STRETCH ===');

  const letterboxScale = Math.min(inputW / decoded.width, inputH / decoded.height);
  const padX = (inputW - decoded.width * letterboxScale) / 2;
  const padY = (inputH - decoded.height * letterboxScale) / 2;

  const letterboxData = new Float32Array(1 * 3 * inputH * inputW);
  // Zero fill for padding
  for (let y = 0; y < inputH; y++) {
    const origY = (y - padY) / letterboxScale;
    for (let x = 0; x < inputW; x++) {
      const origX = (x - padX) / letterboxScale;
      if (origX >= 0 && origX < decoded.width && origY >= 0 && origY < decoded.height) {
        const idx = (Math.floor(origY) * decoded.width + Math.floor(origX)) * 4;
        letterboxData[0 * plane + y * inputW + x] = decoded.data[idx + 2];
        letterboxData[1 * plane + y * inputW + x] = decoded.data[idx + 1];
        letterboxData[2 * plane + y * inputW + x] = decoded.data[idx];
      }
    }
  }

  const lbTensor = new ort.Tensor('float32', letterboxData, [1, 3, inputH, inputW]);
  const lbOut = await session.run({ input: lbTensor });

  let bestLbScore = -1;
  let bestLbFace: any = null;

  for (const stride of strides) {
    const cols = Math.floor(inputW / stride);
    const rows = Math.floor(inputH / stride);
    const cls = lbOut[`cls_${stride}`].data as Float32Array;
    const obj = lbOut[`obj_${stride}`].data as Float32Array;
    const bbox = lbOut[`bbox_${stride}`].data as Float32Array;
    const kps = lbOut[`kps_${stride}`].data as Float32Array;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const score = Math.sqrt(Math.max(0, Math.min(1, cls[idx])) * Math.max(0, Math.min(1, obj[idx])));
        if (score > bestLbScore) {
          bestLbScore = score;
          const w = (Math.exp(bbox[idx * 4 + 2]) * stride) / letterboxScale;
          const h = (Math.exp(bbox[idx * 4 + 3]) * stride) / letterboxScale;
          const cx = ((c + bbox[idx * 4 + 0]) * stride - padX) / letterboxScale;
          const cy = ((r + bbox[idx * 4 + 1]) * stride - padY) / letterboxScale;
          const landmarks: [number, number][] = [];
          for (let n = 0; n < 5; n++) {
            landmarks.push([
              ((c + kps[idx * 10 + 2 * n + 0]) * stride - padX) / letterboxScale,
              ((r + kps[idx * 10 + 2 * n + 1]) * stride - padY) / letterboxScale,
            ]);
          }
          bestLbFace = { score, cx, cy, w, h, landmarks };
        }
      }
    }
  }

  console.log(`Direct Stretch Detection:     Confidence ${(bestFace.score * 100).toFixed(2)}%, Box: ${bestFace.w.toFixed(1)}x${bestFace.h.toFixed(1)}px`);
  console.log(`Letterboxed Detection:        Confidence ${(bestLbFace.score * 100).toFixed(2)}%, Box: ${bestLbFace.w.toFixed(1)}x${bestLbFace.h.toFixed(1)}px`);
  console.log(`Difference in confidence:     ${((bestLbFace.score - bestFace.score) * 100).toFixed(2)}%`);
}

main().catch(console.error);
