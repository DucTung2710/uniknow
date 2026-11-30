# Findings: PDF Answer Boundaries & Gating Architecture

## PDF Structure (All 30 `ex_test` LaTeX PDFs)
1. **Phần I (MCQ)**: Correct option letter (`A`/`B`/`C`/`D`) is wrapped in rounded cream box (`0.97552 0.93373 0.87459 rg`) without a trailing period; distractors have plain `A.`/`B.`/`C.`/`D.`.
2. **Phần II (Đúng/Sai `Phát biểu | Đ | S` table)**: True statements use `0.97552 0.93373 0.87459 rg` around `a`..`d` (no `)`) + circled `X` (`0.97365 0.92863 0.86494 rg` + `[(X)]TJ`) in `Đ`; false rows have plain `a)`..`d)` + plain `X` in `S`. Tables may span page breaks (`toan-10-gkii-2025-2026_1dcaab40.pdf`). THCS PDFs (`toan-7`, `toan-8`) use `"Phát biểu"` in prose, so table detection must match header triad `Phát biểu` + `Đ` + `S` on the same row.
3. **Phần III (Trả lời ngắn)**: `Đáp án:` followed horizontally (`x > rect.x1`) by 4 grid boxes containing answer characters (`-`, `,`, digits).
4. **Inline `Lời giải.` blocks**: Every question has an inline `Lời giải.` (`color=0x7e0f2e`, `x0=279.6`) block immediately below, often spanning page breaks onto shared pages before the next `Câu N.` / `Bài N.` / `PHẦN` header. Footer begins around `y >= 760`.
5. **`BẢNG ĐÁP ÁN` page**: Final page (`len(doc) - 1`) in all 30 PDFs.

## Security & Architecture
- `public/assets/aistudio/*.pdf` are publicly served static assets (also copied to `dist/assets/aistudio/`). Therefore they MUST physically contain question-only content.
- `data/answer-pdfs/` is outside `public/`, gitignored (`data/` in `.gitignore`), and must also be blocked on `/data` in Express/Vite middleware (`403`).
- `/api/*` uses `requireAuth` (`req.sessionPayload`). Storing `pdfUrl` on `ServerExamSession` and serving `GET /api/exam/sessions/:sessionId/answer-pdf` only when `session.submitted === true`, owner matches `req.sessionPayload.sub` (or `SUPER_ADMIN`), and `session.pdfUrl` resolves in `SAMPLE_PDF_CATALOG` ensures true server-side gating.
- `ExamRoom.tsx` Phase 3 fetches the endpoint with `getClientAuthHeaders()` and renders a `blob:` URL (compatible with CSP `frame-src 'self' blob:; object-src 'self' blob:;`). Offline fallback exposes no answer PDF.
