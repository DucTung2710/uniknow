# Task Plan: PDF Answer & Solution Gating

## Goal
Hide all answers, answer highlights, solution blocks (`Lời giải.`), and answer key pages (`BẢNG ĐÁP ÁN`) from preview PDFs in `public/assets/aistudio/*.pdf`, and serve the branding-cleaned full answer/solution PDFs exclusively via a server-authorized endpoint after an exam session is completed and submitted.

## Phases
- [x] Phase 1: Explore codebase, preview/exam/submission flows, and audit all 30 PDFs for answer markers.
- [x] Phase 2: Back up 30 branding-cleaned full PDFs to `data/answer-pdfs/` and generate physically clean question-only PDFs in `public/assets/aistudio/` (with automated + visual verification).
- [x] Phase 3: Write regression tests (TDD) for server-side answer PDF gating, public URL blocking, and PDF physical stripping.
- [x] Phase 4: Implement server authorization (`authoritativeExamEngine.ts`, `server.ts`) and post-submission UI viewer (`ExamRoom.tsx`).
- [x] Phase 5: Run targeted tests, full `npm test`, `npm run lint`, and `npm run build`; verify outputs and report results.
