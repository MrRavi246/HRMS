import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { FaceRecognitionService, SFACE_COSINE_THRESHOLD } from '../services/face/FaceRecognitionService.js';

async function runSelfSimilarityTest() {
  console.log('====================================================');
  console.log('       SFACE BIOMETRIC SELF-SIMILARITY TEST         ');
  console.log('====================================================');

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const testDir = path.resolve(__dirname, '../../test_lfw');

  const david1Path = path.join(testDir, 'david1.jpg');
  const david2Path = path.join(testDir, 'david2.jpg');
  const lenaPath = path.join(testDir, 'lena.jpg');

  if (!fs.existsSync(david1Path)) {
    throw new Error(`Test image not found at ${david1Path}`);
  }

  const david1Buf = fs.readFileSync(david1Path);
  const david2Buf = fs.readFileSync(david2Path);
  const lenaBuf = fs.readFileSync(lenaPath);

  console.log('\n[Step 1] Extracting enrollment embedding for david1.jpg...');
  const enrollmentResult = await FaceRecognitionService.extractFace(david1Buf);
  const enrollEmbedding = enrollmentResult.embedding;

  console.log('[Step 2] Extracting recognition embedding for david1.jpg (same image pass)...');
  const recognitionResult = await FaceRecognitionService.extractFace(david1Buf);
  const recogEmbedding = recognitionResult.embedding;

  console.log('[Step 3] Extracting verification embedding for david2.jpg (same person, different photo)...');
  const david2Result = await FaceRecognitionService.extractFace(david2Buf);
  const david2Embedding = david2Result.embedding;

  console.log('[Step 4] Extracting stranger embedding for lena.jpg (different person)...');
  const lenaResult = await FaceRecognitionService.extractFace(lenaBuf);
  const lenaEmbedding = lenaResult.embedding;

  // L2 Norm checks
  let normEnroll = 0;
  for (const v of enrollEmbedding) normEnroll += v * v;
  normEnroll = Math.sqrt(normEnroll);

  let normRecog = 0;
  for (const v of recogEmbedding) normRecog += v * v;
  normRecog = Math.sqrt(normRecog);

  // Self-similarity
  const selfSim = FaceRecognitionService.computeSimilarity(enrollEmbedding, recogEmbedding);

  // Cross-photo same person similarity
  const samePersonSim = FaceRecognitionService.computeSimilarity(enrollEmbedding, david2Embedding);

  // Stranger similarity
  const strangerSim = FaceRecognitionService.computeSimilarity(enrollEmbedding, lenaEmbedding);

  console.log('\n====================================================');
  console.log('                 EMPIRICAL RESULTS                  ');
  console.log('====================================================');
  console.log(`Embedding Dimensions:           ${enrollEmbedding.length} (expected: 128)`);
  console.log(`Enrollment L2 Norm:             ${normEnroll.toFixed(6)} (expected: 1.0)`);
  console.log(`Recognition L2 Norm:            ${normRecog.toFixed(6)} (expected: 1.0)`);
  console.log(`Configured SFace Threshold:     ${SFACE_COSINE_THRESHOLD}`);
  console.log('----------------------------------------------------');
  console.log(`Self-Similarity (Same Image):   ${selfSim.toFixed(6)}`);
  console.log(`Same Person (Different Photo):  ${samePersonSim.toFixed(6)} -> ${samePersonSim >= SFACE_COSINE_THRESHOLD ? 'GENUINE MATCH' : 'REJECT'}`);
  console.log(`Different Person (Stranger):    ${strangerSim.toFixed(6)} -> ${strangerSim >= SFACE_COSINE_THRESHOLD ? 'FALSE ACCEPT' : 'CORRECT REJECT'}`);
  console.log('====================================================');

  if (Math.abs(selfSim - 1.0) > 0.001) {
    console.error(`FAIL: Self-similarity deviated significantly from 1.0: ${selfSim}`);
    process.exit(1);
  } else {
    console.log('SUCCESS: Self-similarity matches ~1.0000 exactly as mathematically expected.');
  }

  if (strangerSim >= SFACE_COSINE_THRESHOLD) {
    console.error(`FAIL: Stranger similarity ${strangerSim} exceeded threshold ${SFACE_COSINE_THRESHOLD}`);
    process.exit(1);
  } else {
    console.log(`SUCCESS: Stranger correctly rejected (${strangerSim.toFixed(4)} < ${SFACE_COSINE_THRESHOLD}).`);
  }
}

runSelfSimilarityTest().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
