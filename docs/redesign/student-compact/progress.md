# Progress

2026-11-27: Read required skills; inspected dashboard, teacher publisher, classroom/submission schema and context methods. Beginning helper tests and student-only layout changes. Browser verification blocked by existing bot-check report.

2026-11-27: Implemented prominent teacher-work section ahead of self-practice. Added roster membership + published-assignment filtering, real status labels, deadline and subject metadata, details/results disclosure, honest no-class/no-work states, existing join route and worksheet/code submission IDs. Compact quick subject links remain visible; all old self-practice/analytics tools remain under a native details disclosure. Blank submissions blocked. No shared shell/auth/backend/teacher modifications.

Verification: focused tests4/4 passed before final validation-test addition; TypeScript lint passed; production build passed (existing node:vm browser-external warning); git diff --check passed. Last added regression test checks blank/valid worksheet/Python submissions and deadline/empty copy. No installed prettier/eslint; no dependencies added. Browser QA intentionally not attempted because parent reported BOT_CHECK_DETECTED; no bypass.

Known existing limits: auto-exam is not associated with classroom submissions (clearly disclosed); context submission service generates default score9/timing/late flags, so pending-teacher scores are hidden but AUTO_GRADED values remain existing service values. Retake status has no newly invented action. Full-suite known baseline failures not investigated in this scoped change. No commit/deploy.

Final focused regression run:5/5 passed, including blank-input execution guard, worksheet/Python success, due-date fallback and both empty states. Test registered in existing npm test script, preserving all prior entries.
