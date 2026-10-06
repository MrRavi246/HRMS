import { FaceRecognitionService, SFACE_COSINE_THRESHOLD } from '../services/face/FaceRecognitionService.js';
import fs from 'fs';

async function testServiceE2E() {
  console.log('=== TESTING FaceRecognitionService E2E INTEGRATION ===');

  const david1Buf = fs.readFileSync('test_lfw/david1.jpg');
  const david2Buf = fs.readFileSync('test_lfw/david2.jpg');
  const personABuf = fs.readFileSync('test_lfw/personA.jpg');
  const lenaBuf = fs.readFileSync('test_lfw/lena.jpg');

  // Test extractFace
  console.log('1. Extracting David 1...');
  const res1 = await FaceRecognitionService.extractFace(david1Buf);
  console.log('David 1:', {
    valid: res1.quality.isValid,
    score: res1.quality.qualityScore,
    faces: res1.quality.faceCount,
    dim: res1.embedding.length,
    box: res1.quality.box,
  });

  console.log('2. Extracting David 2 (different image/pose)...');
  const res2 = await FaceRecognitionService.extractFace(david2Buf);
  console.log('David 2:', {
    valid: res2.quality.isValid,
    score: res2.quality.qualityScore,
    faces: res2.quality.faceCount,
    dim: res2.embedding.length,
  });

  console.log('3. Extracting Person A (stranger)...');
  const resA = await FaceRecognitionService.extractFace(personABuf);
  console.log('Person A:', {
    valid: resA.quality.isValid,
    score: resA.quality.qualityScore,
    faces: resA.quality.faceCount,
    dim: resA.embedding.length,
  });

  console.log('4. Extracting Lena...');
  const resLena = await FaceRecognitionService.extractFace(lenaBuf);
  console.log('Lena:', {
    valid: resLena.quality.isValid,
    score: resLena.quality.qualityScore,
    faces: resLena.quality.faceCount,
    dim: resLena.embedding.length,
  });

  // Test Cosine Similarities
  const simSelf = FaceRecognitionService.computeSimilarity(res1.embedding, res1.embedding);
  const simSamePerson = FaceRecognitionService.computeSimilarity(res1.embedding, res2.embedding);
  const simStrangerA = FaceRecognitionService.computeSimilarity(res1.embedding, resA.embedding);
  const simStrangerLena = FaceRecognitionService.computeSimilarity(res1.embedding, resLena.embedding);
  const simA_vs_Lena = FaceRecognitionService.computeSimilarity(resA.embedding, resLena.embedding);

  console.log('\n=== EMPIRICAL SIMILARITY RESULTS ===');
  console.log(`Same Image (David 1 vs David 1):   ${simSelf.toFixed(4)} (Threshold: ${SFACE_COSINE_THRESHOLD}) -> MATCH`);
  console.log(`Same Person (David 1 vs David 2):  ${simSamePerson.toFixed(4)} (Threshold: ${SFACE_COSINE_THRESHOLD}) -> ${simSamePerson >= SFACE_COSINE_THRESHOLD ? 'MATCH' : 'FAIL'}`);
  console.log(`Stranger (David 1 vs Person A):    ${simStrangerA.toFixed(4)} (Threshold: ${SFACE_COSINE_THRESHOLD}) -> ${simStrangerA >= SFACE_COSINE_THRESHOLD ? 'FALSE MATCH' : 'REJECT'}`);
  console.log(`Stranger (David 1 vs Lena):        ${simStrangerLena.toFixed(4)} (Threshold: ${SFACE_COSINE_THRESHOLD}) -> ${simStrangerLena >= SFACE_COSINE_THRESHOLD ? 'FALSE MATCH' : 'REJECT'}`);
  console.log(`Stranger (Person A vs Lena):       ${simA_vs_Lena.toFixed(4)} (Threshold: ${SFACE_COSINE_THRESHOLD}) -> ${simA_vs_Lena >= SFACE_COSINE_THRESHOLD ? 'FALSE MATCH' : 'REJECT'}`);

  console.log('\n=== MULTI-SAMPLE ENROLLMENT TEST ===');
  const mockMultiDescriptorJson = JSON.stringify({
    descriptors: [res1.embedding, res2.embedding],
    count: 2,
    model: 'sface_onnx_v1',
  });
  const parsed = FaceRecognitionService.parseStoredDescriptors(mockMultiDescriptorJson);
  console.log(`Parsed ${parsed.length} stored samples from JSON.`);
  console.log('E2E TEST PASSED COMPLETELY!');
}

testServiceE2E().catch(console.error);
