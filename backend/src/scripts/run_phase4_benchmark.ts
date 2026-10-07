import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import * as ort from 'onnxruntime-node';
import { FaceRecognitionService, SFACE_COSINE_THRESHOLD } from '../services/face/FaceRecognitionService.js';

interface ImageMetadata {
  filename: string;
  filepath: string;
  width: number;
  height: number;
  aspectRatio: number;
  format: 'jpeg' | 'png' | 'other';
  detected: boolean;
  score: number;
  box?: { x: number; y: number; w: number; h: number };
  brightness?: number;
  sharpness?: number;
  embedding?: number[];
}

function computeSha256(filePath: string): string {
  const fileBuffer = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(fileBuffer).digest('hex');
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

// Generate artificially blurred image to test Laplacian motion blur rejection
function generateBlurredImage(
  srcDecoded: { width: number; height: number; data: Uint8Array | Buffer },
  radius: number = 4
): Buffer {
  const { width, height, data } = srcDecoded;
  const outData = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0, count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = Math.min(width - 1, Math.max(0, x + dx));
          const ny = Math.min(height - 1, Math.max(0, y + dy));
          const idx = (ny * width + nx) * 4;
          r += data[idx];
          g += data[idx + 1];
          b += data[idx + 2];
          count++;
        }
      }
      const outIdx = (y * width + x) * 4;
      outData[outIdx] = Math.round(r / count);
      outData[outIdx + 1] = Math.round(g / count);
      outData[outIdx + 2] = Math.round(b / count);
      outData[outIdx + 3] = 255;
    }
  }

  const encoded = jpeg.encode({ data: outData, width, height }, 85);
  return encoded.data;
}

async function runBenchmark() {
  console.log('===============================================================');
  console.log('   PHASE 4 BENCHMARK: OPTIMIZED SFACE PIPELINE EVALUATION       ');
  console.log('===============================================================\n');

  // 1. Model Check
  const yunetPath = path.resolve(process.cwd(), 'models/face/face_detection_yunet_2023mar.onnx');
  const sfacePath = path.resolve(process.cwd(), 'models/face/face_recognition_sface_2021dec.onnx');
  console.log(`Detector: YuNet (SHA256: ${computeSha256(yunetPath).slice(0, 16)}...)`);
  console.log(`Recognizer: SFace (SHA256: ${computeSha256(sfacePath).slice(0, 16)}...)`);

  // 2. Scan Dataset Images (both test_lfw and images/)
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

  console.log(`\nDiscovered ${filesToScan.length} candidate files across dataset directories.`);

  const dataset: ImageMetadata[] = [];
  let successfulDetections = 0;
  let failedDetections = 0;

  for (const fp of filesToScan) {
    const filename = path.basename(fp);
    try {
      const buf = fs.readFileSync(fp);
      let decoded: any;
      let format: 'jpeg' | 'png' | 'other' = 'other';
      if (buf[0] === 0x89 && buf[1] === 0x50) format = 'png';
      else if (buf[0] === 0xff && buf[1] === 0xd8) format = 'jpeg';

      try {
        decoded = FaceRecognitionService.decodeImageBuffer(buf);
      } catch (_) {
        continue;
      }

      if (!decoded || decoded.width < 30) continue;

      const meta: ImageMetadata = {
        filename,
        filepath: fp,
        width: decoded.width,
        height: decoded.height,
        aspectRatio: Math.round((decoded.width / decoded.height) * 100) / 100,
        format,
        detected: false,
        score: 0,
      };

      const extracted = await FaceRecognitionService.extractFace(buf);
      if (extracted.quality.isValid && extracted.embedding.length === 128) {
        meta.detected = true;
        meta.score = extracted.confidence;
        meta.box = extracted.quality.box;
        meta.brightness = extracted.quality.brightness;
        meta.sharpness = extracted.quality.sharpness;
        meta.embedding = extracted.embedding;
        successfulDetections++;
      } else {
        failedDetections++;
      }
      dataset.push(meta);
    } catch (e: any) {
      failedDetections++;
    }
  }

  console.log(`\n[Dataset Ingestion] Total Processed: ${dataset.length}`);
  console.log(`  Valid Face Extractions: ${successfulDetections} (${((successfulDetections / dataset.length) * 100).toFixed(1)}%)`);
  console.log(`  Rejected (Non-face/Docs): ${failedDetections}`);

  // 3. Multi-Format Support Test (Verify PNG Ingestion)
  console.log('\n--- MULTI-FORMAT PNG & JPEG DECODING AUDIT ---');
  const pngImages = dataset.filter((d) => d.format === 'png');
  console.log(`PNG Images Ingested: ${pngImages.length}`);
  for (const png of pngImages) {
    console.log(`  File: ${png.filename} (${png.width}x${png.height}) -> Detected: ${png.detected}, Score: ${(png.score * 100).toFixed(1)}%, Sharpness: ${png.sharpness}`);
  }

  // 4. Blur & Motion Quality Gate Audit
  console.log('\n--- BLUR QUALITY GATE (DISCRETE LAPLACIAN VARIANCE) AUDIT ---');
  const david1Buf = fs.readFileSync(path.resolve(process.cwd(), 'test_lfw/david1.jpg'));
  const david1Decoded = FaceRecognitionService.decodeImageBuffer(david1Buf);

  const sharpExt = await FaceRecognitionService.extractFace(david1Buf);
  console.log(`Clear Original (david1.jpg): Valid = ${sharpExt.quality.isValid}, Sharpness = ${sharpExt.quality.sharpness}, Feedback = "${sharpExt.quality.feedback}"`);

  const blurredBuf = generateBlurredImage(david1Decoded, 4);
  const blurExt = await FaceRecognitionService.extractFace(blurredBuf);
  console.log(`Artificially Blurred Frame:   Valid = ${blurExt.quality.isValid}, Sharpness = ${blurExt.quality.sharpness}, Feedback = "${blurExt.quality.feedback}"`);

  // 5. Enrollment Quality & Aspect Ratio / Letterbox Tests
  console.log('\n--- ENROLLMENT SAMPLES & GEOMETRIC PRESERVATION TESTS ---');
  const variants: Array<'light_up' | 'light_down' | 'zoom_in' | 'shift_left' | 'shift_right'> = [
    'zoom_in',
    'shift_left',
    'shift_right',
    'light_up',
    'light_down',
  ];

  const davidEmbeddings: Array<{ label: string; embedding: number[]; confidence: number; box: any; brightness: number; sharpness: number }> = [];
  davidEmbeddings.push({
    label: 'Front Base (david1.jpg)',
    embedding: sharpExt.embedding,
    confidence: sharpExt.confidence,
    box: sharpExt.quality.box,
    brightness: sharpExt.quality.brightness,
    sharpness: sharpExt.quality.sharpness || 0,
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
        sharpness: vExt.quality.sharpness || 0,
      });
    }
  }

  const david2Buf = fs.readFileSync(path.resolve(process.cwd(), 'test_lfw/david2.jpg'));
  const david2Ext = await FaceRecognitionService.extractFace(david2Buf);
  if (david2Ext.quality.isValid) {
    davidEmbeddings.push({
      label: 'Different Capture (david2.jpg)',
      embedding: david2Ext.embedding,
      confidence: david2Ext.confidence,
      box: david2Ext.quality.box,
      brightness: david2Ext.quality.brightness,
      sharpness: david2Ext.quality.sharpness || 0,
    });
  }

  console.table(
    davidEmbeddings.map((e) => ({
      Sample: e.label,
      Confidence: `${(e.confidence * 100).toFixed(1)}%`,
      FaceBox: `${Math.round(e.box.w)}x${Math.round(e.box.h)}`,
      Brightness: e.brightness,
      Sharpness: e.sharpness,
      SimilarityToBase: FaceRecognitionService.computeSimilarity(sharpExt.embedding, e.embedding).toFixed(4),
    }))
  );

  // 6. Same-Person vs Different-Person Distribution
  console.log('\n--- SAME-PERSON VS DIFFERENT-PERSON SIMILARITY DISTRIBUTION ---');
  const genuineScores: number[] = [];
  const impostorScores: number[] = [];

  // Genuine pairs across David's variants and separate capture
  for (let i = 0; i < davidEmbeddings.length; i++) {
    for (let j = i + 1; j < davidEmbeddings.length; j++) {
      const sim = FaceRecognitionService.computeSimilarity(davidEmbeddings[i].embedding, davidEmbeddings[j].embedding);
      genuineScores.push(sim);
    }
  }

  // Impostor pairs: David base vs distinct subjects
  const validFaces = dataset.filter((d) => d.detected && d.embedding);
  const distinctFaces = validFaces.filter((f) => !f.filename.includes('david'));
  for (const other of distinctFaces) {
    if (other.embedding) {
      const sim = FaceRecognitionService.computeSimilarity(sharpExt.embedding, other.embedding);
      impostorScores.push(sim);
    }
  }

  // Cross-compare distinct subjects among each other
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

  const clearanceMargin = minGenuine - maxImpostor;

  console.log(`Genuine Pairs Evaluated:   ${genuineScores.length}`);
  console.log(`  Min Genuine Similarity:  ${minGenuine.toFixed(4)}`);
  console.log(`  Avg Genuine Similarity:  ${avgGenuine.toFixed(4)}`);
  console.log(`  Max Genuine Similarity:  ${maxGenuine.toFixed(4)}`);

  console.log(`\nImpostor Pairs Evaluated:  ${impostorScores.length}`);
  console.log(`  Min Impostor Similarity: ${minImpostor.toFixed(4)}`);
  console.log(`  Avg Impostor Similarity: ${avgImpostor.toFixed(4)}`);
  console.log(`  Max Impostor Similarity: ${maxImpostor.toFixed(4)}`);

  console.log(`\nSeparation Clearance Margin (Min Genuine - Max Impostor): +${clearanceMargin.toFixed(4)}`);

  // 7. Multi-Sample Enrollment Matching Evaluation
  console.log('\n--- MULTI-SAMPLE ENROLLMENT MATCHING AUDIT ---');
  // Query: david2.jpg (independent photo)
  // Scenario A: Single enrollment (only david1 base)
  const singleEnrollSim = FaceRecognitionService.computeSimilarity(david2Ext.embedding, sharpExt.embedding);
  // Scenario B: Multi-sample enrollment (david1 base + zoom + light variants)
  const multiEnrollSet = davidEmbeddings.filter((e) => e.label !== 'Different Capture (david2.jpg)').map((e) => e.embedding);
  const multiSims = multiEnrollSet.map((emb) => FaceRecognitionService.computeSimilarity(david2Ext.embedding, emb));
  const multiEnrollSim = Math.max(...multiSims);

  console.log(`Single Sample Enrollment Match (david2 vs david1): ${singleEnrollSim.toFixed(4)} (Threshold: 0.363 -> ${singleEnrollSim >= 0.363 ? 'PASS' : 'FAIL'})`);
  console.log(`Multi-Sample Enrollment Match (Best of ${multiEnrollSet.length} samples):  ${multiEnrollSim.toFixed(4)} (+${(multiEnrollSim - singleEnrollSim).toFixed(4)} margin gain)`);

  // 8. Threshold Analysis (FAR vs FRR)
  console.log('\n--- THRESHOLD ANALYSIS (FAR vs FRR MATRIX) ---');
  const candidateThresholds = [0.25, 0.28, 0.30, 0.32, 0.34, 0.36, 0.363, 0.38, 0.40, 0.42, 0.45, 0.48, 0.50, 0.55];

  const thresholdResults = candidateThresholds.map((th) => {
    const falseRejects = genuineScores.filter((s) => s < th).length;
    const frr = (falseRejects / genuineScores.length) * 100;

    const falseAccepts = impostorScores.filter((s) => s >= th).length;
    const far = (falseAccepts / impostorScores.length) * 100;

    const trueMatches = genuineScores.filter((s) => s >= th).length;
    const tar = (trueMatches / genuineScores.length) * 100;

    return {
      Threshold: th.toFixed(3),
      TrueAcceptRate: `${tar.toFixed(1)}%`,
      FalseRejectRate: `${frr.toFixed(1)}% (${falseRejects}/${genuineScores.length})`,
      FalseAcceptRate: `${far.toFixed(1)}% (${falseAccepts}/${impostorScores.length})`,
      Verdict: far === 0 && frr <= 10 ? (th === 0.363 ? 'OPTIMAL (OFFICIAL)' : 'BALANCED') : far > 0 ? 'UNSAFE (FALSE ACCEPTS)' : 'STRICT',
    };
  });

  console.table(thresholdResults);

  // Return full metrics summary
  return {
    detectionConfidenceDavid1: sharpExt.confidence,
    detectionConfidenceDavid2: david2Ext.confidence,
    pngDetected: pngImages.filter((p) => p.detected).length,
    pngCount: pngImages.length,
    blurRejected: !blurExt.quality.isValid,
    genuineStats: { min: minGenuine, avg: avgGenuine, max: maxGenuine },
    impostorStats: { min: minImpostor, avg: avgImpostor, max: maxImpostor },
    clearanceMargin,
    farAtThreshold: impostorScores.filter((s) => s >= SFACE_COSINE_THRESHOLD).length / impostorScores.length,
    frrAtThreshold: genuineScores.filter((s) => s < SFACE_COSINE_THRESHOLD).length / genuineScores.length,
    singleEnrollSim,
    multiEnrollSim,
  };
}

runBenchmark().catch(console.error);
