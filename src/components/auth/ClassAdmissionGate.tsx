import React,{useCallback,useEffect,useRef,useState} from 'react';
import {useApp} from '../../context/AppContext';
import type {ClassAdmission} from '../../types';
import {classAdmissionApi} from '../../utils/classAdmissionApi';
import {classAdmissionDestination} from '../../utils/classAdmissionRouting';
import {JoinClassPage} from '../../pages/JoinClassPage';
export function ClassAdmissionGate({children}:{children:React.ReactNode}) {
 const {currentUser,route,setRoute,logout,refreshClassrooms}=useApp();
 const studentId=currentUser?.role==='STUDENT'?currentUser.id:null;
 const [state,setState]=useState<{userId:string;admission:ClassAdmission}|null>(null);
 const [error,setError]=useState('');
 const sequence=useRef(0);
 const loadedStudent=useRef<string|null>(null);
 const refresh=useCallback(async()=>{
  if(!studentId)return;
  const seq=++sequence.current;
  try{
   const admission=await classAdmissionApi<ClassAdmission>('/api/auth/me');
   if(!['none','pending','approved'].includes(admission.class_status))throw Error('Máy chủ chưa hỗ trợ trạng thái lớp. Vui lòng cập nhật backend.');
   if(seq!==sequence.current)return;
   if(admission.class_status==='approved' && loadedStudent.current!==studentId) {
     await refreshClassrooms();
     if(seq!==sequence.current)return;
     loadedStudent.current=studentId;
   }
   if(admission.class_status!=='approved')loadedStudent.current=null;
   if(seq===sequence.current){setState({userId:studentId,admission});setError('');}
  }catch(e){if(seq===sequence.current)setError(e instanceof Error?e.message:'Không kiểm tra được lớp học.');}
 },[studentId,refreshClassrooms]);
 useEffect(()=>{
  setState(null);setError('');void refresh();
  if(!studentId)return;
  const timer=window.setInterval(()=>void refresh(),15000);
  const focus=()=>void refresh();
  window.addEventListener('focus',focus);
  return()=>{++sequence.current;window.clearInterval(timer);window.removeEventListener('focus',focus);};
 },[studentId,refresh]);
 const admission=state?.userId===studentId?state?.admission:null;
 const destination=admission ? classAdmissionDestination(admission.class_status) : null;
 useEffect(()=>{
  // The public practice lab has no classroom data or LMS permissions.
  if(route==='phong-lab')return;
  if(studentId&&admission&&destination&&route!==destination)setRoute(destination);
  else if(admission?.class_status==='approved'&&(route==='join-class'||route==='waiting-approval'))setRoute('dashboard');
  else if(currentUser&&currentUser.role!=='STUDENT'&&(route==='join-class'||route==='waiting-approval'))setRoute(currentUser.role==='SUPER_ADMIN'?'admin':'teacher');
 },[studentId,admission,destination,route,setRoute,currentUser]);
 if(!studentId||route==='phong-lab')return <>{children}</>;
 if(error)return <main className="min-h-screen flex flex-col items-center justify-center gap-4 p-6"><p role="alert">{error}</p><button onClick={()=>void refresh()}>Kiểm tra lại trạng thái</button><button onClick={logout}>Đăng xuất</button></main>;
 if(!admission)return <main className="min-h-screen grid place-items-center"><p role="status">Đang kiểm tra trạng thái lớp học...</p></main>;
 if(admission.class_status!=='approved')return <JoinClassPage admission={admission} refresh={refresh}/>;
 return <>{children}</>;
}
