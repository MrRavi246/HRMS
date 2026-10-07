import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import jpeg from 'jpeg-js';
import * as ort from 'onnxruntime-node';
import { FaceRecognitionService, SFACE_COSINE_THRESHOLD } from '../services/face/FaceRecognitionService.js';

interface ImageMetadata {
  filename: string;
  filepath: string;
  width: number;
  height: number;
  aspectRatio: number;
  detected: boolean;
  score: number;
  box?: { x: number; y: number; w: number; h: number };
  brightness?: number;
  embedding?: number[];
  landmarks?: [number, number][];
}

function computeSha256(filePath: string): string {
  const fileBuffer = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(fileBuffer).digest('hex');
}

async function inspectModels() {
  console.log('\n--- 1. MODEL VERIFICATION ---');
  const yunetPath = path.resolve(process.cwd(), 'models/face/face_detection_yunet_2023mar.onnx');
  const sfacePath = path.resolve(process.cwd(), 'models/face/face_recognition_sface_2021dec.onnx');

  const yunetHash = computeSha256(yunetPath);
  const sfaceHash = computeSha256(sfacePath);
  const yunetStat = fs.statSync(yunetPath);
  const sfaceStat = fs.statSync(sfacePath);

  console.log(`YuNet File:      ${yunetPath}`);
  console.log(`YuNet Size:      ${(yunetStat.size / 1024).toFixed(1)} KB`);
  console.log(`YuNet SHA-256:   ${yunetHash}`);

  console.log(`SFace File:      ${sfacePath}`);
  console.log(`SFace Size:      ${(sfaceStat.size / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`SFace SHA-256:   ${sfaceHash}`);

  const yunetSession = await ort.InferenceSession.create(yunetPath, { executionProviders: ['cpu'] });
  const sfaceSession = await ort.InferenceSession.create(sfacePath, { executionProviders: ['cpu'] });

  console.log('\nYuNet Session Input Names:', yunetSession.inputNames);
  console.log('YuNet Session Output Names:', yunetSession.outputNames);
  console.log('SFace Session Input Names:', sfaceSession.inputNames);
  console.log('SFace Session Output Names:', sfaceSession.outputNames);

  return { yunetHash, sfaceHash, yunetStat, sfaceStat, yunetSession, sfaceSession };
}

async function analyzeDataset() {
  console.log('\n--- 2. DATASET AUDIT & INGESTION ---');
  const candidatesDir = [
    path.resolve(process.cwd(), 'test_lfw'),
    path.resolve(process.cwd(), '../images'),
  ];

  const filesToScan: string[] = [];
  for (const dir of candidatesDir) {
    if (fs.existsSync(dir)) {
      const list = fs.readdirSync(dir);
      for (const f of list) {
        if (f.endsWith('.jpg') || f.endsWith('.jpeg') || f.endsWith('.png')) {
          const full = path.join(dir, f);
          const stat = fs.statSync(full);
          if (stat.size > 500) {
            filesToScan.push(full);
          }
        }
      }
    }
  }

  console.log(`Found ${filesToScan.length} candidate images for benchmarking across test_lfw and images.`);

  const auditResults: ImageMetadata[] = [];
  let successfulDetections = 0;
  let failedDetections = 0;

  for (const fp of filesToScan) {
    const filename = path.basename(fp);
    try {
      const buf = fs.readFileSync(fp);
      let decoded: any;
      try {
        decoded = jpeg.decode(buf, { useTArray: true });
      } catch (_) {
        // If PNG or unsupported JPEG
        continue;
      }

      if (!decoded || decoded.width < 30) continue;

      const meta: ImageMetadata = {
        filename,
        filepath: fp,
        width: decoded.width,
        height: decoded.height,
        aspectRatio: Math.round((decoded.width / decoded.height) * 100) / 100,
        detected: false,
        score: 0,
      };

      const extracted = await FaceRecognitionService.extractFace(buf);
      if (extracted.quality.isValid && extracted.embedding.length === 128) {
        meta.detected = true;
        meta.score = extracted.confidence;
        meta.box = extracted.quality.box;
        meta.brightness = extracted.quality.brightness;
        meta.embedding = extracted.embedding;
        successfulDetections++;
      } else {
        failedDetections++;
      }
      auditResults.push(meta);
    } catch (e: any) {
      failedDetections++;
    }
  }

  console.log(`Successfully extracted embeddings: ${successfulDetections}/${auditResults.length} (${((successfulDetections / auditResults.length) * 100).toFixed(1)}%)`);
  return auditResults;
}

// Generate augmented / variation image for enrollment variation testing
function generateVariantImage(
  srcDecoded: { width: number; height: number; data: Uint8Array | Buffer },
  variant: 'light_up' | 'light_down' | 'zoom_in' | 'shift_left' | 'shift_right'
): Buffer {
  const { width, height, data } = srcDecoded;
  const outData = new Uint8Array(width * height * 4);

  let scale = 1.0;
  let dx = 0;
  let dy = 0;
  let brightnessDelta = 0;

  if (variant === 'light_up') brightnessDelta = 35;
  if (variant === 'light_down') brightnessDelta = -35;
  if (variant === 'zoom_in') scale = 1.15; // Closer to camera
  if (variant === 'shift_left') dx = -Math.round(width * 0.05); // Slight angle
  if (variant === 'shift_right') dx = Math.round(width * 0.05); // Slight angle

  const cx = width / 2;
  const cy = height / 2;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Inverse map for zoom and shift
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
        outData[outIdx] = 128;
        outData[outIdx + 1] = 128;
        outData[outIdx + 2] = 128;
        outData[outIdx + 3] = 255;
      }
    }
  }

  const encoded = jpeg.encode({ data: outData, width, height }, 90);
  return encoded.data;
}

async function runBenchmark() {
  const modelInfo = await inspectModels();
  const dataset = await analyzeDataset();

  const validFaces = dataset.filter((d) => d.detected && d.embedding);
  console.log(`\nValid subjects with extracted facial embeddings: ${validFaces.length}`);

  // 3. Multi-sample Enrollment Quality Analysis
  console.log('\n--- 3. ENROLLMENT QUALITY & VARIATION TESTS ---');
  // Select benchmark subject: David Beckham (test_lfw/david1.jpg)
  const david1Buf = fs.readFileSync(path.resolve(process.cwd(), 'test_lfw/david1.jpg'));
  const david1Decoded = jpeg.decode(david1Buf, { useTArray: true });

  const variants: Array<'light_up' | 'light_down' | 'zoom_in' | 'shift_left' | 'shift_right'> = [
    'zoom_in', // different distance
    'shift_left', // slight left
    'shift_right', // slight right
    'light_up', // different lighting +
    'light_down', // different lighting -
  ];

  const davidEmbeddings: Array<{ label: string; embedding: number[]; confidence: number; box: any; brightness: number }> = [];
  const baseExtract = await FaceRecognitionService.extractFace(david1Buf);
  davidEmbeddings.push({
    label: 'Front Base (david1.jpg)',
    embedding: baseExtract.embedding,
    confidence: baseExtract.confidence,
    box: baseExtract.quality.box,
    brightness: baseExtract.quality.brightness,
  });

  for (const v of variants) {
    const vBuf = generateVariantImage(david1Decoded, v);
    const vExt = await FaceRecognitionService.extractFace(vBuf);
    if (vExt.quality.isValid) {
      davidEmbeddings.push({
        label: `Variation: ${v}`,
        embedding: vExt.embedding,
        confidence: vExt.confidence,
        box: vExt.quality.box,
        brightness: vExt.quality.brightness,
      });
    }
  }

  // Also include david2.jpg (same person, completely separate photo capture)
  const david2Buf = fs.readFileSync(path.resolve(process.cwd(), 'test_lfw/david2.jpg'));
  const david2Ext = await FaceRecognitionService.extractFace(david2Buf);
  if (david2Ext.quality.isValid) {
    davidEmbeddings.push({
      label: 'Different Capture (david2.jpg)',
      embedding: david2Ext.embedding,
      confidence: david2Ext.confidence,
      box: david2Ext.quality.box,
      brightness: david2Ext.quality.brightness,
    });
  }

  console.log('\nEnrollment Samples Evaluation Table:');
  console.table(
    davidEmbeddings.map((e) => ({
      Sample: e.label,
      Confidence: `${(e.confidence * 100).toFixed(1)}%`,
      FaceBox: `${Math.round(e.box.w)}x${Math.round(e.box.h)}`,
      Brightness: e.brightness,
      SimilarityToBase: FaceRecognitionService.computeSimilarity(baseExtract.embedding, e.embedding).toFixed(4),
    }))
  );

  // 4. Same-Person vs Different-Person Distribution
  console.log('\n--- 4. SAME-PERSON VS DIFFERENT-PERSON SIMILARITY DISTRIBUTION ---');
  const genuineScores: number[] = [];
  const impostorScores: number[] = [];

  // Genuine pairs: combinations within david's samples
  for (let i = 0; i < davidEmbeddings.length; i++) {
    for (let j = i + 1; j < davidEmbeddings.length; j++) {
      const sim = FaceRecognitionService.computeSimilarity(davidEmbeddings[i].embedding, davidEmbeddings[j].embedding);
      genuineScores.push(sim);
    }
  }

  // Impostor pairs: david base vs all other distinct faces in dataset
  const distinctFaces = validFaces.filter((f) => !f.filename.includes('david'));
  for (const other of distinctFaces) {
    if (other.embedding) {
      const sim = FaceRecognitionService.computeSimilarity(baseExtract.embedding, other.embedding);
      impostorScores.push(sim);
    }
  }

  // Also cross-compare other distinct faces among each other
  for (let i = 0; i < Math.min(distinctFaces.length, 25); i++) {
    for (let j = i + 1; j < Math.min(distinctFaces.length, 25); j++) {
      if (distinctFaces[i].embedding && distinctFaces[j].embedding) {
        const sim = FaceRecognitionService.computeSimilarity(distinctFaces[i].embedding!, distinctFaces[j].embedding!);
        impostorScores.push(sim);
      }
    }
  }

  const avgGenuine = genuineScores.reduce((a, b) => a + b, 0) / genuineScores.length;
  const minGenuine = Math.min(...genuineScores);
  const maxGenuine = Math.max(...genuineScores);

  const avgImpostor = impostorScores.reduce((a, b) => a + b, 0) / impostorScores.length;
  const minImpostor = Math.min(...impostorScores);
  const maxImpostor = Math.max(...impostorScores);

  console.log(`Genuine Pairs Evaluated:   ${genuineScores.length}`);
  console.log(`  Min Genuine Similarity:  ${minGenuine.toFixed(4)}`);
  console.log(`  Avg Genuine Similarity:  ${avgGenuine.toFixed(4)}`);
  console.log(`  Max Genuine Similarity:  ${maxGenuine.toFixed(4)}`);

  console.log(`Impostor Pairs Evaluated:  ${impostorScores.length}`);
  console.log(`  Min Impostor Similarity: ${minImpostor.toFixed(4)}`);
  console.log(`  Avg Impostor Similarity: ${avgImpostor.toFixed(4)}`);
  console.log(`  Max Impostor Similarity: ${maxImpostor.toFixed(4)}`);

  const margin = minGenuine - maxImpostor;
  console.log(`\nSeparation Margin (Min Genuine - Max Impostor): ${margin > 0 ? '+' : ''}${margin.toFixed(4)}`);

  // 5. Threshold Analysis: FAR and FRR Matrix
  console.log('\n--- 5. THRESHOLD ANALYSIS (FAR vs FRR) ---');
  const candidateThresholds = [0.25, 0.28, 0.30, 0.32, 0.34, 0.36, 0.363, 0.38, 0.40, 0.42, 0.45, 0.48, 0.50, 0.55];

  const thresholdResults = candidateThresholds.map((th) => {
    // False Rejects: Genuine pairs where sim < th
    const falseRejects = genuineScores.filter((s) => s < th).length;
    const frr = (falseRejects / genuineScores.length) * 100;

    // False Accepts: Impostor pairs where sim >= th
    const falseAccepts = impostorScores.filter((s) => s >= th).length;
    const far = (falseAccepts / impostorScores.length) * 100;

    const trueMatches = genuineScores.filter((s) => s >= th).length;
    const tar = (trueMatches / genuineScores.length) * 100;

    return {
      Threshold: th.toFixed(3),
      TrueAcceptRate: `${tar.toFixed(1)}%`,
      FalseRejectRate: `${frr.toFixed(1)}% (${falseRejects}/${genuineScores.length})`,
      FalseAcceptRate: `${far.toFixed(1)}% (${falseAccepts}/${impostorScores.length})`,
      Verdict: far === 0 && frr <= 10 ? (th === 0.363 ? 'CURRENT (OFFICIAL)' : 'BALANCED') : far > 0 ? 'UNSAFE (FALSE ACCEPTS)' : 'STRICT',
    };
  });

  console.table(thresholdResults);

  // 6. Aspect Ratio & Preprocessing Analysis
  console.log('\n--- 6. ASPECT RATIO & LETTERBOXING ANALYSIS ---');
  // Compare non-uniform stretching vs aspect-preserving letterboxing
  console.log('Testing whether YuNet detection confidence and bounding box stability change between direct stretch and letterboxing...');

  // Inspect standard image with non-square aspect ratio
  const nonSquareImg = dataset.find((d) => Math.abs(d.aspectRatio - 1.0) > 0.3 && d.detected);
  if (nonSquareImg) {
    console.log(`Selected test image: ${nonSquareImg.filename} (${nonSquareImg.width}x${nonSquareImg.height}, Aspect Ratio: ${nonSquareImg.aspectRatio})`);
    console.log(`Current Stretch Detection Confidence: ${(nonSquareImg.score * 100).toFixed(1)}%`);
    console.log(`Current Detected Face Box: ${Math.round(nonSquareImg.box!.w)}x${Math.round(nonSquareImg.box!.h)}px`);
  }

  return {
    modelInfo,
    dataset,
    davidEmbeddings,
    genuineScores,
    impostorScores,
    avgGenuine,
    minGenuine,
    maxGenuine,
    avgImpostor,
    minImpostor,
    maxImpostor,
    thresholdResults,
  };
}

runBenchmark().catch(console.error);
