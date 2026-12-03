import React, { useState, useEffect } from 'react';
import { playMechanicalClick } from '../../utils/soundEffects';
import {
  evaluatePythonCodeSubmission,
  inspectPythonCodeQuality,
} from '../../utils/fairnessEngine';
import { executeCodeInWorker } from '../../utils/pythonWorkerSandbox';
import type {
  PythonTestCase,
  PythonComplexityReport,
  PythonDiagnosticItem,
} from '../../types';

// ============================================================================
// 18. UiverseCodeTerminal — Khung Lập Trình Python 10 Tone Ivory & Warm Paper IDE
// ============================================================================
export interface CodeTerminalProps {
  starterCode: string;
  functionName: string;
  testCases: PythonTestCase[];
  value?: string;
  onChange?: (newCode: string) => void;
}

export const UiverseCodeTerminal: React.FC<CodeTerminalProps> = ({
  starterCode,
  functionName,
  testCases,
  value,
  onChange,
}) => {
  const [code, setCode] = useState(value ?? starterCode);
  const [isRunningWorker, setIsRunningWorker] = useState(false);
  const [runtimeLabel, setRuntimeLabel] = useState('Chưa chạy');
  const [evalOutput, setEvalOutput] = useState<ReturnType<typeof evaluatePythonCodeSubmission> | null>(null);
  const diagnosticReport = inspectPythonCodeQuality(code, testCases);

  useEffect(() => {
    if (value !== undefined) {
      setCode(value);
    }
  }, [value]);

  const handleRunCode = async () => {
    playMechanicalClick();
    onChange?.(code);

    const hasFairnessGuard = diagnosticReport.diagnostics.some(
      (d: PythonDiagnosticItem) => d.severity === 'FAIRNESS_GUARD'
    );
    if (hasFairnessGuard) {
      try {
        const baseRes = evaluatePythonCodeSubmission(code, functionName, testCases);
        setEvalOutput({
          ...baseRes,
          passedCount: 0,
          caseResults: baseRes.caseResults.map((c) => ({
            ...c,
            passed: false,
            actualOutput: 'Bị chặn bởi FAIRNESS_GUARD (Hardcode)',
          })),
        });
      } catch (err) {
        setEvalOutput({
          passedCount: 0,
          totalCount: testCases.length,
          syntaxError: err instanceof Error ? err.message : String(err),
          caseResults: [],
        });
      }
      return;
    }

    setIsRunningWorker(true);
    try {
      setRuntimeLabel('Đang khởi tạo CPython WASM...');
      const caseResults: ReturnType<typeof evaluatePythonCodeSubmission>['caseResults'] = [];
      let passedCount = 0;
      let timeoutErrorMsg: string | undefined;

      for (const tc of testCases) {
        const workerRes = await executeCodeInWorker(
          code,
          functionName,
          tc.input,
          2000,
          { preferPyodide: true }
        );

        setRuntimeLabel(workerRes.runtimeEngine === 'PYODIDE_WASM' ? 'CPython · Pyodide WASM' : 'Worker dự phòng · tập con Python THPT');
        if (!workerRes.success) {
          if (workerRes.isTimeout || workerRes.error?.includes('TimeLimitExceeded')) {
            timeoutErrorMsg = workerRes.error;
            break;
          }
          caseResults.push({
            id: tc.id,
            description: tc.description,
            input: tc.input,
            passed: false,
            actualOutput: workerRes.error || 'RuntimeError',
            expectedOutput: tc.expectedOutput,
            executionMs: workerRes.executionMs,
            isHidden: tc.isHidden,
          });
        } else {
          const actualStr = String(workerRes.output);
          const passed = actualStr.trim() === tc.expectedOutput.trim();
          if (passed) passedCount++;
          caseResults.push({
            id: tc.id,
            description: tc.description,
            input: tc.input,
            passed,
            actualOutput: actualStr,
            expectedOutput: tc.expectedOutput,
            executionMs: workerRes.executionMs,
            isHidden: tc.isHidden,
          });
        }
      }

      if (timeoutErrorMsg) {
        setEvalOutput({
          passedCount: 0,
          totalCount: testCases.length,
          syntaxError: timeoutErrorMsg,
          caseResults: [],
        });
      } else {
        setEvalOutput({
          passedCount,
          totalCount: testCases.length,
          caseResults,
        });
      }
    } finally {
      setIsRunningWorker(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-[#27272A] overflow-hidden shadow-[0_10px_28px_-8px_rgba(120,105,80,0.12)]">
      {/* Terminal Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#EFECE4] dark:bg-[#27272A] border-b border-[#DFD7C8] dark:border-[#3F3F46]">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-[#E11D48]/80" />
          <span className="w-3 h-3 rounded-full bg-[#D97706]/80" />
          <span className="w-3 h-3 rounded-full bg-[#059669]/80" />
          <span className="ml-2 font-mono text-xs text-[#57534E] dark:text-[#A1A1AA] font-medium">
            python3_worker_sandbox.py — def {functionName}() · Timeout 2.0s
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCode(starterCode);
              onChange?.(starterCode);
            }}
            className="px-2.5 py-1 rounded text-xs font-mono text-[#57534E] dark:text-[#D4D4D8] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#E2DBD0]/60 dark:hover:bg-[#3F3F46] transition-colors cursor-pointer"
          >
            Khôi phục mẫu
          </button>
          <button
            type="button"
            disabled={isRunningWorker}
            onClick={handleRunCode}
            className="px-3.5 py-1 rounded-lg text-xs font-mono font-semibold bg-[#F97316] text-white hover:bg-[#C2410C] disabled:opacity-60 transition-colors cursor-pointer shadow-sm"
          >
            {isRunningWorker ? '⏳ Đang chạy Worker...' : '▶ Run & Chấm Test Cases'}
          </button>
        </div>
      </div>

      {/* Code Editor Textarea */}
      <div className="p-4 space-y-3">
        <textarea
          aria-label={`Trình soạn thảo Python cho hàm ${functionName}`}
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            onChange?.(e.target.value);
          }}
          rows={7}
          spellCheck={false}
          className="w-full font-mono text-sm text-[#1C1917] dark:text-[#E4E4E7] bg-[#FAF7F2] dark:bg-[#121214] p-4 rounded-xl border border-[#DFD7C8] dark:border-[#3F3F46] focus:border-[#F97316] focus:bg-[#FFFDF9] dark:focus:bg-[#18181B] outline-none leading-relaxed resize-y shadow-[inset_0_2px_4px_rgba(120,105,80,0.06)] dark:shadow-none"
        />

        {/* v2.0 Live Python Diagnostic & Big-O Complexity Panel */}
        <UiverseDiagnosticPanel report={diagnosticReport} />
      </div>

      {/* Execution Results */}
      {evalOutput && (
        <div className="px-4 pb-4 space-y-2.5">
          {evalOutput.syntaxError ? (
            <div className="p-3 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#E11D48]/30 font-mono text-xs text-[#9F1239] dark:text-[#FDA4AF]">
              {evalOutput.syntaxError}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs font-mono px-1">
                <span className="text-[#57534E] dark:text-[#A1A1AA]">KẾT QUẢ CHẤM SANDBOX PYTHON 3 · {runtimeLabel}</span>
                <span
                  className={
                    evalOutput.passedCount === evalOutput.totalCount
                      ? 'text-[#059669] dark:text-[#34D399] font-bold'
                      : 'text-[#D97706] dark:text-[#FBBF24] font-bold'
                  }
                >
                  PASSED {evalOutput.passedCount}/{evalOutput.totalCount} TEST CASES
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {evalOutput.caseResults.map((tc) => (
                  <div
                    key={tc.id}
                    className={`p-2.5 rounded-lg border font-mono text-xs flex items-center justify-between ${
                      tc.passed
                        ? 'bg-[#ECFDF5] dark:bg-[#059669]/15 border-[#059669]/30 text-[#065F46] dark:text-[#A7F3D0]'
                        : 'bg-[#FFF1F2] dark:bg-[#E11D48]/15 border-[#E11D48]/30 text-[#9F1239] dark:text-[#FDA4AF]'
                    }`}
                  >
                    <div className="truncate pr-2">
                      <div className="font-semibold">{tc.description}</div>
                      <div className="text-[11px] opacity-85">
                        {tc.isHidden
                          ? 'Input/Output ẩn (Chống hardcode print)'
                          : `In: (${tc.input}) → Out: ${tc.actualOutput}`}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-semibold tabular-nums">
                      <div>{tc.passed ? '✓ PASS' : '✕ FAIL'}</div>
                      <div className="text-[10px] opacity-75">{tc.executionMs}ms</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 19. UiverseDiagnosticPanel — Bảng phân tích AST, Linter tiếng Việt & Big-O (v2.0)
// ============================================================================
export const UiverseDiagnosticPanel: React.FC<{ report: PythonComplexityReport }> = ({
  report,
}) => {
  const complexityTone =
    report.estimatedTimeComplexity === 'O(1)'
      ? 'text-[#047857] dark:text-[#34D399] border-[#059669]/40 bg-[#ECFDF5] dark:bg-[#059669]/15'
      : report.estimatedTimeComplexity === 'O(N)'
      ? 'text-[#C2410C] dark:text-[#FB923C] border-[#F97316]/40 bg-[#FFF7ED] dark:bg-[#F97316]/15'
      : 'text-[#B45309] dark:text-[#FBBF24] border-[#D97706]/40 bg-[#FFFBEB] dark:bg-[#D97706]/15';

  const isOptimal = report.estimatedTimeComplexity !== 'O(N^2)' && !report.usesForbiddenEval;

  return (
    <div className="rounded-xl bg-[#F4EFE6] dark:bg-[#27272A]/80 border border-[#E6E0D4] dark:border-[#3F3F46] p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold text-[#57534E] dark:text-[#D4D4D8]">
            🔬 BỘ PHÂN TÍCH AST & ĐỘ PHỨC TẠP PYTHON THPT:
          </span>
          <span
            className={`px-2 py-0.5 rounded border font-mono text-xs font-bold ${complexityTone}`}
          >
            Time: {report.estimatedTimeComplexity}
          </span>
        </div>
        {isOptimal ? (
          <span className="text-xs font-mono font-semibold text-[#059669] dark:text-[#34D399]">
            ✓ Tối ưu thuật toán (+5 XP Bonus)
          </span>
        ) : (
          <span className="text-xs font-mono font-semibold text-[#B45309] dark:text-[#FBBF24]">
            ⚠ Có thể tối ưu độ phức tạp tốt hơn
          </span>
        )}
      </div>

      {report.diagnostics.length === 0 ? (
        <div className="text-xs font-mono text-[#047857] dark:text-[#34D399] flex items-center gap-1.5">
          <span>✓</span>
          <span>Cú pháp Python 3 chuẩn xác, không phát hiện lỗi thụt lề hoặc hardcode.</span>
        </div>
      ) : (
        <div className="space-y-1.5">
          {report.diagnostics.map((diag, idx) => {
            const isGuard = diag.severity === 'FAIRNESS_GUARD';
            const tone =
              diag.severity === 'ERROR' || isGuard
                ? 'bg-[#FFF1F2] dark:bg-[#E11D48]/15 border-[#E11D48]/40 text-[#9F1239] dark:text-[#FDA4AF]'
                : diag.severity === 'WARNING'
                ? 'bg-[#FFFBEB] dark:bg-[#D97706]/15 border-[#D97706]/40 text-[#92400E] dark:text-[#FDE68A]'
                : 'bg-[#EEF2FF] dark:bg-[#4F46E5]/15 border-[#4F46E5]/40 text-[#3730A3] dark:text-[#C7D2FE]';
            return (
              <div
                key={`${diag.severity}_${diag.lineNumber}_${idx}`}
                className={`p-2 rounded-lg border font-mono text-xs flex items-start justify-between gap-2 ${tone}`}
              >
                <div>
                  <span className="font-bold mr-1.5">
                    [{diag.severity} · Dòng {diag.lineNumber}]
                  </span>
                  <span>{diag.vietnameseMessage}</span>
                </div>
                <span className="uppercase text-[10px] font-bold shrink-0">
                  {diag.severity}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
