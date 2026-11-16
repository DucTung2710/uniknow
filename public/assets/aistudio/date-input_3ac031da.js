export function parseVietnameseDate(value){
 const m=String(value||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(!m)throw Error('Nhập hạn theo ngày/tháng/năm, ví dụ 05/11/2026.');
 const day=Number(m[1]),month=Number(m[2]),year=Number(m[3]),d=new Date(Date.UTC(year,month-1,day));
 if(year<2000||year>9999||d.getUTCFullYear()!==year||d.getUTCMonth()!==month-1||d.getUTCDate()!==day)throw Error('Ngày không tồn tại. Kiểm tra lại ngày, tháng và năm.');
 return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}
export function formatVietnameseDate(iso){const [y,m,d]=iso.split('-');return `${d}/${m}/${y}`;}
export function mountVietnameseDate(root){
 const text=root.querySelector('[data-vn-date]'),picker=root.querySelector('[data-vn-date-picker]');if(!text||!picker)return;
 picker.addEventListener('change',()=>{if(picker.value){text.value=formatVietnameseDate(picker.value);text.dispatchEvent(new Event('input',{bubbles:true}));}});
 text.addEventListener('blur',()=>{if(!text.value)return;try{const iso=parseVietnameseDate(text.value);picker.value=iso;text.value=formatVietnameseDate(iso);}catch{}});
}
