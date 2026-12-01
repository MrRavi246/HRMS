import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import * as ort from 'onnxruntime-node';
import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma.js';
import { AttendanceService } from '../attendance.service.js';
import { SocketService } from '../socket.service.js';
import { logger } from '../../utils/logger.js';
import { isManualPhoto } from '../employee.service.js';
import { isEmployedOn } from '../../utils/employmentWindow.js';
import { evaluatePunchStatus, isAlwaysPresentEmployee } from '../../utils/attendanceResolver.js';
import { resolveEmployeeShift, resolveAttendanceDate, evaluateKioskToggleDecision, getPunchRulesConfig, getISTTimeString, formatWorkingDuration, parseTimeToMinutesTolerant, getISTMinutesFromMidnight, } from '../../utils/facePunchRules.js';
export const SFACE_COSINE_THRESHOLD = parseFloat(process.env.FACE_COSINE_THRESHOLD || '0.65'); // Calibrated threshold (0.65) for 1:N open kiosk biometrics (strangers <= 0.1766, genuine 0.65-0.95)
export const SFACE_MATCH_MARGIN = parseFloat(process.env.FACE_MATCH_MARGIN || '0.08'); // Strict margin gap required between best and second-best candidate
export const SFACE_DUPLICATE_THRESHOLD = parseFloat(process.env.FACE_DUPLICATE_THRESHOLD || '0.55'); // Maximum allowed similarity to existing employee during enrollment
const REFERENCE_LANDMARKS_112 = [
    [38.2946, 51.6963], // Left eye
    [73.5318, 51.5014], // Right eye
    [56.0252, 71.7366], // Nose tip
    [41.5493, 92.3655], // Left mouth corner
    [70.7299, 92.2041], // Right mouth corner
];
export class FaceRecognitionService {
    static yunetSession = null;
    static sfaceSession = null;
    static initPromise = null;
    static activeInferenceJobs = 0;
    static waitingInferenceJobs = 0;
    static MAX_WAITING_INFERENCE_JOBS = 3;
    static inferenceQueue = [];
    /**
     * Promise-based mutex/queue ensuring only ONE face detection/embedding job runs at a time.
     * If more than 3 jobs are waiting, rejects the extra request with HTTP 429.
     */
    static async runWithInferenceMutex(job) {
        if (this.activeInferenceJobs > 0) {
            if (this.waitingInferenceJobs >= this.MAX_WAITING_INFERENCE_JOBS) {
                const err = new Error('Face service busy, please retry');
                err.status = 429;
                err.statusCode = 429;
                err.code = 'FACE_SERVICE_BUSY';
                throw err;
            }
            this.waitingInferenceJobs++;
            await new Promise((resolve) => {
                this.inferenceQueue.push(resolve);
            });
            this.waitingInferenceJobs--;
        }
        this.activeInferenceJobs++;
        try {
            return await job();
        }
        finally {
            this.activeInferenceJobs--;
            const next = this.inferenceQueue.shift();
            if (next) {
                next();
            }
        }
    }
    /**
     * Lazily loads and caches the production ONNX sessions (YuNet + SFace)
     */
    static async getSessions() {
        if (this.yunetSession && this.sfaceSession) {
            return { yunet: this.yunetSession, sface: this.sfaceSession };
        }
        if (!this.initPromise) {
            this.initPromise = (async () => {
                const __filename = fileURLToPath(import.meta.url);
                const __dirname = path.dirname(__filename);
                const candidates = [
                    path.resolve(process.cwd(), 'models/face'),
                    path.resolve(__dirname, '../../../models/face'),
                    path.resolve(__dirname, '../../../../models/face'),
                ];
                let baseDir = candidates[0];
                for (const c of candidates) {
                    if (fs.existsSync(path.join(c, 'face_detection_yunet_2023mar.onnx'))) {
                        baseDir = c;
                        break;
                    }
                }
                const yunetPath = path.join(baseDir, 'face_detection_yunet_2023mar.onnx');
                const sfacePath = path.join(baseDir, 'face_recognition_sface_2021dec.onnx');
                if (!fs.existsSync(yunetPath) || !fs.existsSync(sfacePath)) {
                    throw new Error(`ONNX Face models not found at ${baseDir}`);
                }
                const sessionOptions = {
                    executionProviders: ['cpu'],
                    graphOptimizationLevel: 'all',
                    intraOpNumThreads: 1,
                    interOpNumThreads: 1,
                    executionMode: 'sequential',
                };
                this.yunetSession = await ort.InferenceSession.create(yunetPath, sessionOptions);
                this.sfaceSession = await ort.InferenceSession.create(sfacePath, sessionOptions);
            })();
        }
        await this.initPromise;
        return { yunet: this.yunetSession, sface: this.sfaceSession };
    }
    /**
     * Warm up ONNX runtime sessions at server startup
     */
    static async warmup() {
        const t0 = Date.now();
        const { yunet, sface } = await this.getSessions();
        const dummyYuNet = new ort.Tensor('float32', new Float32Array(1 * 3 * 640 * 640), [1, 3, 640, 640]);
        await yunet.run({ input: dummyYuNet });
        const dummySFace = new ort.Tensor('float32', new Float32Array(1 * 3 * 112 * 112), [1, 3, 112, 112]);
        await sface.run({ data: dummySFace });
        if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_BIOMETRICS === 'true') {
            console.log(`[FaceEngine] Models warmed up in ${Date.now() - t0}ms (YuNet 2023Mar + SFace 2021Dec)`);
        }
    }
    /**
     * Enforces a strict server-side timeout on asynchronous face processing operations
     */
    static async withTimeout(promise, timeoutMs, errorMsg) {
        let timer;
        const timeoutPromise = new Promise((_, reject) => {
            timer = setTimeout(() => {
                const err = new Error(errorMsg);
                err.code = 'FACE_PROCESSING_TIMEOUT';
                reject(err);
            }, timeoutMs);
        });
        try {
            return await Promise.race([promise, timeoutPromise]);
        }
        finally {
            clearTimeout(timer);
        }
    }
    /**
     * Estimates 2D similarity transform (Umeyama) from 5 detected facial landmarks
     * to canonical reference landmarks at 112x112
     */
    static estimateSimilarityTransform(srcPoints, dstPoints = REFERENCE_LANDMARKS_112) {
        let srcMeanX = 0, srcMeanY = 0;
        let dstMeanX = 0, dstMeanY = 0;
        for (let i = 0; i < 5; i++) {
            srcMeanX += srcPoints[i][0];
            srcMeanY += srcPoints[i][1];
            dstMeanX += dstPoints[i][0];
            dstMeanY += dstPoints[i][1];
        }
        srcMeanX /= 5;
        srcMeanY /= 5;
        dstMeanX /= 5;
        dstMeanY /= 5;
        let srcVar = 0, covXX = 0, covXY = 0, covYX = 0, covYY = 0;
        for (let i = 0; i < 5; i++) {
            const sX = srcPoints[i][0] - srcMeanX, sY = srcPoints[i][1] - srcMeanY;
            const dX = dstPoints[i][0] - dstMeanX, dY = dstPoints[i][1] - dstMeanY;
            srcVar += sX * sX + sY * sY;
            covXX += sX * dX;
            covXY += sX * dY;
            covYX += sY * dX;
            covYY += sY * dY;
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
        return { a, b, tx, ty, invA, invB, invTx, invTy };
    }
    /**
     * Warps image using affine inverse mapping to canonical 112x112 NCHW BGR tensor
     */
    static warpAffine112(image, transform) {
        const { width, height, data } = image;
        const outW = 112, outH = 112;
        const tensorData = new Float32Array(1 * 3 * outH * outW);
        const plane = outH * outW;
        const { invA, invB, invTx, invTy } = transform;
        for (let y = 0; y < outH; y++) {
            for (let x = 0; x < outW; x++) {
                const srcX = invA * x - invB * y + invTx;
                const srcY = invB * x + invA * y + invTy;
                const x0 = Math.floor(srcX), y0 = Math.floor(srcY);
                const x1 = Math.min(width - 1, Math.max(0, x0 + 1));
                const y1 = Math.min(height - 1, Math.max(0, y0 + 1));
                const wx = srcX - x0, wy = srcY - y0;
                let r = 128, g = 128, b = 128;
                if (x0 >= 0 && x0 < width && y0 >= 0 && y0 < height) {
                    const idx00 = (y0 * width + x0) * 4;
                    const idx01 = (y0 * width + x1) * 4;
                    const idx10 = (y1 * width + x0) * 4;
                    const idx11 = (y1 * width + x1) * 4;
                    const r00 = data[idx00], r01 = data[idx01], r10 = data[idx10], r11 = data[idx11];
                    const g00 = data[idx00 + 1], g01 = data[idx01 + 1], g10 = data[idx10 + 1], g11 = data[idx11 + 1];
                    const b00 = data[idx00 + 2], b01 = data[idx01 + 2], b10 = data[idx10 + 2], b11 = data[idx11 + 2];
                    r = (r00 * (1 - wx) + r01 * wx) * (1 - wy) + (r10 * (1 - wx) + r11 * wx) * wy;
                    g = (g00 * (1 - wx) + g01 * wx) * (1 - wy) + (g10 * (1 - wx) + g11 * wx) * wy;
                    b = (b00 * (1 - wx) + b01 * wx) * (1 - wy) + (b10 * (1 - wx) + b11 * wx) * wy;
                }
                const outIdx = y * outW + x;
                // SFace expects BGR channel order
                tensorData[0 * plane + outIdx] = b;
                tensorData[1 * plane + outIdx] = g;
                tensorData[2 * plane + outIdx] = r;
            }
        }
        return tensorData;
    }
    /**
     * Diagnostic logger: logs summary of embedding without leaking biometric data
     */
    static logEmbeddingDiagnostics(label, embedding, rawNorm) {
        if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_BIOMETRICS === 'true') {
            const min = Math.min(...embedding);
            const max = Math.max(...embedding);
            console.log(`[Diagnostic] ${label} - Dim: ${embedding.length}, L2Norm: ${rawNorm.toFixed(4)}, Min: ${min.toFixed(4)}, Max: ${max.toFixed(4)}`);
        }
    }
    /**
     * Parses stored faceDescriptor JSON from MySQL FaceEnrollment.faceDescriptor.
     * Supports:
     * 1. Single 128D array: [v0, v1, ...]
     * 2. Multi-sample array: [[v0, ...], [v0, ...]]
     * 3. Envelope object: { descriptors: [[...]], count: 3 }
     */
    static parseStoredDescriptors(rawJson) {
        try {
            const parsed = JSON.parse(rawJson);
            if (Array.isArray(parsed)) {
                if (typeof parsed[0] === 'number') {
                    return [parsed];
                }
                if (Array.isArray(parsed[0])) {
                    return parsed;
                }
            }
            else if (parsed && Array.isArray(parsed.descriptors)) {
                return parsed.descriptors;
            }
        }
        catch (_) {
            // Corrupt or non-JSON descriptor
        }
        return [];
    }
    /**
     * Robust multi-format image decoder supporting JPEG and PNG buffers
     */
    static decodeImageBuffer(buffer) {
        if (!buffer || buffer.length < 8) {
            throw new Error('Invalid image buffer size for decoding');
        }
        // PNG signature: 0x89 0x50 0x4E 0x47
        const isPng = buffer[0] === 0x89 &&
            buffer[1] === 0x50 &&
            buffer[2] === 0x4e &&
            buffer[3] === 0x47;
        // JPEG signature: 0xFF 0xD8 0xFF
        const isJpeg = buffer[0] === 0xff &&
            buffer[1] === 0xd8 &&
            buffer[2] === 0xff;
        if (isPng) {
            try {
                const png = PNG.sync.read(buffer);
                return { width: png.width, height: png.height, data: png.data };
            }
            catch (err) {
                throw new Error(`Failed to decode PNG image buffer: ${err?.message || err}`);
            }
        }
        if (isJpeg) {
            try {
                return jpeg.decode(buffer, { useTArray: true });
            }
            catch (err) {
                throw new Error(`Failed to decode JPEG image buffer: ${err?.message || err}`);
            }
        }
        // Fallback: attempt JPEG then PNG
        try {
            return jpeg.decode(buffer, { useTArray: true });
        }
        catch (_) {
            try {
                const png = PNG.sync.read(buffer);
                return { width: png.width, height: png.height, data: png.data };
            }
            catch (e) {
                throw new Error('Unsupported image format. Please provide JPEG or PNG image.');
            }
        }
    }
    /**
     * Serialized face extraction entrypoint protected by the inference mutex/queue
     */
    static async extractFace(imageInput) {
        return this.runWithInferenceMutex(async () => {
            return this.doExtractFace(imageInput);
        });
    }
    /**
     * Core detection, alignment, quality checking, and embedding pipeline
     */
    static async doExtractFace(imageInput) {
        const t0 = Date.now();
        const stageTimings = {
            decode: 0,
            detect: 0,
            align: 0,
            embed: 0,
        };
        if (!imageInput) {
            if (process.env.FACE_DEBUG === 'true') {
                logger.error("[FACE_DEBUG] Stage 'decode' failed: No image data provided");
            }
            const err = new Error('No image data provided for face recognition');
            err.stage = 'decode';
            err.stageTimings = stageTimings;
            throw err;
        }
        let buffer;
        if (Buffer.isBuffer(imageInput)) {
            buffer = imageInput;
        }
        else {
            const cleanBase64 = String(imageInput).replace(/^data:image\/\w+;base64,/, '').trim();
            buffer = Buffer.from(cleanBase64, 'base64');
        }
        if (buffer.length < 16) {
            if (process.env.FACE_DEBUG === 'true') {
                logger.error(`[FACE_DEBUG] Stage 'decode' failed: Invalid image data buffer (length: ${buffer.length})`);
            }
            const err = new Error('Invalid image data provided for face recognition');
            err.stage = 'decode';
            err.stageTimings = stageTimings;
            throw err;
        }
        const tDecode0 = Date.now();
        let decoded;
        try {
            decoded = this.decodeImageBuffer(buffer);
            stageTimings.decode = Date.now() - tDecode0;
        }
        catch (err) {
            stageTimings.decode = Date.now() - tDecode0;
            err.stage = 'decode';
            err.stageTimings = stageTimings;
            if (process.env.FACE_DEBUG === 'true') {
                logger.error(`[FACE_DEBUG] Stage 'decode' failed after ${stageTimings.decode}ms: ${err?.message}`, {
                    stage: 'decode',
                    timings: stageTimings,
                });
            }
            throw err;
        }
        if (!decoded || decoded.width < 30 || decoded.height < 30) {
            if (process.env.FACE_DEBUG === 'true') {
                logger.error(`[FACE_DEBUG] Stage 'decode' failed: Image dimensions too small (${decoded?.width}x${decoded?.height})`, { stage: 'decode', timings: stageTimings });
            }
            const err = new Error('Image dimensions too small for facial recognition');
            err.stage = 'decode';
            err.stageTimings = stageTimings;
            throw err;
        }
        const tDetect0 = Date.now();
        let faces = [];
        try {
            const sessions = await this.getSessions();
            const yunet = sessions.yunet;
            // Letterboxed aspect-preserving preprocessing for YuNet (640x640)
            const inputW = 640, inputH = 640;
            const inputData = new Float32Array(1 * 3 * inputH * inputW);
            const plane = inputH * inputW;
            const scale = Math.min(inputW / decoded.width, inputH / decoded.height);
            const padX = (inputW - decoded.width * scale) / 2;
            const padY = (inputH - decoded.height * scale) / 2;
            // Fill background with neutral gray (128)
            inputData.fill(128);
            const scaledW = Math.round(decoded.width * scale);
            const scaledH = Math.round(decoded.height * scale);
            const letterboxStartX = Math.round(padX);
            const letterboxStartY = Math.round(padY);
            for (let y = 0; y < scaledH; y++) {
                const srcY = Math.min(decoded.height - 1, Math.floor(y / scale));
                const targetY = letterboxStartY + y;
                if (targetY < 0 || targetY >= inputH)
                    continue;
                for (let x = 0; x < scaledW; x++) {
                    const srcX = Math.min(decoded.width - 1, Math.floor(x / scale));
                    const targetX = letterboxStartX + x;
                    if (targetX < 0 || targetX >= inputW)
                        continue;
                    const idx = (srcY * decoded.width + srcX) * 4;
                    inputData[0 * plane + targetY * inputW + targetX] = decoded.data[idx + 2]; // B
                    inputData[1 * plane + targetY * inputW + targetX] = decoded.data[idx + 1]; // G
                    inputData[2 * plane + targetY * inputW + targetX] = decoded.data[idx]; // R
                }
            }
            const yunetTensor = new ort.Tensor('float32', inputData, [1, 3, inputH, inputW]);
            const yunetOutputs = await yunet.run({ input: yunetTensor });
            const strides = [8, 16, 32];
            const candidates = [];
            for (let s = 0; s < strides.length; s++) {
                const stride = strides[s];
                const cols = Math.floor(inputW / stride);
                const rows = Math.floor(inputH / stride);
                const cls = yunetOutputs[`cls_${stride}`].data;
                const obj = yunetOutputs[`obj_${stride}`].data;
                const bbox = yunetOutputs[`bbox_${stride}`].data;
                const kps = yunetOutputs[`kps_${stride}`].data;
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
                            const landmarks = [];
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
            // Non-Maximum Suppression (NMS) with IoU threshold 0.45
            candidates.sort((a, b) => b.score - a.score);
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
                if (keep)
                    faces.push(cand);
            }
            stageTimings.detect = Date.now() - tDetect0;
        }
        catch (err) {
            stageTimings.detect = Date.now() - tDetect0;
            err.stage = 'detect';
            err.stageTimings = stageTimings;
            if (process.env.FACE_DEBUG === 'true') {
                logger.error(`[FACE_DEBUG] Stage 'detect' failed after ${stageTimings.detect}ms: ${err?.message}`, {
                    stage: 'detect',
                    timings: stageTimings,
                });
            }
            throw err;
        }
        const faceDetected = faces.length > 0;
        const detectionConfidence = faceDetected ? Math.round(faces[0].score * 1000) / 1000 : 0;
        const imageDimensions = `${decoded.width}x${decoded.height}`;
        if (process.env.FACE_DEBUG === 'true') {
            logger.info(`[FACE_DEBUG] [detect] Face detected: ${faceDetected}, Detection confidence: ${detectionConfidence}, Image dimensions: ${imageDimensions}, Face count: ${faces.length}, Detect time: ${stageTimings.detect}ms`);
        }
        // Step 17 Quality Gate Verification
        if (faces.length === 0) {
            return {
                embedding: [],
                quality: {
                    isValid: false,
                    faceDetected: false,
                    faceCount: 0,
                    qualityScore: 0,
                    brightness: 0,
                    feedback: 'Please look directly at the camera.',
                },
                confidence: 0,
            };
        }
        if (faces.length > 1) {
            return {
                embedding: [],
                quality: {
                    isValid: false,
                    faceDetected: true,
                    faceCount: faces.length,
                    qualityScore: 40,
                    brightness: 0,
                    feedback: 'Multiple faces detected. Only one face should be visible.',
                },
                confidence: faces[0].score,
            };
        }
        const primaryFace = faces[0];
        // Face size gate
        if (primaryFace.w < 45 || primaryFace.h < 45) {
            return {
                embedding: [],
                quality: {
                    isValid: false,
                    faceDetected: true,
                    faceCount: 1,
                    qualityScore: 45,
                    brightness: 0,
                    feedback: 'Please move closer to the camera.',
                    box: { x: primaryFace.x, y: primaryFace.y, w: primaryFace.w, h: primaryFace.h },
                },
                confidence: primaryFace.score,
            };
        }
        // Brightness check in facial ROI
        let lumaSum = 0;
        let lumaCount = 0;
        const startX = Math.max(0, Math.floor(primaryFace.x));
        const endX = Math.min(decoded.width, Math.floor(primaryFace.x + primaryFace.w));
        const startY = Math.max(0, Math.floor(primaryFace.y));
        const endY = Math.min(decoded.height, Math.floor(primaryFace.y + primaryFace.h));
        const step = Math.max(1, Math.floor((endX - startX) / 20));
        for (let y = startY; y < endY; y += step) {
            for (let x = startX; x < endX; x += step) {
                const idx = (y * decoded.width + x) * 4;
                const r = decoded.data[idx];
                const g = decoded.data[idx + 1];
                const b = decoded.data[idx + 2];
                lumaSum += 0.299 * r + 0.587 * g + 0.114 * b;
                lumaCount++;
            }
        }
        const avgBrightness = lumaCount > 0 ? Math.round(lumaSum / lumaCount) : 128;
        if (avgBrightness < 30) {
            return {
                embedding: [],
                quality: {
                    isValid: false,
                    faceDetected: true,
                    faceCount: 1,
                    qualityScore: 45,
                    brightness: avgBrightness,
                    feedback: 'Lighting is too dark. Please improve lighting.',
                    box: { x: primaryFace.x, y: primaryFace.y, w: primaryFace.w, h: primaryFace.h },
                },
                confidence: primaryFace.score,
            };
        }
        if (avgBrightness > 240) {
            return {
                embedding: [],
                quality: {
                    isValid: false,
                    faceDetected: true,
                    faceCount: 1,
                    qualityScore: 50,
                    brightness: avgBrightness,
                    feedback: 'Excessive glare or overexposure. Adjust angle.',
                    box: { x: primaryFace.x, y: primaryFace.y, w: primaryFace.w, h: primaryFace.h },
                },
                confidence: primaryFace.score,
            };
        }
        // Discrete Laplacian variance check on facial ROI for motion-blur / focus gating
        const lapBoxStartX = Math.max(1, Math.floor(primaryFace.x));
        const lapBoxEndX = Math.min(decoded.width - 2, Math.floor(primaryFace.x + primaryFace.w));
        const lapBoxStartY = Math.max(1, Math.floor(primaryFace.y));
        const lapBoxEndY = Math.min(decoded.height - 2, Math.floor(primaryFace.y + primaryFace.h));
        const laplacians = [];
        let lapSum = 0;
        const lapStep = Math.max(1, Math.floor((lapBoxEndX - lapBoxStartX) / 40));
        for (let y = lapBoxStartY; y <= lapBoxEndY; y += lapStep) {
            for (let x = lapBoxStartX; x <= lapBoxEndX; x += lapStep) {
                const idxC = (y * decoded.width + x) * 4;
                const idxL = (y * decoded.width + (x - 1)) * 4;
                const idxR = (y * decoded.width + (x + 1)) * 4;
                const idxU = ((y - 1) * decoded.width + x) * 4;
                const idxD = ((y + 1) * decoded.width + x) * 4;
                const lumC = 0.299 * decoded.data[idxC] + 0.587 * decoded.data[idxC + 1] + 0.114 * decoded.data[idxC + 2];
                const lumL = 0.299 * decoded.data[idxL] + 0.587 * decoded.data[idxL + 1] + 0.114 * decoded.data[idxL + 2];
                const lumR = 0.299 * decoded.data[idxR] + 0.587 * decoded.data[idxR + 1] + 0.114 * decoded.data[idxR + 2];
                const lumU = 0.299 * decoded.data[idxU] + 0.587 * decoded.data[idxU + 1] + 0.114 * decoded.data[idxU + 2];
                const lumD = 0.299 * decoded.data[idxD] + 0.587 * decoded.data[idxD + 1] + 0.114 * decoded.data[idxD + 2];
                const lap = lumL + lumR + lumU + lumD - 4 * lumC;
                laplacians.push(lap);
                lapSum += lap;
            }
        }
        let sharpness = 0;
        if (laplacians.length > 0) {
            const lapMean = lapSum / laplacians.length;
            let varSum = 0;
            for (const l of laplacians) {
                varSum += (l - lapMean) * (l - lapMean);
            }
            sharpness = Math.round((varSum / laplacians.length) * 10) / 10;
        }
        if (sharpness < 35 && laplacians.length >= 20) {
            return {
                embedding: [],
                quality: {
                    isValid: false,
                    faceDetected: true,
                    faceCount: 1,
                    qualityScore: 35,
                    brightness: avgBrightness,
                    sharpness,
                    feedback: 'Image is blurry. Please hold steady in front of camera.',
                    box: { x: primaryFace.x, y: primaryFace.y, w: primaryFace.w, h: primaryFace.h },
                },
                confidence: primaryFace.score,
            };
        }
        // Face alignment via 5-point Umeyama similarity transform
        const tAlign0 = Date.now();
        let alignedTensorData;
        try {
            const transform = this.estimateSimilarityTransform(primaryFace.landmarks);
            alignedTensorData = this.warpAffine112(decoded, transform);
            stageTimings.align = Date.now() - tAlign0;
        }
        catch (err) {
            stageTimings.align = Date.now() - tAlign0;
            err.stage = 'align';
            err.stageTimings = stageTimings;
            if (process.env.FACE_DEBUG === 'true') {
                logger.error(`[FACE_DEBUG] Stage 'align' failed after ${stageTimings.align}ms: ${err?.message}`, {
                    stage: 'align',
                    timings: stageTimings,
                });
            }
            throw err;
        }
        // Deep Face Recognition via SFace ONNX
        const tSFace0 = Date.now();
        let normalized;
        try {
            const { sface } = await this.getSessions();
            const sfaceTensor = new ort.Tensor('float32', alignedTensorData, [1, 3, 112, 112]);
            const sfaceOutput = await sface.run({ data: sfaceTensor });
            const rawOutput = Array.from(sfaceOutput.fc1.data);
            // L2 Normalization (Step 5)
            let norm = 0;
            for (const v of rawOutput)
                norm += v * v;
            norm = Math.sqrt(norm) || 1;
            normalized = rawOutput.map((v) => v / norm);
            // Validate embedding health (Step 4)
            for (const val of normalized) {
                if (Number.isNaN(val) || !Number.isFinite(val)) {
                    throw new Error('Corrupted embedding generated: contains NaN or Infinity');
                }
            }
            stageTimings.embed = Date.now() - tSFace0;
            this.logEmbeddingDiagnostics('Extract', normalized, norm);
        }
        catch (err) {
            stageTimings.embed = Date.now() - tSFace0;
            err.stage = 'embed';
            err.stageTimings = stageTimings;
            if (process.env.FACE_DEBUG === 'true') {
                logger.error(`[FACE_DEBUG] Stage 'embed' failed after ${stageTimings.embed}ms: ${err?.message}`, {
                    stage: 'embed',
                    timings: stageTimings,
                });
            }
            throw err;
        }
        const timing = {
            imageDecode: stageTimings.decode,
            yuNet: stageTimings.detect,
            alignment: stageTimings.align,
            sFace: stageTimings.embed,
            total: Date.now() - t0,
        };
        if (process.env.FACE_DEBUG === 'true') {
            logger.info(`[FACE_DEBUG] [extractFace] All stages succeeded. Timings:`, {
                decode: `${timing.imageDecode}ms`,
                detect: `${timing.yuNet}ms`,
                align: `${timing.alignment}ms`,
                embed: `${timing.sFace}ms`,
                total: `${timing.total}ms`,
            });
        }
        return {
            embedding: normalized,
            quality: {
                isValid: true,
                faceDetected: true,
                faceCount: 1,
                qualityScore: Math.round(primaryFace.score * 100),
                brightness: avgBrightness,
                sharpness,
                feedback: 'Face clearly visible',
                box: { x: primaryFace.x, y: primaryFace.y, w: primaryFace.w, h: primaryFace.h },
            },
            confidence: primaryFace.score,
            timing,
        };
    }
    /**
     * Extract a normalized 128-dimensional biometric feature descriptor
     */
    static async extractDescriptor(imageInput) {
        const res = await this.extractFace(imageInput);
        if (!res.quality.isValid || res.embedding.length !== 128) {
            throw new Error(res.quality.feedback || 'Unable to extract valid face descriptor');
        }
        return res.embedding;
    }
    /**
     * Compute Cosine Similarity between two L2-normalized vectors:
     * sim = dot(A, B)
     * Mathematical range: -1.0 to 1.0 (Identical face: ~1.0, Same person different captures: 0.65-0.95, Different: < 0.25)
     */
    static computeSimilarity(v1, v2) {
        if (!v1 || !v2 || v1.length !== v2.length || v1.length === 0)
            return 0;
        let dot = 0;
        for (let i = 0; i < v1.length; i++) {
            dot += v1[i] * v2[i];
        }
        return dot;
    }
    /**
     * Validate a single face photo sample for guided enrollment.
     * Checks decoding, single face, minimum size, lighting, and SFace embedding extractability.
     * Does NOT query the database or perform company-wide matching.
     */
    static async validateSample(image) {
        try {
            const res = await this.extractFace(image);
            const faceCount = res.quality.faceCount;
            if (!res.quality.faceDetected || faceCount === 0) {
                return {
                    valid: false,
                    reason: 'NO_FACE',
                    message: 'No face detected. Please look directly at the camera.',
                    faceCount: 0,
                    quality: res.quality,
                };
            }
            if (faceCount > 1) {
                return {
                    valid: false,
                    reason: 'MULTIPLE_FACES',
                    message: 'Only one person should be visible',
                    faceCount,
                    quality: res.quality,
                };
            }
            const box = res.quality.box;
            if (box && (box.w < 45 || box.h < 45)) {
                return {
                    valid: false,
                    reason: 'FACE_TOO_SMALL',
                    message: 'Face too small. Please move closer to the camera.',
                    faceCount: 1,
                    quality: res.quality,
                };
            }
            if (res.quality.brightness < 30) {
                return {
                    valid: false,
                    reason: 'IMAGE_TOO_DARK',
                    message: 'Lighting is too dark. Please improve lighting.',
                    faceCount: 1,
                    quality: res.quality,
                };
            }
            if (res.quality.brightness > 240) {
                return {
                    valid: false,
                    reason: 'IMAGE_TOO_BRIGHT',
                    message: 'Lighting is too bright. Avoid strong direct glare.',
                    faceCount: 1,
                    quality: res.quality,
                };
            }
            if (!res.quality.isValid || res.embedding.length !== 128) {
                return {
                    valid: false,
                    reason: 'POOR_QUALITY',
                    message: res.quality.feedback || 'Face quality insufficient for recognition.',
                    faceCount: 1,
                    quality: res.quality,
                };
            }
            return {
                valid: true,
                message: 'Face sample is valid',
                faceCount: 1,
                quality: res.quality,
            };
        }
        catch (err) {
            return {
                valid: false,
                reason: 'DECODE_ERROR',
                message: err.message || 'Unable to decode image sample',
                faceCount: 0,
            };
        }
    }
    /**
     * Enroll or update face biometrics for an existing employee.
     * Supports multiple sample captures (Step 14) and guided multi-angle enrollment with strict timeout guard.
     */
    static async enrollFace(params) {
        if (params.signal?.aborted) {
            throw new Error('ENROLLMENT_CANCELLED');
        }
        return this.withTimeout(this.doEnrollFace(params), 30000, 'Face biometric enrollment exceeded server timeout limit (30s)');
    }
    static async doEnrollFace(params) {
        if (params.signal?.aborted) {
            throw new Error('ENROLLMENT_CANCELLED');
        }
        const requestReceived = Date.now();
        const timing = {
            imageDecode: 0,
            yuNet: 0,
            alignment: 0,
            sFace: 0,
            database: 0,
        };
        const { employeeId, additionalImages, angles, enrolledBy } = params;
        const actualFaceImage = angles?.front || params.faceImage || params.primaryImage;
        if (!actualFaceImage && (!angles || Object.keys(angles).length === 0)) {
            throw new Error('No face image provided for enrollment');
        }
        const employee = await prisma.employee.findFirst({
            where: params.companyId ? { id: employeeId, companyId: params.companyId } : { id: employeeId },
            include: {
                user: { select: { name: true, email: true, avatar: true, status: true } },
                company: { select: { id: true, status: true } },
            },
        });
        if (!employee) {
            throw new Error('EMPLOYEE_NOT_FOUND');
        }
        const companyId = employee.companyId;
        if (employee.status !== 'active' ||
            employee.company?.status !== 'active' ||
            employee.user?.status !== 'active') {
            throw new Error('EMPLOYEE_INACTIVE');
        }
        const descriptors = [];
        const sampleResults = {};
        const recordedAngles = [];
        // If guided multi-angle payload is provided:
        if (angles && (angles.front || angles.left || angles.right || angles.variation)) {
            const angleKeys = ['front', 'left', 'right', 'variation'];
            let hasValidationError = false;
            let firstFailedAngle = '';
            let firstFailedMessage = '';
            for (const angle of angleKeys) {
                const img = angles[angle];
                if (!img)
                    continue;
                try {
                    const res = await this.extractFace(img);
                    if (res.timing) {
                        timing.imageDecode += res.timing.imageDecode;
                        timing.yuNet += res.timing.yuNet;
                        timing.alignment += res.timing.alignment;
                        timing.sFace += res.timing.sFace;
                    }
                    if (!res.quality.isValid || res.embedding.length !== 128) {
                        let reason = 'POOR_QUALITY';
                        let message = res.quality.feedback || 'Face quality insufficient';
                        if (!res.quality.faceDetected || res.quality.faceCount === 0) {
                            reason = 'NO_FACE';
                            message = 'No face detected. Please look directly at the camera.';
                        }
                        else if (res.quality.faceCount > 1) {
                            reason = 'MULTIPLE_FACES';
                            message = 'Only one person should be visible';
                        }
                        else if (res.quality.box && (res.quality.box.w < 45 || res.quality.box.h < 45)) {
                            reason = 'FACE_TOO_SMALL';
                            message = 'Face too small. Please move closer to the camera.';
                        }
                        else if (res.quality.brightness < 30) {
                            reason = 'IMAGE_TOO_DARK';
                            message = 'Lighting is too dark. Please improve lighting.';
                        }
                        else if (res.quality.brightness > 240) {
                            reason = 'IMAGE_TOO_BRIGHT';
                            message = 'Lighting is too bright. Avoid strong direct glare.';
                        }
                        sampleResults[angle] = { success: false, reason, message };
                        if (!hasValidationError) {
                            hasValidationError = true;
                            firstFailedAngle = angle;
                            firstFailedMessage = message;
                        }
                    }
                    else {
                        sampleResults[angle] = { success: true };
                        descriptors.push(res.embedding);
                        recordedAngles.push(angle);
                    }
                }
                catch (err) {
                    sampleResults[angle] = {
                        success: false,
                        reason: 'DECODE_ERROR',
                        message: err.message || 'Image decode failed',
                    };
                    if (!hasValidationError) {
                        hasValidationError = true;
                        firstFailedAngle = angle;
                        firstFailedMessage = err.message || 'Image decode failed';
                    }
                }
            }
            if (hasValidationError) {
                const valError = new Error(`Validation failed for ${firstFailedAngle} angle: ${firstFailedMessage}`);
                valError.code = 'SAMPLE_VALIDATION_FAILED';
                valError.samples = sampleResults;
                throw valError;
            }
        }
        else {
            // Legacy / primary sample flow
            const primaryFaceRes = await this.extractFace(actualFaceImage);
            if (!primaryFaceRes.quality.isValid || primaryFaceRes.embedding.length !== 128) {
                throw new Error(primaryFaceRes.quality.feedback || 'Unable to extract valid face descriptor from primary image');
            }
            descriptors.push(primaryFaceRes.embedding);
            recordedAngles.push('front');
            sampleResults.front = { success: true };
            if (primaryFaceRes.timing) {
                timing.imageDecode += primaryFaceRes.timing.imageDecode;
                timing.yuNet += primaryFaceRes.timing.yuNet;
                timing.alignment += primaryFaceRes.timing.alignment;
                timing.sFace += primaryFaceRes.timing.sFace;
            }
            // Multi-angle / additional samples if provided (up to 4 additional samples)
            if (Array.isArray(additionalImages) && additionalImages.length > 0) {
                let idx = 1;
                for (const img of additionalImages.slice(0, 4)) {
                    try {
                        const res = await this.extractFace(img);
                        if (res.quality.isValid && res.embedding.length === 128) {
                            descriptors.push(res.embedding);
                            recordedAngles.push(`angle_${idx}`);
                            sampleResults[`angle_${idx}`] = { success: true };
                            if (res.timing) {
                                timing.imageDecode += res.timing.imageDecode;
                                timing.yuNet += res.timing.yuNet;
                                timing.alignment += res.timing.alignment;
                                timing.sFace += res.timing.sFace;
                            }
                        }
                    }
                    catch (_) {
                        // If an extra angle has poor quality in legacy mode, omit that sample without breaking enrollment
                    }
                    idx++;
                }
            }
        }
        // Strict Anti-Lookalike & Duplicate Guard: Compare against all other enrolled employees in organization
        const existingEnrollments = await prisma.faceEnrollment.findMany({
            where: {
                companyId,
                employeeId: { not: employeeId },
                employee: { companyId, status: 'active' },
            },
            include: {
                employee: {
                    include: { user: { select: { name: true } } },
                },
            },
        });
        for (const newDesc of descriptors) {
            for (const other of existingEnrollments) {
                const storedDescs = this.parseStoredDescriptors(other.faceDescriptor);
                for (const storedDesc of storedDescs) {
                    if (storedDesc.length === 128) {
                        const sim = this.computeSimilarity(newDesc, storedDesc);
                        if (sim >= SFACE_DUPLICATE_THRESHOLD) {
                            const err = new Error(`Duplicate or lookalike face detected: Matches existing enrolled employee ${other.employee.user.name} (${other.employee.employeeCode}) with similarity ${(sim * 100).toFixed(1)}%. Enrollment blocked to prevent cross-matching.`);
                            err.code = 'DUPLICATE_FACE_DETECTED';
                            err.status = 409;
                            err.statusCode = 409;
                            err.conflictingEmployee = {
                                id: other.employee.id,
                                code: other.employee.employeeCode,
                                name: other.employee.user.name,
                                similarity: Math.round(sim * 10000) / 10000,
                            };
                            throw err;
                        }
                    }
                }
            }
        }
        const qualityScore = Math.min(99, Math.max(50, 75 + descriptors.length * 4));
        const descriptorJson = JSON.stringify({
            descriptors,
            count: descriptors.length,
            qualityScore,
            angles: recordedAngles,
            model: 'sface_onnx_v1',
            updatedAt: new Date().toISOString(),
        });
        let photoUrl = null;
        if (Buffer.isBuffer(actualFaceImage)) {
            photoUrl = `data:image/jpeg;base64,${actualFaceImage.toString('base64')}`;
        }
        else if (typeof actualFaceImage === 'string' && actualFaceImage.length > 0) {
            photoUrl = actualFaceImage.startsWith('data:')
                ? actualFaceImage
                : `data:image/jpeg;base64,${actualFaceImage}`;
        }
        const dbStart = Date.now();
        const enrollment = await prisma.faceEnrollment.upsert({
            where: { employeeId },
            create: {
                companyId,
                employeeId,
                faceDescriptor: descriptorJson,
                facePhotoUrl: photoUrl,
                confidenceThreshold: SFACE_COSINE_THRESHOLD,
                enrolledBy: enrolledBy || 'Admin Kiosk',
            },
            update: {
                companyId,
                faceDescriptor: descriptorJson,
                facePhotoUrl: photoUrl,
                confidenceThreshold: SFACE_COSINE_THRESHOLD,
                enrolledBy: enrolledBy || 'Admin Kiosk',
                updatedAt: new Date(),
            },
        });
        // Only sync captured face photo endpoint to employee avatar if the user DOES NOT have a manual uploaded photo
        if (photoUrl) {
            try {
                const targetUser = await prisma.user.findFirst({
                    where: { employee: { id: employeeId } },
                    select: { id: true, avatar: true },
                });
                if (targetUser && !isManualPhoto(targetUser.avatar)) {
                    await prisma.user.update({
                        where: { id: targetUser.id },
                        data: { avatar: `/api/v1/employees/${employeeId}/photo?source=face` },
                    });
                }
            }
            catch (err) {
                console.warn(`[FaceRecognitionService] Notice: could not sync user avatar: ${err.message}`);
            }
        }
        timing.database = Date.now() - dbStart;
        const totalProcessingTime = Date.now() - requestReceived;
        if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_BIOMETRICS === 'true') {
            console.log(`[Performance] Enrollment employee=${employee.employeeCode || employeeId}\n` +
                `  samples: ${descriptors.length}\n` +
                `  image decode: ${timing.imageDecode}ms\n` +
                `  YuNet: ${timing.yuNet}ms\n` +
                `  alignment: ${timing.alignment}ms\n` +
                `  SFace: ${timing.sFace}ms\n` +
                `  database: ${timing.database}ms\n` +
                `  total: ${totalProcessingTime}ms`);
        }
        // Notify connected clients via Socket
        SocketService.emitFaceEnrollmentUpdated(companyId, {
            employeeId,
            employeeName: employee.user.name,
            enrolledAt: enrollment.enrolledAt,
        });
        return {
            success: true,
            enrollmentId: enrollment.id,
            employeeId: employee.id,
            employeeName: employee.user.name,
            employeeCode: employee.employeeCode,
            samplesProcessed: descriptors.length,
            samples: sampleResults,
            processingTimeMs: totalProcessingTime,
            modelVersion: 'yunet_2023mar+sface_2021dec',
        };
    }
    /**
     * Identify a face without marking attendance (used in Admin Enrollment to verify if face already exists)
     */
    static async matchFace(companyId, faceImage) {
        const startTime = Date.now();
        let faceRes;
        try {
            faceRes = await this.extractFace(faceImage);
        }
        catch (err) {
            if (process.env.FACE_DEBUG === 'true') {
                logger.error(`[FACE_DEBUG] [matchFace] Extraction failed at stage '${err.stage || 'unknown'}': ${err.message}`, { stage: err.stage, timings: err.stageTimings, error: err.message });
            }
            return {
                matched: false,
                confidence: 0,
                rawSimilarity: 0,
                message: 'Could not process face image. Please keep still and look directly at the camera.',
                quality: {
                    isValid: false,
                    faceDetected: false,
                    faceCount: 0,
                    qualityScore: 0,
                    brightness: 0,
                    feedback: 'Please look directly at the camera in good lighting.',
                },
                diagnostics: {
                    modelVersion: 'yunet_2023mar+sface_2021dec',
                    detectionConfidence: 0,
                    faceWidth: 0,
                    faceHeight: 0,
                    brightness: 0,
                    sharpness: 0,
                    similarityScore: 0,
                    configuredThreshold: SFACE_COSINE_THRESHOLD,
                    matched: false,
                    processingTimeMs: Date.now() - startTime,
                },
            };
        }
        if (!faceRes.quality.isValid || faceRes.embedding.length !== 128) {
            if (process.env.FACE_DEBUG === 'true') {
                logger.info(`[FACE_DEBUG] [matchFace] Face quality invalid (${faceRes.quality.feedback || 'Quality insufficient'}). Aborting compare stage.`);
            }
            return {
                matched: false,
                confidence: 0,
                rawSimilarity: 0,
                message: faceRes.quality.feedback || 'Face quality insufficient for recognition',
                quality: faceRes.quality,
                diagnostics: {
                    modelVersion: 'yunet_2023mar+sface_2021dec',
                    detectionConfidence: Math.round(faceRes.confidence * 1000) / 1000,
                    faceWidth: Math.round(faceRes.quality.box?.w ?? 0),
                    faceHeight: Math.round(faceRes.quality.box?.h ?? 0),
                    brightness: faceRes.quality.brightness,
                    sharpness: faceRes.quality.sharpness,
                    similarityScore: 0,
                    configuredThreshold: SFACE_COSINE_THRESHOLD,
                    matched: false,
                    processingTimeMs: Date.now() - startTime,
                },
            };
        }
        const candidateDescriptor = faceRes.embedding;
        const tCompare0 = Date.now();
        let enrolledList;
        const employeeScores = [];
        try {
            enrolledList = await prisma.faceEnrollment.findMany({
                where: {
                    companyId,
                    employee: {
                        companyId,
                        status: 'active',
                    },
                },
                orderBy: { employeeId: 'asc' },
                include: {
                    employee: {
                        include: {
                            user: { select: { name: true, email: true, avatar: true } },
                        },
                    },
                },
            });
            if (enrolledList.length === 0) {
                if (process.env.FACE_DEBUG === 'true') {
                    logger.info(`[FACE_DEBUG] [compare] No enrolled faces in organization to compare. Threshold: ${SFACE_COSINE_THRESHOLD}`);
                }
                return {
                    matched: false,
                    confidence: 0,
                    rawSimilarity: 0,
                    message: 'No enrolled faces found in organization',
                    quality: faceRes.quality,
                    diagnostics: {
                        modelVersion: 'yunet_2023mar+sface_2021dec',
                        detectionConfidence: Math.round(faceRes.confidence * 1000) / 1000,
                        faceWidth: Math.round(faceRes.quality.box?.w ?? 0),
                        faceHeight: Math.round(faceRes.quality.box?.h ?? 0),
                        brightness: faceRes.quality.brightness,
                        sharpness: faceRes.quality.sharpness,
                        similarityScore: 0,
                        configuredThreshold: SFACE_COSINE_THRESHOLD,
                        matched: false,
                        processingTimeMs: Date.now() - startTime,
                    },
                };
            }
            for (const item of enrolledList) {
                const storedDescriptors = this.parseStoredDescriptors(item.faceDescriptor);
                let maxSimForEmployee = -1;
                for (const desc of storedDescriptors) {
                    if (desc.length === 128) {
                        const sim = this.computeSimilarity(candidateDescriptor, desc);
                        if (sim > maxSimForEmployee) {
                            maxSimForEmployee = sim;
                        }
                    }
                }
                if (maxSimForEmployee > -1) {
                    const empThreshold = SFACE_COSINE_THRESHOLD;
                    employeeScores.push({
                        employeeId: item.employee.id,
                        employeeCode: item.employee.employeeCode,
                        name: item.employee.user.name,
                        score: Math.round(maxSimForEmployee * 10000) / 10000,
                        threshold: empThreshold,
                        item,
                    });
                }
            }
            employeeScores.sort((a, b) => b.score - a.score);
            const compareDuration = Date.now() - tCompare0;
            if (process.env.FACE_DEBUG === 'true') {
                const top3Formatted = employeeScores.slice(0, 3).length > 0
                    ? employeeScores.slice(0, 3).map((e, idx) => `#${idx + 1} ${e.name || e.employeeCode || e.employeeId}: Score ${e.score} (Req: ${e.threshold})`).join(', ')
                    : 'None';
                logger.info(`[FACE_DEBUG] [compare] Top candidates: [${top3Formatted}], Global threshold: ${SFACE_COSINE_THRESHOLD}, Stage timing: ${compareDuration}ms`);
            }
        }
        catch (err) {
            const compareDuration = Date.now() - tCompare0;
            err.stage = 'compare';
            err.stageTimings = {
                ...(faceRes.timing || {}),
                compare: compareDuration,
            };
            if (process.env.FACE_DEBUG === 'true') {
                logger.error(`[FACE_DEBUG] Stage 'compare' failed after ${compareDuration}ms: ${err?.message}`, {
                    stage: 'compare',
                    timings: err.stageTimings,
                });
            }
            throw err;
        }
        const topCandidate = employeeScores.length > 0 ? employeeScores[0] : null;
        const secondCandidate = employeeScores.length > 1 ? employeeScores[1] : null;
        const requiredThreshold = topCandidate ? topCandidate.threshold : SFACE_COSINE_THRESHOLD;
        const highestSimilarity = topCandidate ? topCandidate.score : 0;
        const secondBestSimilarity = secondCandidate ? secondCandidate.score : 0;
        const marginGap = secondCandidate
            ? Math.round((highestSimilarity - secondBestSimilarity) * 10000) / 10000
            : 1.0;
        // Strict Anti-False-Match rule 1: Top candidate must strictly meet or exceed the required threshold
        const meetsThreshold = Boolean(topCandidate && topCandidate.score >= requiredThreshold);
        // Strict Anti-False-Match rule 2: Ambiguity margin rule (best match must beat second-best by SFACE_MATCH_MARGIN)
        const isAmbiguous = Boolean(topCandidate &&
            secondCandidate &&
            meetsThreshold &&
            marginGap < SFACE_MATCH_MARGIN);
        const isMatch = Boolean(topCandidate && meetsThreshold && !isAmbiguous);
        const bestMatch = (isMatch && topCandidate) ? topCandidate.item : null;
        const diagnostics = {
            modelVersion: 'yunet_2023mar+sface_2021dec',
            detectionConfidence: Math.round(faceRes.confidence * 1000) / 1000,
            faceWidth: Math.round(faceRes.quality.box?.w ?? 0),
            faceHeight: Math.round(faceRes.quality.box?.h ?? 0),
            brightness: faceRes.quality.brightness,
            sharpness: faceRes.quality.sharpness,
            similarityScore: Math.round(highestSimilarity * 10000) / 10000,
            configuredThreshold: requiredThreshold,
            matched: isMatch,
            isAmbiguous,
            marginGap,
            secondBestScore: secondCandidate ? secondCandidate.score : undefined,
            secondBestEmployee: secondCandidate ? `${secondCandidate.name} (${secondCandidate.employeeCode})` : undefined,
            processingTimeMs: Date.now() - startTime,
        };
        if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_BIOMETRICS === 'true') {
            console.log(`[FaceDiagnostics] Match - Conf: ${(diagnostics.detectionConfidence * 100).toFixed(1)}%, Box: ${diagnostics.faceWidth}x${diagnostics.faceHeight}px, Luma: ${diagnostics.brightness}, Sharpness: ${diagnostics.sharpness ?? 'N/A'}, Sim: ${diagnostics.similarityScore.toFixed(4)}, Second: ${secondBestSimilarity.toFixed(4)}, Margin: ${marginGap.toFixed(4)}, Threshold: ${diagnostics.configuredThreshold}, Matched: ${diagnostics.matched ? 'YES' : 'NO'}, Ambiguous: ${isAmbiguous ? 'YES' : 'NO'}, Time: ${diagnostics.processingTimeMs}ms`);
        }
        // Map raw cosine similarity [requiredThreshold, 1.0] to intuitive display percentage [50%, 99%]
        let displayConfidence = 0;
        if (highestSimilarity >= requiredThreshold) {
            const normalizedRatio = (highestSimilarity - requiredThreshold) / (1.0 - requiredThreshold);
            displayConfidence = Math.min(0.99, Math.max(0.5, Math.round((0.5 + normalizedRatio * 0.49) * 100) / 100));
        }
        else if (highestSimilarity > 0) {
            displayConfidence = Math.max(0, Math.min(0.48, Math.round((highestSimilarity / requiredThreshold) * 0.48 * 100) / 100));
        }
        // Handle Ambiguous Match Rejection
        if (isAmbiguous && topCandidate && secondCandidate) {
            if (process.env.FACE_DEBUG === 'true') {
                logger.warn(`[FACE_SECURITY] Ambiguous face match rejected! Candidate 1: ${topCandidate.name} (${topCandidate.score}) vs Candidate 2: ${secondCandidate.name} (${secondCandidate.score}), Margin: ${marginGap} < ${SFACE_MATCH_MARGIN}`);
            }
            return {
                matched: false,
                isAmbiguous: true,
                confidence: displayConfidence,
                rawSimilarity: Math.round(highestSimilarity * 10000) / 10000,
                marginGap,
                secondBest: {
                    employeeId: secondCandidate.employeeId,
                    employeeCode: secondCandidate.employeeCode || '',
                    name: secondCandidate.name || '',
                    score: secondCandidate.score,
                },
                message: `Ambiguous face match between ${topCandidate.name} and ${secondCandidate.name}. Please re-try in good lighting or use PIN.`,
                quality: faceRes.quality,
                diagnostics,
            };
        }
        if (isMatch && bestMatch) {
            return {
                matched: true,
                isAmbiguous: false,
                marginGap,
                secondBest: secondCandidate ? {
                    employeeId: secondCandidate.employeeId,
                    employeeCode: secondCandidate.employeeCode || '',
                    name: secondCandidate.name || '',
                    score: secondCandidate.score,
                } : undefined,
                employee: {
                    id: bestMatch.employee.id,
                    employeeId: bestMatch.employee.employeeCode,
                    employeeCode: bestMatch.employee.employeeCode,
                    name: bestMatch.employee.user.name,
                    department: bestMatch.employee.department,
                    designation: bestMatch.employee.designation,
                    avatar: bestMatch.employee.user.avatar,
                },
                confidence: displayConfidence,
                rawSimilarity: Math.round(highestSimilarity * 10000) / 10000,
                message: `Recognized as ${bestMatch.employee.user.name}`,
                quality: faceRes.quality,
                diagnostics,
            };
        }
        return {
            matched: false,
            isAmbiguous: false,
            confidence: displayConfidence,
            rawSimilarity: Math.round(highestSimilarity * 10000) / 10000,
            message: 'Face not recognized. Please enroll or contact HR.',
            quality: faceRes.quality,
            diagnostics,
        };
    }
    /**
     * Match face and automatically record attendance punch in HRMS with 4-punch automatic workflow
     */
    static async matchAndPunch(params) {
        const { companyId, faceImage, deviceId, deviceName, location } = params;
        const match = await this.matchFace(companyId, faceImage);
        if (!match.matched || !match.employee) {
            if (match.isAmbiguous) {
                try {
                    await prisma.attendancePunchLog.create({
                        data: {
                            companyId,
                            employeeCode: 'AMBIGUOUS',
                            deviceId: deviceId || 'kiosk',
                            sourceRecordId: `ambiguous-${deviceId || 'kiosk'}-${Date.now()}`,
                            punchDateTime: new Date(),
                            direction: 'Unknown',
                            punchType: 'REJECTED_AMBIGUOUS',
                            source: 'face_kiosk',
                            rawPayload: JSON.stringify({
                                reason: match.message,
                                marginGap: match.marginGap,
                                secondBest: match.secondBest,
                                rawSimilarity: match.rawSimilarity,
                                diagnostics: match.diagnostics,
                            }),
                        },
                    });
                }
                catch (_) { }
            }
            return {
                success: false,
                matched: false,
                isAmbiguous: match.isAmbiguous,
                marginGap: match.marginGap,
                secondBest: match.secondBest,
                confidence: match.confidence,
                rawSimilarity: match.rawSimilarity,
                message: match.message || 'Face not recognized. Please enroll or contact HR.',
                diagnostics: match.diagnostics,
            };
        }
        const employeeId = match.employee.id;
        // Strict tenant & status verification for matched employee
        const activeEmp = await prisma.employee.findFirst({
            where: {
                id: employeeId,
                companyId,
                status: 'active',
            },
            include: {
                company: { select: { id: true, status: true } },
                user: { select: { id: true, status: true, avatar: true } },
                shiftRel: true,
                lifecycleEvents: true,
            },
        });
        if (!activeEmp ||
            activeEmp.status !== 'active' ||
            activeEmp.company?.status !== 'active' ||
            activeEmp.user?.status !== 'active') {
            return {
                success: false,
                matched: false,
                confidence: match.confidence,
                rawSimilarity: match.rawSimilarity,
                message: 'Employee record is inactive, exited, or unauthorized for this organization',
                diagnostics: match.diagnostics,
            };
        }
        // Resolve employee shift (shiftRel -> legacy employee.shift -> 09:30 - 18:30 fallback)
        const resolvedShift = resolveEmployeeShift(activeEmp.shiftRel, activeEmp.shift);
        // Current time in IST
        const now = new Date();
        const nowDisplay = getISTTimeString(now);
        const nowISO = now.toISOString();
        // Resolve attendance date boundary in IST (handles night shifts spanning midnight)
        const { normalizedDate } = resolveAttendanceDate(now, resolvedShift);
        if (!isEmployedOn(activeEmp, normalizedDate)) {
            return {
                success: false,
                matched: false,
                confidence: match.confidence,
                rawSimilarity: match.rawSimilarity,
                message: 'Employee has exited the company',
                diagnostics: match.diagnostics,
            };
        }
        const punchLocation = location || deviceName || 'Office Kiosk Terminal';
        const usedDeviceId = deviceId || 'kiosk';
        const rulesConfig = getPunchRulesConfig();
        // Atomic transaction for safe attendance upsert & audit punch log
        const txResult = await prisma.$transaction(async (tx) => {
            // 1. Fetch current attendance record for this employee and date
            const currentAtt = await tx.attendance.findUnique({
                where: {
                    employeeId_date: {
                        employeeId,
                        date: normalizedDate,
                    },
                },
            });
            // 2. Fetch today's punches from AttendancePunchLog inside transaction
            const startOfDay = new Date(normalizedDate.getTime() - 12 * 60 * 60 * 1000);
            const endOfDay = new Date(normalizedDate.getTime() + 36 * 60 * 60 * 1000);
            const existingLogs = await tx.attendancePunchLog.findMany({
                where: {
                    employeeId,
                    punchDateTime: {
                        gte: startOfDay,
                        lte: endOfDay,
                    },
                },
                orderBy: { punchDateTime: 'asc' },
            });
            // Construct recorded punches list combining logs and existing attendance record
            const todayPunches = [];
            for (const log of existingLogs) {
                if (log.punchType) {
                    todayPunches.push({
                        type: log.punchType,
                        time: getISTTimeString(log.punchDateTime),
                        timestamp: log.punchDateTime,
                        punchNumber: log.punchNumber || undefined,
                    });
                }
            }
            // Reconstruct missing punches from currentAtt if punch logs were legacy / missing
            if (todayPunches.length === 0 && currentAtt) {
                if (currentAtt.punchIn) {
                    todayPunches.push({
                        type: 'CHECK_IN',
                        time: currentAtt.punchIn,
                        timestamp: currentAtt.createdAt,
                        punchNumber: 1,
                    });
                }
                if (currentAtt.punchOut) {
                    todayPunches.push({
                        type: 'CHECK_OUT',
                        time: currentAtt.punchOut,
                        timestamp: currentAtt.updatedAt,
                        punchNumber: 2,
                    });
                }
            }
            // Universal Kiosk Toggle: automatically detects if employee is already punched in (from ANY method: mobile, web, kiosk, admin)
            // If already punched in -> punches OUT. If not punched in (or returning from checkout) -> punches IN.
            const decision = evaluateKioskToggleDecision({
                currentAtt,
                existingLogs,
                now,
                shift: resolvedShift,
                config: rulesConfig,
            });
            if (!decision.shouldRecord) {
                return {
                    recorded: false,
                    decision,
                    attendance: currentAtt,
                    todayPunches,
                };
            }
            const punchType = decision.punchType;
            const punchNumber = decision.punchNumber;
            let updatedAtt;
            if (decision.action === 'PUNCH_OUT') {
                const meta = AttendanceService.parseMetadata(currentAtt?.regularizationReason);
                meta.sessions = meta.sessions || [];
                // Close the currently active session
                const activeSession = meta.sessions.length > 0 ? meta.sessions[meta.sessions.length - 1] : null;
                if (activeSession && !activeSession.out) {
                    activeSession.out = nowDisplay;
                }
                else {
                    meta.sessions.push({ in: currentAtt?.punchIn || nowDisplay, out: nowDisplay });
                }
                // Calculate total productive working minutes across all closed sessions
                let totalProductiveMinutes = 0;
                for (const s of meta.sessions) {
                    if (s.in && s.out) {
                        const sIn = parseTimeToMinutesTolerant(s.in);
                        let sOut = parseTimeToMinutesTolerant(s.out);
                        if (sIn !== null && sOut !== null) {
                            if (sOut < sIn)
                                sOut += 1440; // Overnight edge
                            totalProductiveMinutes += Math.max(0, sOut - sIn);
                        }
                    }
                }
                if (totalProductiveMinutes === 0 && currentAtt?.punchIn) {
                    const inM = parseTimeToMinutesTolerant(currentAtt.punchIn) ?? getISTMinutesFromMidnight(now);
                    const outM = parseTimeToMinutesTolerant(nowDisplay) ?? getISTMinutesFromMidnight(now);
                    let elapsedMins = outM - inM;
                    if (elapsedMins < 0)
                        elapsedMins += 1440;
                    totalProductiveMinutes = Math.max(0, elapsedMins - (currentAtt?.lunchMinutes || 0));
                }
                const durationStr = formatWorkingDuration(totalProductiveMinutes);
                // Apply half-day rules: late punch-in, early punch-out, or < half shift hours
                let finalStatus = currentAtt?.status || 'present';
                if (finalStatus !== 'on_leave' && finalStatus !== 'weekly_off' && finalStatus !== 'holiday') {
                    if (isAlwaysPresentEmployee(activeEmp)) {
                        finalStatus = 'present';
                    }
                    else {
                        const approvedPerms = await tx.attendancePermission.findMany({
                            where: { employeeId, date: normalizedDate, status: 'approved' },
                            select: { type: true, durationMinutes: true, status: true },
                        });
                        finalStatus = evaluatePunchStatus({
                            punchIn: currentAtt?.punchIn || nowDisplay,
                            punchOut: nowDisplay,
                            shift: resolvedShift,
                            approvedPermissions: approvedPerms,
                            totalProductiveMinutes,
                        }).status;
                    }
                }
                meta.totalProductiveMinutes = totalProductiveMinutes;
                updatedAtt = await tx.attendance.upsert({
                    where: {
                        employeeId_date: {
                            employeeId,
                            date: normalizedDate,
                        },
                    },
                    create: {
                        companyId,
                        employeeId,
                        date: normalizedDate,
                        punchIn: currentAtt?.punchIn || nowDisplay,
                        punchOut: nowDisplay,
                        workingHours: durationStr,
                        status: finalStatus,
                        location: punchLocation,
                        geofenceValid: true,
                        regularizationReason: AttendanceService.serializeMetadata(meta),
                    },
                    update: {
                        punchOut: nowDisplay,
                        workingHours: durationStr,
                        status: finalStatus,
                        location: punchLocation,
                        regularizationReason: AttendanceService.serializeMetadata(meta),
                        // Clear missed punch-out flag when a real punch-out is recorded
                        missedPunchOut: false,
                        missedPunchOutAt: null,
                    },
                });
            }
            else {
                // action === 'PUNCH_IN'
                if (decision.isResumingShift && currentAtt) {
                    // Resuming duty after earlier punch-out (records break duration)
                    const meta = AttendanceService.parseMetadata(currentAtt.regularizationReason);
                    const prevOut = currentAtt.punchOut;
                    let breakMins = 0;
                    if (prevOut) {
                        const prevOutM = parseTimeToMinutesTolerant(prevOut);
                        const nowM = parseTimeToMinutesTolerant(nowDisplay);
                        if (prevOutM !== null && nowM !== null) {
                            breakMins = nowM - prevOutM;
                            if (breakMins < 0)
                                breakMins += 1440;
                        }
                        if (!meta.breaks)
                            meta.breaks = [];
                        meta.breaks.push({
                            out: prevOut,
                            in: nowDisplay,
                            durationMinutes: breakMins,
                            type: breakMins >= 35 ? 'lunch' : 'tea',
                        });
                    }
                    if (!meta.sessions)
                        meta.sessions = [];
                    meta.sessions.push({ in: nowDisplay });
                    let resumedStatus = currentAtt.status || 'present';
                    if (resumedStatus !== 'on_leave' && resumedStatus !== 'weekly_off' && resumedStatus !== 'holiday') {
                        if (isAlwaysPresentEmployee(activeEmp)) {
                            resumedStatus = 'present';
                        }
                        else {
                            const approvedPerms = await tx.attendancePermission.findMany({
                                where: { employeeId, date: normalizedDate, status: 'approved' },
                                select: { type: true, durationMinutes: true, status: true },
                            });
                            resumedStatus = evaluatePunchStatus({
                                punchIn: currentAtt.punchIn,
                                punchOut: null,
                                shift: resolvedShift,
                                approvedPermissions: approvedPerms,
                            }).status;
                        }
                    }
                    updatedAtt = await tx.attendance.update({
                        where: { id: currentAtt.id },
                        data: {
                            punchOut: null, // Clear punchOut to indicate actively ON-DUTY
                            status: resumedStatus,
                            location: punchLocation,
                            regularizationReason: AttendanceService.serializeMetadata(meta),
                        },
                    });
                }
                else {
                    // First punch of the day
                    let punchStatus = 'present';
                    if (!isAlwaysPresentEmployee(activeEmp)) {
                        const approvedPerms = await tx.attendancePermission.findMany({
                            where: { employeeId, date: normalizedDate, status: 'approved' },
                            select: { type: true, durationMinutes: true, status: true },
                        });
                        punchStatus = evaluatePunchStatus({
                            punchIn: nowDisplay,
                            punchOut: null,
                            shift: resolvedShift,
                            approvedPermissions: approvedPerms,
                        }).status;
                    }
                    const meta = {
                        source: 'face_kiosk',
                        deviceId: usedDeviceId,
                        deviceName: deviceName || 'Office Kiosk',
                        sessions: [{ in: nowDisplay }],
                        breaks: [],
                    };
                    updatedAtt = await tx.attendance.upsert({
                        where: {
                            employeeId_date: {
                                employeeId,
                                date: normalizedDate,
                            },
                        },
                        create: {
                            companyId,
                            employeeId,
                            date: normalizedDate,
                            punchIn: nowDisplay,
                            punchOut: null,
                            lunchOut: null,
                            lunchIn: null,
                            lunchMinutes: null,
                            workingHours: '0 hrs',
                            status: punchStatus,
                            location: punchLocation,
                            geofenceValid: true,
                            regularizationReason: AttendanceService.serializeMetadata(meta),
                        },
                        update: {
                            punchIn: nowDisplay,
                            punchOut: null,
                            status: punchStatus,
                            location: punchLocation,
                            regularizationReason: AttendanceService.serializeMetadata(meta),
                        },
                    });
                }
            }
            // Insert AttendancePunchLog audit trail
            const direction = decision.type === 'in' ? 'In' : 'Out';
            const sourceRecordId = `face-${usedDeviceId}-${employeeId}-${now.getTime()}`;
            const createdPunchLog = await tx.attendancePunchLog.create({
                data: {
                    companyId,
                    employeeId,
                    employeeCode: activeEmp.employeeCode,
                    deviceId: usedDeviceId,
                    sourceRecordId,
                    punchDateTime: now,
                    direction,
                    punchType,
                    punchNumber,
                    source: 'face_kiosk',
                    attendanceId: updatedAtt?.id || null,
                    rawPayload: JSON.stringify({
                        matchScore: match.rawSimilarity,
                        confidence: match.confidence,
                        secondBestEmployeeId: match.secondBest?.employeeId || null,
                        secondBestEmployeeCode: match.secondBest?.employeeCode || null,
                        secondBestName: match.secondBest?.name || null,
                        secondBestScore: match.secondBest?.score || null,
                        marginGap: match.marginGap ?? null,
                        deviceId: usedDeviceId,
                        deviceName: deviceName || 'Office Kiosk',
                        location: punchLocation,
                        diagnostics: match.diagnostics,
                    }),
                },
            });
            // Update FaceEnrollment stats safely (updateMany prevents P2025 if missing)
            await tx.faceEnrollment.updateMany({
                where: { employeeId },
                data: {
                    totalPunches: { increment: 1 },
                    lastPunchAt: now,
                    lastMatchedAt: now,
                },
            }).catch((err) => {
                logger.warn(`[FaceRecognition] Failed to update FaceEnrollment stats for employee ${employeeId}:`, err);
            });
            // Append new punch to today's list
            todayPunches.push({
                type: punchType,
                time: nowDisplay,
                timestamp: now,
                punchNumber,
            });
            return {
                recorded: true,
                decision,
                attendance: updatedAtt,
                todayPunches,
                punchLogId: createdPunchLog.id,
            };
        });
        // Handle non-recorded states (cooldown anti-bounce duplicate scans)
        if (!txResult.recorded) {
            const decision = txResult.decision;
            const formattedTodayPunches = (txResult.todayPunches || []).map((p) => ({
                type: p.type,
                time: p.time,
            }));
            const resolvedPunchType = decision.punchType || (txResult.attendance?.punchOut ? 'CHECK_OUT' : 'CHECK_IN');
            return {
                success: true,
                matched: true,
                employee: {
                    id: match.employee.id,
                    employeeId: activeEmp.employeeCode,
                    employeeCode: activeEmp.employeeCode,
                    name: match.employee.name,
                    department: match.employee.department,
                    designation: match.employee.designation,
                    avatar: activeEmp.user?.avatar || match.employee.avatar || null,
                },
                punchType: resolvedPunchType,
                type: resolvedPunchType === 'CHECK_IN' ? 'in' : 'out',
                punchTime: nowISO,
                punchTimeDisplay: nowDisplay,
                todayPunches: formattedTodayPunches,
                shift: {
                    name: resolvedShift.name,
                    inTime: resolvedShift.inTime,
                    outTime: resolvedShift.outTime,
                },
                late: false,
                earlyLeave: false,
                alreadyCompleted: decision.alreadyCompleted ?? false,
                isCooldown: decision.isCooldown ?? false,
                attendanceId: txResult.attendance?.id,
                confidence: match.confidence,
                rawSimilarity: match.rawSimilarity,
                message: decision.message,
                diagnostics: match.diagnostics,
            };
        }
        // Broadcast real-time Socket event to web dashboard and mobile apps
        if (txResult.attendance) {
            try {
                SocketService.emitPunch(companyId, {
                    ...txResult.attendance,
                    punchType: txResult.decision.punchType,
                    punchNumber: txResult.decision.punchNumber,
                });
                AttendanceService.broadcastStatsUpdate(companyId);
            }
            catch (sockErr) {
                logger.warn('[FaceRecognition] SocketService.emitPunch failed (non-fatal):', sockErr);
            }
        }
        const formattedTodayPunches = txResult.todayPunches.map((p) => ({
            type: p.type,
            time: p.time,
        }));
        return {
            success: true,
            matched: true,
            employee: {
                id: match.employee.id,
                employeeId: activeEmp.employeeCode,
                employeeCode: activeEmp.employeeCode,
                name: match.employee.name,
                department: match.employee.department,
                designation: match.employee.designation,
                avatar: activeEmp.user?.avatar || match.employee.avatar || null,
            },
            punchType: txResult.decision.punchType,
            type: txResult.decision.punchType === 'CHECK_IN' ? 'in' : 'out',
            punchNumber: txResult.decision.punchNumber,
            punchTime: nowISO,
            punchTimeDisplay: nowDisplay,
            todayPunches: formattedTodayPunches,
            shift: {
                name: resolvedShift.name,
                inTime: resolvedShift.inTime,
                outTime: resolvedShift.outTime,
            },
            late: txResult.decision.late ?? false,
            earlyLeave: txResult.decision.earlyLeave ?? false,
            alreadyCompleted: false,
            attendanceId: txResult.attendance?.id,
            punchLogId: txResult.punchLogId,
            confidence: match.confidence,
            rawSimilarity: match.rawSimilarity,
            message: txResult.decision.message,
            diagnostics: match.diagnostics,
        };
    }
    /**
     * Provision a new Employee and immediately link their Face in one single atomic transaction.
     * Enforces server timeout limit (30s) and logs timing profile.
     */
    static async createEmployeeAndEnroll(params) {
        return this.withTimeout(this.doCreateEmployeeAndEnroll(params), 30000, 'Employee creation and face biometric enrollment exceeded server timeout limit (30s)');
    }
    static async doCreateEmployeeAndEnroll(params) {
        const requestReceived = Date.now();
        const timing = {
            imageDecode: 0,
            yuNet: 0,
            alignment: 0,
            sFace: 0,
            database: 0,
        };
        const { companyId, name, email, phone, department, designation, branch, faceImage, additionalImages, angles, enrolledBy } = params;
        const existingUser = await prisma.user.findUnique({
            where: { email: email.toLowerCase().trim() },
        });
        if (existingUser) {
            throw new Error('EMAIL_ALREADY_EXISTS');
        }
        const role = await prisma.role.findFirst({
            where: { name: 'employee' },
        });
        const roleId = role ? role.id : 4;
        const defaultPassword = await bcrypt.hash('Cmk@' + Math.floor(1000 + Math.random() * 9000), 10);
        const empCode = 'EMP-' + Math.floor(1000 + Math.random() * 9000);
        const descriptors = [];
        const sampleResults = {};
        const recordedAngles = [];
        if (angles && (angles.front || angles.left || angles.right || angles.variation)) {
            const angleKeys = ['front', 'left', 'right', 'variation'];
            let hasValidationError = false;
            let firstFailedAngle = '';
            let firstFailedMessage = '';
            for (const angle of angleKeys) {
                const img = angles[angle];
                if (!img)
                    continue;
                try {
                    const res = await this.extractFace(img);
                    if (res.timing) {
                        timing.imageDecode += res.timing.imageDecode;
                        timing.yuNet += res.timing.yuNet;
                        timing.alignment += res.timing.alignment;
                        timing.sFace += res.timing.sFace;
                    }
                    if (!res.quality.isValid || res.embedding.length !== 128) {
                        let reason = 'POOR_QUALITY';
                        let message = res.quality.feedback || 'Face quality insufficient';
                        if (!res.quality.faceDetected || res.quality.faceCount === 0) {
                            reason = 'NO_FACE';
                            message = 'No face detected. Please look directly at the camera.';
                        }
                        else if (res.quality.faceCount > 1) {
                            reason = 'MULTIPLE_FACES';
                            message = 'Only one person should be visible';
                        }
                        else if (res.quality.box && (res.quality.box.w < 45 || res.quality.box.h < 45)) {
                            reason = 'FACE_TOO_SMALL';
                            message = 'Face too small. Please move closer to the camera.';
                        }
                        else if (res.quality.brightness < 30) {
                            reason = 'IMAGE_TOO_DARK';
                            message = 'Lighting is too dark. Please improve lighting.';
                        }
                        else if (res.quality.brightness > 240) {
                            reason = 'IMAGE_TOO_BRIGHT';
                            message = 'Lighting is too bright. Avoid strong direct glare.';
                        }
                        sampleResults[angle] = { success: false, reason, message };
                        if (!hasValidationError) {
                            hasValidationError = true;
                            firstFailedAngle = angle;
                            firstFailedMessage = message;
                        }
                    }
                    else {
                        sampleResults[angle] = { success: true };
                        descriptors.push(res.embedding);
                        recordedAngles.push(angle);
                    }
                }
                catch (err) {
                    sampleResults[angle] = {
                        success: false,
                        reason: 'DECODE_ERROR',
                        message: err.message || 'Image decode failed',
                    };
                    if (!hasValidationError) {
                        hasValidationError = true;
                        firstFailedAngle = angle;
                        firstFailedMessage = err.message || 'Image decode failed';
                    }
                }
            }
            if (hasValidationError) {
                const valError = new Error(`Validation failed for ${firstFailedAngle} angle: ${firstFailedMessage}`);
                valError.code = 'SAMPLE_VALIDATION_FAILED';
                valError.samples = sampleResults;
                throw valError;
            }
        }
        else {
            const actualFaceImage = faceImage;
            if (!actualFaceImage) {
                throw new Error('No face image provided for enrollment');
            }
            const primaryFaceRes = await this.extractFace(actualFaceImage);
            if (!primaryFaceRes.quality.isValid || primaryFaceRes.embedding.length !== 128) {
                throw new Error(primaryFaceRes.quality.feedback || 'Unable to extract valid face descriptor from primary image');
            }
            descriptors.push(primaryFaceRes.embedding);
            recordedAngles.push('front');
            sampleResults.front = { success: true };
            if (primaryFaceRes.timing) {
                timing.imageDecode += primaryFaceRes.timing.imageDecode;
                timing.yuNet += primaryFaceRes.timing.yuNet;
                timing.alignment += primaryFaceRes.timing.alignment;
                timing.sFace += primaryFaceRes.timing.sFace;
            }
            if (Array.isArray(additionalImages) && additionalImages.length > 0) {
                let idx = 1;
                for (const img of additionalImages.slice(0, 4)) {
                    try {
                        const res = await this.extractFace(img);
                        if (res.quality.isValid && res.embedding.length === 128) {
                            descriptors.push(res.embedding);
                            recordedAngles.push(`angle_${idx}`);
                            sampleResults[`angle_${idx}`] = { success: true };
                            if (res.timing) {
                                timing.imageDecode += res.timing.imageDecode;
                                timing.yuNet += res.timing.yuNet;
                                timing.alignment += res.timing.alignment;
                                timing.sFace += res.timing.sFace;
                            }
                        }
                    }
                    catch (_) { }
                    idx++;
                }
            }
        }
        const descriptorJson = JSON.stringify({
            descriptors,
            count: descriptors.length,
            angles: recordedAngles,
            model: 'sface_onnx_v1',
            updatedAt: new Date().toISOString(),
        });
        let photoUrl = null;
        const firstImg = angles?.front || faceImage;
        if (Buffer.isBuffer(firstImg)) {
            photoUrl = `data:image/jpeg;base64,${firstImg.toString('base64')}`;
        }
        else if (typeof firstImg === 'string' && firstImg.length > 0) {
            photoUrl = firstImg.startsWith('data:')
                ? firstImg
                : `data:image/jpeg;base64,${firstImg}`;
        }
        const dbStart = Date.now();
        const result = await prisma.$transaction(async (tx) => {
            const newUser = await tx.user.create({
                data: {
                    companyId,
                    roleId,
                    name: name.trim(),
                    email: email.toLowerCase().trim(),
                    password: defaultPassword,
                    phone: phone || '+91 98765 43210',
                    status: 'active',
                    avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}`,
                },
            });
            const newEmp = await tx.employee.create({
                data: {
                    companyId,
                    userId: newUser.id,
                    employeeCode: empCode,
                    department: department || 'General Operations',
                    designation: designation || 'Associate',
                    branch: branch || 'Bengaluru Tech Park (HQ)',
                    phone: phone || '+91 98765 43210',
                    shift: 'General Shift (09:30 AM - 06:30 PM)',
                    status: 'active',
                    allowMobilePunch: false,
                },
            });
            const enrollment = await tx.faceEnrollment.create({
                data: {
                    companyId,
                    employeeId: newEmp.id,
                    faceDescriptor: descriptorJson,
                    facePhotoUrl: photoUrl,
                    confidenceThreshold: SFACE_COSINE_THRESHOLD,
                    enrolledBy: enrolledBy || 'Admin Kiosk',
                },
            });
            if (photoUrl) {
                await tx.user.update({
                    where: { id: newUser.id },
                    data: { avatar: `/api/v1/employees/${newEmp.id}/photo` },
                });
            }
            return { user: newUser, employee: newEmp, enrollment };
        });
        timing.database = Date.now() - dbStart;
        const totalProcessingTime = Date.now() - requestReceived;
        if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_BIOMETRICS === 'true') {
            console.log(`[Performance] Fast Provision & Enroll employee=${result.employee.employeeCode}\n` +
                `  samples: ${descriptors.length}\n` +
                `  image decode: ${timing.imageDecode}ms\n` +
                `  YuNet: ${timing.yuNet}ms\n` +
                `  alignment: ${timing.alignment}ms\n` +
                `  SFace: ${timing.sFace}ms\n` +
                `  database: ${timing.database}ms\n` +
                `  total: ${totalProcessingTime}ms`);
        }
        SocketService.emitFaceEnrollmentUpdated(companyId, {
            employeeId: result.employee.id,
            employeeName: result.user.name,
            enrolledAt: result.enrollment.enrolledAt,
        });
        return {
            success: true,
            employee: {
                id: result.employee.id,
                employeeId: result.employee.employeeCode,
                employeeCode: result.employee.employeeCode,
                name: result.user.name,
                email: result.user.email,
                department: result.employee.department,
                designation: result.employee.designation,
                avatar: result.user.avatar,
            },
            enrollmentId: result.enrollment.id,
            samplesProcessed: descriptors.length,
            processingTimeMs: totalProcessingTime,
            modelVersion: 'yunet_2023mar+sface_2021dec',
        };
    }
    /**
     * Delete face enrollment for an employee
     */
    static async unenrollFace(companyId, employeeId) {
        const existing = await prisma.faceEnrollment.findFirst({
            where: { employeeId, companyId },
        });
        if (!existing) {
            throw new Error('ENROLLMENT_NOT_FOUND');
        }
        await prisma.faceEnrollment.delete({
            where: { employeeId },
        });
        return { success: true };
    }
    /**
     * List all employees with face enrollment status
     */
    static async listEnrolledEmployees(companyId) {
        const enrollments = await prisma.faceEnrollment.findMany({
            where: {
                companyId,
                employee: {
                    companyId,
                    status: 'active',
                },
            },
            select: {
                id: true,
                confidenceThreshold: true,
                totalPunches: true,
                lastPunchAt: true,
                enrolledAt: true,
                enrolledBy: true,
                employee: {
                    select: {
                        id: true,
                        employeeCode: true,
                        department: true,
                        designation: true,
                        branch: true,
                        user: { select: { name: true, email: true, avatar: true } },
                    },
                },
            },
            orderBy: { updatedAt: 'desc' },
        });
        return enrollments.map((e) => {
            const photoEndpoint = `/api/v1/employees/${e.employee.id}/photo`;
            return {
                enrollmentId: e.id,
                employeeId: e.employee.id,
                employeeCode: e.employee.employeeCode,
                name: e.employee.user.name,
                email: e.employee.user.email,
                department: e.employee.department,
                designation: e.employee.designation,
                branch: e.employee.branch,
                avatar: photoEndpoint,
                profileImage: photoEndpoint,
                facePhotoUrl: photoEndpoint,
                confidenceThreshold: e.confidenceThreshold,
                totalPunches: e.totalPunches,
                lastPunchAt: e.lastPunchAt,
                enrolledAt: e.enrolledAt,
                enrolledBy: e.enrolledBy,
            };
        });
    }
    /**
     * Kiosk Fallback Identification: Employee Code + PIN punch (Step 3 safeguard)
     * Ensures that poor lighting or face recognition failure never forces an employee into a wrong punch.
     */
    static async recordFallbackPunch(params) {
        const { companyId, employeeCode, pin, deviceId, deviceName, location } = params;
        if (!employeeCode || !pin) {
            return {
                success: false,
                matched: false,
                message: 'Employee code and PIN are required for fallback identification',
            };
        }
        const emp = await prisma.employee.findFirst({
            where: {
                companyId,
                status: 'active',
                employeeCode: { equals: employeeCode.trim() },
            },
            include: {
                company: { select: { id: true, status: true } },
                user: { select: { id: true, name: true, email: true, password: true, avatar: true, phone: true, status: true } },
                shiftRel: true,
                lifecycleEvents: true,
            },
        });
        if (!emp || emp.status !== 'active' || emp.user?.status !== 'active') {
            return {
                success: false,
                matched: false,
                message: 'Employee not found or account is inactive',
            };
        }
        // Validate PIN: matches user password, last 4 digits of phone, or standard kiosk employee PIN '1234'
        const cleanPin = pin.trim();
        const phone = emp.phone || emp.user.phone || '';
        const phoneLast4 = phone.replace(/\D/g, '').slice(-4);
        const isPhonePin = phoneLast4.length === 4 && cleanPin === phoneLast4;
        const isDefaultPin = cleanPin === '1234';
        let isPasswordPin = false;
        if (emp.user.password) {
            try {
                isPasswordPin = await bcrypt.compare(cleanPin, emp.user.password);
            }
            catch (_) { }
        }
        if (!isPhonePin && !isDefaultPin && !isPasswordPin) {
            return {
                success: false,
                matched: false,
                message: 'Invalid Employee PIN. Use your 4-digit PIN or last 4 digits of mobile.',
            };
        }
        // Shift & Time Resolution
        const resolvedShift = resolveEmployeeShift(emp.shiftRel, emp.shift);
        const now = new Date();
        const nowDisplay = getISTTimeString(now);
        const { normalizedDate } = resolveAttendanceDate(now, resolvedShift);
        if (!isEmployedOn(emp, normalizedDate)) {
            return {
                success: false,
                matched: false,
                message: 'Employee has exited the company',
            };
        }
        const usedDeviceId = deviceId || 'kiosk_pin';
        const punchLocation = location || deviceName || 'Office Kiosk Terminal (PIN Fallback)';
        const rulesConfig = getPunchRulesConfig();
        const txResult = await prisma.$transaction(async (tx) => {
            const currentAtt = await tx.attendance.findUnique({
                where: {
                    employeeId_date: {
                        employeeId: emp.id,
                        date: normalizedDate,
                    },
                },
            });
            const startOfDay = new Date(normalizedDate.getTime() - 12 * 60 * 60 * 1000);
            const endOfDay = new Date(normalizedDate.getTime() + 36 * 60 * 60 * 1000);
            const existingLogs = await tx.attendancePunchLog.findMany({
                where: {
                    employeeId: emp.id,
                    punchDateTime: { gte: startOfDay, lte: endOfDay },
                },
                orderBy: { punchDateTime: 'asc' },
            });
            const todayPunches = existingLogs.map((log) => ({
                type: (log.punchType || 'CHECK_IN'),
                time: getISTTimeString(log.punchDateTime),
                timestamp: log.punchDateTime,
                punchNumber: log.punchNumber || undefined,
            }));
            const decision = evaluateKioskToggleDecision({
                currentAtt,
                existingLogs,
                now,
                shift: resolvedShift,
                config: rulesConfig,
            });
            if (!decision.shouldRecord) {
                return {
                    recorded: false,
                    decision,
                    attendance: currentAtt,
                    todayPunches,
                };
            }
            const punchType = decision.punchType;
            const punchNumber = decision.punchNumber;
            let updatedAtt;
            if (decision.action === 'PUNCH_OUT') {
                const meta = AttendanceService.parseMetadata(currentAtt?.regularizationReason);
                meta.sessions = meta.sessions || [];
                const activeSession = meta.sessions.length > 0 ? meta.sessions[meta.sessions.length - 1] : null;
                if (activeSession && !activeSession.out) {
                    activeSession.out = nowDisplay;
                }
                else {
                    meta.sessions.push({ in: currentAtt?.punchIn || nowDisplay, out: nowDisplay });
                }
                let totalProductiveMinutes = 0;
                for (const s of meta.sessions) {
                    if (s.in && s.out) {
                        const sIn = parseTimeToMinutesTolerant(s.in);
                        let sOut = parseTimeToMinutesTolerant(s.out);
                        if (sIn !== null && sOut !== null) {
                            if (sOut < sIn)
                                sOut += 1440;
                            totalProductiveMinutes += Math.max(0, sOut - sIn);
                        }
                    }
                }
                if (totalProductiveMinutes === 0 && currentAtt?.punchIn) {
                    const inM = parseTimeToMinutesTolerant(currentAtt.punchIn) ?? getISTMinutesFromMidnight(now);
                    const outM = parseTimeToMinutesTolerant(nowDisplay) ?? getISTMinutesFromMidnight(now);
                    let elapsedMins = outM - inM;
                    if (elapsedMins < 0)
                        elapsedMins += 1440;
                    totalProductiveMinutes = Math.max(0, elapsedMins - (currentAtt?.lunchMinutes || 0));
                }
                const durationStr = formatWorkingDuration(totalProductiveMinutes);
                let finalStatus = currentAtt?.status || 'present';
                if (finalStatus !== 'on_leave' &&
                    finalStatus !== 'weekly_off' &&
                    finalStatus !== 'holiday' &&
                    !currentAtt?.isManualOverride) {
                    if (isAlwaysPresentEmployee(emp)) {
                        finalStatus = 'present';
                    }
                    else {
                        const approvedPerms = await tx.attendancePermission.findMany({
                            where: { employeeId: emp.id, date: normalizedDate, status: 'approved' },
                            select: { type: true, durationMinutes: true, status: true },
                        });
                        finalStatus = evaluatePunchStatus({
                            punchIn: currentAtt?.punchIn || nowDisplay,
                            punchOut: nowDisplay,
                            shift: resolvedShift,
                            approvedPermissions: approvedPerms,
                            totalProductiveMinutes,
                        }).status;
                    }
                }
                meta.totalProductiveMinutes = totalProductiveMinutes;
                updatedAtt = await tx.attendance.upsert({
                    where: {
                        employeeId_date: {
                            employeeId: emp.id,
                            date: normalizedDate,
                        },
                    },
                    create: {
                        companyId,
                        employeeId: emp.id,
                        date: normalizedDate,
                        punchIn: currentAtt?.punchIn || nowDisplay,
                        punchOut: nowDisplay,
                        workingHours: durationStr,
                        status: finalStatus,
                        location: punchLocation,
                        geofenceValid: true,
                        regularizationReason: AttendanceService.serializeMetadata(meta),
                    },
                    update: {
                        punchOut: nowDisplay,
                        workingHours: durationStr,
                        status: finalStatus,
                        location: punchLocation,
                        regularizationReason: AttendanceService.serializeMetadata(meta),
                    },
                });
            }
            else {
                // action === 'PUNCH_IN'
                if (decision.isResumingShift && currentAtt) {
                    const meta = AttendanceService.parseMetadata(currentAtt.regularizationReason);
                    const prevOut = currentAtt.punchOut;
                    let breakMins = 0;
                    if (prevOut) {
                        const prevOutM = parseTimeToMinutesTolerant(prevOut);
                        const nowM = parseTimeToMinutesTolerant(nowDisplay);
                        if (prevOutM !== null && nowM !== null) {
                            breakMins = nowM - prevOutM;
                            if (breakMins < 0)
                                breakMins += 1440;
                        }
                        if (!meta.breaks)
                            meta.breaks = [];
                        meta.breaks.push({
                            out: prevOut,
                            in: nowDisplay,
                            durationMinutes: breakMins,
                            type: breakMins >= 35 ? 'lunch' : 'tea',
                        });
                    }
                    if (!meta.sessions)
                        meta.sessions = [];
                    meta.sessions.push({ in: nowDisplay });
                    let resumedStatus = currentAtt.status || 'present';
                    if (resumedStatus !== 'on_leave' &&
                        resumedStatus !== 'weekly_off' &&
                        resumedStatus !== 'holiday' &&
                        !currentAtt.isManualOverride) {
                        if (isAlwaysPresentEmployee(emp)) {
                            resumedStatus = 'present';
                        }
                        else {
                            const approvedPerms = await tx.attendancePermission.findMany({
                                where: { employeeId: emp.id, date: normalizedDate, status: 'approved' },
                                select: { type: true, durationMinutes: true, status: true },
                            });
                            resumedStatus = evaluatePunchStatus({
                                punchIn: currentAtt.punchIn,
                                punchOut: null,
                                shift: resolvedShift,
                                approvedPermissions: approvedPerms,
                            }).status;
                        }
                    }
                    updatedAtt = await tx.attendance.update({
                        where: { id: currentAtt.id },
                        data: {
                            punchOut: null,
                            status: resumedStatus,
                            location: punchLocation,
                            regularizationReason: AttendanceService.serializeMetadata(meta),
                        },
                    });
                }
                else {
                    let initialStatus = 'present';
                    if (!isAlwaysPresentEmployee(emp)) {
                        const approvedPerms = await tx.attendancePermission.findMany({
                            where: { employeeId: emp.id, date: normalizedDate, status: 'approved' },
                            select: { type: true, durationMinutes: true, status: true },
                        });
                        initialStatus = evaluatePunchStatus({
                            punchIn: nowDisplay,
                            punchOut: null,
                            shift: resolvedShift,
                            approvedPermissions: approvedPerms,
                        }).status;
                    }
                    const meta = {
                        source: 'face_kiosk_pin',
                        deviceId: usedDeviceId,
                        deviceName: deviceName || 'Office Kiosk',
                        sessions: [{ in: nowDisplay }],
                        breaks: [],
                    };
                    updatedAtt = await tx.attendance.upsert({
                        where: {
                            employeeId_date: {
                                employeeId: emp.id,
                                date: normalizedDate,
                            },
                        },
                        create: {
                            companyId,
                            employeeId: emp.id,
                            date: normalizedDate,
                            punchIn: nowDisplay,
                            punchOut: null,
                            workingHours: '0 hrs',
                            status: initialStatus,
                            location: punchLocation,
                            geofenceValid: true,
                            regularizationReason: AttendanceService.serializeMetadata(meta),
                        },
                        update: {
                            punchIn: nowDisplay,
                            punchOut: null,
                            status: initialStatus,
                            location: punchLocation,
                            regularizationReason: AttendanceService.serializeMetadata(meta),
                        },
                    });
                }
            }
            const direction = decision.type === 'in' ? 'In' : 'Out';
            const sourceRecordId = `pin-${usedDeviceId}-${emp.id}-${now.getTime()}`;
            await tx.attendancePunchLog.create({
                data: {
                    companyId,
                    employeeId: emp.id,
                    employeeCode: emp.employeeCode,
                    deviceId: usedDeviceId,
                    sourceRecordId,
                    punchDateTime: now,
                    direction,
                    punchType,
                    punchNumber,
                    source: 'face_kiosk_pin',
                    attendanceId: updatedAtt?.id || null,
                    rawPayload: JSON.stringify({
                        verificationMethod: 'pin_fallback',
                        employeeCode: emp.employeeCode,
                        deviceId: usedDeviceId,
                        timestamp: now.toISOString(),
                    }),
                },
            });
            todayPunches.push({
                type: punchType,
                time: nowDisplay,
                timestamp: now,
                punchNumber,
            });
            return {
                recorded: true,
                decision,
                attendance: updatedAtt,
                todayPunches,
            };
        });
        if (!txResult.recorded) {
            return {
                success: false,
                matched: true,
                employee: {
                    id: emp.id,
                    employeeId: emp.employeeCode,
                    employeeCode: emp.employeeCode,
                    name: emp.user.name,
                    department: emp.department,
                    designation: emp.designation,
                    avatar: emp.user.avatar,
                },
                punchType: txResult.decision.punchType,
                type: txResult.decision.punchType === 'CHECK_IN' ? 'in' : 'out',
                message: txResult.decision.message || 'Punch not allowed at this time',
            };
        }
        if (txResult.attendance) {
            SocketService.emitPunch(companyId, {
                ...txResult.attendance,
                employeeId: emp.id,
                employeeName: emp.user.name,
                punchType: txResult.decision.punchType,
                punchNumber: txResult.decision.punchNumber,
                punchTime: nowDisplay,
                source: 'face_kiosk_pin',
            });
            AttendanceService.broadcastStatsUpdate(companyId);
        }
        return {
            success: true,
            matched: true,
            employee: {
                id: emp.id,
                employeeId: emp.employeeCode,
                employeeCode: emp.employeeCode,
                name: emp.user.name,
                department: emp.department,
                designation: emp.designation,
                avatar: emp.user.avatar,
            },
            punchType: txResult.decision.punchType,
            type: txResult.decision.punchType === 'CHECK_IN' ? 'in' : 'out',
            punchNumber: txResult.decision.punchNumber,
            punchTime: now.toISOString(),
            punchTimeDisplay: nowDisplay,
            message: `Verified via PIN as ${emp.user.name}`,
        };
    }
    /**
     * Biometric Data Integrity Auditor (Step 5 safeguard)
     * Scans all stored embeddings to detect duplicate or near-identical vectors without auto-deleting.
     */
    static async auditBiometrics(companyId) {
        const enrollments = await prisma.faceEnrollment.findMany({
            where: { companyId },
            include: {
                employee: {
                    include: {
                        user: { select: { id: true, name: true, email: true } },
                    },
                },
            },
            orderBy: { enrolledAt: 'asc' },
        });
        const parsedData = enrollments.map((e) => ({
            enrollmentId: e.id,
            employeeId: e.employeeId,
            code: e.employee.employeeCode,
            name: e.employee.user.name,
            department: e.employee.department,
            status: e.employee.status,
            enrolledAt: e.enrolledAt,
            totalPunches: e.totalPunches,
            descriptors: this.parseStoredDescriptors(e.faceDescriptor),
            photoUrl: e.facePhotoUrl,
        }));
        const duplicatePairs = [];
        for (let i = 0; i < parsedData.length; i++) {
            for (let j = i + 1; j < parsedData.length; j++) {
                const p1 = parsedData[i];
                const p2 = parsedData[j];
                let maxSim = -1;
                for (const d1 of p1.descriptors) {
                    for (const d2 of p2.descriptors) {
                        if (d1.length === 128 && d2.length === 128) {
                            const sim = this.computeSimilarity(d1, d2);
                            if (sim > maxSim)
                                maxSim = sim;
                        }
                    }
                }
                if (maxSim >= SFACE_DUPLICATE_THRESHOLD) {
                    duplicatePairs.push({
                        emp1: { id: p1.employeeId, code: p1.code, name: p1.name },
                        emp2: { id: p2.employeeId, code: p2.code, name: p2.name },
                        cosineSimilarity: Math.round(maxSim * 10000) / 10000,
                        isExactDuplicate: maxSim >= 0.999,
                        riskLevel: maxSim >= 0.999 ? 'CRITICAL' : maxSim >= 0.70 ? 'HIGH' : 'MODERATE',
                    });
                }
            }
        }
        const employeesWithDuplicates = new Set();
        for (const dp of duplicatePairs) {
            employeesWithDuplicates.add(dp.emp1.id);
            employeesWithDuplicates.add(dp.emp2.id);
        }
        return {
            companyId,
            totalEnrolled: enrollments.length,
            thresholds: {
                matchThreshold: SFACE_COSINE_THRESHOLD,
                marginRequired: SFACE_MATCH_MARGIN,
                duplicateThreshold: SFACE_DUPLICATE_THRESHOLD,
            },
            duplicatePairsCount: duplicatePairs.length,
            duplicatePairs,
            flaggedEmployeesCount: employeesWithDuplicates.size,
            flaggedEmployeeIds: Array.from(employeesWithDuplicates),
            summary: duplicatePairs.length > 0
                ? `ALERT: Found ${duplicatePairs.length} duplicate/lookalike pairs across ${employeesWithDuplicates.size} employees requiring clean re-enrollment.`
                : 'Biometric database clean. All enrolled faces are uniquely distinguished.',
        };
    }
    /**
     * Safe remediation tool: Cleans synthetic/duplicated face embeddings (keeps all employee data intact)
     */
    static async cleanupDuplicateEnrollments(params) {
        const { companyId, employeeIds, resetAllDuplicates } = params;
        let targetIds = [];
        if (Array.isArray(employeeIds) && employeeIds.length > 0) {
            targetIds = employeeIds;
        }
        else if (resetAllDuplicates) {
            const audit = await this.auditBiometrics(companyId);
            targetIds = audit.flaggedEmployeeIds;
        }
        if (targetIds.length === 0) {
            return { count: 0, message: 'No employee biometric records selected for remediation' };
        }
        // Safely delete ONLY from face_enrollments (NEVER deletes Employee, User, or Attendance!)
        const deleted = await prisma.faceEnrollment.deleteMany({
            where: {
                companyId,
                employeeId: { in: targetIds },
            },
        });
        SocketService.emitFaceEnrollmentUpdated(companyId, {
            type: 'CLEANUP_RESET',
            count: deleted.count,
        });
        return {
            success: true,
            cleanedCount: deleted.count,
            affectedEmployeeIds: targetIds,
            message: `Successfully reset ${deleted.count} corrupted/synthetic face biometric records. Employees are ready for clean re-enrollment.`,
        };
    }
    /**
     * Face Punch Review & Audit (Step 4 safeguard)
     */
    static async listPunchReview(companyId, limit = 50) {
        const logs = await prisma.attendancePunchLog.findMany({
            where: { companyId },
            orderBy: { punchDateTime: 'desc' },
            take: Math.min(100, Math.max(10, limit)),
            include: {
                employee: {
                    include: {
                        user: { select: { name: true, avatar: true } },
                    },
                },
            },
        });
        return logs.map((log) => {
            let parsedPayload = null;
            try {
                parsedPayload = log.rawPayload ? JSON.parse(log.rawPayload) : null;
            }
            catch (_) { }
            const score = parsedPayload?.matchScore ?? null;
            const margin = parsedPayload?.marginGap ?? null;
            const secondBest = parsedPayload?.secondBestName || parsedPayload?.secondBestScore ? {
                name: parsedPayload?.secondBestName,
                score: parsedPayload?.secondBestScore,
            } : null;
            const isSuspicious = log.punchType === 'REJECTED_AMBIGUOUS' ||
                (score !== null && score < 0.78) ||
                (margin !== null && margin < 0.10);
            return {
                id: log.id,
                employeeId: log.employeeId,
                employeeCode: log.employeeCode,
                employeeName: log.employee?.user?.name || 'Unknown',
                punchDateTime: log.punchDateTime,
                direction: log.direction,
                punchType: log.punchType,
                source: log.source,
                deviceId: log.deviceId,
                matchScore: score,
                marginGap: margin,
                secondBest,
                isSuspicious,
                attendanceId: log.attendanceId,
            };
        });
    }
    /**
     * Reassign or delete a false attendance punch
     */
    static async reassignPunch(params) {
        const { companyId, punchLogId, targetEmployeeId, reason, deleteOnly, adminName } = params;
        const punchLog = await prisma.attendancePunchLog.findFirst({
            where: { id: punchLogId, companyId },
            include: { employee: { include: { user: true } } },
        });
        if (!punchLog) {
            throw new Error('Punch record not found in organization');
        }
        if (deleteOnly) {
            await prisma.attendancePunchLog.delete({
                where: { id: punchLogId },
            });
            return {
                success: true,
                action: 'DELETED',
                message: `False punch record deleted. Reason: ${reason}`,
            };
        }
        if (!targetEmployeeId) {
            throw new Error('targetEmployeeId is required to reassign punch');
        }
        const targetEmp = await prisma.employee.findFirst({
            where: { id: targetEmployeeId, companyId },
            include: { user: true },
        });
        if (!targetEmp) {
            throw new Error('Target employee not found in organization');
        }
        await prisma.attendancePunchLog.update({
            where: { id: punchLogId },
            data: {
                employeeId: targetEmp.id,
                employeeCode: targetEmp.employeeCode,
            },
        });
        return {
            success: true,
            action: 'REASSIGNED',
            reassignedFrom: punchLog.employee?.user.name || punchLog.employeeCode,
            reassignedTo: targetEmp.user.name,
            message: `Punch reassigned to ${targetEmp.user.name}. Reason: ${reason}`,
        };
    }
}
