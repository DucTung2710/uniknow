// Landing page motion: reveal on scroll, header state, scroll progress, rotating "Hỏi Kiến" prompts
// and a cursor spotlight on subject cards. Content is fully visible without JS or with reduced motion.
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const root=document.documentElement;

const header=document.querySelector('.lp-header'),progress=document.createElement('div');
progress.className='lp-progress';progress.setAttribute('aria-hidden','true');document.body.prepend(progress);
let ticking=false;
const onScroll=()=>{if(ticking)return;ticking=true;requestAnimationFrame(()=>{ticking=false;const max=root.scrollHeight-innerHeight;progress.style.transform=`scaleX(${max>0?scrollY/max:0})`;header?.classList.toggle('is-scrolled',scrollY>24);});};
addEventListener('scroll',onScroll,{passive:true});onScroll();

if(!reduce&&'IntersectionObserver' in window){
 root.classList.add('lp-motion');
 // Stagger siblings inside the same grid so cards arrive one after another.
 const groups=[['.lp-hero-copy',''],['.lp-hero-art','zoom'],['.lp-mission',''],['.lp-section>.lp-kicker, .lp-section>h2, .lp-section>.lp-sub, .lp-band .lp-wrap>.lp-kicker, .lp-band .lp-wrap>h2',''],['.lp-subject',''],['.lp-feature-row','side'],['.lp-card',''],['.lp-path li',''],['.lp-teacher-grid>div','left'],['.lp-mock','right'],['.lp-trust article',''],['.lp-final-grid','zoom']];
 for(const [selector,kind] of groups){
  const items=[...document.querySelectorAll(selector)];
  items.forEach((el,i)=>{el.dataset.reveal=kind==='side'?(el.classList.contains('lp-reverse')?'right':'left'):kind;el.style.setProperty('--delay',Math.min(i,6)*70+'ms');});
 }
 const io=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('is-visible');io.unobserve(entry.target);}},{threshold:.14,rootMargin:'0px 0px -6% 0px'});
 document.querySelectorAll('[data-reveal]').forEach(el=>io.observe(el));

 // Subject cards: a soft spotlight follows the cursor (no 3D tilt, so text stays steady).
 for(const card of document.querySelectorAll('.lp-subject')){
  card.addEventListener('pointermove',e=>{const r=card.getBoundingClientRect();card.style.setProperty('--mx',e.clientX-r.left+'px');card.style.setProperty('--my',e.clientY-r.top+'px');});
 }

 // Rotate example questions while the field is idle.
 const ask=document.querySelector('#lp-ask-input');
 if(ask){const samples=['Hỏi Kiến: “Vì sao liên kết ion bền?”','Hỏi Kiến: “Cách tìm số hạng tổng quát của cấp số cộng?”','Hỏi Kiến: “Phân biệt chuyển động thẳng đều và biến đổi đều?”','Hỏi Kiến: “Gợi ý dàn ý nghị luận về tinh thần tự học”'];let i=0;setInterval(()=>{if(document.activeElement===ask||ask.value||document.hidden)return;i=(i+1)%samples.length;ask.classList.add('is-swapping');setTimeout(()=>{ask.placeholder=samples[i];ask.classList.remove('is-swapping');},180);},3600);}
}

// A visitor who is already signed in gets one button back to their workspace instead of "Đăng ký / Đăng nhập".
let signedIn=false;
fetch('/api/me',{credentials:'same-origin',headers:{Accept:'application/json'}}).then(r=>r.ok?r.json():null).then(me=>{
 const actions=document.querySelector('.lp-header-actions');signedIn=Boolean(me?.user);
 if(signedIn&&actions)actions.innerHTML='<a class="lp-btn lp-btn-primary" href="/#overview">Vào DeepTrack</a>';
}).catch(()=>{});

// "Hỏi Kiến" box: keep the question through login. The app puts it in the Hỏi Kiến box after sign-in (see
// pendingAsk in app.js); it is never sent automatically.
document.querySelector('.lp-ask')?.addEventListener('submit',event=>{
 event.preventDefault();
 const question=document.querySelector('#lp-ask-input')?.value.trim().slice(0,1000)||'';
 try{if(question)sessionStorage.setItem('deeptrack:ask',question);}catch{}
 location.href=signedIn?'/#ant':'/#login';
});

// Legal pages: mark the table-of-contents entry for the section being read.
const tocLinks=[...document.querySelectorAll('.lg-toc a[href^="#"]')];
if(tocLinks.length&&'IntersectionObserver' in window){
 const byId=new Map(tocLinks.map(a=>[a.getAttribute('href').slice(1),a]));
 const seen=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){for(const a of tocLinks)a.classList.toggle('is-current',a===byId.get(entry.target.id));}},{rootMargin:'-20% 0px -70% 0px'});
 for(const id of byId.keys()){const section=document.getElementById(id);if(section)seen.observe(section);}
}

// Screenshot carousel, looping endlessly: a hidden copy of the shots sits on each side of the real ones, and when the
// strip settles on a copy it jumps (without animation) to the same shot in the real set. Advances every 4 s while on
// screen, pauses while the visitor hovers, touches, drags or focuses it, and never auto-plays with reduced motion.
// Swipe works natively; mouse drag, arrow keys and the dots move it too.
const strip=document.querySelector('.lp-shots'),dots=document.querySelector('.lp-shot-dots');
if(strip&&dots){
 const real=[...strip.querySelectorAll('.lp-shot')],n=real.length;
 const copy=card=>{const c=card.cloneNode(true);c.setAttribute('aria-hidden','true');c.inert=true;c.dataset.clone='';return c;};
 strip.prepend(...real.map(copy));strip.append(...real.map(copy));
 const all=[...strip.querySelectorAll('.lp-shot')];
 const step=()=>all[1].offsetLeft-all[0].offsetLeft;
 const index=()=>Math.round(strip.scrollLeft/step());
 const which=()=>((index()-n)%n+n)%n;
 const jump=left=>{strip.style.scrollBehavior='auto';strip.style.scrollSnapType='none';strip.scrollLeft=left;void strip.offsetWidth;strip.style.scrollSnapType='';strip.style.scrollBehavior='';};
 const go=k=>strip.scrollTo({left:k*step(),behavior:reduce?'auto':'smooth'});
 // Keep the visible shot inside the real set once the strip has come to rest.
 let drag=null,settle=0;
 const normalise=()=>{if(drag)return;const k=index();if(k<n)jump(strip.scrollLeft+n*step());else if(k>=2*n)jump(strip.scrollLeft-n*step());};
 real.forEach((card,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',`Ảnh ${i+1}: ${card.querySelector('b')?.textContent||''}`);b.addEventListener('click',()=>{go(n+i);hold();});dots.append(b);});
 const mark=()=>{const at=which();[...dots.children].forEach((b,i)=>b.setAttribute('aria-current',String(i===at)));};
 strip.addEventListener('scroll',()=>{requestAnimationFrame(mark);clearTimeout(settle);settle=setTimeout(normalise,140);},{passive:true});
 jump(n*step());mark();addEventListener('load',()=>{jump((n+which())*step());});
 let paused=false,visible=false,resume=0;
 const hold=(ms=6000)=>{paused=true;clearTimeout(resume);resume=setTimeout(()=>{paused=false;},ms);};
 if(!reduce){
  setInterval(()=>{if(!paused&&visible&&!document.hidden)go(index()+1);},4000);
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;},{threshold:.4}).observe(strip);else visible=true;
 }
 for(const type of ['pointerenter','focusin','touchstart'])strip.addEventListener(type,()=>{paused=true;clearTimeout(resume);},{passive:true});
 for(const type of ['pointerleave','focusout','touchend'])strip.addEventListener(type,()=>hold(2500),{passive:true});
 // Mouse drag (touch already swipes); a drag does not open the screenshot link.
 strip.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;drag={x:e.clientX,left:strip.scrollLeft,moved:false};});
 addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>4){drag.moved=true;strip.classList.add('is-dragging');}strip.scrollLeft=drag.left-dx;});
 addEventListener('pointerup',()=>{if(!drag)return;const moved=drag.moved;drag=null;strip.classList.remove('is-dragging');if(moved)go(index());});
 strip.addEventListener('click',e=>{if(strip.dataset.justDragged){e.preventDefault();delete strip.dataset.justDragged;}},true);
 strip.addEventListener('pointerup',()=>{if(strip.classList.contains('is-dragging'))strip.dataset.justDragged='1';},true);
 strip.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(index()+(e.key==='ArrowRight'?1:-1));}});
 // A shot opens large in a box on this page, with its title, instead of leaving for the bare image file. The link
 // stays as the fallback without script. Esc, the × or a click outside the picture closes it; the carousel waits.
 const box=document.createElement('dialog');box.className='lp-lightbox';
 box.innerHTML='<figure><div class="lp-lightbox-pane"><img alt=""></div><figcaption><b></b><small></small><span class="lp-lightbox-hint">Chạm vào ảnh để phóng to</span></figcaption></figure><button type="button" class="lp-lightbox-close" aria-label="Đóng ảnh">×</button>';
 document.body.append(box);
 const big=box.querySelector('img'),pane=box.querySelector('.lp-lightbox-pane'),hint=box.querySelector('.lp-lightbox-hint');
 // On a phone the whole shot is too small to read. A tap shows it at full size around the tapped spot, to be dragged
 // around inside the box; another tap fits it again.
 const zoom=(on,e)=>{
  const r=big.getBoundingClientRect(),fx=e?(e.clientX-r.left)/r.width:.5,fy=e?(e.clientY-r.top)/r.height:0;
  box.classList.toggle('is-zoomed',on);hint.textContent=on?'Kéo để xem · chạm lại để thu nhỏ':'Chạm vào ảnh để phóng to';
  if(on){pane.scrollLeft=fx*big.offsetWidth-pane.clientWidth/2;pane.scrollTop=fy*big.offsetHeight-pane.clientHeight/2;}
 };
 big.addEventListener('click',e=>zoom(!box.classList.contains('is-zoomed'),e));
 strip.addEventListener('click',e=>{
  const link=e.target.closest('.lp-shot a');if(!link||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.button!==0)return;
  e.preventDefault();const shot=link.closest('.lp-shot'),pic=link.querySelector('img');
  big.src=link.href;big.alt=pic.alt;box.setAttribute('aria-label',pic.alt);
  box.querySelector('figcaption b').textContent=shot.querySelector('b')?.textContent||'';box.querySelector('figcaption small').textContent=shot.querySelector('small')?.textContent||'';
  paused=true;clearTimeout(resume);box.showModal();
 });
 box.addEventListener('click',e=>{if(e.target===box||e.target.closest('.lp-lightbox-close'))box.close();});
 box.addEventListener('close',()=>{zoom(false);hold(2500);});
}
