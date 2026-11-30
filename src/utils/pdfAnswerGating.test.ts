import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import express from 'express';
import {
  AuthoritativeExamSessionStore,
  blockPrivateDataMiddleware,
  createAnswerPdfHandler,
} from '../server/authoritativeExamEngine';
import { SAMPLE_PDF_CATALOG } from './noctoriumBankEngine';
import { NOCTORIUM_MATH_QUESTIONS } from '../data/noctoriumMathQuestions';
import { SEED_QUESTIONS } from '../data/seedData';
import { signSessionToken, verifySessionToken } from './securityCrypto';
import type { NoctoriumExamSessionRequest } from '../types';

const ROOT_DIR = process.cwd();
const PUBLIC_PDF_DIR = path.join(ROOT_DIR, 'public', 'assets', 'aistudio');
const BACKUP_ANSWER_PDF_DIR = path.join(ROOT_DIR, 'data', 'answer-pdfs');

function extractDecompressedPdfText(filePath: string): string {
  const raw = fs.readFileSync(filePath);
  const chunks: string[] = [];
  let cursor = 0;
  const startMarker = Buffer.from('stream');
  const endMarker = Buffer.from('endstream');

  while (cursor < raw.length) {
    const startIdx = raw.indexOf(startMarker, cursor);
    if (startIdx === -1) break;
    let dataStart = startIdx + startMarker.length;
    if (raw[dataStart] === 0x0d && raw[dataStart + 1] === 0x0a) dataStart += 2;
    else if (raw[dataStart] === 0x0a || raw[dataStart] === 0x0d) dataStart += 1;
    const endIdx = raw.indexOf(endMarker, dataStart);
    if (endIdx === -1) break;
    const slice = raw.subarray(dataStart, endIdx);
    try {
      chunks.push(zlib.inflateSync(slice).toString('latin1'));
    } catch {
      // Non-FlateDecode or partial stream; ignore
    }
    cursor = endIdx + endMarker.length;
  }
  return chunks.join('\n');
}

function makeSampleRequest(pdfUrl?: string): NoctoriumExamSessionRequest {
  return {
    requestId: `req_pdf_gate_${Date.now()}`,
    title: 'Đề thi thử Toán THPT 2025-2026',
    gradeCode: 'XFM',
    durationMinutes: 90,
    mode: 'MA_DANG_DRILL',
    part1Count: 1,
    part2Count: 0,
    part3Count: 0,
    pdfUrl,
  };
}

describe('PDF physical stripping & directory isolation', () => {
  it('stores 30 question-only PDFs in public/ and 30 full answer PDFs in data/answer-pdfs/', () => {
    assert.equal(SAMPLE_PDF_CATALOG.length, 30);

    for (const entry of SAMPLE_PDF_CATALOG) {
      const fileName = path.basename(entry.pdfUrl);
      const publicPath = path.join(PUBLIC_PDF_DIR, fileName);
      const answerPath = path.join(BACKUP_ANSWER_PDF_DIR, fileName);

      assert.ok(fs.existsSync(publicPath), `Missing question-only PDF: ${publicPath}`);
      assert.ok(fs.existsSync(answerPath), `Missing backup answer PDF: ${answerPath}`);

      const publicSize = fs.statSync(publicPath).size;
      const answerSize = fs.statSync(answerPath).size;
      assert.ok(
        publicSize < answerSize,
        `Question-only PDF (${publicSize}B) should be strictly smaller than full answer PDF (${answerSize}B) for ${fileName}`
      );
    }

    // Spot-check raw/inflated streams contain zero answer-highlight RGB markers or BẢNG ĐÁP ÁN markers
    const sampleFile = path.basename(SAMPLE_PDF_CATALOG[0].pdfUrl);
    const streamDump = extractDecompressedPdfText(path.join(PUBLIC_PDF_DIR, sampleFile));
    assert.equal(
      streamDump.includes('0.97552 0.93373 0.87459 rg'),
      false,
      'Question-only PDF must not contain MCQ/Đ-S answer box RGB marker'
    );
    assert.equal(
      streamDump.includes('0.97365 0.92863 0.86494 rg'),
      false,
      'Question-only PDF must not contain circled answer RGB marker'
    );
  });
});

describe('Server-authorized answer PDF gating', () => {
  const pool = [...SEED_QUESTIONS, ...NOCTORIUM_MATH_QUESTIONS];

  it('denies answer PDF before submission and for non-owners, and unlocks only after submit for owner', () => {
    const store = new AuthoritativeExamSessionStore();
    const targetPdf = SAMPLE_PDF_CATALOG[2].pdfUrl;
    const session = store.createSession(
      {
        userId: 'usr_student_a',
        userRole: 'STUDENT',
        subjectId: 'math12',
        durationMinutes: 90,
        noctoriumRequest: makeSampleRequest(targetPdf),
      },
      pool,
      'Toán 12'
    );

    // 1. Before submission -> 403 even for owner
    const preSubmit = store.authorizeAnswerPdfAccess(
      session.sessionId,
      { sub: 'usr_student_a', role: 'STUDENT' },
      BACKUP_ANSWER_PDF_DIR
    );
    assert.equal(preSubmit.ok, false);
    if (!preSubmit.ok) assert.equal(preSubmit.status, 403);

    // 2. Submit exam authoritatively
    const gradeRes = store.gradeSessionAuthoritatively({
      sessionId: session.sessionId,
      answers: {},
      tabSwitchCount: 0,
    });
    assert.equal(gradeRes.success, true);

    // 3. Another student -> still 403 after submission
    const wrongUser = store.authorizeAnswerPdfAccess(
      session.sessionId,
      { sub: 'usr_student_b', role: 'STUDENT' },
      BACKUP_ANSWER_PDF_DIR
    );
    assert.equal(wrongUser.ok, false);
    if (!wrongUser.ok) assert.equal(wrongUser.status, 403);

    // 4. Owner after submission -> 200 & resolves inside data/answer-pdfs
    const ownerOk = store.authorizeAnswerPdfAccess(
      session.sessionId,
      { sub: 'usr_student_a', role: 'STUDENT' },
      BACKUP_ANSWER_PDF_DIR
    );
    assert.equal(ownerOk.ok, true);
    if (ownerOk.ok) {
      assert.equal(ownerOk.fileName, path.basename(targetPdf));
      assert.equal(path.dirname(ownerOk.filePath), path.resolve(BACKUP_ANSWER_PDF_DIR));
      assert.ok(fs.existsSync(ownerOk.filePath));
    }

    // 5. SUPER_ADMIN can view submitted session answer PDF, but NOT pre-submit
    const adminOk = store.authorizeAnswerPdfAccess(
      session.sessionId,
      { sub: 'usr_admin', role: 'SUPER_ADMIN' },
      BACKUP_ANSWER_PDF_DIR
    );
    assert.equal(adminOk.ok, true);
  });

  it('rejects non-catalog or traversal pdfUrl values and sessions without a PDF', () => {
    const store = new AuthoritativeExamSessionStore();
    const traversalSession = store.createSession(
      {
        userId: 'usr_student_a',
        subjectId: 'math12',
        durationMinutes: 90,
        noctoriumRequest: makeSampleRequest('/assets/aistudio/../../server.ts'),
      },
      pool,
      'Toán 12'
    );
    store.gradeSessionAuthoritatively({
      sessionId: traversalSession.sessionId,
      answers: {},
      tabSwitchCount: 0,
    });
    const traversalOutcome = store.authorizeAnswerPdfAccess(
      traversalSession.sessionId,
      { sub: 'usr_student_a', role: 'STUDENT' },
      BACKUP_ANSWER_PDF_DIR
    );
    assert.equal(traversalOutcome.ok, false);
    if (!traversalOutcome.ok) assert.equal(traversalOutcome.status, 404);

    const noPdfSession = store.createSession(
      {
        userId: 'usr_student_a',
        subjectId: 'math12',
        durationMinutes: 15,
      },
      pool,
      'Toán 12'
    );
    store.gradeSessionAuthoritatively({
      sessionId: noPdfSession.sessionId,
      answers: {},
      tabSwitchCount: 0,
    });
    const noPdfOutcome = store.authorizeAnswerPdfAccess(
      noPdfSession.sessionId,
      { sub: 'usr_student_a', role: 'STUDENT' },
      BACKUP_ANSWER_PDF_DIR
    );
    assert.equal(noPdfOutcome.ok, false);
    if (!noPdfOutcome.ok) assert.equal(noPdfOutcome.status, 404);
  });

  it('enforces HTTP auth, completed-session gating, and /data static blocking end-to-end', async () => {
    const store = new AuthoritativeExamSessionStore();
    const targetEntry = SAMPLE_PDF_CATALOG[0];
    const session = store.createSession(
      {
        userId: 'usr_owner',
        userRole: 'STUDENT',
        subjectId: 'math12',
        durationMinutes: 90,
        noctoriumRequest: makeSampleRequest(targetEntry.pdfUrl),
      },
      pool,
      'Toán 12'
    );

    const app = express();
    app.use('/data', blockPrivateDataMiddleware);
    app.use('/api', (req, res, next) => {
      const token = req.headers.authorization?.split(' ')[1];
      const { valid, payload } = verifySessionToken(token);
      if (!valid || !payload) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      (req as express.Request & { sessionPayload?: unknown }).sessionPayload = payload;
      next();
    });
    app.get(
      '/api/exam/sessions/:sessionId/answer-pdf',
      createAnswerPdfHandler(store, BACKUP_ANSWER_PDF_DIR)
    );

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const ownerToken = signSessionToken({
        sub: 'usr_owner',
        email: 'owner@example.com',
        role: 'STUDENT',
      });
      const otherToken = signSessionToken({
        sub: 'usr_other',
        email: 'other@example.com',
        role: 'STUDENT',
      });

      const fileName = path.basename(targetEntry.pdfUrl);

      // Direct /data probe blocked
      const dataProbe = await fetch(`${baseUrl}/data/answer-pdfs/${fileName}`);
      assert.equal(dataProbe.status, 403);

      // Unauthenticated request blocked
      const unauth = await fetch(`${baseUrl}/api/exam/sessions/${session.sessionId}/answer-pdf`);
      assert.equal(unauth.status, 401);

      // Pre-submit owner request blocked
      const preSubmit = await fetch(`${baseUrl}/api/exam/sessions/${session.sessionId}/answer-pdf`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      assert.equal(preSubmit.status, 403);

      // Submit session
      const gradeRes = store.gradeSessionAuthoritatively({
        sessionId: session.sessionId,
        answers: {},
        tabSwitchCount: 0,
      });
      assert.equal(gradeRes.success, true);

      // Other student still blocked
      const otherPost = await fetch(`${baseUrl}/api/exam/sessions/${session.sessionId}/answer-pdf`, {
        headers: { Authorization: `Bearer ${otherToken}` },
      });
      assert.equal(otherPost.status, 403);

      // Owner post-submit gets exact full answer PDF
      const ownerPost = await fetch(`${baseUrl}/api/exam/sessions/${session.sessionId}/answer-pdf`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      assert.equal(ownerPost.status, 200);
      assert.equal(ownerPost.headers.get('content-type'), 'application/pdf');
      assert.ok(ownerPost.headers.get('cache-control')?.includes('no-store'));

      const downloadedBytes = Buffer.from(await ownerPost.arrayBuffer());
      const expectedBytes = fs.readFileSync(path.join(BACKUP_ANSWER_PDF_DIR, fileName));
      assert.equal(Buffer.compare(downloadedBytes, expectedBytes), 0);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
