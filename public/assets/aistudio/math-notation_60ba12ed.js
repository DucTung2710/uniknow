// Conservative compatibility for the plain notation produced by older imports.
// Explicit LaTeX is preserved; ordinary prose, URLs and standalone dates are untouched.
export function normalizeWorksheetMath(value){
 // A number may use the Vietnamese decimal comma (2,20): the whole number belongs to the formula.
 // A comma followed by a space or a letter stays ordinary punctuation.
 const atom=String.raw`(?:\d+(?:[.,]\d+)?|[A-Za-z](?:_\{[A-Za-z0-9+-]+\}|_[A-Za-z0-9]+)?)`;
 const expression=String.raw`[-+]?${atom}(?:\s*[=+*/^\-]\s*[-+]?${atom})*`;
 const fraction=text=>text.replace(new RegExp(`(${atom})\\s*/\\s*(${atom})`,'g'),(_,a,b)=>`\\frac{${a}}{${b}}`);
 // In TeX a bare comma gets list spacing ("2, 20"); {,} keeps the decimal number together.
 const math=text=>'\\('+fraction(text).replace(/(\d),(?=\d)/g,'$1{,}')+'\\)';
 return String(value??'').split(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$)/g).map((part,i)=>{
  if(i%2)return part;
  if(/^\s*[-+]?\d+\s*\/\s*\d+\s*[.,]?\s*$/.test(part))return part.replace(/[-+]?\d+\s*\/\s*\d+/,m=>math(m));
  const held=[];const hold=text=>{held.push(text);return '\u0000'+(held.length-1)+'\u0000';};
  let text=part.replace(/\{\s*(u_(?:\{[^{}]+\}|[A-Za-z0-9]+)\s*=\s*[^;{}]*(?:\{[^{}]*\}[^;{}]*)*);\s*(u_(?:\{[^{}]+\}|[A-Za-z0-9]+)\s*=\s*[^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g,(_,a,b)=>hold('\\(\\begin{cases}'+fraction(a.trim())+'\\\\'+fraction(b.trim())+'\\end{cases}\\)'));
  text=text.replace(new RegExp(String.raw`\b[A-Za-z](?:_\{[A-Za-z0-9+-]+\}|_[A-Za-z0-9]+)?\s*=\s*${expression}`,'g'),m=>hold(math(m)));
  text=text.replace(/\b[A-Za-z]_(?:\{[A-Za-z0-9+-]+\}|[A-Za-z0-9]+)/g,m=>hold(math(m)));
  return text.replace(/\u0000(\d+)\u0000/g,(_,n)=>held[Number(n)]);
 }).join('');
}
