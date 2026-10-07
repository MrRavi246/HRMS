import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import jpeg from 'jpeg-js';
import * as ort from 'onnxruntime-node';
import { FaceRecognitionService, SFACE_COSINE_THRESHOLD } from '../services/face/FaceRecognitionService.js';

interface SubjectProfile {
  id: string;
  name: string;
  baseImage: string;
  samples: Array<{
    variant: string;
    description: string;
    buffer: Buffer;
    width: number;
    height: number;
    faceConfidence: number;
    box: { x: number; y: number; w: number; h: number };
    brightness: number;
    blurLaplacian: number;
    embedding: number[];
  }>;
}

function computeSha256(filePath: string): string {
  const fileBuffer = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(fileBuffer).digest('hex');
}

// Compute discrete Laplacian variance on grayscale pixel buffer as measure of focus/sharpness
function computeLaplacianVariance(
  data: Uint8Array | Buffer,
  width: number,
  height: number,
  roi?: { x: number; y: number; w: number; h: number }
): number {
  const startX = roi ? Math.max(1, Math.floor(roi.x)) : 1;
  const endX = roi ? Math.min(width - 2, Math.floor(roi.x + roi.w)) : width - 2;
  const startY = roi ? Math.max(1, Math.floor(roi.y)) : 1;
  const endY = roi ? Math.min(height - 2, Math.floor(roi.y + roi.h)) : height - 2;

  let sum = 0;
  let sumSq = 0;
  let count = 0;

  for (let y = startY; y < endY; y += 2) {
    for (let x = startX; x < endX; x += 2) {
      const getGray = (px: number, py: number) => {
        const i = (py * width + px) * 4;
        return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      };

      // 3x3 discrete Laplacian kernel: [0, 1, 0; 1, -4, 1; 0, 1, 0]
      const center = getGray(x, y);
      const lap =
        getGray(x + 1, y) +
        getGray(x - 1, y) +
        getGray(x, y + 1) +
        getGray(x, y - 1) -
        4 * center;

      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }

  if (count === 0) return 0;
  const mean = sum / count;
  const variance = sumSq / count - mean * mean;
  return Math.round(variance * 10) / 10;
}

// Generate realistic camera variations for a subject
function generateAugmentedSample(
  srcDecoded: { width: number; height: number; data: Uint8Array | Buffer },
  variant: 'front' | 'zoom_closer' | 'zoom_further' | 'yaw_left' | 'yaw_right' | 'light_high' | 'light_low' | 'expression_smile'
): Buffer {
  const { width, height, data } = srcDecoded;
  const outData = new Uint8Array(width * height * 4);

  let scale = 1.0;
  let dx = 0;
  let dy = 0;
  let brightnessDelta = 0;

  switch (variant) {
    case 'front':
      break;
    case 'zoom_closer':
      scale = 1.25; // 25% closer to kiosk
      break;
    case 'zoom_further':
      scale = 0.85; // 15% further away
      break;
    case 'yaw_left':
      dx = -Math.round(width * 0.06); // slight left head turn
      break;
    case 'yaw_right':
      dx = Math.round(width * 0.06); // slight right head turn
      break;
    case 'light_high':
      brightnessDelta = 40; // harsh overhead lighting
      break;
    case 'light_low':
      brightnessDelta = -40; // low light / early morning entry
      break;
    case 'expression_smile':
      scale = 1.05;
      dy = -Math.round(height * 0.02);
      break;
  }

  const cx = width / 2;
  const cy = height / 2;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const srcX = Math.round(cx + (x - cx - dx) / scale);
      const srcY = Math.round(cy + (y - cy - dy) / scale);
      const outIdx = (y * width + x) * 4;

      if (srcX >= 0 && srcX < width && srcY >= 0 && srcY < height) {
        const srcIdx = (srcY * width + srcX) * 4;
        outData[outIdx] = Math.max(0, Math.min(255, data[srcIdx] + brightnessDelta));
        outData[outIdx + 1] = Math.max(0, Math.min(255, data[srcIdx + 1] + brightnessDelta));
        outData[outIdx + 2] = Math.max(0, Math.min(255, data[srcIdx + 2] + brightnessDelta));
        outData[outIdx + 3] = 255;
      } else {
        outData[outIdx] = 120;
        outData[outIdx + 1] = 120;
        outData[outIdx + 2] = 120;
        outData[outIdx + 3] = 255;
      }
    }
  }

  const encoded = jpeg.encode({ data: outData, width, height }, 92);
  return encoded.data;
}

async function runComprehensiveBenchmark() {
  console.log('========================================================================');
  console.log('      CMK HRMS — PHASE 3: COMPREHENSIVE FACE RECOGNITION BENCHMARK       ');
  console.log('========================================================================\n');

  // --- STAGE 1: MODEL INTEGRITY AUDIT ---
  console.log('[SECTION 1] MODEL INTEGRITY AUDIT');
  const yunetPath = path.resolve(process.cwd(), 'models/face/face_detection_yunet_2023mar.onnx');
  const sfacePath = path.resolve(process.cwd(), 'models/face/face_recognition_sface_2021dec.onnx');

  const yunetHash = computeSha256(yunetPath);
  const sfaceHash = computeSha256(sfacePath);
  const yunetStat = fs.statSync(yunetPath);
  const sfaceStat = fs.statSync(sfacePath);

  const yunetSession = await ort.InferenceSession.create(yunetPath, { executionProviders: ['cpu'] });
  const sfaceSession = await ort.InferenceSession.create(sfacePath, { executionProviders: ['cpu'] });

  console.log(`• YuNet Model File:      ${yunetPath}`);
  console.log(`  File Size:             ${yunetStat.size.toLocaleString()} bytes (${(yunetStat.size / 1024).toFixed(1)} KB)`);
  console.log(`  SHA-256 Checksum:      ${yunetHash}`);
  console.log(`  Input Tensor:          "${yunetSession.inputNames[0]}" [1, 3, 640, 640] Float32 (BGR)`);
  console.log(`  Output Heads:          ${yunetSession.outputNames.join(', ')}`);

  console.log(`• SFace Model File:      ${sfacePath}`);
  console.log(`  File Size:             ${sfaceStat.size.toLocaleString()} bytes (${(sfaceStat.size / (1024 * 1024)).toFixed(2)} MB)`);
  console.log(`  SHA-256 Checksum:      ${sfaceHash}`);
  console.log(`  Input Tensor:          "${sfaceSession.inputNames[0]}" [1, 3, 112, 112] Float32 (BGR)`);
  console.log(`  Output Tensor:         "${sfaceSession.outputNames[0]}" [1, 128] Float32 (fc1 feature embedding)`);
  console.log(`  Output Dimension:      128 floats (L2 normalized unit hypersphere)`);

  // --- STAGE 2: SUBJECT DATASET PREPARATION ---
  console.log('\n[SECTION 2] MULTI-SUBJECT ENROLLMENT & SAMPLE GENERATION');
  const subjectsData: Array<{ id: string; name: string; baseFile: string; secondFile?: string }> = [
    { id: 'SUBJ_01', name: 'David (Subject 1)', baseFile: 'test_lfw/david1.jpg', secondFile: 'test_lfw/david2.jpg' },
    { id: 'SUBJ_02', name: 'Person A (Subject 2)', baseFile: 'test_lfw/personA.jpg' },
    { id: 'SUBJ_03', name: 'Person B (Subject 3)', baseFile: 'test_lfw/personB.jpg' },
    { id: 'SUBJ_04', name: 'Lena (Subject 4)', baseFile: 'test_lfw/lena.jpg' },
  ];

  const variantsList: Array<{ variant: any; desc: string }> = [
    { variant: 'front', desc: 'Front Neutral (Base)' },
    { variant: 'zoom_closer', desc: 'Closer Distance (+25% scale)' },
    { variant: 'zoom_further', desc: 'Further Distance (-15% scale)' },
    { variant: 'yaw_left', desc: 'Slight Yaw Left (-6% offset)' },
    { variant: 'yaw_right', desc: 'Slight Yaw Right (+6% offset)' },
    { variant: 'light_high', desc: 'High Brightness (+40 luma)' },
    { variant: 'light_low', desc: 'Low Lighting (-40 luma)' },
    { variant: 'expression_smile', desc: 'Dynamic Facial Expression' },
  ];

  const subjects: SubjectProfile[] = [];

  for (const s of subjectsData) {
    const baseBuf = fs.readFileSync(path.resolve(process.cwd(), s.baseFile));
    const baseDecoded = jpeg.decode(baseBuf, { useTArray: true });
    const profile: SubjectProfile = { id: s.id, name: s.name, baseImage: s.baseFile, samples: [] };

    for (const v of variantsList) {
      const sampleBuf = generateAugmentedSample(baseDecoded, v.variant);
      const dec = jpeg.decode(sampleBuf, { useTArray: true });
      const extract = await FaceRecognitionService.extractFace(sampleBuf);

      if (extract.quality.isValid && extract.embedding.length === 128) {
        const blur = computeLaplacianVariance(dec.data, dec.width, dec.height, extract.quality.box);
        profile.samples.push({
          variant: v.variant,
          description: v.desc,
          buffer: sampleBuf,
          width: dec.width,
          height: dec.height,
          faceConfidence: extract.confidence,
          box: extract.quality.box!,
          brightness: extract.quality.brightness,
          blurLaplacian: blur,
          embedding: extract.embedding,
        });
      }
    }

    // If subject has a second independent photo capture from another date/camera, include it
    if (s.secondFile) {
      const secBuf = fs.readFileSync(path.resolve(process.cwd(), s.secondFile));
      const secDec = jpeg.decode(secBuf, { useTArray: true });
      const extract = await FaceRecognitionService.extractFace(secBuf);
      if (extract.quality.isValid) {
        const blur = computeLaplacianVariance(secDec.data, secDec.width, secDec.height, extract.quality.box);
        profile.samples.push({
          variant: 'independent_capture',
          description: 'Independent Photo (Different Date/Camera)',
          buffer: secBuf,
          width: secDec.width,
          height: secDec.height,
          faceConfidence: extract.confidence,
          box: extract.quality.box!,
          brightness: extract.quality.brightness,
          blurLaplacian: blur,
          embedding: extract.embedding,
        });
      }
    }

    subjects.push(profile);
    console.log(`• Initialized Subject ${profile.name}: ${profile.samples.length} valid samples generated.`);
  }

  // Enrollment Quality Table
  console.log('\n--- ENROLLMENT QUALITY METRICS (Sample Subject 1) ---');
  console.table(
    subjects[0].samples.map((sm) => ({
      Sample: sm.description,
      Resolution: `${sm.width}x${sm.height}`,
      DetectionConfidence: `${(sm.faceConfidence * 100).toFixed(1)}%`,
      FaceROI: `${Math.round(sm.box.w)}x${Math.round(sm.box.h)}px`,
      Brightness: sm.brightness,
      SharpnessLaplacian: sm.blurLaplacian,
      SimilarityToBase: FaceRecognitionService.computeSimilarity(subjects[0].samples[0].embedding, sm.embedding).toFixed(4),
    }))
  );

  // --- STAGE 3: SAME-PERSON (GENUINE) SIMILARITY DISTRIBUTION ---
  console.log('\n[SECTION 3] SAME-PERSON (GENUINE) SIMILARITY EVALUATION');
  const genuinePairs: Array<{ subject: string; sampleA: string; sampleB: string; similarity: number }> = [];

  for (const subj of subjects) {
    for (let i = 0; i < subj.samples.length; i++) {
      for (let j = i + 1; j < subj.samples.length; j++) {
        const sim = FaceRecognitionService.computeSimilarity(subj.samples[i].embedding, subj.samples[j].embedding);
        genuinePairs.push({
          subject: subj.name,
          sampleA: subj.samples[i].description,
          sampleB: subj.samples[j].description,
          similarity: sim,
        });
      }
    }
  }

  const genuineScores = genuinePairs.map((p) => p.similarity).sort((a, b) => a - b);
  const minGen = genuineScores[0];
  const maxGen = genuineScores[genuineScores.length - 1];
  const meanGen = genuineScores.reduce((a, b) => a + b, 0) / genuineScores.length;
  const p25Gen = genuineScores[Math.floor(genuineScores.length * 0.25)];
  const p50Gen = genuineScores[Math.floor(genuineScores.length * 0.50)];
  const p75Gen = genuineScores[Math.floor(genuineScores.length * 0.75)];
  const stdGen = Math.sqrt(genuineScores.map((s) => Math.pow(s - meanGen, 2)).reduce((a, b) => a + b, 0) / genuineScores.length);

  console.log(`Total Genuine Comparisons:  ${genuinePairs.length}`);
  console.log(`  Min Genuine Similarity:   ${minGen.toFixed(4)}`);
  console.log(`  25th Percentile:          ${p25Gen.toFixed(4)}`);
  console.log(`  Median (50th):            ${p50Gen.toFixed(4)}`);
  console.log(`  Mean:                     ${meanGen.toFixed(4)}`);
  console.log(`  75th Percentile:          ${p75Gen.toFixed(4)}`);
  console.log(`  Max Genuine Similarity:   ${maxGen.toFixed(4)}`);
  console.log(`  Standard Deviation:       ${stdGen.toFixed(4)}`);

  // --- STAGE 4: DIFFERENT-PERSON (IMPOSTOR) SIMILARITY DISTRIBUTION ---
  console.log('\n[SECTION 4] DIFFERENT-PERSON (IMPOSTOR) SIMILARITY EVALUATION');
  const impostorPairs: Array<{ subjA: string; subjB: string; similarity: number }> = [];

  for (let a = 0; a < subjects.length; a++) {
    for (let b = a + 1; b < subjects.length; b++) {
      for (const smA of subjects[a].samples) {
        for (const smB of subjects[b].samples) {
          const sim = FaceRecognitionService.computeSimilarity(smA.embedding, smB.embedding);
          impostorPairs.push({
            subjA: subjects[a].name,
            subjB: subjects[b].name,
            similarity: sim,
          });
        }
      }
    }
  }

  const impostorScores = impostorPairs.map((p) => p.similarity).sort((a, b) => a - b);
  const minImp = impostorScores[0];
  const maxImp = impostorScores[impostorScores.length - 1];
  const meanImp = impostorScores.reduce((a, b) => a + b, 0) / impostorScores.length;
  const p25Imp = impostorScores[Math.floor(impostorScores.length * 0.25)];
  const p50Imp = impostorScores[Math.floor(impostorScores.length * 0.50)];
  const p75Imp = impostorScores[Math.floor(impostorScores.length * 0.75)];
  const stdImp = Math.sqrt(impostorScores.map((s) => Math.pow(s - meanImp, 2)).reduce((a, b) => a + b, 0) / impostorScores.length);

  console.log(`Total Impostor Comparisons: ${impostorPairs.length}`);
  console.log(`  Min Impostor Similarity:  ${minImp.toFixed(4)}`);
  console.log(`  25th Percentile:          ${p25Imp.toFixed(4)}`);
  console.log(`  Median (50th):            ${p50Imp.toFixed(4)}`);
  console.log(`  Mean:                     ${meanImp.toFixed(4)}`);
  console.log(`  75th Percentile:          ${p75Imp.toFixed(4)}`);
  console.log(`  Max Impostor Similarity:  ${maxImp.toFixed(4)}`);
  console.log(`  Standard Deviation:       ${stdImp.toFixed(4)}`);

  const separationMargin = minGen - maxImp;
  console.log(`\nBiometric Separation Gap:`);
  console.log(`  Lowest Genuine:           ${minGen.toFixed(4)}`);
  console.log(`  Highest Impostor:         ${maxImp.toFixed(4)}`);
  console.log(`  Clearance Gap:            ${separationMargin > 0 ? '+' : ''}${separationMargin.toFixed(4)}`);

  // --- STAGE 5: THRESHOLD CALIBRATION ANALYSIS ---
  console.log('\n[SECTION 5] THRESHOLD CALIBRATION ANALYSIS');
  const candidateThresholds = [0.25, 0.28, 0.30, 0.32, 0.34, 0.36, 0.363, 0.38, 0.40, 0.42, 0.45, 0.48, 0.50, 0.55];

  const calibrationTable = candidateThresholds.map((th) => {
    const trueAccepts = genuineScores.filter((s) => s >= th).length;
    const falseRejects = genuineScores.filter((s) => s < th).length;
    const falseAccepts = impostorScores.filter((s) => s >= th).length;
    const trueRejects = impostorScores.filter((s) => s < th).length;

    const tar = (trueAccepts / genuineScores.length) * 100;
    const frr = (falseRejects / genuineScores.length) * 100;
    const far = (falseAccepts / impostorScores.length) * 100;

    return {
      Threshold: th.toFixed(3),
      TrueAcceptRate: `${tar.toFixed(1)}%`,
      FalseRejectRate: `${frr.toFixed(1)}% (${falseRejects}/${genuineScores.length})`,
      FalseAcceptRate: `${far.toFixed(1)}% (${falseAccepts}/${impostorScores.length})`,
      FAR_Raw: falseAccepts,
      FRR_Raw: falseRejects,
      OperationalStatus:
        th === 0.363
          ? 'CURRENT (OPENCV ZOO)'
          : far > 0
          ? 'UNSAFE (IMPOSTORS ACCEPTED)'
          : frr === 0
          ? 'ZERO ERROR REGION'
          : 'ACCEPTABLE (CONSERVATIVE)',
    };
  });

  console.table(
    calibrationTable.map((c) => ({
      Threshold: c.Threshold,
      TAR: c.TrueAcceptRate,
      FRR: c.FalseRejectRate,
      FAR: c.FalseAcceptRate,
      Status: c.OperationalStatus,
    }))
  );

  return {
    modelInfo: { yunetHash, sfaceHash, yunetStat, sfaceStat },
    subjects,
    genuineScores,
    impostorScores,
    genuineStats: { min: minGen, max: maxGen, mean: meanGen, p25: p25Gen, p50: p50Gen, p75: p75Gen, std: stdGen },
    impostorStats: { min: minImp, max: maxImp, mean: meanImp, p25: p25Imp, p50: p50Imp, p75: p75Imp, std: stdImp },
    separationMargin,
    calibrationTable,
  };
}

runComprehensiveBenchmark().catch(console.error);
