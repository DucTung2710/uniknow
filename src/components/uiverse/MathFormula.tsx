import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { renderRichLatexToHtml } from '../../utils/examPrintEngine';

interface MathFormulaProps {
  latex?: string;
  tex?: string;
  block?: boolean;
  displayMode?: boolean;
  className?: string;
}

function stripOuterMathDelimiters(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 4) {
    return trimmed.slice(2, -2).trim();
  }
  if (
    trimmed.startsWith('$') &&
    trimmed.endsWith('$') &&
    !trimmed.endsWith('\\$') &&
    trimmed.length > 2 &&
    !trimmed.slice(1, -1).includes('$')
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export const MathFormula: React.FC<MathFormulaProps> = ({
  latex,
  tex,
  block = false,
  displayMode = false,
  className = '',
}) => {
  const formulaStr = stripOuterMathDelimiters(latex ?? tex ?? '');
  const isBlock = block || displayMode;
  const html = useMemo(() => {
    try {
      return katex.renderToString(formulaStr, {
        displayMode: isBlock,
        throwOnError: false,
        strict: false,
        trust: false,
        maxExpand: 1000,
        maxSize: 20,
      });
    } catch {
      return formulaStr.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
  }, [formulaStr, isBlock]);

  return (
    <span
      className={`inline-block align-middle ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

export const RichMathText: React.FC<{
  text?: string;
  className?: string;
}> = ({ text = '', className = '' }) => {
  const html = useMemo(() => renderRichLatexToHtml(text), [text]);
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
};

