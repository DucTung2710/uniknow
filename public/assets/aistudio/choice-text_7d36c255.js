/** Remove document option labels only at the start; never reorder choices. */
export function choiceText(value) {
 let text=String(value??'');
 for(let i=0;i<8;i++) {
  const next=text.replace(/^\s*[A-D][.)：:]\s+/, '').replace(/^\s*[A-D][.)](?=[A-D][.)]\s)/, '').replace(/^\s*[A-D][.)](?=\d|\\|$)/, '');
  if(next===text)break;text=next;
 }
 return text;
}
