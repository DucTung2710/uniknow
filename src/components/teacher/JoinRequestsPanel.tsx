import React,{useCallback,useEffect,useState} from 'react';
import {useApp} from '../../context/AppContext';
import type {ClassJoinRequest} from '../../types';
import {classAdmissionApi as api} from '../../utils/classAdmissionApi';
export function JoinRequestsPanel({active,onOpen}:{active:boolean;onOpen:()=>void}) {
 const {currentUser,classrooms,refreshClassrooms,addToast}=useApp();
 const [items,setItems]=useState<ClassJoinRequest[]>([]),[search,setSearch]=useState(''),[classId,setClassId]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const [reject,setReject]=useState<ClassJoinRequest|null>(null);
 const load=useCallback(async()=>{try{setItems((await api<{items:ClassJoinRequest[]}>('/api/teacher/join-requests')).items);setError('');}catch(e){setError(e instanceof Error?e.message:'Không tải được yêu cầu');}finally{setLoading(false);}},[currentUser?.id]);
 useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),15000);return()=>window.clearInterval(timer);},[load]);
 const rows=items.filter(r=>(!classId||r.classId===classId)&&[r.fullName,r.email].some(v=>v.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi'))));
 const owned=classrooms.filter(c=>!c.isArchived&&(currentUser?.role==='SUPER_ADMIN'||c.teacherId===currentUser?.id));
 const act=async(request:ClassJoinRequest|null,decision:'approve'|'reject')=>{
  if(busy)return;setBusy(true);
  try{
   if(request)await api('/api/classes/'+encodeURIComponent(request.classId)+'/requests/'+encodeURIComponent(request.id)+'/'+decision,'POST');
   else for(const id of [...new Set(items.filter(r=>!classId||r.classId===classId).map(r=>r.classId))])await api('/api/classes/'+encodeURIComponent(id)+'/requests/approve-all','POST');
   setItems(prev=>prev.filter(r=>request?!(r.id===request.id&&r.classId===request.classId):!!classId&&r.classId!==classId));
   setReject(null);await refreshClassrooms();await load();
   addToast('success',decision==='approve'?'Đã duyệt học sinh vào lớp':'Đã từ chối yêu cầu vào lớp','Danh sách chờ và sĩ số đã cập nhật.');
  }catch(e){const message=e instanceof Error?e.message:'Thao tác thất bại';setError(message);addToast('error','Chưa cập nhật được yêu cầu',message);await load();}
  finally{setBusy(false);}
 };
 return <section className="space-y-4">
 <button onClick={onOpen} className="rounded-xl border border-orange-300 px-4 py-3 font-bold text-orange-700 dark:text-orange-300">Yêu cầu vào lớp · Chờ duyệt ({items.length})</button>
 {active&&<div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 dark:bg-zinc-900 dark:border-zinc-700">
 <div className="flex flex-wrap justify-between items-center gap-3"><h2 className="text-xl font-bold">Yêu cầu vào lớp ({items.length})</h2><div className="flex gap-3"><button disabled={busy} onClick={()=>void load()} className="rounded-lg border px-3 py-2">Tải lại</button><button disabled={busy||!items.some(r=>!classId||r.classId===classId)} onClick={()=>void act(null,'approve')} className="rounded-lg bg-emerald-600 text-white px-3 py-2 disabled:opacity-50">Duyệt tất cả{classId?' trong lớp':''}</button></div></div>
 <div className="flex flex-wrap gap-3"><input aria-label="Tìm học sinh chờ duyệt" placeholder="Tìm theo tên hoặc email..." value={search} onChange={e=>setSearch(e.target.value)} className="rounded-lg border p-3 dark:bg-zinc-800"/><select aria-label="Lọc yêu cầu theo lớp" value={classId} onChange={e=>setClassId(e.target.value)} className="rounded-lg border p-3 dark:bg-zinc-800"><option value="">Tất cả lớp</option>{owned.map(c=><option key={c.id} value={c.id}>{c.className}</option>)}</select></div>
 {error&&<p role="alert" className="text-red-600">{error}</p>}
 {loading?<p role="status">Đang tải yêu cầu...</p>:!rows.length?<p>Không có yêu cầu đang chờ phù hợp.</p>:<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Học sinh','Email Google','Lớp xin vào','Thời gian gửi','Thao tác'].map(h=><th key={h} className="text-left p-3">{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.classId+r.id} className="border-t dark:border-zinc-700"><td className="p-3"><div className="flex items-center gap-2">{r.avatarUrl?<img src={r.avatarUrl} alt="" className="w-9 h-9 rounded-full"/>:<span className="grid place-items-center bg-orange-100 text-orange-800 rounded-full w-9 h-9">{r.fullName.slice(0,1)}</span>}{r.fullName}</div></td><td className="p-3">{r.email}</td><td className="p-3">{r.className}</td><td className="p-3">{new Date(r.requestedAt).toLocaleString('vi-VN')}</td><td className="p-3"><div className="flex gap-2"><button disabled={busy} onClick={()=>void act(r,'approve')} className="rounded-lg bg-emerald-600 px-3 py-2 text-white disabled:opacity-50">Duyệt</button><button disabled={busy} onClick={()=>setReject(r)} className="rounded-lg bg-red-600 px-3 py-2 text-white disabled:opacity-50">Từ chối</button></div></td></tr>)}</tbody></table></div>}
 </div>}
 {reject&&<div className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4"><section role="dialog" aria-modal="true" aria-labelledby="reject-request-title" className="max-w-md rounded-2xl bg-white p-6 space-y-4 text-stone-900 dark:bg-zinc-900 dark:text-white"><h2 id="reject-request-title" className="font-bold text-lg">Xác nhận từ chối yêu cầu</h2><p>Từ chối {reject.fullName} vào lớp {reject.className}? Học sinh có thể chọn lớp khác hoặc gửi lại yêu cầu.</p><div className="flex gap-3"><button disabled={busy} onClick={()=>setReject(null)} className="rounded-lg border px-4 py-2">Hủy</button><button disabled={busy} onClick={()=>void act(reject,'reject')} className="rounded-lg bg-red-600 text-white px-4 py-2">Xác nhận từ chối</button></div></section></div>}
 </section>;
}
