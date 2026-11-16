import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface MathFormulaProps {
  latex?: string;
  tex?: string;
  block?: boolean;
  displayMode?: boolean;
  className?: string;
}

export const MathFormula: React.FC<MathFormulaProps> = ({
  latex,
  tex,
  block = false,
  displayMode = false,
  className = '',
}) => {
  const formulaStr = latex ?? tex ?? '';
  const isBlock = block || displayMode;
  const html = useMemo(() => {
    try {
      return katex.renderToString(formulaStr, {
        displayMode: isBlock,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return formulaStr;
    }
  }, [formulaStr, isBlock]);

  return (
    <span
      className={`inline-block align-middle ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

