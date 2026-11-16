import {withTransition} from './ui-transition.js';
export function academicPeriod(period=''){
 const year=period.match(/(\d{4})\s*[–-]\s*(\d{4})/),term=period.match(/HK\s*([12])|học kỳ\s*([12])/i);
 return {year:year?year[1]+'–'+year[2]:'Chưa gán năm học',term:term?'Học kỳ '+(term[1]||term[2]):period||'Chưa gán học kỳ'};
}
export function mountAcademicFilters(state,{api,reload,reset,error,target}){
 const scopes=state.academicScopes||[],content=target||document.querySelector('.academic-settings-slot');if(!scopes.length||!content)return;
 const current=scopes.find(w=>w.classId===state.user.classId&&(state.user.role==='student'||w.subject===state.user.subject&&w.kind===state.user.workspaceRole))||scopes[0];
 const bar=document.createElement('form');bar.className='academic-filters';bar.setAttribute('aria-label','Lọc năm học, học kỳ và lớp');
 bar.innerHTML='<label>Năm học<select name="year"></select></label><label>Học kỳ<select name="term"></select></label><label>Lớp / không gian<select name="space"></select></label><button class="btn" type="submit">Xem lớp</button><span role="status"></span>';content.prepend(bar);
 const year=bar.elements.year,term=bar.elements.term,space=bar.elements.space,status=bar.querySelector('[role=status]');
 const options=(el,items,value)=>{el.replaceChildren(...items.map(([v,label])=>new Option(label,v)));if(items.some(([v])=>v===value))el.value=value;};
 const unique=a=>[...new Set(a)].map(v=>[v,v]);
 function classes(){const items=scopes.map((w,i)=>[w,i]).filter(([w])=>{const p=academicPeriod(w.period);return p.year===year.value&&p.term===term.value;});options(space,items.map(([w,i])=>[String(i),(w.className||w.classId)+(w.kind==='homeroom'?' · Chủ nhiệm':w.subject?' · '+w.subject:'')+(w.archivedAt?' · Đã lưu trữ':'')]),String(scopes.indexOf(current)));}
 function terms(){options(term,unique(scopes.filter(w=>academicPeriod(w.period).year===year.value).map(w=>academicPeriod(w.period).term)),academicPeriod(current.period).term);classes();}
 options(year,unique(scopes.map(w=>academicPeriod(w.period).year)),academicPeriod(current.period).year);terms();year.onchange=terms;term.onchange=classes;
 bar.onsubmit=async ev=>{ev.preventDefault();const selected=scopes[Number(space.value)];if(!selected)return;const button=bar.querySelector('button');button.disabled=true;status.textContent='Đang mở lớp…';try{await withTransition('Đang mở lớp đã chọn…',async()=>{await api('/workspaces','POST',{classId:selected.classId,subject:selected.subject,kind:selected.kind});reset();document.querySelector('#modal[open]')?.close();await reload();});}catch(e){status.textContent='Chưa chuyển được lớp.';error(e.message);button.disabled=false;}};
}
