import { getClientAuthHeaders } from './securityCrypto';
export async function classAdmissionApi<T>(url:string, method='GET', body?:unknown):Promise<T> {
 const res=await fetch(url,{method,credentials:'same-origin',headers:{...getClientAuthHeaders(),...(body!==undefined?{'Content-Type':'application/json'}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw Error(data.error||'Không kết nối được máy chủ. Vui lòng thử lại.');
 return data as T;
}