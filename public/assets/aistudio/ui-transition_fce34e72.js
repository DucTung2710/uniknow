let active=0;
export async function withTransition(message,task){
 const token=++active,node=document.createElement('div');node.className='app-transition';node.setAttribute('role','status');node.setAttribute('aria-live','polite');
 const card=document.createElement('div'),spinner=document.createElement('span'),label=document.createElement('strong');card.className='app-transition-card';spinner.className='ui-spinner';spinner.setAttribute('aria-hidden','true');label.textContent=message;card.append(spinner,label);node.append(card);
 const timer=setTimeout(()=>{if(token===active)document.body.append(node);},180);
 try{return await task();}finally{clearTimeout(timer);node.remove();}
}
