import React,{useEffect,useState} from 'react';
import {useApp} from '../context/AppContext';
import type {ClassAdmission} from '../types';
import {classAdmissionApi as api} from '../utils/classAdmissionApi';
interface Room {id:string;className:string;teacherFullName:string;schoolName:string;academicYear:string}
export function JoinClassPage({admission,refresh}:{admission:ClassAdmission;refresh:()=>Promise<void>}) {
 const {logout,addToast}=useApp();
 const [items,setItems]=useState<Room[]>([]),[query,setQuery]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const load=async()=>{setLoading(true);try{setItems((await api<{items:Room[]}>('/api/classes/public')).items);setError('');}catch(e){setError(e instanceof Error?e.message:'Không tải được lớp.');}finally{setLoading(false);}};
 useEffect(()=>{void load();},[]);
 const act=async(url:string,method:string,body?:unknown)=>{if(busy)return;setBusy(true);setError('');try{await api(url,method,body);await refresh();}catch(e){const msg=e instanceof Error?e.message:'Thao tác thất bại';setError(msg);addToast('error','Không thể cập nhật yêu cầu',msg);}finally{setBusy(false);}};
 const btn='rounded-xl bg-orange-600 px-4 py-3 font-semibold text-white disabled:opacity-50 cursor-pointer';
 const input='w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-stone-900 dark:bg-zinc-800 dark:text-white dark:border-zinc-600';
 const pending=admission.pendingClass;
 const filtered=items.filter(c=>[c.className,c.teacherFullName,c.schoolName].some(v=>v?.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi'))));
 return <main className="min-h-screen bg-[#faf7f2] text-stone-900 dark:bg-[#121214] dark:text-zinc-100 px-4 py-10"><section className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-stone-200 bg-[#fffdf9] p-5 sm:p-8 dark:bg-[#18181b] dark:border-zinc-700">
 <header className="flex flex-wrap justify-between gap-4"><strong className="text-xl text-orange-600">DeepLearning · Lớp học</strong><button onClick={logout} className="rounded-lg border px-4 py-2">Đăng xuất</button></header>
 {error&&<p role="alert" className="text-red-600">{error}</p>}
 {admission.class_status==='pending'&&pending?<>
 <h1 className="text-2xl font-bold">Đang chờ giáo viên duyệt vào lớp {pending.className}</h1><p>Giáo viên: <strong>{pending.teacherFullName}</strong></p><p>Không gian học tập sẽ mở khi giáo viên chấp nhận yêu cầu.</p>
 <div className="flex flex-wrap gap-3"><button className={btn} disabled={busy} onClick={()=>void act('/api/auth/me','GET')}>Kiểm tra lại trạng thái</button><button className="rounded-xl border px-4 py-3" disabled={busy} onClick={()=>void act('/api/classes/requests/current','DELETE')}>Chọn lại lớp khác</button></div>
 </>:<><h1 className="text-2xl font-bold">Chọn lớp của giáo viên</h1><p>Gửi yêu cầu vào lớp và chờ giáo viên duyệt để bắt đầu học.</p>
 <form className="flex flex-col sm:flex-row gap-3" onSubmit={e=>{e.preventDefault();void act('/api/classes/join','POST',{inviteCode:code.trim()});}}><input aria-label="Mã lớp học" placeholder="Nhập mã lớp do giáo viên cung cấp" className={input} value={code} onChange={e=>setCode(e.target.value)} required maxLength={100}/><button className={btn+' shrink-0'} disabled={busy||!code.trim()}>Gửi yêu cầu bằng mã</button></form>
 <input aria-label="Tìm lớp hoặc giáo viên" placeholder="Tìm tên lớp, giáo viên, trường..." className={input} value={query} onChange={e=>setQuery(e.target.value)}/>
 {loading?<p role="status">Đang tải danh sách lớp...</p>:<><ul className="space-y-3">{filtered.map(c=><li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 dark:border-zinc-700"><div><h2 className="font-bold">{c.className}</h2><p>Giáo viên: {c.teacherFullName}</p><p className="text-sm opacity-70">{c.schoolName} · {c.academicYear}</p></div><button className={btn} disabled={busy} onClick={()=>void act('/api/classes/'+encodeURIComponent(c.id)+'/requests','POST')}>Gửi yêu cầu vào lớp</button></li>)}</ul>{!filtered.length&&<p>Chưa có lớp phù hợp. Hãy hỏi giáo viên mã lớp hoặc thử lại sau.</p>}<button className="underline" disabled={busy} onClick={()=>void load()}>Tải lại danh sách lớp</button></>}
 </>}</section></main>;
}