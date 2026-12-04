import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const catalogCode = fs.readFileSync(new URL('../../public/labs/jetbotsim/js/challenge-catalog.js', import.meta.url), 'utf8');
const appCode = fs.readFileSync(new URL('../../public/labs/jetbotsim/js/app.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../../public/labs/jetbotsim/index.html', import.meta.url), 'utf8');
function catalog() {
  const context = {window: {} as Record<string, any>};
  vm.runInNewContext(catalogCode, context);
  return context.window.JETBOT_CHALLENGES;
}

test('17 new challenges have distinct maps, updated controls and reachable ordered checkpoints', () => {
  const c = catalog();
  assert.equal(c.missions.length, 17);
  assert.equal(new Set(c.missions.map((m: any) => m.name)).size, 17);
  assert.equal(new Set(c.missions.map((m: any) => JSON.stringify([m.start,m.waypoints,m.obstacles]))).size, 17);
  assert.ok(html.indexOf('js/challenge-catalog.js') < html.indexOf('js/app.js'));
  for (const old of ['Thử thách: Hình Vuông','Thử thách: Zic-zắc','Mê cung chữ S','Đấu trường Tròn','Train ResNet-18','Train Regression Model','Data Collection (Chấm điểm']) assert.ok(!html.includes(old));
  for (const m of c.missions) {
    assert.ok(html.includes(`data-practice-lesson="${m.lesson}" data-practice-key="${m.key}"`));
    assert.ok(m.waypoints.length >= 2 && m.objective.length > 20);
    const blocked = (x: number, y: number) => x<25 || y<25 || x>615 || y>495 || m.obstacles.some((o: any) => {
      if (o.type==='pylon') return Math.hypot(x-o.x,y-o.y)<o.r+21;
      const nx=Math.max(o.x,Math.min(x,o.x+o.w)),ny=Math.max(o.y,Math.min(y,o.y+o.h));
      return Math.hypot(x-nx,y-ny)<21;
    });
    assert.ok(!blocked(m.start.x,m.start.y), m.name+' start clearance');
    const seen=new Set<string>(),queue=[[Math.round(m.start.x/5)*5,Math.round(m.start.y/5)*5]];
    for(let i=0;i<queue.length;i++) {
      const [x,y]=queue[i],key=x+','+y;if(seen.has(key)||blocked(x,y))continue;seen.add(key);
      for(const [dx,dy] of [[5,0],[-5,0],[0,5],[0,-5]]) if(!seen.has((x+dx)+','+(y+dy)))queue.push([x+dx,y+dy]);
    }
    for(const wp of m.waypoints) {
      assert.ok(!blocked(wp.x,wp.y),m.name+' waypoint clearance');
      assert.ok(seen.has(Math.round(wp.x/5)*5+','+Math.round(wp.y/5)*5),m.name+' reachable '+wp.label);
    }
  }
});

test('practice scoring requires ordered checkpoints, qualified code and a full stop; safety violations fail the run', () => {
  const c=catalog(),m=c.missions[0];let p=c.freshProgress();
  const sample=(wp: any,extra={})=>({x:wp.x,y:wp.y,speed:0,qualified:true,manual:false,...extra});
  p=c.advance(m,p,sample(m.waypoints.at(-1)),0.1);assert.equal(p.nextIndex,0);
  assert.equal(c.advance(m,p,sample(m.waypoints[0],{qualified:false}),0.1).nextIndex,0);
  assert.equal(c.advance(m,p,sample(m.waypoints[0],{manual:true}),0.1).nextIndex,0);
  p=c.advance(m,p,sample(m.waypoints[0]),0.1);assert.equal(p.nextIndex,1);
  for(let i=0;i<10;i++)p=c.advance(m,p,sample(m.waypoints.at(-1),{speed:0.3}),0.1);
  assert.equal(p.complete,false);
  for(let i=0;i<7;i++)p=c.advance(m,p,sample(m.waypoints.at(-1)),0.1);
  assert.equal(p.complete,true);
  const collision=c.freshProgress();collision.collisions=m.maxCollisions+1;
  assert.equal(c.advance(m,collision,sample(m.start),0.1).failed,true);
  const road=c.missions.find((entry: any)=>entry.road);let r=c.freshProgress();
  for(let i=0;i<22;i++)r=c.advance(road,r,sample({x:30,y:30}),0.1);
  assert.equal(r.failed,true);
  assert.equal(c.freshProgress().failed,false);
});

function runtime() {
  const elements=new Map<string,any>(),callbacks=new Map<string,Function[]>();
  function element(id: string, classes='') {
    const names=new Set(classes.split(/\s+/)),events=new Map<string,Function[]>();
    const obj:any={id,value:'',innerHTML:'',innerText:'',textContent:'',width:640,height:520,style:{},dataset:{},disabled:false,
      classList:{add:(...s:string[])=>s.forEach(v=>names.add(v)),remove:(...s:string[])=>s.forEach(v=>names.delete(v)),contains:(s:string)=>names.has(s),toggle:(s:string,on?:boolean)=>{const next=on??!names.has(s);if(next)names.add(s);else names.delete(s);return next;}},
      addEventListener:(name:string,cb:Function)=>events.set(name,[...(events.get(name)||[]),cb]),
      setAttribute:(key:string,value:string)=>{obj[key]=value;},appendChild(){},remove(){},querySelectorAll:()=>[],
      getBoundingClientRect:()=>({left:0,top:0,width:640,height:520}),getContext:()=>new Proxy({}, {get:()=>()=>{},set:()=>true}),
      toDataURL:()=>'',parentElement:{clientWidth:640,clientHeight:520},clientWidth:640,clientHeight:520,events};
    return obj;
  }
  for(const match of html.matchAll(/\bid="([^"]+)"[^>]*>/g))elements.set(match[1],element(match[1],match[0].match(/class="([^"]*)"/)?.[1]||''));
  const buttons=[...html.matchAll(/data-practice-lesson="([^"]+)" data-practice-key="([^"]+)"/g)].map((m,i)=>{const b=element('button-'+i);b.dataset={practiceLesson:m[1],practiceKey:m[2]};return b;});
  const storage=new Map();
  const context:any={console,Math,JSON,Map,Set,Date,Promise,Event,performance:{now:()=>0},
    document:{getElementById:(id:string)=>elements.get(id)||null,querySelectorAll:(s:string)=>s.startsWith('[data-practice-lesson=')?buttons.filter(b=>s.includes('"'+b.dataset.practiceLesson+'"')):[],addEventListener(){},documentElement:{dataset:{theme:'light'}},body:{style:{}},activeElement:{tagName:'BODY'},createElement:()=>element('created')},
    labStorage:{getItem:(k:string)=>storage.get(k)||null,setItem:(k:string,v:string)=>storage.set(k,v),removeItem:(k:string)=>storage.delete(k)},
    setTimeout:()=>1,setInterval:()=>1,clearTimeout(){},clearInterval(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},innerWidth:1280,
    addEventListener:(name:string,cb:Function)=>callbacks.set(name,[...(callbacks.get(name)||[]),cb]),jetbotLab:{reportRequest:()=>Promise.reject(new Error('No reporting destination')),ready(){}}};
  context.window=context;
  elements.get('lesson-select').value='lesson1';
  vm.createContext(context);vm.runInContext(catalogCode,context);vm.runInContext(appCode,context);
  return {context,elements,buttons,run:(code:string)=>vm.runInContext(code,context)};
}

test('actual simulator switches all missions, resets state, validates code templates and fits canvas inputs', () => {
  const app=runtime(),c=catalog();
  const functions:any={lesson1:'switchTrackChallenge',lesson2:'switchPS4Maze',lesson3:'switchLidarArena',lesson4:'switchLesson4Step',lesson5:'switchLesson5Step'};
  for(const m of c.missions) {
    app.elements.get('lesson-select').value=m.lesson;
    app.run(`${functions[m.lesson]}('${m.key}')`);
    assert.equal(app.run('activePracticeChallenge.name'),m.name);
    assert.equal(app.run('waypoints.length'),m.waypoints.length);
    assert.equal(app.run('obstacles.length'),m.obstacles.length);
    assert.equal(app.run('practiceProgress.nextIndex'),0);
    const active=app.buttons.filter(b=>b.dataset.practiceLesson===m.lesson&&b['aria-pressed']==='true');
    assert.equal(active.length,1);assert.equal(active[0].dataset.practiceKey,m.key);
    assert.ok(app.elements.get('lesson-intro-block').innerHTML.includes(m.objective));
    app.run('validatePythonSubset(document.getElementById("code-editor").value)');
    app.run('isTeacherMode=true;updateCodeEditorContent();validatePythonSubset(document.getElementById("code-editor").value);isTeacherMode=false;');
    app.run('practiceProgress.collisions=99;practiceProgress.failed=true;resetRobotPosition();');
    assert.equal(app.run('practiceProgress.collisions'),0);
    assert.equal(app.run('practiceProgress.failed'),false);
  }
  assert.equal(app.run('canvas.width=320;canvas.height=260;getArenaScale()'),0.5);
});

test('teacher movement programs finish every autonomous mission using the actual physics and interpreter', async () => {
  for(const m of catalog().missions.filter((entry: any)=>entry.lesson!=='lesson2')) {
    const app=runtime();
    app.elements.get('lesson-select').value=m.lesson;
    app.run(`applyPracticeChallenge('${m.lesson}','${m.key}');isTeacherMode=true;isCodeRunning=true;studentCodeRunEligible=true;`);
    app.run(`let testClock=0;performance.now=()=>testClock;lastPhysicsTime=0;
      sleepAsync=async (seconds)=>{for(let frame=0;frame<Math.round(seconds*60);frame++){testClock+=1000/60;updatePhysics();}};`);
    await app.run('executeBlock(practiceCatalog.movementCode(activePracticeChallenge,true).split("\\n"),{funcs:{},vars:{}})');
    assert.equal(app.run('practiceProgress.failed'),false,m.name+' safety');
    assert.equal(app.run('practiceProgress.complete'),true,m.name+' must reach the final checkpoint and stop');
  }
});
