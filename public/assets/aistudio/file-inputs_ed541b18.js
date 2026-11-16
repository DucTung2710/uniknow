// Browser file pickers show "Choose File / No file chosen" in the OS language; replace that chrome with a Vietnamese button
// while keeping the real <input type=file> (and its .files) for the existing form code.
export function enhanceFileInputs(root=document){
 for(const input of root.querySelectorAll('input[type="file"]:not([data-file-enhanced])')){
  const cs=getComputedStyle(input);if(input.hidden||cs.display==='none'||cs.visibility==='hidden'||Number(cs.opacity)===0||cs.position==='absolute')continue;input.dataset.fileEnhanced='';input.classList.add('file-native');
  const box=document.createElement('span');box.className='file-pick';
  const pick=document.createElement('button');pick.type='button';pick.className='btn btn-sm file-pick-button';
  pick.textContent=/image/.test(input.accept)&&!/pdf|word|doc/.test(input.accept)?'Chọn ảnh':'Chọn tệp';
  const name=document.createElement('span');name.className='file-pick-name';
  const show=()=>{const files=[...input.files];name.textContent=files.length?files.map(f=>f.name).join(', '):'Chưa chọn tệp';box.classList.toggle('has-file',files.length>0);};
  pick.addEventListener('click',()=>input.click());input.addEventListener('change',show);
  box.append(pick,name);input.after(box);show();
 }
}
