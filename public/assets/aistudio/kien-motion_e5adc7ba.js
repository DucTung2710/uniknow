import {kienPose,kienBlink,kienMarkup,resolveExpression,KIEN_EXPRESSIONS} from './kien-rig.js';

// Browser side of the Kiến rig. Every motion is finite (one gesture, then still);
// the only recurring motion is an occasional idle blink. Frames come from kien-rig.js,
// so the app shows exactly what the film renders.

export const kienReducedMotion=()=>document.documentElement.classList.contains('reduce-motion')||Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// One controller per robot, so two callers never draw over each other's frames.
const controllers=new WeakMap();

export function createKien(svg){
 if(controllers.has(svg))return controllers.get(svg);
 let expression=resolveExpression(svg.dataset.kienExpression),pose=kienPose(expression),frame=0,blinkTimer=0,live=true;
 const draw=next=>{pose=next;svg.innerHTML=kienMarkup(next);};
 const stop=()=>{cancelAnimationFrame(frame);frame=0;};
 const run=(at,length)=>new Promise(done=>{stop();const start=performance.now();const step=now=>{const t=Math.min((now-start)/1000,length);draw(at(t));if(t<length&&live&&svg.isConnected)frame=requestAnimationFrame(step);else{frame=0;done();}};frame=requestAnimationFrame(step);});
 const play=(name,{replay=false}={})=>{
  const next=resolveExpression(name),from=pose;
  if(!live||next===expression&&!replay)return Promise.resolve();
  expression=next;svg.dataset.kienExpression=next;
  if(kienReducedMotion()){stop();draw(kienPose(next));return Promise.resolve();}
  return run(t=>kienPose(next,t,{from}),Math.max(KIEN_EXPRESSIONS[next].duration,0.3));
 };
 const blink=()=>{if(!live||frame||expression==='sleep'||kienReducedMotion())return;const still=pose;run(t=>kienBlink(still,Math.sin(Math.PI*t/0.16)),0.16).then(()=>{if(!frame&&live)draw(still);});};
 const dispose=()=>{live=false;stop();clearTimeout(blinkTimer);controllers.delete(svg);};
 const idle=()=>{clearTimeout(blinkTimer);blinkTimer=setTimeout(()=>{if(!svg.isConnected)return dispose();if(document.visibilityState==='visible')blink();idle();},3500+Math.random()*4000);};
 const controller={play,replay:()=>play(expression,{replay:true}),blink,idle,dispose,get expression(){return expression;}};
 controllers.set(svg,controller);
 return controller;
}

// The overview companion: Kiến replays its gesture when it starts speaking or is
// hovered/focused (at most once every 1.2 s) and blinks now and then in between.
export function mountKienCompanion(group){
 const svg=group?.querySelector('.kien-rig');if(!svg)return {dispose(){}};
 const kien=createKien(svg),abort=new AbortController();let last=0;
 const gesture=()=>{const now=Date.now();if(now-last<1200)return;last=now;kien.replay();};
 const trigger=group.querySelector('.mascot-trigger');
 trigger?.addEventListener('pointerenter',gesture,{signal:abort.signal});trigger?.addEventListener('focus',gesture,{signal:abort.signal});
 const speaking=new MutationObserver(()=>{if(group.classList.contains('is-speaking'))gesture();});
 speaking.observe(group,{attributes:true,attributeFilter:['class']});
 kien.idle();
 return {...kien,dispose(){abort.abort();speaking.disconnect();kien.dispose();}};
}
