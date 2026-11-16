import {uiIcon,brandLink,brandWord} from './ui-icons.js';
import {createPilotUI} from './pilot.js';
let pilotUI;
import {createTeacherDashboard} from './teacher-dashboard.js';
import {withTransition} from './ui-transition.js';
import {mountAcademicFilters} from './academic-filters.js';
import {quizQuestionMarkup,mountQuizImages} from './quiz-question.js';
import {choiceText} from './choice-text.js';
import {createBugReports} from './bug-reports.js';
import {registrationPage,registrationRoleChanged,registrationClassChanged,registrationStatusMessage} from './registration-ui.js';
import {createAdminUI} from './admin-ui.js';
import {mountNativeQuiz,quizOverviewMarkup} from './native-quiz.js';
import {recommendationMarkup} from './study-ai.js';
import {createDocumentQuizUI} from './document-quiz-ui.js';
import {createRetryRound,retryTeacherMarkup} from './retry-round.js';
import {parseVietnameseDate,mountVietnameseDate} from './date-input.js';
import {createClassroomUI} from './classroom-ui.js';
import {createCommunity,antRankInfo,ANT_RANKS} from './community.js';
import {kienRobot} from './kien-rig.js';
import {mountKienCompanion} from './kien-motion.js';
import {learningNext,activitySummary,classRecords,subjectScope,subjectId,assignmentOptionLabel} from './learning.js';
import {t,translateUI,setLanguage,getLanguage,locale} from './i18n.js';
import {createFeatures} from './features.js';
import {createLessonFiles} from './lesson-files.js';
import {createSupport} from './support.js';
import {createWorkReview} from './work-review.js';
import {mountPracticeClock} from './practice-clock.js';
import {workspaceNavigation,workspaceRoute,resultRows} from './workspace-ui.js';
import {createAnimationContinuity} from './animation-continuity.js';
import {mountSymbolInputs} from './symbol-input.js';
import {mountMathText} from './community-content.js';
import {guardedForm,saveComposerDraft,confirmLeaveComposer,warnDuplicateTitle} from './composer-guard.js';
import {mountSubmitConfirm} from './submit-confirm.js';
import {enhanceFileInputs} from './file-inputs.js';
mountSubmitConfirm();
{let queued=false;new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;enhanceFileInputs();});}).observe(document.body,{childList:true,subtree:true});}
const resumeDecorativeLoops=createAnimationContinuity();
let sidebarCollapsed=false;try{sidebarCollapsed=localStorage.getItem('study-sidebar-collapsed')==='true';}catch{}
let resultFilters={type:'all',status:'all',q:''},shopFilter='all',shopPreview={frame:'',nameStyle:''};
const getCatalog=()=>(personal.catalog||[]).map(item=>({...item,name:getLanguage()==='en'?(item.enName||t(item.name)):item.name,description:getLanguage()==='en'?(item.enDescription||t(item.description)):item.description}));
const $ = (s, root = document) => root.querySelector(s);
const app = $('#app');
const modal = $('#modal');
const state = { user: null, assignments: [], checkins: [], attempts: [], rewards: [], students: [], questions: [], audit: [], view: 'overview', filter: 'all', query: '', teacherAssignment:'all', teacherStatus:'all', questionLevel:'all', questionStatus:'all', readiness:[], aiConfigured: false, demo: true, authConfig: null };
window.state = state;

let personal = { profile:{}, owned:[], catalog:[], earned:0, balance:0 };
state.subjectFilter='all';
state.lessons=[];state.fileAttempts=[];state.support=[];state.questionLesson='all';
const studentScope=()=>state.user?.role==='student'?subjectScope(state,state.subjectFilter):state;
const subjects=[{id:'math',name:'Toán',symbol:'calculator'},{id:'literature',name:'Ngữ Văn',symbol:'book'},{id:'english',name:'Tiếng Anh',symbol:'languages'},{id:'physics',name:'Vật lí',symbol:'atom'},{id:'chemistry',name:'Hoá học',symbol:'flask'},{id:'biology',name:'Sinh học',symbol:'leaf'},{id:'informatics',name:'Tin học',symbol:'monitor'}];
const subjectStyle=name=>{const item=subjects.find(s=>s.id===subjectId(name));return [item?.id||'general',item?.symbol||'book'];};
let feedbackImages = [];
let imageBusy = false;
let profilePhoto = '';
const groups = ['Kiến thức nền', 'Công thức / quy tắc', 'Tư duy / hướng tiếp cận', 'Tính toán', 'Đọc - phân tích đề', 'Vận dụng'];
const levels = { 1: 'Tốt', 2: 'Khá', 3: 'Cần củng cố', 4: 'Cần hỗ trợ' };
const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const paths = {
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  chat:'<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z"/><path d="M8 11h8M8 15h5"/>',
  paperclip:'<path d="m21 11-8.4 8.4a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  calculator: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 10h1M12 10h1M16 10h.01M8 14h1M12 14h1M16 14v4M8 18h1M12 18h1"/>',
  languages: '<path d="M3 5h12M9 3v2M5 5c1 5 4 8 8 10M13 5c-1 5-4 8-9 11M14 21l4-10 4 10M15.5 17h5"/>',
  atom: '<ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4"/><circle cx="12" cy="12" r="1"/>',
  leaf: '<path d="M20 3c-7-1-15 2-15 9a7 7 0 0 0 7 7c7 0 9-9 8-16ZM3 21 15 9M8 16v-5M8 16h5"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4M9 7l-3 3 3 3M15 7l3 3-3 3"/>',

  home: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  book: '<path d="M3 4c3-1 6-1 9 1 3-2 6-2 9-1v15c-3-1-6-1-9 1-3-2-6-2-9-1zM12 5v15"/>',
  chart: '<path d="M4 3v18h17M8 16v-4M13 16V7M18 16v-7"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
  plug: '<path d="M8 3v5M16 3v5M6 8h12v3a6 6 0 0 1-6 6v4M9 17h6"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5M17 3v5M3 11h18"/>',
  logout: '<path d="M9 4H5v16h4M9 12h12m-4-4 4 4-4 4"/>',
  spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5zM20 2v4M18 4h4"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v2"/>',
  flask: '<path d="M9 3h6M10 3v7L4 20q-1 1 1 1h14q2 0 1-1l-6-10V3M7 15h10"/>',
  shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9S4 17 4 12V6zM8 12l3 3 5-6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  panelClose: '<rect x="3" y="3" width="18" height="18" rx="3.5"/><path d="M9 3v18M15.5 9.5 13 12l2.5 2.5"/>',
  panelOpen: '<rect x="3" y="3" width="18" height="18" rx="3.5"/><path d="M9 3v18M13.5 9.5 16 12l-2.5 2.5"/>',
  flag: '<path d="M5 21V3c5-3 9 3 14 0v10c-5 3-9-3-14 0"/>',
  file: '<path d="M14 3H5v18h14V8zM14 3v5h5M8 12h8M8 16h6"/>'
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.book}</svg>`;
const brand = () => brandLink();
const initials = name => name.trim().split(/\s+/).slice(-2).map(p => p[0]).join('').toLocaleUpperCase('vi');
const date = v => v ? new Intl.DateTimeFormat(locale(), { day: '2-digit', month: '2-digit', timeZone: 'Asia/Bangkok' }).format(new Date(v)) : '—';
const dateTime = v => v ? new Intl.DateTimeFormat(locale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }).format(new Date(v)) : '—';
const average = rows => rows.length ? Math.round(rows.reduce((sum, r) => sum + r.score, 0) / rows.length) : null;
const pill = (label, color = 'gray') => `<span class="pill ${color}">${e(label)}</span>`;
const learningStatus = c => c.completed ? pill('Đã hoàn tất', 'green') : c.needs_teacher ? pill('Chờ giáo viên', 'orange') : pill(`Mức ${c.level} · ${levels[c.level]}`, 'green');
// "Phiếu {số} · Mức {mức}": the worksheet number is its place within the level, never the level itself.
const sheetLabel = t => `${t.slot ? `Phiếu ${t.slot} · ` : ''}Mức ${t.level}`;
const button = (label, action, id = '', primary = false, symbol = '') => `<button type="button" class="btn ${primary ? 'btn-primary' : ''}" data-action="${action}" data-id="${e(id)}">${symbol ? icon(symbol) : ''}${label}</button>`;
const empty = (title, message, action = '') => `<div class="empty">${icon('book')}<h3>${e(title)}</h3><p>${e(message)}</p>${action}</div>`;
const field = (label, content, help = '') => `<label class="form-field"><span>${label}</span>${content}${help ? `<small>${help}</small>` : ''}</label>`;
const options = (values, selected = '') => values.map(v => `<option value="${e(v)}" ${v === selected ? 'selected' : ''}>${e(v)}</option>`).join('');
const mascotFigure=(view,cls='')=>`<svg class="mascot-viewport ${cls}" viewBox="${view}" width="245" height="318" xmlns="http://www.w3.org/2000/svg"><image href="/fpt-mascots.png" width="1594" height="983"/></svg>`;
// The robot Kiến is drawn by the rig in kien-rig.js; old pose names map to its expressions.
const companionRobot=kienRobot;
const heroArt=(variant='welcome')=>variant==='login'?`<div class="login-illustration fpt-illustration mascot-login" aria-hidden="true"><div class="mascot-stage"><div class="mascot-aura"></div><div class="mascot-orbit orbit-one"></div><div class="mascot-orbit orbit-two"></div><div class="mascot-ground"></div><div class="stage-card stage-card-study"><span class="stage-card-icon">${icon('spark')}</span><div><small>HỌC ĐÚNG TRỌNG TÂM</small><strong>Từng phần em còn vướng</strong></div></div><div class="stage-card stage-card-progress"><span class="stage-card-icon">${icon('chart')}</span><div><small>MỖI BƯỚC ĐỀU CÓ Ý NGHĨA</small><strong>Nhìn thấy mình tiến bộ</strong></div></div><div class="stage-card stage-card-teacher"><span class="stage-card-icon">${icon('users')}</span><div><small>LUÔN CÓ THẦY CÔ ĐỒNG HÀNH</small><strong>Học tập hiệu quả hơn</strong></div></div><span class="stage-tile tile-cap">🎓</span><span class="stage-tile tile-chart">📊</span><span class="stage-tile tile-book">📖</span><img class="login-kien" src="/kien-chibi.svg" alt=""><span class="stage-spark spark-one">✦</span><span class="stage-spark spark-two">✦</span><span class="stage-spark spark-three">✦</span><span class="stage-spark spark-four">✧</span></div></div>`:`<div class="login-illustration fpt-illustration mascot-welcome" aria-hidden="true"><div class="welcome-mascot-aura"></div><span class="welcome-spark">✦</span>${mascotFigure('690 665 245 318')}</div>`;


// A delayed, non-blocking status for requests without their own chat/import loader.
const requestWaiters=new Map();
let requestWaitTimer=null,requestWaitNode=null;
function requestWaitLabel(path,method){
 const en=getLanguage()==='en';
 if(path==='/login')return en?'Signing you in…':'Đang đăng nhập…';
 if(path==='/signup')return en?'Creating your account…':'Đang tạo tài khoản…';
 if(/analysis|recommendation|hint|compose/.test(path))return en?'AI is reviewing the content…':'AI đang xem nội dung…';
 if(/submit/.test(path))return en?'Submitting your work…':'Đang nộp bài…';
 return method==='GET'?(en?'Loading your workspace…':'Đang tải dữ liệu…'):(en?'Saving your changes…':'Đang lưu thay đổi…');
}
function beginRequestWait(path,method){
 // Draft saves and background polling stay silent. Chat and document import already show progress in place.
 if(/draft|heartbeat/.test(path)||path==='/compose-questions'||path.startsWith('/ant/chats/')||(method==='GET'&&state.user&&interactionBusy===0))return ()=>{};
 const token=Symbol(),started=Date.now();requestWaiters.set(token,{path,method,started});
 const update=()=>{
  const visible=[...requestWaiters.values()].filter(r=>Date.now()-r.started>=650);
  if(!visible.length){requestWaitNode?.remove();requestWaitNode=null;return;}
  const current=visible.at(-1),parent=modal.open?modal:document.body;
  if(!requestWaitNode?.isConnected){requestWaitNode=document.createElement('div');requestWaitNode.className='request-wait';requestWaitNode.setAttribute('role','status');requestWaitNode.setAttribute('aria-live','polite');requestWaitNode.innerHTML='<span class="request-wait-spinner" aria-hidden="true"></span><div><strong></strong><small></small></div>';}
  if(requestWaitNode.parentNode!==parent)parent.append(requestWaitNode);
  const title=requestWaitLabel(current.path,current.method),en=getLanguage()==='en';
  const note=Date.now()-current.started>15000?(en?'Still working. You can keep this page open.':'Vẫn đang xử lý. Bạn giữ trang này để nhận kết quả nhé.'):(en?'Please wait a moment.':'Bạn chờ một chút nhé.');
  const heading=requestWaitNode.querySelector('strong'),detail=requestWaitNode.querySelector('small');if(heading.textContent!==title)heading.textContent=title;if(detail.textContent!==note)detail.textContent=note;
 };
 if(!requestWaitTimer)requestWaitTimer=setInterval(update,200);
 return ()=>{requestWaiters.delete(token);update();if(!requestWaiters.size){clearInterval(requestWaitTimer);requestWaitTimer=null;}};
}
async function api(path, method = 'GET', data) {
  const finishWaiting=beginRequestWait(path,method);
  try {
  // Local offline mock handler for standalone development
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
    if (path === '/auth/config') {
      return {
        demo: true,
        signupEnabled: true,
        googleEnabled: false,
        managedEnrollment: false
      };
    }
    if (path === '/me') {
      if (!state.user) {
        const err = new Error('Unauthorized');
        err.status = 401;
        throw err;
      }
      return {
        user: state.user,
        workspaces: state.user.workspaces || [{ classId: '10A1', subject: 'Toán', workspaceRole: 'teacher' }]
      };
    }
    if (path === '/login') {
      const email = data?.email || '';
      const isAdmin = email.includes('admin') || email.includes('thanhpt');
      const isTeacher = email.includes('teacher') || email.includes('homeroom');
      state.user = {
        id: 'user-local',
        name: isAdmin ? 'Quản Trị Viên FPT' : (isTeacher ? 'Thầy Lê Hoàng (Giáo viên)' : 'Nguyễn Minh Anh (Học sinh)'),
        email: email || 'admin@edutrack.local',
        role: (isTeacher || isAdmin) ? 'teacher' : 'student',
        isAdmin: isAdmin,
        classId: '10A1',
        workspaces: [{ classId: '10A1', subject: 'Toán', workspaceRole: 'teacher' }]
      };
      return { ok: true, user: state.user };
    }
    if (path === '/admin') {
      return {
        users: [
          { id: 'u1', name: 'Nguyễn Minh Anh', email: 'minhanh@edutrack.local', role: 'student', studentCode: 'FS10001', classId: '10A1', disabled: false },
          { id: 'u2', name: 'Trần Bảo Nam', email: 'nam.tb@fpt.edu.vn', role: 'student', studentCode: 'FS10002', classId: '10A1', disabled: false },
          { id: 'u3', name: 'Lê Hoàng (Toán)', email: 'teacher@edutrack.local', role: 'teacher', disabled: false },
          { id: 'u4', name: 'Quản Trị Viên FPT', email: 'thanhpt48@fpt.edu.vn', role: 'teacher', isAdmin: true, disabled: false }
        ],
        classrooms: [
          { classId: '10A1', kind: 'homeroom', subject: 'Lớp 10A1', count: 35, teacherName: 'Thầy Lê Hoàng' },
          { classId: '10A2', kind: 'homeroom', subject: 'Lớp 10A2', count: 32, teacherName: 'Cô Mai Lan' }
        ],
        members: [],
        teaching: [],
        subjects: [
          { id: 'math', name: 'Toán' },
          { id: 'literature', name: 'Ngữ Văn' },
          { id: 'english', name: 'Tiếng Anh' },
          { id: 'informatics', name: 'Tin học' }
        ],
        requests: [
          { userId: 'req1', name: 'Đặng Quốc Cường', email: 'cuong.dq@fpt.edu.vn', studentCode: 'FS10003', requestedClass: '10A1', requestedRole: 'student', googleLinked: true }
        ]
      };
    }
    if (path === '/profile') {
      return { profile: { name: state.user?.name || 'Quản Trị Viên FPT' }, owned: [], catalog: [], earned: 2500, balance: 2500 };
    }
    if (path.startsWith('/assignments') || path.startsWith('/checkins') || path.startsWith('/attempts') || path.startsWith('/rewards') || path.startsWith('/students') || path.startsWith('/questions') || path.startsWith('/audit') || path.startsWith('/practice') || path.startsWith('/lessons') || path.startsWith('/file-attempts') || path.startsWith('/support')) {
      return [];
    }
    return {};
  }

  let response;
  try {
    response = await fetch(`/api${path}`, { method, credentials: 'same-origin', headers: data === undefined ? {} : { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data), signal:AbortSignal.timeout(path==='/compose-questions'?240000:path==='/recommendations'?240000:path.includes('/document-quizzes')?120000:path.endsWith('/analysis')?75000:path.startsWith('/ant/chats/')?55000:25000) });
  } catch(error) {
    throw new Error(error.name==='TimeoutError'?'Yêu cầu mất nhiều thời gian. Hãy kiểm tra kết quả đã lưu trước khi thử lại.':'Chưa kết nối được máy chủ. Hãy giữ trang và thử lại khi có kết nối.');
  }
  let result;
  try {result=await response.json();}catch{throw new Error('Chưa đọc được phản hồi máy chủ. Hãy thử lại.');}
  if (!response.ok) { try{(window.__dtApiErrors||=[]).unshift(response.status+' '+path.split('?')[0]);window.__dtApiErrors.length=Math.min(3,window.__dtApiErrors.length);}catch{} if (response.status === 401 && path !== '/login') { if (state.user) { let exam=false; try{exam=Boolean(localStorage.getItem('edutrack:active-exam'));}catch{} sessionNotice = exam || modal.dataset.examSubmitted==='false' ? 'Phiên đăng nhập đã hết hạn. Bài đang làm vẫn được giữ trên máy này và trên hệ thống; đăng nhập lại để làm tiếp.' : 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục.'; } state.user = null; if (modal.open) modal.close(); login(); } throw Object.assign(new Error(result.error || 'Không thể hoàn thành yêu cầu.'),{status:response.status}); }
  if(result&&typeof result==='object'&&result.serverTime)Object.defineProperty(result,'receivedAt',{value:performance.now()});
  pilotUI?.apiDone(path,method);
  return result;
  } finally {finishWaiting();}
}
let toastTimeout;
function toast(message) { const el = $('#toast'); el.textContent = t(message); el.classList.add('visible'); clearTimeout(toastTimeout); toastTimeout = setTimeout(() => el.classList.remove('visible'), 5000); }
function showModal(title, content) {
  modal._previewCleanup?.();
  modal.innerHTML = `<div class="modal-head"><h2 id="modal-title">${e(title)}</h2><button class="icon-button" data-action="close" aria-label="Đóng">${icon('close')}</button></div><div class="modal-content">${content}</div>`;
  if (!modal.open) modal.showModal();
  delete modal.dataset.studyCheckin;delete modal.dataset.studyKind;delete modal.dataset.studyAttempt;delete modal.dataset.examSubmitted;
  modal.classList.remove('worksheet-studio-modal');
  translateUI(modal);
  mountSymbolInputs(modal);
  void mountMathText(modal);
  if(!modal._quizImagesMounted){mountQuizImages(modal);modal._quizImagesMounted=true;}
}
function activeExamBannerMarkup() {
  if (state.user?.role !== 'student') return '';
  const openQuiz = state.attempts.find(t => !t.submitted);
  const openFile = state.fileAttempts.find(t => !t.submitted);
  const active = openQuiz || openFile;
  if (!active) return '';
  const c = state.checkins.find(x => x.id === active.checkin_id);
  const a = state.assignments.find(x => x.id === c?.assignment_id);
  const isFile = Boolean(!openQuiz && openFile);
  return `<div class="active-exam-recovery-banner" role="region" aria-label="Phòng thi đang diễn ra"><div class="exam-recovery-left"><span class="exam-status-chip is-live"><span class="live-dot"></span>PHÒNG THI ĐANG MỞ</span><div class="exam-recovery-copy"><strong>${e(a?.title || active.title || 'Phiếu luyện tập')} · Mức ${active.level}</strong><small>Bài làm và thời gian của em vẫn được lưu tự động (kể cả khi lỡ đóng tab).</small></div></div><div class="exam-recovery-actions"><button type="button" class="btn btn-primary" data-action="${isFile ? 'lesson-file-open' : 'attempt'}" data-id="${e(active.id)}">Vào lại bài đang làm →</button></div></div>`;
}
const formActions = label => `<div class="form-error" role="alert"></div><div class="form-actions"><button type="button" class="btn" data-action="close">Hủy</button><button class="btn btn-primary" type="submit">${label}</button></div>`;

function avatarMarkup(p = personal.profile, size = '') {
  return `<span class="avatar ${e(p.frame || '')} ${size}">${p.photo ? `<img src="${e(p.photo)}" alt="Ảnh đại diện">` : e(initials(state.user?.name || 'Học sinh'))}</span>`;
}
function userTitleBadge(role = state.user?.role, lv = personal.level || 1, wsRole = state.user?.workspaceRole) {
  if (role === 'teacher') {
    const label = getLanguage()==='en' ? (wsRole==='homeroom'?'Homeroom teacher':'Teacher') : (wsRole==='homeroom'?'GV Chủ Nhiệm':'Giáo Viên');
    return `<span title="${label}" class="title-user-comment title-member level_teacher">${label}</span>`;
  }
  const info = antRankInfo(lv, true);
  const label = getLanguage() === 'en' ? info.en : info.vi;
  return `<span title="${e(label)}" class="title-user-comment title-member ${info.cls}">${e(label)}</span>`;
}
function userNameClass(style = personal.profile?.nameStyle, role = state.user?.role, lv = personal.level || 1) {
  if (role === 'teacher') return 'level name_teacher';
  if (style) return `level ${style}`;
  return '';
}
function rankShowcaseMarkup() {
  const sampleName = e(state.user?.name || 'Minh Anh');
  const currentLv = personal.level || 1;
  return `<section class="panel ant-ranks-showcase spaced"><div class="panel-header"><div><span class="eyebrow">LỘ TRÌNH 10 CẤP BẬC HỌC TẬP</span><h2>10 cấp bậc & danh hiệu</h2><p>XP mở danh hiệu và huy hiệu theo cấp. Màu tên và khung ảnh được chọn riêng trong cửa hàng.</p></div>${userTitleBadge()}</div><div class="ant-ranks-grid">${ANT_RANKS.map(([lv,vi,en,cls,minXp,nameCls])=>{const unlocked=currentLv>=lv,isCurrent=currentLv===lv;const label=getLanguage()==='en'?en:vi;return `<div class="ant-rank-card rank-tier-${lv} ${isCurrent?'is-current':unlocked?'is-unlocked':'is-locked'}" data-rank="${lv}"><div class="ant-rank-top"><span class="ant-rank-lv">Cấp ${lv}</span><span class="ant-rank-xp">${minXp} XP</span></div><div class="ant-rank-preview"><span class="title-user-comment title-member ${cls}">${e(label)}</span></div><div class="ant-rank-status">${isCurrent?'✦ Danh hiệu hiện tại':unlocked?'✓ Đã đạt':'Cần thêm '+Math.max(0,minXp-(personal.earned||0))+' XP'}</div></div>`;}).join('')}</div></section>`;
}
function attachmentMarkup() {
  return feedbackImages.map((src,i)=>`<div class="attachment-thumb"><img src="${e(src)}" alt="Ảnh đính kèm ${i+1}"><button type="button" data-action="remove-image" data-id="${i}" aria-label="Xóa ảnh ${i+1}">${icon('close')}</button></div>`).join('');
}
function profilePage() {
  const p=personal.profile; profilePhoto=p.photo || '';
  const catalog=getCatalog();
  const rankInfo=antRankInfo(personal.level||1,true),nextRank=antRankInfo((personal.level||1)+1,true);
  const choices=(type,selected)=>'<option value="">Mặc định</option>'+catalog.filter(i=>i.type===type && personal.owned.includes(i.id)).map(i=>`<option value="${i.id}" ${selected===i.id?'selected':''}>${e(i.name)}</option>`).join('');
  return `${heading(state.user.role==='student'?'Góc riêng của em':'Hồ sơ cá nhân', 'Thông tin và tùy chọn hiển thị của tài khoản.',button('Báo lỗi / Góp ý','bug-new'))}<div class="profile-layout"><section class="profile-card panel"><div class="profile-cover"></div><div class="profile-card-body">${avatarMarkup(p,'avatar-large')}<div class="profile-identity-row"><h2 class="user-display-name ${e(userNameClass(p.nameStyle))}">${e(state.user.name)}</h2>${userTitleBadge()}</div><p>${e(p.bio || 'Mỗi ngày là một cơ hội để học điều mới.')}</p>${state.user.role==='student'?pill('Lớp '+state.user.classId,'blue'):''}${state.user.role==='student'?`<div class="profile-level"><span>${e(getLanguage()==='en'?rankInfo.en:rankInfo.vi)}</span><strong>${personal.earned} XP</strong><div class="progress"><span data-width="${Math.max(0,Math.min(100,(personal.earned-personal.levelStart)/(personal.nextLevelXP-personal.levelStart)*100))}"></span></div><small>${getLanguage()==='en'?`${personal.nextLevelXP-personal.earned} XP to unlock ${e(nextRank.en)}`:`Còn ${personal.nextLevelXP-personal.earned} XP để đạt danh hiệu ${e(nextRank.vi)}`}</small></div><div class="profile-numbers"><div><strong>${personal.balance}</strong><span>Đồng Kiến</span></div><div><strong>${personal.owned.length}</strong><span>Vật phẩm</span></div></div>`:`<p class="profile-teaching-scope">${state.user.workspaceRole==='homeroom'?'Giáo viên chủ nhiệm':e(state.user.subject)} · Lớp ${e(state.user.classId)}</p>`}${state.user.role==='student'?'<div class="profile-reward-links"><a class="btn" href="#rewards">Thành tựu của em</a><a class="btn" href="#shop">Khám phá cửa hàng →</a></div>':''}</div></section><section class="panel"><div class="panel-header"><h2>Hồ sơ & cài đặt</h2>${icon('users')}</div><form id="profile-form" class="panel-body"><div class="photo-editor"><div id="profile-photo-preview">${avatarMarkup(p)}</div><label class="upload-label">Đổi ảnh đại diện<input id="profile-photo" type="file" accept="image/png,image/jpeg,image/webp"></label><button type="button" class="btn btn-sm" data-action="remove-photo">Bỏ ảnh</button></div><p class="small muted">Ảnh được cắt vuông ở giữa. PNG, JPG hoặc WebP, tối đa 8 MB.</p><div class="form-row spaced">${field('Họ và tên',`<input name="name" maxlength="80" value="${e(state.user.name)}" required autocomplete="name"><span class="small muted">Chỉ dùng chữ cái, dấu cách và các dấu . ' -</span>`)}${field('Email',`<input type="email" value="${e(state.user.email)}" readonly>`)}</div>${field('Một lời giới thiệu',`<textarea name="bio" maxlength="240" placeholder="${state.user.role==='student'?'Điều em đang muốn chinh phục…':'Giới thiệu về công việc giảng dạy…'}">${e(p.bio || '')}</textarea>`)}<div class="profile-appearance-row">${state.user.role==='student'?field('Khung ảnh đại diện',`<select name="frame">${choices('frame',p.frame)}</select>`):''}${state.user.role==='student'?field('Kiểu tên',`<select name="nameStyle">${choices('nameStyle',p.nameStyle)}</select>`):''}</div>${field('Ngôn ngữ giao diện', `<select name="language"><option value="vi" ${p.language!=='en'?'selected':''}>Tiếng Việt</option><option value="en" ${p.language==='en'?'selected':''}>English</option></select>`,'Áp dụng sau khi lưu. Nội dung bài học và nhận xét giữ nguyên.')}<label class="completion-choice"><input type="checkbox" name="reducedMotion" ${p.reducedMotion?'checked':''}>Giảm chuyển động giao diện</label><div class="form-error" role="alert"></div><div class="form-actions"><button type="submit" class="btn btn-primary">Lưu thay đổi</button></div></form></section></div>`;
}
function shopPage() {
  const sampleName=e(state.user?.name||'Minh Anh');
  const catalog=getCatalog();
  const rarityLabels={common:['Cơ bản · Tĩnh','rarity-common'],rare:['Chuyên cần · Ánh kim','rarity-rare'],epic:['Nổi bật · Đa tầng','rarity-epic'],legendary:['Đặc biệt · Quán quân','rarity-legendary']};
  const activeFrame=shopPreview.frame||personal.profile.frame||'';
  const activeName=shopPreview.nameStyle||personal.profile.nameStyle||'';
  const previewFrameObj=catalog.find(i=>i.id===activeFrame),previewNameObj=catalog.find(i=>i.id===activeName);
  const filtered=catalog.filter(item=>shopFilter==='all'?true:shopFilter==='owned'?personal.owned.includes(item.id):shopFilter==='rookie'?item.rarity==='common':shopFilter==='high'?['epic','legendary'].includes(item.rarity):item.type===shopFilter);
  const tabs=[['all',`Tất cả (${catalog.length})`],['rookie','Cơ bản · Màu tĩnh'],['frame',`Khung đại diện (${catalog.filter(i=>i.type==='frame').length})`],['nameStyle',`Kiểu tên (${catalog.filter(i=>i.type==='nameStyle').length})`],['high','Nổi bật & Đặc biệt'],['owned',`Đã sở hữu (${personal.owned.length})`]];
  return `${heading('Cửa hàng vật phẩm học tập', 'Đổi Đồng Kiến lấy khung đại diện và màu tên yêu thích. XP tích lũy được giữ nguyên để thăng cấp danh hiệu.',`<span class="wallet">${icon('star')} ${personal.balance} Đồng Kiến khả dụng</span>`)}<div class="shop-banner"><div class="shop-banner-copy"><span class="eyebrow">${getLanguage()==='en'?`SCHOOL COLLECTION · ${catalog.length} ITEMS`:`BỘ SƯU TẬP HỌC ĐƯỜNG · ${catalog.length} VẬT PHẨM`}</span><h2>Mỗi bước nỗ lực.<br>Một dấu ấn riêng.</h2><p>Khởi đầu từ những gam màu tĩnh gọn gàng, tích lũy Đồng Kiến qua từng bài học để mở khóa khung viền chuyển động và tên ánh kim đa sắc.</p><div class="shop-Highlight-badges"><span class="pill gray">Cơ bản: Màu tĩnh (10–35 ĐK)</span><span class="pill blue">Chuyên cần: Ánh kim (30–55 ĐK)</span><span class="pill orange">Đặc biệt: Đa sắc & Quán quân</span></div></div><div class="shop-live-studio"><div class="shop-studio-head"><span class="eyebrow">XEM TRƯỚC TRÊN THẺ CỦA EM</span>${shopPreview.frame||shopPreview.nameStyle?`<button type="button" class="shop-reset-btn" data-action="shop-preview-reset">Đặt lại</button>`:''}</div><div class="shop-studio-card">${avatarMarkup({photo:personal.profile.photo||'',frame:activeFrame},'avatar-large')}<div class="shop-studio-info"><div class="shop-studio-name-row"><strong class="user-display-name ${e(userNameClass(activeName))}">${sampleName}</strong>${userTitleBadge()}</div><small>Lớp ${e(state.user?.classId||'10A1')} · ${personal.earned} XP</small><div class="shop-studio-tags"><span>Khung: <strong>${e(previewFrameObj?.name||'Mặc định')}</strong></span><span>Tên: <strong>${e(previewNameObj?.name||'Mặc định')}</strong></span></div></div></div></div></div><div class="shop-filter-bar" role="tablist" aria-label="Bộ lọc cửa hàng">${tabs.map(([id,label])=>`<button type="button" class="shop-filter-tab ${shopFilter===id?'active':''}" data-action="shop-filter" data-id="${id}">${e(label)}</button>`).join('')}</div><div class="shop-grid">${filtered.length?filtered.map(item=>{const owned=personal.owned.includes(item.id);const equipped=personal.profile[item.type]===item.id;const isPreviewing=shopPreview[item.type]===item.id;const [rLabel,rCls]=rarityLabels[item.rarity]||rarityLabels.common;const p={photo:personal.profile.photo||'',frame:'',nameStyle:'',[item.type]:item.id};return `<article class="shop-card panel ${rCls} ${isPreviewing?'is-previewing':''}" data-rarity="${e(item.rarity||'common')}"><div class="item-preview ${item.type==='nameStyle'?'name-preview-box':'frame-preview-box'}"><span class="shop-rarity-badge ${rCls}">${rLabel}</span>${item.type==='nameStyle'?`<div class="shop-name-showcase"><strong class="user-display-name level ${e(item.id)}">${sampleName}</strong>${userTitleBadge()}</div>`:`<div class="shop-avatar-showcase">${avatarMarkup(p,'avatar-large')}</div>`}</div><div class="shop-card-body"><div class="shop-card-meta"><span class="eyebrow">${item.type==='frame'?'KHUNG ĐẠI DIỆN':item.rarity==='common'?'TÊN MÀU TĨNH':'TÊN ÁNH KIM ĐA SẮC'}</span>${owned?'<span class="shop-owned-tag">✓ Đã sở hữu</span>':''}</div><h3>${e(item.name)}</h3><p>${e(item.description)}</p><div class="shop-card-bottom"><strong>${item.price} Đồng Kiến</strong><div class="shop-card-actions"><button type="button" class="btn btn-sm shop-try-btn ${isPreviewing?'active':''}" data-action="shop-preview" data-id="${item.id}">${isPreviewing?'Đang thử':'Thử'}</button>${owned?(equipped?'<span class="btn btn-sm is-equipped">Đang dùng</span>':`<button type="button" class="btn btn-sm btn-primary" data-action="equip-item" data-id="${item.id}">Trang bị</button>`):`<button class="btn btn-sm ${personal.balance>=item.price?'btn-primary':''}" data-action="buy" data-id="${item.id}" ${personal.balance<item.price?'disabled':''}>${personal.balance>=item.price?'Mở khóa':'Thiếu '+(item.price-personal.balance)+' ĐK'}</button>`}</div></div></div></article>`;}).join(''):empty('Chưa có vật phẩm trong mục này','Hãy chọn tab Tất cả để khám phá cửa hàng nhé.')}</div>${rankShowcaseMarkup()}`;
}
function mountAccountControls(){
 const tools=document.querySelector('.top-tools')||document.querySelector('.admin-header>div:last-child');if(!tools)return;
 const oldProfile=tools.querySelector('a.profile-link'),oldLogout=tools.querySelector('[data-action="logout"]');oldProfile?.remove();oldLogout?.remove();tools.querySelector(':scope > strong')?.remove();
 document.querySelector('.sidebar-bottom [data-action="logout"]')?.remove();
 const menu=document.createElement('details');menu.className='account-menu';
 menu.innerHTML=`<summary aria-label="${e(t('Tài khoản của tôi'))}">${avatarMarkup()}<span class="account-trigger-copy"><strong>${e(state.user.name)}</strong><small>${e(state.user.studentCode|| (state.user.isAdmin&&!state.adminTeachingFor?t('Quản trị viên'):state.user.role==='teacher'?t('Giáo viên'):t('Học sinh')))}</small></span>${uiIcon('chevronDown','account-chevron')}</summary><div class="account-popover"><div class="account-popover-identity"><strong>${e(state.user.name)}</strong><small>${e(state.user.email)}</small></div>${document.body.classList.contains('learning-ui')?`<a href="#profile">${icon('users')}${t('Hồ sơ & cài đặt')}</a><button type="button" data-action="account-class-settings">${icon('book')}${t('Cài đặt lớp & học kỳ')}</button>`:''}<button type="button" data-action="bug-new">${icon('chat')}${t('Báo lỗi / Góp ý')}</button><button type="button" data-action="logout">${icon('logout')}${t('Đăng xuất')}</button></div>`;
 if(!tools.querySelector('[data-action="bug-new"],[data-action="bug-admin"]'))tools.insertAdjacentHTML('beforeend',`<button type="button" class="btn btn-sm top-feedback" data-action="bug-new">${icon('chat')}<span>${t('Góp ý')}</span></button>`);
 tools.append(menu);
 menu.addEventListener('toggle',()=>{if(menu.open)document.querySelector('#xp-menu')?.removeAttribute('open');});
}
function mountClassSettings(target){mountAcademicFilters(state,{api,reload:load,reset:()=>{state.filter='all';state.query='';resultFilters={type:'all',status:'all',q:''};features.resetFilters();},error:toast,target});}
document.addEventListener('click',event=>{document.querySelectorAll('.account-menu[open]').forEach(menu=>{if(!menu.contains(event.target)||event.target.closest('.account-popover a,.account-popover button'))menu.open=false;});});
document.addEventListener('keydown',event=>{if(event.key==='Escape')document.querySelectorAll('.account-menu[open]').forEach(menu=>{menu.open=false;menu.querySelector('summary').focus();});});
function xpMenu(){const activity=activitySummary(state.checkins,[...state.attempts,...state.fileAttempts.filter(t=>t.graded)]);return `<details class="xp-menu topbar-xp-Anchor" id="xp-menu"><summary class="topbar-xp-trigger" aria-label="Tiến độ và điểm thưởng" aria-expanded="false"><span class="topbar-xp-check">${icon('check')}</span><strong>${personal.earned} XP</strong><span class="topbar-xp-streak-pill">${icon('spark')}${activity.streak} ngày liên tiếp</span></summary><div class="xp-popover topbar-xp-popover">${motivationPanel()}</div></details>`;}
function motivationPanel(){
 const activity=activitySummary(state.checkins,[...state.attempts,...state.fileAttempts.filter(t=>t.graded)]),next=learningNext(state),xp=personal.earned;
 const message=activity.today?'Hôm nay em đã dành thời gian cho việc học. Một bước nhỏ cũng đáng ghi nhận.':['waiting','preparing'].includes(next.kind)?'Kết quả của em đã được lưu. Có thể xem lại lời giải trong lúc chờ thầy cô.':['complete','empty'].includes(next.kind)?'Hiện không có nhiệm vụ mới. Em có thể nghỉ ngơi và quay lại khi thầy cô giao bài.':'Học theo nhịp của em. Không cần làm thêm chỉ để giữ chuỗi ngày.';
 const milestones=[['Bước đầu tiên',state.checkins.length,1],['Hoàn thành phiếu đầu',activity.practiceCount,1],['5 phiếu đã hoàn thành',activity.practiceCount,5]];
 return `<section class="effort-card-img1 daily-panel"><div class="effort-card-top"><div class="effort-check-box">${icon(activity.today?'check':'star')}</div><div class="effort-head-copy"><div class="effort-head-row"><h3 translate="no">${getLanguage()==='en'?'Your effort':'Nỗ lực của em'} · <span class="effort-xp-total">${xp} XP</span></h3><span class="effort-streak-badge">${icon('spark')}${activity.streak} ngày liên tiếp</span></div><p>${message}</p></div></div><div class="effort-milestones-grid">${milestones.map(([label,count,target])=>`<div class="effort-mini-card ${count>=target?'':'locked'}">${icon(count>=target?'check':'flag')}<strong>${label}</strong><small>${count>=target?'Đã đạt':count+'/'+target+' · Đang tiến bộ'}</small></div>`).join('')}</div><div class="effort-wallet"><span>${userTitleBadge()} · ${xp} XP</span><a href="#shop">${personal.balance} Đồng Kiến →</a></div><div class="effort-card-footer"><a class="effort-reward-link" href="#rewards">Xem điểm thưởng →</a><button type="button" class="btn" data-xp-close>Thu gọn${uiIcon('chevronUp')}</button></div></section>`;
}
async function prepareImage(file, avatar = false) {
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size>8*1024*1024) throw new Error('Chọn ảnh PNG, JPG hoặc WebP không quá 8 MB.');
  const bitmap=await createImageBitmap(file);
  try {
    if (bitmap.width*bitmap.height>40000000) throw new Error('Ảnh có độ phân giải quá lớn. Hãy chọn ảnh nhỏ hơn.');
    const canvas=document.createElement('canvas'); const context=canvas.getContext('2d');
    if (avatar) { const side=Math.min(bitmap.width,bitmap.height); canvas.width=canvas.height=384; context.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,384,384); }
    else { const ratio=Math.min(1,1600/Math.max(bitmap.width,bitmap.height)); canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);context.drawImage(bitmap,0,0,canvas.width,canvas.height); }
    let output=canvas.toDataURL('image/webp',.85);
    if(output.length>700000) output=canvas.toDataURL('image/webp',.6);
    if(output.length>700000) throw new Error('Ảnh vẫn quá lớn sau khi nén. Hãy cắt bớt vùng không cần thiết.');
    return output;
  } finally { bitmap.close(); }
}
document.addEventListener('change',async event=>{
  const input=event.target;
  if (!['feedback-files','profile-photo'].includes(input.id) || !input.files.length) return;
  if(imageBusy) { input.value=''; return toast('Đợi ảnh trước được xử lý xong nhé.'); }
  const isAvatar=input.id==='profile-photo'; const files=[...input.files];
  if(!isAvatar && feedbackImages.length+files.length>3) { input.value=''; return toast('Tối đa 3 ảnh cho mỗi nhận xét.'); }
  imageBusy=true; const status=$('#image-status'); if(status) status.textContent=t('Đang xử lý ảnh…');
  try {
    const images=[]; for(const file of files) images.push(await prepareImage(file,isAvatar));
    if(!input.isConnected) return;
    if(isAvatar) {profilePhoto=images[0];$('#profile-photo-preview').innerHTML=avatarMarkup({...personal.profile,photo:profilePhoto});}
    else {feedbackImages.push(...images);$('#attachment-preview').innerHTML=attachmentMarkup();}
  } catch(error) {toast(error.message);} finally {imageBusy=false;input.value='';if(status)status.textContent='';}
});

// Set when a signed-in session is rejected, so the sign-in screen can say why the user landed there.
let sessionNotice = '';
function login() {
  document.body.classList.remove('learning-ui');
  disposeCompanion();
  document.body.style.overflow='';
  const config = state.authConfig || {demo:true,signupEnabled:true};
  const pending = config.pendingGoogle;
  const signup = location.hash === '#signup';
  const googleMark = '<svg class="google-mark" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M21.8 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.5a4.8 4.8 0 0 1-2 3.1v2.6h3.4c2-1.8 2.9-4.4 2.9-7.6z"/><path fill="#34a853" d="M12 22c2.8 0 5.2-.9 6.9-2.5l-3.4-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.7v2.7A10.4 10.4 0 0 0 12 22z"/><path fill="#fbbc05" d="M6.2 13.6a6 6 0 0 1 0-3.2V7.7H2.7a10 10 0 0 0 0 8.6z"/><path fill="#ea4335" d="M12 6.1c1.6 0 3 .5 4.1 1.6l3-3A10 10 0 0 0 2.7 7.7l3.5 2.7C7 7.9 9.3 6.1 12 6.1z"/></svg>';
  const authErrors = { 'google-not-configured':'Đăng nhập Google chưa được cấu hình. Em có thể dùng email và mật khẩu.', 'invalid-state':'Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn. Hãy thử lại.', 'google-cancelled':'Em đã hủy đăng nhập Google. Có thể thử lại hoặc dùng email.', 'google-failed':'Chưa xác minh được tài khoản Google. Hãy thử lại.', 'link-required':'Email đã có tài khoản. Hãy đăng nhập bằng mật khẩu, sau đó chọn “Kết nối Google” trên thanh trên cùng.', 'link-mismatch':'Tài khoản Google chưa khớp với tài khoản đang kết nối.', 'signup-disabled':'Nhà trường chưa mở đăng ký. Hãy liên hệ giáo viên.', 'account-disabled':'Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.' };
  const error = authErrors[new URLSearchParams(location.search).get('authError')] || '';
  const expiredNotice = sessionNotice && !signup ? `<div class="notice neutral" role="status">${e(sessionNotice)}</div>` : '';
  const authPage = `<main class="login-shell deeptrack-auth ${signup ? 'auth-signup-page' : 'auth-login-page'}" data-lang="${getLanguage()}"><section class="login-story"><div class="login-brand-row"><img src="/fpt-school.png" alt="FPT Education · Trường Phổ thông FPT">${brand()}</div><div class="login-story-copy"><div class="eyebrow auth-eyebrow"><span class="status-dot"></span>MỖI NGÀY MỘT BƯỚC TIẾN</div><h1><span class="hero-heading-intro">Học sâu hơn. Hiểu mình hơn.</span><span class="hero-heading-accent">Tiến bộ mỗi ngày.</span></h1><p>Từ những điều đã học đến những điều em muốn hiểu hơn. Có định hướng, có thầy cô đồng hành.</p>${heroArt('login')}</div><div class="login-story-footer">${icon('book')} Không gian tự học dành cho học sinh FPT</div></section><section class="login-side"><div class="login-form"><div class="auth-intro-icon">${icon('book')}</div><h2>${signup ? 'Bắt đầu hành trình của em' : 'Chào mừng trở lại'}</h2><p>${signup ? 'Tạo tài khoản để tham gia không gian học tập.' : 'Tiếp tục hành trình học tập của em.'}</p><span class="auth-domain">FPT School · Không gian tự học</span><div class="auth-tabs" role="group" aria-label="Chọn đăng nhập hoặc đăng ký"><button type="button" data-action="auth-login" aria-pressed="${!signup}" class="${signup ? '' : 'active'}">Đăng nhập</button><button type="button" data-action="auth-signup" aria-pressed="${signup}" class="${signup ? 'active' : ''}">Đăng ký</button></div>${expiredNotice}${error ? `<div class="form-error" role="alert">${e(error)}</div>` : ''}${signup && pending ? `<div class="notice neutral">Đã xác minh Google: ${e(pending.email)}. Nhập mã lớp để hoàn tất đăng ký.</div>` : `<button type="button" class="google-button" data-action="google-login">${googleMark}${signup ? 'Đăng ký bằng Google' : 'Đăng nhập với Google'}</button><div class="auth-divider">hoặc ${signup ? 'đăng ký' : 'đăng nhập'} bằng tài khoản</div>`}${signup ? `<form id="signup-form" class="signup-form" data-auth="${pending ? 'google' : 'password'}">${field('Họ và tên', `<input name="name" autocomplete="name" maxlength="120" value="${e(pending?.name || '')}" required>`)}${field('Email', `<input type="email" name="email" autocomplete="email" maxlength="160" value="${e(pending?.email || '')}" ${pending ? 'readonly' : ''} required>`)}${!pending ? `${field('Mật khẩu', '<input type="password" name="password" autocomplete="new-password" minlength="12" maxlength="200" placeholder="Tối thiểu 12 ký tự" required>')}${field('Nhập lại mật khẩu', '<input type="password" name="confirmPassword" autocomplete="new-password" minlength="12" maxlength="200" required>')}` : ''}${field('Mã tham gia lớp', '<input name="joinCode" autocomplete="off" maxlength="120" placeholder="Nhập mã giáo viên cung cấp" required>','Tài khoản mới có vai trò học sinh. Giáo viên quản lý quyền truy cập lớp.')}<div class="form-error" role="alert"></div><button class="btn btn-primary full-width" type="submit" ${config.signupEnabled ? '' : 'disabled'}>Tạo tài khoản ${icon('arrow')}</button></form><p class="auth-foot">Đã có tài khoản? <button class="auth-link" data-action="auth-login">Đăng nhập</button></p>` : `<form id="login-form">${field('Email / tài khoản', '<input type="email" name="email" autocomplete="username" placeholder="Email được cấp hoặc đã đăng ký" required>')}${field('Mật khẩu', '<input type="password" name="password" autocomplete="current-password" placeholder="Mật khẩu DeepTrack" required>')}<div class="form-error" role="alert"></div><button class="btn btn-primary full-width" type="submit">Đăng nhập ${icon('arrow')}</button></form><p class="auth-foot">Chưa có tài khoản? <button class="auth-link" data-action="auth-signup">Đăng ký ngay</button> · <a class="auth-link" href="/gioi-thieu">Tìm hiểu DeepTrack</a></p>`}${config.demo ? `<details class="demo-box"><summary>${icon('users')}Dùng tài khoản trải nghiệm</summary><div><div class="demo-options" style="display:flex;flex-wrap:wrap;gap:8px;"><button class="btn btn-sm btn-primary" data-action="enter-admin" style="background:#0878f9;color:#fff;font-weight:600;">👑 Vào thẳng Quản trị viên (Admin)</button><button class="btn btn-sm" data-action="enter-teacher">${icon('users')}Vào thẳng Giáo viên</button><button class="btn btn-sm" data-action="enter-student">${icon('book')}Vào thẳng Học sinh</button></div><p>Mật khẩu mẫu: EduTrack2026! · Mã lớp thử: FPT10A1<br>Dữ liệu thử nghiệm, không dùng thông tin học sinh thật.</p></div></details>` : ''}<div class="login-bottom">${icon('shield')} Tài khoản DeepTrack độc lập với Edunext.</div></div></section></main>`;
  // Switching between the sign-in and sign-up tabs swaps only the form. The story panel stays in the page, so
  // Kiến and its cards keep animating instead of starting over (a removed and re-added node restarts its CSS animation).
  const currentAuth=app.querySelector('main.deeptrack-auth');
  if(currentAuth?.querySelector(':scope>.login-story')&&currentAuth.dataset.lang===getLanguage()){const holder=document.createElement('template');holder.innerHTML=authPage;const next=holder.content.firstElementChild;currentAuth.className=next.className;currentAuth.querySelector(':scope>.login-side').replaceWith(next.querySelector(':scope>.login-side'));}
  else app.innerHTML=authPage;
  $('.login-form').insertAdjacentHTML('afterbegin', '<label class="language-control">'+t('Ngôn ngữ')+' <select id="auth-language" aria-label="Language / Ngôn ngữ"><option value="vi" '+(getLanguage()==='vi'?'selected':'')+'>Tiếng Việt</option><option value="en" '+(getLanguage()==='en'?'selected':'')+'>English</option></select></label>');
  if(signup&&config.managedEnrollment){
   $('#signup-form input[name=joinCode]')?.closest('.form-field')?.remove();
   $('#signup-form input[name=name]')?.closest('.form-field')?.remove();
   $('#signup-form').insertAdjacentHTML('afterbegin','<p class="signup-next-step">Tạo tài khoản trước. Bạn sẽ khai họ tên, vai trò và lớp ở bước tiếp theo.</p>');
  }
  const authTop=document.createElement('div');authTop.className='flagship-auth-top';authTop.append($('.auth-intro-icon'),$('.language-control'));$('.login-form').prepend(authTop);
  document.querySelectorAll('.login-form input[type="password"]').forEach(input=>{const wrap=document.createElement('div');wrap.className='password-control';input.before(wrap);wrap.append(input);wrap.insertAdjacentHTML('beforeend','<button type="button" class="password-toggle" data-action="toggle-password" aria-label="Hiện mật khẩu" aria-pressed="false">Hiện</button>');});
  if(!signup)document.querySelector('#login-form').insertAdjacentHTML('beforeend','<button type="button" class="auth-help-link" data-action="login-help">Cần hỗ trợ đăng nhập?</button>');
  $('.login-form').insertAdjacentHTML('beforeend','<nav class="auth-public-links" aria-label="Thông tin DeepTrack"><a href="/about">Giới thiệu</a><a href="/privacy">Quyền riêng tư</a><a href="/terms">Điều khoản sử dụng</a></nav>');
  translateUI(app);
}

pilotUI=createPilotUI({api,getState:()=>state,showModal,e,toast});
const adminUI=createAdminUI({api,e,showModal,reload:load,toast,pilotReport:()=>pilotUI.openReport()});
const paperUI=createDocumentQuizUI({api,e,icon,field,button,showModal,toast,reload:load,getState:()=>state,openAttemptById:attemptDialog});
const retryUI=createRetryRound({api,e,button,showModal,openAttemptById:attemptDialog});
const bugUI=createBugReports({api,e,showModal,prepareImage,toast});
const communityUI=createCommunity({api,e,icon,heading,button,showModal,toast,render,getState:()=>state,prepareImage,openStudyResult:attemptDialog,openStudyFile:id=>lessonUI.openAttempt(id),robot:companionRobot});
const classroomUI=createClassroomUI({api,e,icon,showModal,toast,reload:load,getState:()=>state,resetFilters:()=>{state.filter='all';state.query='';state.teacherAssignment='all';state.teacherStatus='all';state.subjectFilter='all';resultFilters={type:'all',status:'all',q:''};features.resetFilters();}});
const features=createFeatures({api,e,icon,field,button,heading,showModal,formActions,toast,reload:load,getState:()=>state});
const lessonUI=createLessonFiles({api,e,icon,field,button,heading,showModal,formActions,toast,reload:load,render,getState:()=>state,prepareImage});
const workReviewUI=createWorkReview({api,e,field,button,showModal,formActions,reload:load,getState:()=>state,toast,openStudyChat:context=>communityUI.openStudyChat(context)});
const supportUI=createSupport({api,e,field,button,heading,showModal,formActions,reload:load,getState:()=>state,toast,prepareImage,openStudyContext:async id=>{const modal=document.querySelector('#modal');if(modal.open&&modal.dataset.studyCheckin===id)return;const files=state.fileAttempts.filter(t=>t.checkin_id===id),questions=state.attempts.filter(t=>t.checkin_id===id),f=files.find(t=>!t.submitted)||files[0],q=questions.find(t=>!t.submitted)||questions[0];if(f)await lessonUI.openAttempt(f.id);else if(q)await attemptDialog(q.id);}});
let loadRevision=0,interactionBusy=0,loadingCount=0,lastSnapshot='',lastSynced=0,livePromise=null;
function canRefreshLive(){return Boolean(state.user)&&document.visibilityState!=='hidden'&&!modal.open&&!imageBusy&&!interactionBusy&&!$('.sidebar.open')&&!document.querySelector('#app form[data-dirty]')&&!document.querySelector('#app input:focus,#app textarea:focus,#app select:focus');}
// Normally an icon with a tooltip; a load problem or offline state is shown as a visible pill.
function syncStatus(message){const node=$('#sync-status');if(!node)return;node.textContent=t(message);const button=node.closest('.sync-button');if(button){button.title=t(message);button.classList.toggle('has-issue',/^(Chưa|Đang ngoại tuyến)/.test(message));}}
async function refreshLive(){
 // Returning to the tab, closing a dialog and the timer all land here; data fetched a moment ago is not fetched again.
 if(livePromise||loadingCount||!canRefreshLive()||Date.now()-lastSynced<15000)return;
 livePromise=load({background:true}).then(()=>communityUI.refresh()).catch(()=>{if(state.user)syncStatus(navigator.onLine?'Chưa cập nhật được · Thử lại':'Đang ngoại tuyến');}).finally(()=>{livePromise=null;});return livePromise;
}
const teacherDashboard=createTeacherDashboard({getState:()=>state,e,button,showModal,api,render,toast,date});
// A question typed into "Hỏi Kiến" on the intro page waits in sessionStorage until the student is signed in.
// It is only placed in the Hỏi Kiến box; sending it stays the student's own choice.
function pendingAsk(){
 let question='';try{question=sessionStorage.getItem('deeptrack:ask')||'';sessionStorage.removeItem('deeptrack:ask');}catch{}
 if(!question||state.user?.role!=='student')return;
 if(location.hash!=='#ant')location.hash='ant';
 let tries=0;const fill=()=>{const box=$('#community-chat-form textarea');if(box){box.value=question;box.dispatchEvent(new Event('input',{bubbles:true}));box.focus();}else if(++tries<40)setTimeout(fill,100);};fill();
}
// The extension opens "#overview?phieu=<result id>" after sending a result: show that result's worksheet
// choices once, after the first full load (also when the student has to sign in first).
let pendingChoices=new URLSearchParams(location.hash.split('?')[1]||'').get('phieu');
async function load({background=false}={}) {
 const revision=++loadRevision;loadingCount++;
 const accept=()=>revision===loadRevision&&(!background||canRefreshLive());
 try{
  const me=await api('/me');if(!accept())return;
  if(state.user?.id!==me.user.id){state.adminTeachingFor=null;try{if(me.user.isAdmin){const saved=sessionStorage.getItem('deeptrack:space:'+me.user.id),requested=location.hash.slice(1),space=saved||(!['','overview','login','signup'].includes(requested)?'teaching':'admin');if(space==='teaching')state.adminTeachingFor=me.user.id;sessionStorage.setItem('deeptrack:space:'+me.user.id,space);}}catch{}}
  const waitingPlacement=me.user.managedEnrollment&&!me.user.registration&&(!me.user.isAdmin||state.adminTeachingFor===me.user.id)&&(me.user.role==='teacher'?!me.workspaces.length:!me.user.classId);
 if((me.user.isAdmin&&state.adminTeachingFor!==me.user.id)||me.user.registration||waitingPlacement){Object.assign(state,me);personal=await api('/profile');if(me.user.isAdmin)await adminUI.refresh();if(accept())render();return;}
  const teacher=me.user.role==='teacher',homeroom=me.user.workspaceRole==='homeroom';
  // One failing secondary endpoint must not look like a logout: keep the last good data and say what is stale.
  const keys=['assignments','checkins','attempts','rewards','students','questions','audit','readiness','lessons','fileAttempts','profile','support'];
  const settled=await Promise.allSettled([
   homeroom?[]:api('/assignments'),homeroom?[]:api('/checkins'),homeroom?[]:api('/attempts'),homeroom?[]:api('/rewards'),teacher?api('/students'):[],teacher&&!homeroom?api('/questions'):[],teacher&&!homeroom?api('/audit'):[],teacher?[]:api('/practice/readiness'),teacher&&!homeroom?api('/lessons'):[],homeroom?[]:api('/file-attempts'),api('/profile'),homeroom?[]:api('/support')
  ]);
  if(!accept())return;
  const sameUser=state.user?.id===me.user.id;
  const sameWorkspace=sameUser&&['classId','subject','workspaceRole'].every(key=>state.user?.[key]===me.user[key]);
  const failed=[],loaded=Object.fromEntries(keys.map((key,i)=>{if(settled[i].status==='fulfilled')return [key,settled[i].value];failed.push(key);return [key,key==='profile'?(sameUser?personal:null):(sameWorkspace?state[key]:null)||[]];}));
  if(!loaded.profile?.profile)throw settled[keys.indexOf('profile')].reason||Error('Chưa tải được hồ sơ.');
  try{await features.refresh(accept,me.user);}catch{failed.push('features');}if(!accept())return;
  if(teacher&&!homeroom){try{await teacherDashboard.refresh(me.user,accept);}catch{failed.push('dashboard');}if(!accept())return;}
  const {profile,...lists}=loaded,snapshot={...me,...lists};
  const signature=JSON.stringify([snapshot,profile,features.signature()]),changed=signature!==lastSnapshot;
  Object.assign(state,snapshot);state.loadIssues=failed;personal=profile;lastSnapshot=signature;lastSynced=Date.now();
  setLanguage(personal.profile.language);
  if(!background||changed){const y=scrollY;render();if(background)window.scrollTo({top:y,behavior:'instant'});}
  if(pendingChoices&&me.user.role==='student'){const id=pendingChoices;pendingChoices=null;if(state.checkins.some(c=>c.id===id))void worksheetChoicesDialog(id);}
  if(!background)pendingAsk();
  if(failed.length){syncStatus(navigator.onLine?'Chưa tải được một phần dữ liệu · Thử lại':'Đang ngoại tuyến');if(!background)toast('Một phần dữ liệu chưa tải được. Nội dung đang hiển thị có thể chưa mới nhất — bấm nút làm mới trên thanh trên để thử lại.');}
  else syncStatus('Đã cập nhật '+new Intl.DateTimeFormat(locale(),{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Bangkok'}).format(lastSynced));
 }finally{loadingCount--;}
}
const navItems=()=>workspaceNavigation(state.user,features.unread());
function workspaceTabs(){
 const teacher=state.user.role==='teacher',homeroom=state.user.workspaceRole==='homeroom';if(homeroom)return '';
 const groups=teacher?[[['tasks','Theo dõi'],['management','Nhiệm vụ & học sinh'],['history','Lịch sử hỗ trợ'],['challenges','Thử thách & ghi nhận']]]:[[['profile','Thông tin cá nhân'],['rewards','Thành tựu'],['extension','Kết nối Edunext'],['shop','Tùy chỉnh'],...(features.challengeCount()||state.view==='challenges'?[['challenges','Thử thách']]:[])]];
 if(['progress','support','learning-profile'].includes(state.view))return `<nav class="workspace-tabs" aria-label="Bài làm và hỗ trợ"><a href="#progress" ${state.view==='progress'?'aria-current="page"':''}>${teacher?'Bài nộp':'Kết quả'}</a>${teacher?'':`<a href="#learning-profile" ${state.view==='learning-profile'?'aria-current="page"':''}>Điều cần củng cố</a>`}<a href="#support" ${state.view==='support'?'aria-current="page"':''}>Hỏi giáo viên${state.support.filter(t=>t.status===(teacher?'waiting':'answered')).length?' ('+state.support.filter(t=>t.status===(teacher?'waiting':'answered')).length+')':''}</a></nav>`;
 const group=groups.find(g=>g.some(([route])=>route===state.view));
 return group?'<nav class="workspace-tabs" aria-label="Các mục trong trang">'+group.map(([route,label])=>`<a href="#${route}" ${route===state.view?'aria-current="page"':''}>${e(label)}</a>`).join('')+'</nav>':'';
}

let disposeCompanion=()=>{};
const companionSessions=new Map();
function mountCompanion(){
 const group=document.querySelector('.welcome-companion');if(!group)return;
 const bubble=group.querySelector('.mascot-speech'),text=group.querySelector('[data-companion-text]'),trigger=group.querySelector('.mascot-trigger'),buttons=document.querySelectorAll('[data-companion-talk]'),lines=JSON.parse(group.dataset.companionLines),key=group.dataset.companionKey;
 if(!companionSessions.has(key))companionSessions.set(key,{index:0,expires:0,shown:false,text:''});
 const session=companionSessions.get(key);let hideTimer,introTimer;
 const abort=new AbortController(),options={signal:abort.signal};
 const hide=()=>{clearTimeout(hideTimer);session.expires=0;group.classList.remove('is-speaking');bubble.setAttribute('aria-hidden','true');trigger.setAttribute('aria-expanded','false');};
 const reveal=()=>{text.textContent=session.text;group.classList.add('is-speaking');bubble.setAttribute('aria-hidden','false');trigger.setAttribute('aria-expanded','true');hideTimer=setTimeout(hide,Math.max(0,session.expires-Date.now()));};
 const speak=()=>{clearTimeout(introTimer);clearTimeout(hideTimer);session.text=lines[session.index++%lines.length];session.expires=Date.now()+4000;session.shown=true;reveal();};
 buttons.forEach(button=>button.addEventListener('click',()=>{if(button.classList.contains('mascot-trigger'))location.hash='ant';else speak();},options));group.addEventListener('keydown',event=>{if(event.key==='Escape')hide();},options);
 if(session.expires>Date.now())reveal();else if(!session.shown)introTimer=setTimeout(speak,900);const reminderTimer=setInterval(()=>{if(document.visibilityState==='visible'&&!document.querySelector('#modal[open]')&&Date.now()>=session.expires)speak();},60000);
 const kien=mountKienCompanion(group);
 disposeCompanion=()=>{clearTimeout(hideTimer);clearTimeout(introTimer);clearInterval(reminderTimer);abort.abort();kien.dispose();};
}

window.render = render;
function render() {
  window.adminUI = adminUI;

  disposeCompanion();
  if (!state.user) return login();
  if(state.user.isAdmin&&state.adminTeachingFor!==state.user.id){document.body.classList.remove('learning-ui');app.innerHTML=adminUI.page(state.user);adminUI.filterClasses();mountAccountControls();return;}
  if(state.user.registration){document.body.classList.remove('learning-ui');app.innerHTML=registrationPage(state.user,{e,icon,button,editing:state.editRegistration,classOptions:state.classOptions||[]});return;}
  if(state.user.managedEnrollment&&(state.user.role==='teacher'?!state.workspaces.length:!state.user.classId)){document.body.classList.remove('learning-ui');app.innerHTML=`<main class="approval-screen">${brand()}<section><h1>Đã duyệt tài khoản</h1><p>Admin đang xếp lớp hoặc phân công cho bạn. Lớp sẽ hiện tại đây khi được cập nhật.</p><div class="approval-actions">${button('Kiểm tra trạng thái','registration-status','',true)}${state.user.isAdmin?button('Về quản trị','space-admin'):''}${button('Đăng xuất','logout')}</div></section></main>`;return;}
  document.body.classList.add('learning-ui');
  document.documentElement.classList.toggle('reduce-motion', Boolean(personal.profile.reducedMotion));
  const items=navItems(),requested=location.hash.slice(1)||'overview',route=workspaceRoute(state.user,requested);state.view=route.view;
  if(state.view!==requested)history.replaceState(null,'','/#'+state.view);
  const current=items.find(item=>item[0]===route.parent)[2];
  app.innerHTML=`<a class="skip-link" href="#main-content" data-skip-link>Bỏ qua tới nội dung</a><aside class="sidebar" id="app-navigation" aria-label="Điều hướng chính"><div class="brand-header"><img class="brand-logo" src="/fpt-school.png" alt="FPT Education · Trường Phổ thông FPT">${brand()}</div><button class="icon-button sidebar-close" data-action="menu-close" aria-label="Thu gọn thanh bên" title="Thu gọn thanh bên">${icon('panelClose')}</button><div class="workspace student-context"><span class="workspace-mark">${icon('book')}</span><div class="workspace-copy"><strong>Lớp ${e(state.user.classId)}</strong><div class="muted">${state.user.role==='student'?'Không gian học sinh':'Giáo viên bộ môn'}</div></div></div><div class="nav-label">HỌC TẬP & ĐỒNG HÀNH</div><nav>${items.map(([view,symbol,label])=>`<a href="#${view}" class="nav-item ${route.parent===view?'active':''}" ${route.parent===view?'aria-current="page"':''}>${icon(symbol)}${label}${view==='tasks'&&state.user.role==='student'?`<span class="nav-count">${state.assignments.length}</span>`:view==='progress'&&state.user.role==='teacher'&&state.fileAttempts.some(t=>t.submitted&&!t.graded)?`<span class="nav-count" aria-label="Bài chờ chấm">${state.fileAttempts.filter(t=>t.submitted&&!t.graded).length}</span>`:''}</a>`).join('')}</nav><div class="sidebar-bottom"><div class="profile"><a class="profile-link" href="#profile" aria-label="Mở hồ sơ cá nhân">${avatarMarkup()}</a><div><div class="sidebar-name-row"><a href="#profile" class="profile-name user-display-name ${e(userNameClass(personal.profile.nameStyle))}">${e(state.user.name)}</a>${userTitleBadge()}</div><div class="muted">${state.user.role==='student'?'Học sinh':'Giáo viên'} · ${e(state.user.classId)}</div></div><button class="icon-button" data-action="logout" aria-label="Đăng xuất">${icon('logout')}</button></div></div></aside><button class="nav-backdrop" data-action="menu-close" aria-label="Đóng menu" tabindex="-1"></button><main class="main" id="main-content"><header class="topbar"><button class="icon-button mobile-toggle" data-action="menu" aria-label="Mở thanh bên" title="Mở thanh bên" aria-controls="app-navigation" aria-expanded="false">${icon('panelOpen')}</button><div class="breadcrumb"><span class="breadcrumb-root">Không gian học tập <span aria-hidden="true">/</span></span><strong>${current}</strong></div><div class="top-tools">${state.user.isAdmin?button('Quản trị viên','space-admin'):''}${state.user.role==='student'?xpMenu():''}<button type="button" class="sync-button" data-action="refresh-data" aria-label="Cập nhật dữ liệu">${uiIcon('refresh')}<span id="sync-status" aria-live="polite">Cập nhật</span></button><div class="today">${icon('calendar')}${new Intl.DateTimeFormat(locale(),{day:'numeric',month:'long',timeZone:'Asia/Bangkok'}).format(new Date())}</div><a class="profile-link" href="#profile" aria-label="Mở hồ sơ cá nhân">${avatarMarkup()}</a></div></header><div class="content">${workspaceTabs()}${content()}<footer class="footer"><span>${icon('shield')}${state.demo?'Dữ liệu thử nghiệm':'Dữ liệu học tập được phân quyền'} · DeepTrack</span><span>Mỗi bước học đều có ý nghĩa.</span></footer></div></main>`;
  if(state.user.role==='teacher'&&state.workspaces?.length){const multiple=state.workspaces.length>1;$('.workspace').innerHTML=`<div class="workspace-context"><span class="workspace-caption">${state.user.workspaceRole==='homeroom'?'CHỦ NHIỆM':'KHÔNG GIAN GIẢNG DẠY'}</span><div class="context-picker ${multiple?'switchable':''}"><span class="context-icon">${icon('users')}</span><span class="context-copy"><strong>Lớp ${e(state.user.classId)}</strong><small>${state.user.workspaceRole==='homeroom'?'Giáo viên chủ nhiệm':e(state.user.subject)}</small></span>${multiple?'<span class="context-chevron" aria-hidden="true">'+uiIcon('chevronDown')+'</span>':''}<label class="sr-only" for="workspace-picker">Chọn lớp môn hoặc vai trò</label><select id="workspace-picker" aria-label="Chọn lớp môn hoặc vai trò" ${multiple?'':'disabled'}>${state.workspaces.map((w,i)=>`<option value="${i}" ${w.classId===state.user.classId&&w.subject===state.user.subject&&w.kind===state.user.workspaceRole?'selected':''}>${e(w.classId)} · ${w.kind==='homeroom'?'Chủ nhiệm':e(w.subject)}</option>`).join('')}</select></div>${multiple?'<span class="context-hint">Chọn để chuyển lớp hoặc môn</span>':''}</div>`;}

  if(state.view==='profile'){const footer=$('.content>.footer');(footer||$('.content')).insertAdjacentHTML(footer?'beforebegin':'beforeend',`<section class="panel academic-settings"><div class="panel-header"><h2>${t('Cài đặt lớp & học kỳ')}</h2></div><div class="academic-settings-slot"></div></section>`);}
  classroomUI.mount();
  mountAcademicFilters(state,{api,reload:load,reset:()=>{state.filter="all";state.query="";resultFilters={type:"all",status:"all",q:""};features.resetFilters();},error:toast});
  if(state.workspaces?.some(w=>w.classId===state.user.classId&&(state.user.role==='student'||w.subject===state.user.subject&&w.kind===state.user.workspaceRole)&&w.archivedAt))$('.content').insertAdjacentHTML('afterbegin','<div class="notice neutral" role="status">Lớp đã lưu trữ · Chỉ xem lại bài, tiến độ và lịch sử. Quản trị viên có thể khôi phục khi cần.</div>');
  if(state.user.role==='student'&&state.view==='tasks')$('.content').insertAdjacentHTML('afterbegin',summaryStrip());
  if(state.user.role==='student'&&state.view==='progress')$('.content').insertAdjacentHTML('afterbegin',`<div class="compact-subject-filter"><label for="student-subject">Môn học</label><select id="student-subject"><option value="all" ${state.subjectFilter==='all'?'selected':''}>Tất cả môn</option>${subjects.map(s=>`<option value="${s.id}" ${state.subjectFilter===s.id?'selected':''}>${s.name}</option>`).join('')}</select></div>`);
  if(state.user.role==='student') {
    const examBanner = activeExamBannerMarkup();
    if (examBanner) $('.content').insertAdjacentHTML('afterbegin', examBanner);
    if (!window._examAutoRestored && !modal.open) {
      window._examAutoRestored = true;
      try {
        const saved = JSON.parse(localStorage.getItem('edutrack:active-exam') || 'null');
        const openQ = state.attempts.find(t => !t.submitted && (!saved?.id || t.id === saved.id));
        const openF = state.fileAttempts.find(t => !t.submitted && (!saved?.id || t.id === saved.id));
        if (saved && (openQ || openF)) {
          setTimeout(() => {
            if (openQ) void attemptDialog(openQ.id);
            else if (openF) void lessonUI.openAttempt(openF.id);
            toast('Đã tự động khôi phục phòng thi đang làm dở của em!');
          }, 120);
        }
      } catch {}
    }
  }
  if(state.view==='profile') { $('.content>.profile-layout')?.insertAdjacentHTML('afterend',`<section class="panel spaced"><div class="panel-header"><h2>Bảo mật tài khoản</h2></div><div class="panel-body">${googleLinkMarkup()}${button('Đổi mật khẩu','feature-password')}${state.user.workspaceRole==='homeroom'?button('Quản lý tài khoản lớp','feature-homeroom-accounts'):''}<p class="small muted spaced">${state.user.role==='student'?'Quên mật khẩu? Liên hệ giáo viên để xác minh và cấp lại qua kênh của lớp. Chưa có dịch vụ gửi email khôi phục.':'Quên mật khẩu? Liên hệ quản trị viên của trường để được đặt lại. Chưa có dịch vụ gửi email khôi phục.'}</p></div></section>`); }
  document.querySelectorAll('[data-height]').forEach(el=>el.style.height=`${Number(el.dataset.height)}%`);
  document.querySelectorAll('[data-width]').forEach(el=>el.style.width=`${Number(el.dataset.width)}%`);
  document.querySelectorAll('.table-wrap').forEach(el=>{el.tabIndex=0;el.setAttribute('role','region');el.setAttribute('aria-label','Bảng dữ liệu, có thể cuộn ngang');});
  const siteHeader=document.createElement('header');siteHeader.className='site-header';
  const primary=items.filter(([id])=>['overview','tasks','lessons','progress','parent-reports'].includes(id));
  siteHeader.innerHTML=`<div class="site-brand"><a href="#overview" class="site-brand-link"><img src="/fpt-school.png" alt="Trường Phổ thông FPT"><span><strong class="brand-d">${brandWord()}</strong><small>Học sâu hơn – Hiểu mình hơn – Tiến bộ mỗi ngày.</small></span></a></div>${sidebarCollapsed?`<nav class="site-primary-nav" aria-label="Điều hướng nhanh">${primary.map(([id,symbol,label])=>`<a href="#${id}" class="${state.view===id?'active':''}" ${state.view===id?'aria-current="page"':''}>${e(label)}</a>`).join('')}</nav>`:'<span class="site-primary-nav" aria-hidden="true"></span>'}<div class="site-header-tools"></div>`;
  app.prepend(siteHeader);const siteBrand=siteHeader.querySelector('.site-brand'),menu=$('.mobile-toggle');if(menu)siteBrand.prepend(menu);
  const tools=$('.top-tools');if(tools){tools.querySelector('a[href="#profile"]')?.remove();siteHeader.querySelector('.site-header-tools').append(tools);tools.insertAdjacentHTML('beforeend',`<a class="site-notifications icon-button" href="#notifications" aria-label="Thông báo">${icon('bell')}${features.unread()?'<span class="site-unread-dot"></span>':''}</a>`);}
  mountAccountControls();
  syncNavigation(); translateUI(app); mountCompanion();communityUI.mount();
  resumeDecorativeLoops(app);
  mountSymbolInputs(app);
  void mountMathText(app);
}
function syncNavigation() {
  const sidebar=$('.sidebar');if(!sidebar)return;
  const mobile=matchMedia('(max-width:760px)').matches,open=mobile&&sidebar.classList.contains('open'),collapsed=!mobile&&sidebarCollapsed;
  document.body.classList.toggle('sidebar-collapsed',collapsed);
  sidebar.inert=mobile?!open:collapsed;
  $('.main').inert=open;$('.nav-backdrop').classList.toggle('open',open);
  const toggleLabel=t(mobile?'Mở menu':collapsed?'Mở thanh bên':'Thu gọn thanh bên'),closeLabel=t(mobile?'Đóng menu':'Thu gọn thanh bên');
  $('.mobile-toggle').setAttribute('aria-expanded',String(mobile?open:!collapsed));
  $('.mobile-toggle').setAttribute('aria-label',toggleLabel);
  $('.mobile-toggle').setAttribute('title',toggleLabel);
  $('.sidebar-close').setAttribute('aria-label',closeLabel);
  $('.sidebar-close').setAttribute('title',closeLabel);
  document.body.style.overflow=open?'hidden':'';
}
function setNavigation(open) {
  const sidebar=$('.sidebar');if(!sidebar)return;
  if(!matchMedia('(max-width:760px)').matches){sidebarCollapsed=!open;try{localStorage.setItem('study-sidebar-collapsed',String(sidebarCollapsed));}catch{}syncNavigation();(open?$('.sidebar-close'):$('.mobile-toggle'))?.focus();return;}
  sidebar.classList.toggle('open',open);syncNavigation();
  if(open) $('.sidebar-close').focus();else $('.mobile-toggle')?.focus();
}
function heading(title, subtitle, actions = '') { return `<div class="page-heading"><div><h1>${title}</h1><p>${subtitle}</p></div><div class="heading-actions">${actions}</div></div>`; }
function content() {
  const communityPage=communityUI.page(state.view);if(communityPage!==null)return communityPage;
  const supportPage=supportUI.page(state.view);if(supportPage!==null)return supportPage;
  if(state.view==='tasks'&&state.user.role==='teacher')return features.page('monitoring');
  const lessonPage=lessonUI.page(state.view);if(lessonPage!==null)return lessonPage;
  const feature=features.page(state.view);if(feature!==null)return feature;
  if (state.view === 'overview') return state.user.role === 'teacher' ? teacherOverview() : studentOverview();
  if (state.view === 'profile') return profilePage();
  if (state.view === 'shop') return shopPage();
  if (state.view === 'tasks') return tasksPage();
  if (state.view === 'questions') return questionsPage();
  if (state.view === 'extension') return extensionPage();
  if (state.view === 'rewards') return rewardsPage();
  if (state.view === 'history') return historyPage();
  return progressPage();
}
function stat(label, value, unit, note, symbol) { return `<div class="stat"><div class="stat-top">${label}<span class="stat-icon">${icon(symbol)}</span></div><div class="stat-value">${value}<small>${unit}</small></div><div class="stat-note">${note}</div></div>`; }
function studentStats() {
  const scope=studentScope(),done = scope.checkins.length; const avg = average(scope.checkins); const xp = state.rewards.reduce((s,r) => s+r.xp,0); const count = scope.attempts.filter(a => a.submitted).length+(scope.fileAttempts||[]).filter(t=>t.graded).length;
  return `<div class="stats">${stat('Nhiệm vụ đã ghi nhận', done, `/ ${scope.assignments.length}`, 'Ghi nhận kết quả từ Edunext', 'check')}${stat('Điểm Edunext trung bình', avg ?? '—', avg === null ? '' : '/ 100', 'Tính từ các kết quả đã nhập', 'chart')}${stat('Phiếu đã hoàn thành', count, 'phiếu', 'Từng bước củng cố kiến thức', 'book')}${stat('Điểm thưởng của em', xp, 'XP', 'Tổng XP của em ở tất cả môn', 'star')}</div>`;
}
function taskList(filter='all') {
  // Closed tasks the student never started are hidden; closed tasks with a record stay readable.
  let tasks=studentScope().assignments.filter(a=>!a.closed||state.checkins.some(c=>c.assignment_id===a.id));const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
  if(filter==='todo')tasks=tasks.filter(a=>!state.checkins.some(c=>c.assignment_id===a.id));
  if(filter==='done')tasks=tasks.filter(a=>state.checkins.some(c=>c.assignment_id===a.id));
  const card=a=>{
    const c=state.checkins.find(c=>c.assignment_id===a.id);
    const open=c&&[...state.attempts,...state.fileAttempts].find(t=>t.checkin_id===c.id&&!t.submitted);
    const ready=c&&state.readiness.some(r=>r.level===c.level&&(!r.assignmentId||r.assignmentId===c.assignment_id)&&r.ready);
    const status=c ? c.completed?pill('Đã hoàn tất','green'):c.needs_teacher?pill('Chờ giáo viên','orange'):open?pill('Đang làm phiếu','blue'):ready?pill('Có thể luyện tập','blue'):pill('Phiếu đang chuẩn bị','gray') : a.due<today?pill('Quá hạn · chưa ghi nhận','red'):pill('Chưa ghi nhận','gray');const closed=a.closed?pill('Đã đóng','gray'):'';
    return `<article class="task"><span class="subject-icon subject-${subjectStyle(a.subject)[0]}">${icon(subjectStyle(a.subject)[1])}</span><div class="task-info"><h3>${e(a.title)}</h3><div class="task-meta"><span>${e(a.subject)}</span><span>Hạn ${date(a.due)}</span></div></div><div class="task-right">${c?`<span class="score-chip">${c.score}<small>/100</small></span>`:''}${closed}${status}${a.closed&&!c?'':button(c?'Xem':'Ghi nhận',c?'checkin-detail':'checkin',c?c.id:a.id)}</div></article>`;
  };
  if(!tasks.length)return empty('Chưa có nhiệm vụ ở mục này','Khi giáo viên giao bài hoặc em ghi nhận kết quả, dữ liệu sẽ xuất hiện tại đây.');
  // A short list stays flat. A long one is grouped so today's work is not buried under old tasks:
  // in progress first, then what is coming due, with overdue and finished tasks folded away.
  if(tasks.length<=6)return tasks.map(card).join('');
  const record=a=>state.checkins.find(c=>c.assignment_id===a.id),byDue=(x,y)=>String(x.due).localeCompare(String(y.due));
  const groups=[
    ['Đang làm',tasks.filter(a=>record(a)&&!record(a).completed).sort(byDue),true],
    ['Sắp đến hạn',tasks.filter(a=>!record(a)&&a.due>=today).sort(byDue),true],
    ['Quá hạn · chưa ghi nhận',tasks.filter(a=>!record(a)&&a.due<today).sort((x,y)=>byDue(y,x)),false],
    ['Đã xong',tasks.filter(a=>record(a)?.completed).sort((x,y)=>byDue(y,x)),false]
  ].filter(([,items])=>items.length);
  // If everything left is folded (only overdue or finished tasks), open the first group.
  if(!groups.some(([,,open])=>open))groups[0][2]=true;
  return groups.map(([label,items,open])=>`<details class="task-group" ${open?'open':''}><summary><span>${label}</span><span class="task-group-count">${items.length}</span></summary>${items.length>6?items.slice(0,5).map(card).join('')+`<details class="task-group task-more"><summary><span>Xem thêm ${items.length-5} nhiệm vụ</span></summary>${items.slice(5).map(card).join('')}</details>`:items.map(card).join('')}</details>`).join('');
}
function tasksPanel() {
  return `<section class="panel lesson-list"><div class="panel-header"><div><h2>Bài học của em</h2><p>Kết quả Edunext và trạng thái ôn tập</p></div><span class="lesson-count-chip">${studentScope().assignments.length} bài</span></div><div class="tabs" role="group" aria-label="Lọc nhiệm vụ">${[['all','Tất cả'],['todo','Chưa ghi nhận'],['done','Đã ghi nhận']].map(([value,label])=>`<button class="tab ${state.filter===value?'active':''}" data-action="filter" data-id="${value}" aria-pressed="${state.filter===value}">${label}</button>`).join('')}</div>${taskList(state.filter)}</section>`;
}
function insightPanel(){
 const scope=studentScope(),next=learningNext(scope),c=next.checkin||scope.checkins[0],a=scope.assignments.find(a=>a.id===c?.assignment_id),analysis=c?.analysis;
 if(!c)return `<section class="panel feedback-empty"><div class="panel-header"><h2>${icon('spark')}Phản hồi & hỗ trợ</h2></div><div class="panel-body"><div class="feedback-emblem" aria-hidden="true">${icon('spark')}</div><h3>Bắt đầu từ điều em vừa học</h3><p>Ghi nhận kết quả Edunext để biết bước ôn tập tiếp theo và nhận hỗ trợ từ thầy cô.</p><ol class="learning-steps"><li><span>1</span><div><strong>Ghi nhận kết quả</strong><small>Điểm, nhận xét và điều em còn thấy khó.</small></div></li><li><span>2</span><div><strong>Luyện đúng bài</strong><small>Mở phiếu giáo viên đã chuẩn bị cho em.</small></div></li><li><span>3</span><div><strong>Xem phản hồi, tiến thêm một bước</strong><small>Hỏi cụ thể ngay cạnh câu đang làm.</small></div></li></ol><div class="feedback-note">${icon('shield')}Hỗ trợ bám theo bài em đang học.</div></div></section>`;
 const files=(scope.fileAttempts||[]).filter(t=>t.checkin_id===c.id),pending=files.find(t=>t.submitted&&!t.graded),openFile=files.find(t=>!t.submitted),openQuiz=scope.attempts.find(t=>t.checkin_id===c.id&&!t.submitted),ready=scope.readiness.find(r=>r.level===c.level&&(!r.assignmentId||r.assignmentId===c.assignment_id))?.ready;
 let title='',text='',cta='';
 if(c.completed){title='Đã hoàn tất bài này';text='Em có thể xem lại bài làm và phản hồi của thầy cô.';cta='<a class="btn full-width" href="#progress">Xem kết quả</a>';}
 else if(pending){title='Bài đã nộp · Chờ giáo viên chấm';text='Em đã gửi phiếu '+pending.level+'-'+pending.slot+'. Điểm và nhận xét sẽ xuất hiện khi thầy cô chấm xong.';cta=button('Xem bài đã nộp','lesson-file-open',pending.id);}
 else if(c.needs_teacher){title='Chờ giáo viên chọn bước tiếp theo';text='Kết quả hiện tại đã được gửi để thầy cô xem xét. Em có thể hỏi thêm về phần còn vướng.';cta='<a class="btn full-width" href="#progress">Xem bài và phản hồi</a>';}
 else if(openFile||openQuiz){title='Tiếp tục phiếu đang làm';text='Đề và phần bài làm của em vẫn ở đúng bài này.';cta=button('Tiếp tục làm bài',openFile?'lesson-file-open':'attempt',(openFile||openQuiz).id,true);}
 else if(ready){title='Phiếu mức '+c.level+' đã sẵn sàng';text='Mở phiếu của bài này, làm bài rồi gửi để nhận phản hồi.';cta=button('Chọn phiếu đề xuất',a?.practice_mode==='files'?'lesson-start':'start-attempt',c.id,true);}
 else{title='Giáo viên đang chuẩn bị phiếu';text='Kết quả đã lưu. Em có thể gửi câu hỏi cụ thể để thầy cô biết phần cần hỗ trợ.';}
 const reviewed=c.teacherFeedback?.summary||files.find(t=>t.graded)?.teacher_comment,summary=reviewed||(analysis?.groups?.length||analysis?.mode==='ai'?analysis.summary:'');
 return `<section class="panel"><div class="panel-header"><h2>${icon('spark')}Phản hồi & hỗ trợ</h2>${pill(c.score+'/100','blue')}</div><div class="panel-body"><p class="small muted" translate="no">${e(a?.title)}</p><div class="action-guidance spaced"><h3>${e(title)}</h3><p>${e(text)}</p>${cta}</div>${summary?`<div class="insight spaced" translate="no"><strong>${reviewed?'Phản hồi của giáo viên':'Gợi ý từ nhận xét bài học'}</strong><p class="spaced">${e(summary)}</p></div>`:''}<div class="support-entry spaced">${button('Cần giúp đỡ về bài này','support-open',c.id)}</div><details class="secondary-details spaced"><summary>Cách đề xuất phiếu</summary><p class="small muted">Điểm xác định mức ${c.level}; nhận xét và tự đánh giá giúp giáo viên chọn cách hỗ trợ. Hệ thống không xác định nguyên nhân sai chỉ từ điểm. ${analysis?.mode==='ai'?'Gợi ý AI cần được kiểm tra lại.':''}</p></details></div></section>`;
}

function levelForDisplay(score){return score>=85?1:score>=70?2:score>=50?3:4;}
function resultHistoryDialog(){
 const scope=studentScope(),titleFor=id=>scope.assignments.find(a=>a.id===id)?.title||'Bài học',assignmentFor=t=>scope.checkins.find(c=>c.id===t.checkin_id)?.assignment_id;
 const rows=[...scope.checkins.map(c=>({id:c.id,key:'checkin:'+c.id,title:titleFor(c.assignment_id),time:c.created,score:c.score,label:'Điểm Edunext',kind:'checkin',action:'checkin-detail'})),...scope.attempts.filter(t=>t.submitted).map(t=>({id:t.id,key:'questions:'+t.id,title:titleFor(assignmentFor(t)),time:t.submitted,score:t.score,label:'Phiếu trắc nghiệm',kind:'questions',action:'attempt'})),...scope.fileAttempts.filter(t=>t.submitted).map(t=>({id:t.id,key:'files:'+t.id,title:titleFor(assignmentFor(t)),time:t.graded||t.submitted,score:t.graded?t.score:null,label:t.graded?'Phiếu Word/PDF':'Word/PDF · Chờ chấm',kind:'files',action:'lesson-file-open'}))].sort((a,b)=>b.time.localeCompare(a.time));
 const when=value=>new Intl.DateTimeFormat(locale(),{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Bangkok'}).format(new Date(value));
 showModal('Lịch sử kết quả',`<section class="result-history"><p class="small muted">Các kết quả Edunext đã ghi nhận và các lượt phiếu đã nộp, mới nhất ở trên. Theo môn đang chọn.</p>${rows.length?`<div class="result-history-list">${rows.map(r=>`<article class="result-history-row" data-history-kind="${r.kind}"><time datetime="${e(r.time)}">${e(when(r.time))}</time><div class="result-history-content"><strong translate="no">${e(r.title)}</strong><span class="pill ${r.kind==='checkin'?'blue':'green'}">${e(r.label)}</span></div><strong class="result-history-score">${Number.isFinite(r.score)?r.score+'<small>/100</small>':'—'}</strong>${button('Xem chi tiết',r.action,r.id)}</article>`).join('')}</div>`:'<div class="empty"><h3>Chưa có kết quả</h3><p>Ghi nhận điểm Edunext hoặc nộp một phiếu để xem lịch sử tại đây.</p></div>'}</section>`);
}

function chartPanel(){
 const scope=studentScope(),rows=[...scope.checkins].sort((a,b)=>a.created.localeCompare(b.created)).slice(-5),practice=[...scope.attempts.filter(t=>t.submitted&&Number.isFinite(t.score)),...scope.fileAttempts.filter(t=>t.graded&&Number.isFinite(t.score))].sort((a,b)=>(b.graded||b.submitted).localeCompare(a.graded||a.submitted))[0];
 const points=[...rows.map(r=>({score:r.score,label:date(r.created),title:dateTime(r.created),practice:false})),...(practice?[{score:practice.score,label:t('Phiếu'),title:dateTime(practice.graded||practice.submitted),practice:true}]:[])];
 return `<section class="panel recent-results"><div class="panel-header"><h2>Kết quả gần đây</h2><button type="button" class="section-link result-history-link" data-action="result-history">Xem lịch sử →</button></div><div class="panel-body">${points.length?`<div class="chart" role="img" aria-label="${e(points.map(r=>r.label+': '+r.score+'/100').join('; '))}">${points.map(r=>`<div class="bar-col" title="${e((r.practice?t('Điểm phiếu luyện tập mới nhất'):t('Điểm Edunext'))+' · '+r.title)}"><span class="bar-value ${r.practice?'practice-value':''}">${r.score}</span><div class="bar ${r.practice?'bar-emerald':''}" data-height="${r.score*.7}"></div><span class="bar-label">${e(r.label)}</span></div>`).join('')}</div>${practice?'<div class="recent-series-legend"><span><i></i>Điểm Edunext</span><span><i class="practice-dot"></i>Phiếu luyện tập</span></div>':''}<p class="small muted spaced">Các bài có thể khác độ khó; điểm tăng chưa đủ để kết luận năng lực tăng.</p>`:'<div class="chart-empty">Chưa có kết quả. Sau lần ghi nhận đầu tiên, hành trình học tập của em sẽ xuất hiện ở đây.</div>'}</div></section>`;
}

function rewardsPanel() {
  const xp=personal.earned,level=personal.level||1,start=personal.levelStart||0,next=personal.nextLevelXP||50,rankInfo=antRankInfo(level,true),nextRank=antRankInfo(level+1,true);
  return `<section class="panel"><div class="panel-header"><h2>Nỗ lực được ghi nhận</h2>${icon('star')}</div><div class="panel-body"><div class="xp-total"><div class="xp-medal">${icon('star')}</div><div><strong>${xp} <small>XP</small></strong><div class="spaced-xs">${userTitleBadge('student',level)}</div></div></div><div class="progress"><span data-width="${next ? Math.min(100, (xp-start)/(next-start)*100) : 100}"></span></div><div class="progress-caption"><span>${e(getLanguage()==='en'?rankInfo.en:rankInfo.vi)}</span><span>${next ? `${getLanguage()==='en'?'Remaining':'Còn'} ${next-xp} XP → ${e(getLanguage()==='en'?nextRank.en:nextRank.vi)}` : 'Duy trì hành trình của em'}</span></div>${state.rewards.slice(0,3).map(r => `<div class="reward-item">${icon('check')}<span>${e(r.reason)}</span><strong>+${r.xp} XP</strong></div>`).join('') || '<p class="small muted spaced">Hoàn thành check-in đầu tiên để nhận 5 XP.</p>'}</div></section>`;
}
function nextLearningPanel() {
  const scope=studentScope(),next=learningNext(scope),c=next.checkin,a=next.assignment||scope.assignments.find(a=>a.id===c?.assignment_id);
  let body='';
  if(next.kind==='checkin') {
    const fresh=scope.assignments.filter(a=>!a.closed&&!scope.checkins.some(c=>c.assignment_id===a.id));
    body=`<form id="quick-checkin-form">${field('Bài học',`<select name="assignmentId" required>${fresh.map(item=>`<option value="${e(item.id)}">${e(assignmentOptionLabel(item))}</option>`).join('')}</select>`)}<div class="quick-checkin-main">${field('Điểm Edunext /100','<input name="score" type="number" min="0" max="100" step="0.1" required placeholder="Ví dụ: 72">')}${field('Em đang vướng ở đâu?','<textarea name="difficulty" maxlength="500" rows="2" placeholder="Viết ngắn phần em còn chưa hiểu…"></textarea>')}</div><details class="quick-checkin-optional"><summary>Thêm nhận xét hoặc tự đánh giá <span>Không bắt buộc</span></summary><div>${field('Nhận xét Edunext','<textarea name="feedback" maxlength="6000" rows="2" placeholder="Dán nhận xét từ bài học nếu có…"></textarea>')}${field('Mức độ hiểu',`<select name="understanding"><option value="">Chưa tự đánh giá</option>${options(['Hiểu rất rõ','Khá hiểu','Chưa chắc','Chưa hiểu'],'')}</select>`)}<button type="button" class="btn quick-checkin-detail" data-action="checkin" data-id="${e(a.id)}">Thêm ảnh nhận xét</button></div></details><p class="source-note">Điểm do em nhập · Chưa xác thực trực tiếp với Edunext.${state.authConfig?.aiConfigured===false?'':' Nhận xét và phần em ghi có thể được gửi tới OpenAI (không kèm tên em) để gợi ý bước học tiếp.'}</p><div class="form-error" role="alert"></div><button type="submit" class="btn btn-primary full-width">Lưu & xem bước tiếp theo ${icon('arrow')}</button></form>`;
  } else if(['file-resume','file-practice'].includes(next.kind)) {
    body=`${pill(next.kind==='file-resume'?'Phiếu Word/PDF đang làm':'Phiếu Word/PDF đã sẵn sàng','blue')}<h3 translate="no">${e(a?.lesson_title||a?.title)}</h3><p>Tải đúng phiếu do giáo viên phát hành, làm bài rồi nộp chữ hoặc file. Giáo viên chấm và phản hồi; hệ thống không tự chấm Word/PDF.</p>${button(next.kind==='file-resume'?'Tiếp tục phiếu Word/PDF':'Chọn phiếu đề xuất',next.kind==='file-resume'?'lesson-file-open':'lesson-start',next.attempt?.id||c.id,true,'arrow')}`;
  } else if(['resume','practice'].includes(next.kind)) {
    // After a worksheet that did not reach the threshold, say what just happened before offering the next one.
    const last=next.kind==='practice'?[...state.attempts].filter(t=>t.checkin_id===c?.id&&t.submitted).sort((x,y)=>String(y.submitted).localeCompare(String(x.submitted)))[0]:null;
    const below=last&&Number.isFinite(a?.threshold)&&last.score<a.threshold;
    if(last) body=`${pill(below?'Phiếu vừa nộp chưa đạt ngưỡng':'Sẵn sàng phiếu tiếp theo',below?'orange':'blue')}<h3 translate="no">${e(a?.title)}</h3><p><strong>Phiếu vừa nộp: ${e(last.score)}/100</strong>${below?` · cần ${e(a.threshold)}/100 để hoàn thành mức này`:''}. Xem lại các câu chưa đúng cùng lời giải của thầy cô, hỏi Kiến về câu còn vướng, rồi làm phiếu tiếp theo.</p><div class="next-actions">${button('Xem lại câu chưa đúng','attempt',last.id,true,'arrow')}${button('Chọn phiếu tiếp theo','start-attempt',c.id)}</div>`;
    else body=`${pill(next.kind==='resume'?'Phiếu đang làm':'Sẵn sàng luyện tập','blue')}<h3 translate="no">${e(a?.title)}</h3><p>${next.kind==='resume'?'Tiếp tục từ các câu trả lời đã lưu trên thiết bị này.':'Làm phiếu do giáo viên duyệt, sau đó xem lời giải và phản hồi.'}</p>${button(next.kind==='resume'?'Tiếp tục phiếu':'Chọn phiếu đề xuất',next.kind==='resume'?'attempt':'start-attempt',next.attempt?.id||c.id,true,'arrow')}`;
  } else if(next.kind==='waiting') {
    body=`${pill('Chờ giáo viên xem xét','orange')}<h3 translate="no">${e(a?.title)}</h3><p>Em đã hoàn thành bước hiện tại. Thầy cô sẽ xem kết quả trước khi chuyển mức hoặc mở thêm lượt. Trong lúc chờ, em có thể ôn lại các câu sai.</p>${(()=>{const last=[...state.attempts].filter(t=>t.checkin_id===c?.id&&t.submitted).sort((x,y)=>String(y.submitted).localeCompare(String(x.submitted)))[0];return last?`<div class="next-actions">${button('Xem lời giải bài vừa nộp','attempt',last.id,true,'arrow')}${button('Ôn câu sai cùng Kiến','work-analysis','questions|'+last.id,false,'spark')}</div>`:'<a class="btn full-width" href="#progress">Xem lại bài đã nộp</a>';})()}`;
  } else if(next.kind==='preparing') {
    body=`${pill('Phiếu đang được chuẩn bị','gray')}<h3 translate="no">${e(a?.title)}</h3><p>Kết quả đã được lưu. Giáo viên đang chuẩn bị nội dung phù hợp cho mức này. Em chưa cần làm thêm để giữ chuỗi ngày.</p>${button('Xem kết quả đã lưu','checkin-detail',c.id)}`;
  } else {
    body=`${pill(next.kind==='empty'?'Chưa có nhiệm vụ':'Đã hoàn tất','green')}<h3>${next.kind==='empty'?'Chờ bài học đầu tiên':'Em đã hoàn thành các nhiệm vụ hiện có'}</h3><p>${next.kind==='empty'?'Thầy cô sẽ giao nhiệm vụ tại đây. Em có thể hoàn thiện hồ sơ trong lúc chờ.':'Hãy nghỉ ngơi hoặc xem lại lời giải. Khi có nhiệm vụ mới, em sẽ thấy bước tiếp theo tại đây.'}</p><a class="btn full-width" href="#${next.kind==='empty'?'profile':'progress'}">${next.kind==='empty'?'Xem hồ sơ':'Xem lại hành trình'}</a>`;
  }
  return `<section class="panel next-learning" data-learning-state="${next.kind}"><div class="panel-header"><h2>${icon('book')}${next.kind==='checkin'?'Ghi nhận kết quả':'Bước học tiếp theo'}</h2><span class="step-badge">${next.kind==='checkin'?'EDUNEXT':'TIẾP TỤC'}</span></div><div class="panel-body">${body}</div></section>`;
}
function studyScene() {
  return `<svg class="study-scene" viewBox="0 0 240 110" aria-hidden="true"><circle cx="164" cy="53" r="48" fill="var(--success-bg)"/><circle cx="78" cy="58" r="40" fill="var(--surface-primary)"/><path d="M37 86h174" stroke="var(--border-strong)" stroke-width="2"/><rect x="79" y="48" width="85" height="38" rx="5" fill="var(--brand-blue)"/><path d="M86 55h70v24H86z" fill="var(--surface-primary)"/><path d="m112 62 4 4 8-8" fill="none" stroke="var(--brand-green)" stroke-width="3"/><path d="m55 80 5-29 13 2-5 29" fill="var(--brand-orange)"/><path d="M175 85V55m0 17c-15 0-17-12-17-12 15 0 17 12 17 12zm0-6c0-16 13-19 13-19 0 16-13 19-13 19z" fill="var(--brand-green)" stroke="var(--brand-green)" stroke-width="2"/><path d="m44 28 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="var(--brand-orange)"/><circle cx="207" cy="28" r="4" fill="var(--brand-blue)"/></svg>`;
}
function summaryStrip() {
  return `<section class="subject-navigation" aria-label="Chọn môn học"><div class="subject-navigation-head"><label for="student-subject">Chọn môn học</label><select id="student-subject"><option value="all" ${state.subjectFilter==='all'?'selected':''}>Tất cả môn</option>${subjects.map(s=>`<option value="${s.id}" ${state.subjectFilter===s.id?'selected':''}>${s.name}</option>`).join('')}</select><span>Bấm vào thẻ môn để xem bài học</span></div><div class="subject-cards ${state.showEmptySubjects?'':'is-compact'}">${subjects.map(s=>{const scope=subjectScope(state,s.id),total=scope.assignments.length,recorded=scope.checkins.length;if(!total&&!state.showEmptySubjects&&state.subjectFilter!==s.id&&subjects.some(x=>subjectScope(state,x.id).assignments.length))return '';return `<button type="button" class="subject-card subject-${s.id} ${state.subjectFilter===s.id?'selected':''}" data-action="subject" data-id="${s.id}" aria-pressed="${state.subjectFilter===s.id}"><span class="subject-card-icon">${icon(s.symbol)}</span><span class="subject-card-copy"><strong>${s.name}</strong><small>${total?`${recorded}/${total} bài đã ghi nhận`:'Chưa có bài'}</small><span class="subject-card-progress"><span data-width="${total?Math.min(100,recorded/total*100):0}"></span></span></span></button>`;}).join('')}${(()=>{const empty=subjects.filter(x=>!subjectScope(state,x.id).assignments.length).length,any=empty<subjects.length;return any&&empty?`<button type="button" class="subject-more" data-action="subject-toggle-empty" aria-expanded="${Boolean(state.showEmptySubjects)}">${state.showEmptySubjects?'Thu gọn':`+${empty} môn chưa có bài`}</button>`:'';})()}</div></section>`;
}
function mascotWelcome(scope,next) {
  const missing=scope.assignments.filter(a=>!a.closed&&!scope.checkins.some(c=>c.assignment_id===a.id)).length;
  const selected=subjects.find(s=>s.id===state.subjectFilter);
  const name=state.user.name.split(' ').slice(-2).join(' ');
  const en=getLanguage()==='en';
  let text;
  if(next.kind==='checkin')text=en?`Hi ${name}! You have ${missing} ${selected?t(selected.name)+' ':''}assignment${missing===1?'':'s'} waiting for a check-in. 📝`:`Chào ${name}! Em có ${missing} bài${selected?' '+selected.name:''} đang chờ ghi nhận nhé! 📝`;
  else {
    const lines={
      resume:['Phiếu của em vẫn ở đây. Cùng tiếp tục nhé! ✨','Your worksheet is saved. Let’s keep going! ✨'],
      'file-resume':['Phiếu của em vẫn ở đây. Cùng tiếp tục nhé! ✨','Your worksheet is saved. Let’s keep going! ✨'],
      practice:['Phiếu đã sẵn sàng. Cùng luyện thêm một chút nhé! ✨','Your worksheet is ready. Let’s practise a little more! ✨'],
      'file-practice':['Phiếu đã sẵn sàng. Cùng luyện thêm một chút nhé! ✨','Your worksheet is ready. Let’s practise a little more! ✨'],
      waiting:['Em đã nộp bài rồi. Có thể xem lại bài trong lúc chờ phản hồi nhé! 💬','Work submitted! Review it while you wait for feedback. 💬'],
      preparing:['Kết quả đã lưu rồi. Thầy cô đang chuẩn bị phiếu cho em nhé! 📚','Your results are saved. Your teacher is preparing your worksheet! 📚'],
      empty:state.subjectFilter!=='all'&&state.assignments.length?['Môn này chưa có bài. Em thử chọn môn khác nhé! 📚','No assignments in this subject yet. Try another subject! 📚']:['Khi thầy cô giao bài, em sẽ thấy ở đây nhé! 📚','Your assignments will appear here when your teacher shares them! 📚'],
      complete:['Em đã hoàn thành các nhiệm vụ hiện có. Giỏi lắm! 🌟','You have completed your current assignments. Well done! 🌟']
    };
    const line=lines[next.kind]||lines.empty;text=line[en?1:0];
  }
  const lines=[text,en?'Need a hand? Ask about a specific question beside your worksheet. 💬':'Cần giúp một bước nào? Em có thể hỏi ngay cạnh câu đang làm nhé! 💬',en?'A little practice, then a moment to look back at what you have learned. 🌱':'Luyện thêm một chút, rồi cùng nhìn lại điều em đã hiểu hơn nhé! 🌱'];
  return `<div class="welcome-companion" data-companion-lines="${e(JSON.stringify(lines))}" data-companion-key="${e(state.user.id+':'+state.subjectFilter+':'+next.kind+':'+getLanguage())}"><div id="companion-speech" class="mascot-speech" translate="no" role="status" aria-live="polite" aria-hidden="true"><span data-companion-text></span></div><button type="button" class="mascot-trigger" data-companion-talk aria-label="Trò chuyện với linh vật" title="Mở Hỏi Kiến" aria-controls="companion-speech" aria-expanded="false">${companionRobot(["done","complete"].includes(next.kind)?"celebrate":["waiting","teacher"].includes(next.kind)?"thinking":"guide")}<span class="companion-shadow" aria-hidden="true"></span><span class="companion-tap-hint">Chạm để trò chuyện</span></button></div>`;
}
function studentOverview() {
  const firstName=e(state.user.name.split(' ').slice(-2).join(' '));
  const scope=studentScope(),next=learningNext(scope),done=scope.checkins.filter(c=>c.completed).length;
  const message={'file-practice':'Phiếu Word/PDF đã sẵn sàng. Em có thể tải đề và nộp bài để thầy cô chấm.','file-resume':'Phiếu Word/PDF đang làm vẫn ở đây. Tiếp tục khi em sẵn sàng.',checkin:'Bắt đầu từ một kết quả em đã học trên Edunext.',practice:'Phiếu luyện tập đã sẵn sàng. Cùng củng cố điều em vừa học.',resume:'Phiếu đang làm vẫn ở đây. Em có thể tiếp tục khi sẵn sàng.',waiting:'Em đã làm xong bước hiện tại. Cùng chờ phản hồi từ thầy cô.',preparing:'Kết quả đã được lưu. Thầy cô đang chuẩn bị phiếu cho em.',empty:'Góc học tập đã sẵn sàng đón bài học đầu tiên.',complete:'Em đã hoàn thành các nhiệm vụ hiện có. Một khoảng nghỉ xứng đáng.'}[next.kind];
  return `<div class="student-overview reference-overview"><section class="welcome-banner"><div class="welcome-copy"><h1>Xin chào, ${firstName} <button type="button" class="welcome-wave" data-companion-talk aria-label="Chào linh vật">👋</button></h1><p>${message}</p><div class="welcome-class"><span class="context-pill">${icon('book')}Lớp ${e(state.user.classId)}</span><span class="context-pill" data-selected-subject>${subjects.find(s=>s.id===state.subjectFilter)?.name||'Tất cả môn'}</span><span class="context-pill task-progress-pill">${icon('check')}${done}/${scope.assignments.length} nhiệm vụ hoàn tất</span>${(()=>{
      // Without the check-in list these counts would be invented (every task would look unrecorded).
      if((state.loadIssues||[]).some(key=>key==='checkins'||key==='assignments'))return '<span class="context-pill">Chưa tải được số liệu ghi nhận</span>';
      const waiting=scope.checkins.filter(c=>!c.completed&&c.needs_teacher).length,todo=scope.assignments.filter(x=>!x.closed&&!scope.checkins.some(c=>c.assignment_id===x.id)).length;return (waiting?`<span class="context-pill is-waiting">${waiting} chờ thầy cô</span>`:'')+(todo?`<span class="context-pill is-todo">${todo} chưa ghi nhận</span>`:'');})()}</div></div>${mascotWelcome(scope,next)}</section>${summaryStrip()}<div class="learning-desk"><div class="learning-desk-primary">${nextLearningPanel()}<details class="overview-feedback"><summary>Phản hồi & hỗ trợ cho bài học</summary>${insightPanel()}</details></div><aside class="learning-desk-library">${tasksPanel()}</aside></div><details class="overview-extra"><summary>Nhìn lại tiến bộ</summary><div class="reference-bottom">${chartPanel()}</div></details></div>`;
}
function teacherCharts() {
  const count=state.checkins.length,buckets=[1,2,3,4].map(level=>({level,n:state.checkins.filter(c=>levelForDisplay(c.score)===level).length}));
  let offset=0;const segments=buckets.map(({level,n})=>{const length=count?n/count*283:0,part=`<circle class="result-band-${level}" cx="60" cy="60" r="45" fill="none" stroke-width="17" stroke-dasharray="${length} ${283-length}" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)"/>`;offset+=length;return part;}).join('');
  const rows=state.assignments.map(a=>({title:a.title,score:average(state.checkins.filter(c=>c.assignment_id===a.id))})).filter(a=>a.score!==null).slice(-6);
  const points=rows.map((r,i)=>`${35+i*260/Math.max(1,rows.length-1)},${125-r.score}`).join(' ');
  return `<div class="teacher-visuals"><section class="panel"><div class="panel-header"><h2>Phân bố mức kết quả</h2></div><div class="panel-body">${count?`<div class="result-distribution"><svg viewBox="0 0 120 120" role="img" aria-label="${e(buckets.map(b=>levels[b.level]+': '+b.n+' kết quả').join('; '))}">${segments}<text x="60" y="59" text-anchor="middle" class="donut-number">${count}</text><text x="60" y="76" text-anchor="middle" class="donut-caption">kết quả</text></svg><div>${buckets.map(b=>`<div class="distribution-key"><span class="result-dot result-band-${b.level}"></span><span>${levels[b.level]}</span><strong>${b.n} (${Math.round(b.n/count*100)}%)</strong></div>`).join('')}</div></div><p class="small muted spaced">Mốc tham khảo 85 / 70 / 50 điểm; tính trên kết quả đã ghi nhận.</p>`:'<div class="chart-empty">Chưa có kết quả để phân bố. Biểu đồ xuất hiện khi học sinh ghi nhận điểm.</div>'}</div></section><section class="panel"><div class="panel-header"><h2>Điểm trung bình theo bài</h2></div><div class="panel-body">${rows.length>=2?`<svg class="average-line" viewBox="0 0 330 150" role="img" aria-label="${e(rows.map(r=>r.title+': '+r.score+' điểm').join('; '))}"><path d="M30 25H305M30 75H305M30 125H305" class="chart-grid"/><polyline points="${points}" fill="none" class="chart-line"/>${rows.map((r,i)=>`<circle cx="${35+i*260/Math.max(1,rows.length-1)}" cy="${125-r.score}" r="4" class="chart-point"/><text x="${35+i*260/Math.max(1,rows.length-1)}" y="${115-r.score}" text-anchor="middle">${r.score}</text>`).join('')}</svg><div class="line-chart-labels">${rows.map((r,i)=>`<span title="${e(r.title)}">Bài ${i+1}</span>`).join('')}</div><p class="small muted spaced">Các bài có thể khác độ khó; số liệu này chưa đủ kết luận xu hướng năng lực.</p>`:'<div class="chart-empty">Cần ít nhất hai bài có điểm để so sánh. Không vẽ xu hướng từ dữ liệu chưa đủ.</div>'}</div></section></div>`;
}
function teacherOverview() { return teacherDashboard.markup()+`<details class="panel secondary-details spaced"><summary>Phân tích bổ sung · kết quả Edunext</summary><div class="panel-body">${teacherCharts()}${features.teachingSignals()}</div></details>`; }

function teacherTable(rows) {
  return classTable(rows.map(c=>({student:state.students.find(s=>s.id===c.user_id)||{id:c.user_id,name:c.name},assignment:state.assignments.find(a=>a.id===c.assignment_id)||{title:c.title},checkin:c,status:c.completed?'complete':c.needs_teacher?'waiting':'practice'})));
}
function classTable(rows) {
  const labels={complete:['Đã hoàn tất','green'],waiting:['Chờ giáo viên','orange'],practice:['Đang ôn tập','blue'],missing:['Chưa ghi nhận','gray'],overdue:['Quá hạn · chưa ghi nhận','red']};
  return `<div class="table-wrap" role="region" aria-label="Theo dõi học sinh, có thể cuộn ngang" tabindex="0"><table><thead><tr><th scope="col">Học sinh / nhiệm vụ</th><th scope="col">Điểm</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead><tbody>${rows.map(r=>`<tr><td><div class="student-cell"><span class="avatar">${e(initials(r.student.name))}</span><div><strong>${e(r.student.name)}</strong><div class="muted">${e(r.assignment.title)}</div></div></div></td><td>${r.checkin?r.checkin.score:'—'}</td><td>${pill(...labels[r.status])}</td><td>${button(r.checkin?'Xem & hỗ trợ':'Xem nhiệm vụ',r.checkin?'intervene':'student-status',r.checkin?r.checkin.id:r.student.id)}</td></tr>`).join('')}</tbody></table></div>`;
}
function studentStatus(id) {
  const student=state.students.find(s=>s.id===id);if(!student)return;
  const rows=classRecords(state).filter(r=>r.student.id===id);
  showModal('Nhiệm vụ của '+student.name,`<p>Chưa ghi nhận không đồng nghĩa chưa học trên Edunext. Giáo viên cần đối chiếu với học sinh.</p>${classTable(rows)}`);
}
function tasksPage() {
  if(state.user.role==='student')return tasksPanel();
  return `${heading('Lớp học của tôi',`${e(state.user.classId)} · ${state.students.length} học sinh · ${state.assignments.length} nhiệm vụ`,`${button('Thêm học sinh','student','',false,'users')}${button('Giao nhiệm vụ','assignment','',true,'plus')}`)}<section class="panel"><div class="panel-header"><h2>Theo dõi nhiệm vụ</h2><span class="small muted">Bao gồm học sinh chưa có kết quả</span></div><div class="filters"><label>Tìm học sinh hoặc bài học<input id="student-search" type="search" placeholder="Nhập tên…" value="${e(state.query)}"></label><label>Nhiệm vụ<select id="teacher-assignment"><option value="all">Tất cả nhiệm vụ</option>${state.assignments.map(a=>`<option value="${e(a.id)}" ${state.teacherAssignment===a.id?'selected':''}>${e(assignmentOptionLabel(a))}</option>`).join('')}</select></label><label>Trạng thái<select id="teacher-status">${[['all','Tất cả trạng thái'],['missing','Chưa ghi nhận'],['overdue','Quá hạn chưa ghi nhận'],['waiting','Chờ giáo viên'],['practice','Đang ôn tập'],['complete','Đã hoàn tất']].map(([id,label])=>`<option value="${id}" ${state.teacherStatus===id?'selected':''}>${label}</option>`).join('')}</select></label></div><div id="teacher-rows" aria-live="polite">${filteredTeacherRows()}</div></section><section class="panel spaced"><div class="panel-header"><h2>Danh sách lớp</h2>${pill(state.students.length+' học sinh','blue')}</div><div class="table-wrap"><table><thead><tr><th>Học sinh</th><th>Email</th><th>Đã ghi nhận</th><th>Thao tác</th></tr></thead><tbody>${state.students.map(s=>`<tr><td translate="no">${e(s.name)}</td><td translate="no">${e(s.email)}</td><td>${state.checkins.filter(c=>c.user_id===s.id).length}/${state.assignments.length}</td><td>${button('Xem nhiệm vụ','student-status',s.id)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function filteredTeacherRows() {
  const query=state.query.trim().toLocaleLowerCase('vi');
  const rows=classRecords(state).filter(r=>(state.teacherAssignment==='all'||r.assignment.id===state.teacherAssignment)&&(state.teacherStatus==='all'||(state.teacherStatus==='missing'?['missing','overdue'].includes(r.status):r.status===state.teacherStatus))&&`${r.student.name} ${r.assignment.title}`.toLocaleLowerCase('vi').includes(query));
  return rows.length?`<p class="table-caption">${rows.length} nhiệm vụ phù hợp</p>${classTable(rows)}`:empty('Không có nhiệm vụ phù hợp','Thử đổi bộ lọc hoặc từ khóa tìm kiếm.');
}
function questionsPage() {
  const qs=state.questions.filter(q=>(state.questionLesson==='all'||q.lesson_id===state.questionLesson)&&(state.questionLevel==='all'||q.level===Number(state.questionLevel))&&(state.questionStatus==='all'||(state.questionStatus==='approved'?Boolean(q.approved):state.questionStatus==='pending'?!q.approved&&!['rejected','archived'].includes(q.state):q.state===state.questionStatus)));
  return `${heading('Ngân hàng câu hỏi',e(state.user.subject)+' · Nội dung do giáo viên biên soạn và duyệt.',button('Thêm câu hỏi','question','',true,'plus'))}<div class="notice neutral">Khi sửa nội dung, câu hỏi sẽ trở về chờ duyệt. Các lượt làm đã bắt đầu vẫn giữ nguyên phiên bản câu hỏi ban đầu.</div><section class="panel"><div class="panel-header"><h2>${state.questions.length} câu hỏi</h2>${pill(state.questions.filter(q=>q.approved).length+' đã duyệt','green')}</div><div class="filters"><label>Bài học<select id="question-lesson"><option value="all">Tất cả bài</option>${state.lessons.map(l=>`<option value="${e(l.id)}" ${state.questionLesson===l.id?'selected':''}>${e(l.title)}</option>`).join('')}</select></label><label>Mức phiếu<select id="question-level"><option value="all">Tất cả mức</option>${[1,2,3,4].map(level=>`<option value="${level}" ${String(level)===state.questionLevel?'selected':''}>Mức ${level} · ${levels[level]}</option>`).join('')}</select></label><label>Trạng thái duyệt<select id="question-status">${[['all','Tất cả'],['approved','Đã duyệt'],['pending','Chờ duyệt'],['rejected','Cần sửa'],['archived','Lưu trữ']].map(([value,label])=>`<option value="${value}" ${state.questionStatus===value?'selected':''}>${label}</option>`).join('')}</select></label></div>${qs.map(q=>`<article class="question-card"><div class="question-head"><div class="inline-controls">${pill('Phiếu '+q.level,'blue')}${pill(q.skill)}${pill(q.approved?'Đã duyệt':'Chờ duyệt',q.approved?'green':'gray')}</div><div class="inline-controls">${button('Sửa câu hỏi','question',q.id)}${button('Phiên bản','feature-question-history',q.id)}${button('Rà soát','feature-question-state',q.id)}<button class="btn btn-sm" data-action="approve" data-id="${e(q.id)}">${q.approved?'Thu hồi duyệt':'Duyệt câu này'}</button></div></div><h3 translate="no">${e(q.prompt)}</h3><div class="answer-grid">${q.options.map((o,i)=>`<div class="answer-option ${i===q.correct?'correct':''}">${String.fromCharCode(65+i)}. ${e(choiceText(o))}${i===q.correct?' · Đáp án đúng':''}</div>`).join('')}</div><p class="explanation">${e(q.explanation)}</p></article>`).join('')||empty('Không có câu hỏi phù hợp','Thử đổi bộ lọc hoặc thêm câu hỏi.')}</section>`;
}
function resultsTable(){
 const teacher=state.user.role==='teacher',rows=resultRows(studentScope(),resultFilters);
 if(!rows.length)return empty('Chưa có bài phù hợp',resultFilters.type!=='all'||resultFilters.status!=='all'||resultFilters.q?'Thử đổi bộ lọc để xem các bài khác.':teacher?'Bài học sinh đã mở hoặc đã nộp sẽ xuất hiện tại đây.':'Mở một phiếu từ Bài học để bắt đầu. Cả Word/PDF và trắc nghiệm đều xuất hiện ở đây.');
 return `<div class="table-wrap"><table><thead><tr><th>${teacher?'Học sinh / bài học':'Bài học'}</th><th>Loại / phiếu</th><th>Trạng thái</th><th>Điểm</th><th>Thao tác</th></tr></thead><tbody>${rows.map(t=>{
  const file=t.type==='files',done=t.status==='graded',open=t.status==='open',label=done?'Đã chấm':open?'Đang làm':'Chờ chấm';
  const action=file?'lesson-file-open':teacher?'teacher-review':'attempt';
  return `<tr data-result-id="${e(t.id)}" data-result-type="${t.type}" data-result-status="${t.status}"><td data-label="Bài học" translate="no">${teacher?'<strong>'+e(t.name)+'</strong>'+(t.studentCode?'<small class="student-code">'+e(t.studentCode)+'</small>':'<br>'):''}${e(t.assignmentTitle)}<div class="small muted">${dateTime(t.time)}</div></td><td data-label="Loại bài">${file?'Word/PDF':'Trắc nghiệm'}<div class="small muted"${t.worksheetTitle?` title="${e(t.worksheetTitle)}"`:''}>${e(sheetLabel(t))}</div></td><td data-label="Trạng thái">${pill(label,done?'green':open?'blue':'orange')}</td><td data-label="Điểm">${done?t.score+'/100':'—'}</td><td data-label="Thao tác">${teacher&&open?'<span class="small muted">Chờ học sinh nộp</span>':button(teacher&&!done?'Xem & chấm':done?'Xem kết quả':open?'Tiếp tục':'Xem bài đã nộp',action,t.id,!done&&teacher)}</td></tr>`;
 }).join('')}</tbody></table></div>`;
}
function progressPage(){
 const teacher=state.user.role==='teacher',scope=studentScope(),rows=resultRows(scope),pending=rows.filter(r=>r.status==='pending').length;
 return `${heading(teacher?'Bài nộp':'Kết quả học tập',teacher?'Trắc nghiệm và Word/PDF ở cùng một nơi. Bài chờ chấm được xếp trước.':'Xem bài đang làm, bài đã nộp và phản hồi từ thầy cô.')}${teacher?'':studentStats()}<section class="panel"><div class="panel-header"><h2>${teacher?'Bài của học sinh':'Bài luyện tập của em'}</h2>${pill(pending+' bài chờ chấm',pending?'orange':'gray')}</div><div class="filters"><label>Tìm bài${teacher?' / học sinh':''}<input id="result-query" type="search" value="${e(resultFilters.q)}" placeholder="Nhập tên…"></label><label>Loại bài<select id="result-type">${[['all','Tất cả'],['files','Word/PDF'],['questions','Trắc nghiệm']].map(([v,l])=>'<option value="'+v+'" '+(v===resultFilters.type?'selected':'')+'>'+l+'</option>').join('')}</select></label><label>Trạng thái<select id="result-status">${[['all','Tất cả'],['pending','Chờ chấm'],['open','Đang làm'],['graded','Đã chấm']].map(([v,l])=>'<option value="'+v+'" '+(v===resultFilters.status?'selected':'')+'>'+l+'</option>').join('')}</select></label></div><div id="result-rows" aria-live="polite">${resultsTable()}</div></section>${teacher?'':`<details class="panel secondary-details spaced"><summary>Những điều cần củng cố</summary><div class="panel-body">${features.learningProfile()}</div></details><details class="panel secondary-details spaced"><summary>Điểm Edunext theo thời gian</summary><div class="panel-body">${chartPanel()}</div></details>`}`;
}
function rewardsPage() { return `${heading('Thành tựu & phần thưởng','Theo dõi cột mốc học tập và những đóng góp đã được ghi nhận.')}<section class="panel coin-explainer"><div><div class="rewards-rank-row">${userTitleBadge()}<span class="eyebrow">Danh hiệu hiện tại</span></div><h2>XP để thăng hạng · Đồng Kiến để đổi thưởng</h2><p>Hoạt động học tập hợp lệ nhận XP và Đồng Kiến. Mua vật phẩm chỉ trừ Đồng Kiến; XP vẫn tích lũy để thăng hạng danh hiệu Kiến.</p></div><a class="btn btn-primary" href="#shop">${personal.balance} Đồng Kiến · Đổi vật phẩm →</a></section>${features.ledgerMarkup()}<div class="page-heading section-heading"><div><h2>Mỗi nỗ lực đều xứng đáng</h2><p>XP ghi nhận hoạt động học tập; không quy đổi thành điểm môn học.</p></div><div class="heading-actions">${features.challengeCount()?'<a class="btn" href="#challenges">Thử thách do giáo viên giao</a>':''}</div></div><div class="settings-grid rewards-howto">${rewardsPanel()}<section class="panel"><div class="panel-header"><h2>Cách nhận điểm thưởng</h2></div><div class="panel-body"><div class="setup-step"><span class="step-number">1</span><div><strong>Check-in đầy đủ · +5 XP</strong><p>Mỗi nhiệm vụ ghi nhận một lần, kể cả khi em sửa kết quả. Theo kế hoạch mới, đúng hạn +10 XP, từ 85 điểm +10 XP; tăng ít nhất 10 điểm so với bài trước cùng môn +15 XP.</p></div></div><div class="setup-step"><span class="step-number">2</span><div><strong>Hoàn thành phiếu · +10 XP</strong><p>Tính một lần cho mỗi mức của một nhiệm vụ, tránh cộng lặp khi làm lại.</p></div></div><div class="setup-step"><span class="step-number">3</span><div><strong>Đạt ngưỡng phiếu · +5 XP</strong><p>Nhiệm vụ theo kế hoạch mới được thưởng thêm một lần khi đạt ngưỡng ở mức đó, kể cả sau khi làm lại.</p></div></div></div></section></div>${rankShowcaseMarkup()}`; }
function extensionPage() { return `${heading('Edunext, kết nối liền mạch', 'Lấy kết quả đang hiển thị sau khi em chủ động bấm extension.')}<div class="settings-grid"><section class="panel"><div class="panel-header"><h2>${icon('plug')} Thiết lập extension</h2>${pill('Chrome / Edge','green')}</div><div class="panel-body"><div class="setup-step"><span class="step-number">1</span><div><strong>Cài bản thử nghiệm</strong><p>Tải gói, giải nén. Mở trang quản lý tiện ích, bật chế độ nhà phát triển, chọn “Tải tiện ích đã giải nén”.</p><a class="btn btn-sm spaced" href="/extension.zip">${icon('download')}Tải extension</a> <a class="btn btn-sm spaced" href="/huong-dan-extension" target="_blank" rel="noopener">Hướng dẫn có ảnh</a></div></div><div class="setup-step"><span class="step-number">2</span><div><strong>Kết nối tài khoản</strong><p>Bấm “Tạo mã kết nối” ở đây. Bấm biểu tượng DeepTrack trên trình duyệt: màn hình đầu tiên là “Kết nối tài khoản”, nhập 8 ký tự của mã rồi bấm “Kết nối tài khoản”. Mã dùng một lần, hết hạn sau 5 phút.</p>${button('Tạo mã kết nối','pair-code','',true,'plug')}</div></div><div class="setup-step"><span class="step-number">3</span><div><strong>Gửi điểm buổi học về DeepTrack</strong><p>Trên fsc-edunext.fpt.edu.vn, mở chatbot ở buổi đã học xong (có dòng “Điểm buổi học”). Bấm extension, chọn “Lấy điểm & nhận xét buổi học”. Chọn bài muốn ghi điểm vào, đối chiếu điểm rồi gửi.</p><p>Gửi xong, extension báo mức em bắt đầu theo ngưỡng thầy cô đặt và phiếu gợi ý; bấm “Mở phiếu gợi ý trên web” để làm luôn.</p><p class="small muted">Nút “Lấy bài & hội thoại đang mở” dùng để lưu hội thoại Edunext về máy, không cần kết nối.</p></div></div></div></section><div class="stack"><section class="panel"><div class="panel-header"><h2>Em luôn kiểm soát dữ liệu</h2>${icon('shield')}</div><div class="panel-body"><div class="insight"><p>Extension chỉ đọc trang Edunext đang mở sau khi em bấm: tên bài, điểm, nhận xét, và hội thoại nếu em chọn lấy. Không đọc mật khẩu, cookie hay lịch sử duyệt web. Hội thoại chỉ lưu về máy em, không gửi lên DeepTrack.</p><div class="insight-foot">Đọc từ trang không đồng nghĩa với xác thực chính thức bởi Edunext.</div></div><div class="spaced">${button('Ngắt tất cả kết nối extension','revoke','',false,'close')}</div></div></section><div class="notice neutral">Nếu bố cục Edunext chưa được nhận diện, em vẫn có thể nhập hoặc dán kết quả trên web. Bộ đọc cần được kiểm chứng trên trang kết quả thật.</div></div></div>`; }
// Google sign-in on the profile: only when the school configured it, and say plainly whether this account is linked.
function googleLinkMarkup(){if(!state.authConfig?.googleEnabled)return '';return state.user?.googleLinked?`<div class="google-link-row is-linked">${icon('check')}<div><strong>Đã kết nối Google</strong><small>Có thể đăng nhập bằng nút Google với ${e(state.user.email)}.</small></div></div>`:`<div class="google-link-row"><div><strong>Đăng nhập bằng Google</strong><small>Kết nối tài khoản Google có email ${e(state.user?.email||'')} để đăng nhập không cần mật khẩu.</small></div>${button('Kết nối Google','link-google')}</div>`;}
function historyPage() {
  const labels={approve_question:'Duyệt câu hỏi',unapprove_question:'Thu hồi duyệt',edit_question:'Sửa câu hỏi · chờ duyệt lại',create_assignment:'Giao nhiệm vụ',intervene:'Điều chỉnh lộ trình',create_student:'Thêm học sinh',create_question:'Thêm câu hỏi',correct_checkin:'Sửa kết quả nguồn',propose_level:'Đề xuất giáo viên duyệt bước tiếp',purchase_cosmetic:'Mở khóa vật phẩm',link_google:'Kết nối Google',signup_google:'Đăng ký bằng Google',signup_password:'Đăng ký tài khoản',create_lesson:'Tạo bài học',update_lesson:'Cập nhật bài học',delete_unused_lesson:'Xoá bài học chưa dùng',bind_lesson:'Gắn phiếu vào bài học',create_online_worksheet:'Tạo phiếu trực tuyến',update_online_worksheet:'Cập nhật phiếu',rename_worksheet:'Đổi tên phiếu',delete_online_draft:'Xoá phiếu nháp',delete_draft_worksheet:'Xoá phiếu nháp',upload_worksheet:'Tải phiếu Word/PDF',import_worksheet_template:'Nhập phiếu từ Word',create_document_quiz:'Tạo phiếu từ tài liệu',structure_worksheet_questions:'Tách câu hỏi trong phiếu',split_combined_quiz:'Tách phiếu gộp',compose_questions:'Soạn câu hỏi',review_question:'Rà soát câu hỏi',plan_progress:'Cập nhật lộ trình học sinh',grade_file_worksheet:'Chấm phiếu Word/PDF',release_file_solution:'Mở lời giải',teacher_feedback:'Gửi nhận xét',publish_work_review:'Gửi nhận xét bài làm',reset_student_password:'Cấp lại mật khẩu học sinh',support_reply:'Trả lời câu hỏi của học sinh',support_resolved:'Đóng câu hỏi hỗ trợ',ask_teacher:'Học sinh hỏi thầy cô',create_challenge:'Tạo thử thách',award_challenge:'Ghi nhận thử thách',hide_forum_post:'Ẩn bài hỏi đáp',hide_forum_reply:'Ẩn câu trả lời',confirm_forum_contribution:'Xác nhận đóng góp',create_parent_report:'Tạo báo cáo phụ huynh',review_parent_report:'Duyệt báo cáo phụ huynh',create_classroom:'Tạo lớp',join_classroom:'Vào lớp',rotate_classroom_code:'Đổi mã lớp',change_password:'Đổi mật khẩu'};
  // Never show raw JSON or internal ids; summarise the fields a teacher can read.
  const readable=d=>[d.title,d.state==='published'?'Đã phát hành':d.state==='draft'?'Bản nháp':'',d.archived===true?'Đã lưu trữ':d.archived===false?'Khôi phục':'',d.nextLevel?'Bước tiếp: phiếu '+d.nextLevel:'',d.level&&!d.nextLevel?'Phiếu '+d.level:'',Number.isFinite(d.score)?d.score+'/100':'',d.completed===true?'Đã hoàn tất':'',d.needsTeacher===true?'Chờ giáo viên':''].filter(Boolean).join(' · ');
  const isId=x=>/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(x||'').trim());
  const detail=a=>{
    if(a.action==='edit_question')return 'Nội dung mới cần được duyệt trước khi dùng cho lượt làm mới.';
    if(a.action==='purchase_cosmetic')return a.detail+' Đồng Kiến';
    try{
      const d=JSON.parse(a.detail);
      if(a.action==='intervene')return `Mức ${d.level} · ${d.completed?'Đã hoàn tất':d.maxAttempts+' lượt cho phép'} · ${d.reason}`;
      if(a.action==='propose_level')return `Phiếu mức ${d.level} đạt ${d.score}/100. Chờ giáo viên xác nhận bước tiếp theo.`;
      if(d&&typeof d==='object')return readable(d);
    }catch{}
    return isId(a.detail)?'':a.detail||'';
  };
  return `${heading('Lịch sử điều chỉnh','Các quyết định và thay đổi được ghi nhận minh bạch.')}<section class="panel"><div class="panel-header"><h2>${state.audit.length>=100?100:state.audit.length} hoạt động gần nhất</h2></div><div class="panel-body">${state.audit.map(a=>`<article class="timeline-item"><span class="timeline-dot"></span><div><h3>${e(labels[a.action]||'Hoạt động tài khoản')}</h3><p translate="no">${e(a.name)}${detail(a)?' · '+e(detail(a)):''}</p><time>${dateTime(a.created)}</time></div></article>`).join('')||empty('Chưa có điều chỉnh','Các thao tác duyệt nội dung và hỗ trợ học sinh sẽ được lưu tại đây.')}</div></section>`;
}

function checkinForm(id = '', existing = null) {
  feedbackImages = [...(existing?.images || [])];
  const available = studentScope().assignments.filter(a => existing || (!a.closed&&!state.checkins.some(c => c.assignment_id === a.id)));
  if (!available.length) return showModal('Kết quả đã được ghi nhận', '<p>Tất cả nhiệm vụ đã có check-in. Em có thể xem kết quả và sửa trước khi bắt đầu phiếu.</p>' + button('Đóng','close'));
  showModal(existing ? 'Sửa kết quả Edunext' : 'Check-in kết quả Edunext', `<p>Chia sẻ kết quả và cảm nhận để thầy cô chọn bước luyện tập phù hợp.</p><form id="checkin-form" data-id="${e(existing?.id || '')}">${field('Nhiệm vụ', `<select name="assignmentId" required ${existing ? 'disabled' : ''}>${available.map(a => `<option value="${e(a.id)}" ${a.id === (existing?.assignment_id || id) ? 'selected' : ''}>${e(assignmentOptionLabel(a))}</option>`).join('')}</select>`)}<div class="form-row">${field('Điểm Edunext / 100', `<input name="score" type="number" min="0" max="100" step="0.1" required placeholder="Ví dụ: 72" value="${e(existing?.score ?? '')}">`)}${field('Mức độ hiểu bài (tùy chọn)', `<select name="understanding">${'<option value="">Chưa tự đánh giá</option>'+options(['Hiểu rất rõ','Khá hiểu','Chưa chắc','Chưa hiểu'],existing?.understanding || '')}</select>`)}</div>${field('Nội dung nhận xét', `<textarea name="feedback" maxlength="6000" placeholder="Gõ hoặc dán nhận xét về bài học…">${e(existing?.feedback || '')}</textarea>`, 'Không có nhận xét? Em vẫn được check-in; hệ thống sẽ không tự kết luận nguyên nhân sai.')}<div class="attachment-area"><label class="upload-label">${icon('plus')} Thêm ảnh nhận xét<input id="feedback-files" type="file" accept="image/png,image/jpeg,image/webp" multiple></label><p class="small muted">Tối đa 3 ảnh · PNG, JPG, WebP · 8 MB/ảnh. Ảnh để thầy cô xem; hãy nhập nội dung cần phân tích ở trên.</p><div id="attachment-preview" class="attachment-preview">${attachmentMarkup()}</div><span id="image-status" role="status"></span></div>${field('Em thấy khó nhất ở đâu?', `<textarea name="difficulty" maxlength="500" rows="3" placeholder="Viết phần em còn vướng hoặc một ví dụ cụ thể…">${e(existing?.difficulty||'')}</textarea>`, 'Chưa xác định được thì có thể để trống.')}<div class="notice neutral">Kết quả nhập tay · Chưa được xác thực trực tiếp bởi Edunext.</div>${formActions(existing ? 'Lưu kết quả đã sửa' : 'Lưu & xem bước tiếp theo')}</form>`);
}
function detailMarkup(c) {
  const a = state.assignments.find(a => a.id === c.assignment_id); const analysis = c.analysis;
  return `<div class="source-box"><strong>${e(a?.title || c.title)}</strong><p>Điểm Edunext: <strong>${c.score}/100</strong>${c.understanding?' · '+e(c.understanding):''}</p><span class="small muted">Nguồn: ${c.source === 'extension' ? 'Extension đọc từ trang' : 'Học sinh nhập tay'} · Chưa xác thực chính thức</span>${c.feedback ? `<blockquote>${e(c.feedback)}</blockquote>` : ''}<div class="feedback-gallery">${(c.images || []).map((src,i)=>`<a href="#" data-action="view-image" data-id="${e(c.id)}:${i}" aria-label="Xem ảnh nhận xét ${i+1}"><img src="${e(src)}" alt="Ảnh nhận xét ${i+1}" loading="lazy"></a>`).join('')}</div>${c.difficulty ? `<p class="small">${state.user.role==='student'?'Em tự ghi là còn khó':'Học sinh tự đánh giá'}: ${e(c.difficulty)}</p>` : ''}</div><div class="inline-controls">${pill(`Edunext: ${levels[c.sourceLevel||c.level]}`, 'blue')}${pill(`Đang ôn mức ${c.level}`, 'green')}${analysis.mode === 'ai' ? pill('Gợi ý từ kết quả Edunext', 'gray') : state.user.role==='student' ? '' : pill(analysis.mode === 'fallback' ? 'API lỗi · Dùng quy tắc' : 'Chưa kết nối AI', 'gray')}${c.needs_teacher ? pill('Chờ giáo viên xem xét','orange') : ''}</div><p class="spaced">${e(analysis.summary)}</p>${analysis.groups.length ? `<p class="small spaced">Khó khăn đề xuất: ${analysis.groups.map(e).join(' · ')}</p>` : ''}${analysis.evidence.map(item => `<blockquote class="evidence">${e(item)}</blockquote>`).join('')}<p class="small muted spaced">${e(analysis.nextAction)}</p>${recommendationMarkup(c.recommendation)}${state.user.role==='student'?button('Chọn phiếu đề xuất','worksheet-choices',c.id):''}${c.practiceProgress?.length?`<details class="secondary-details spaced"><summary>Lịch sử luyện tập</summary><p class="small muted">Điểm phiếu và kết quả chuyển mức sau mỗi lượt làm.</p>${c.practiceProgress.map(p=>`<p class="small">Phiếu mức ${p.from_level}: ${p.score}/100 → ${p.completed?'Hoàn tất':p.to_level!==p.from_level?'Chuyển mức '+p.to_level:'Tiếp tục mức '+p.from_level}</p>`).join('')}</details>`:''}${c.teacherFeedback?`<div class="notice neutral spaced" translate="no"><strong>Nhận xét của ${e(c.teacherFeedback.name)}</strong><p>${e(c.teacherFeedback.summary)}</p><p>${c.teacherFeedback.groups.map(e).join(" · ")}</p></div>`:""}`;
}
async function worksheetChoicesDialog(id){
 showModal('Phiếu đề xuất','<p role="status" aria-live="polite">Đang tải danh sách phiếu…</p>');
 const loading=modal.querySelector('[role="status"]');
 try{
 const d=await api('/checkins/'+encodeURIComponent(id)+'/worksheets'),reviewAction=d.kind==='files'?'lesson-file-open':'attempt';if(!modal.open||!loading.isConnected)return;
 const history=d.history.map(a=>`<li><div><strong translate="no">${e(a.title)} · Phiếu ${a.slot}</strong><span>Mức ${a.level} · ${a.submitted?(a.graded?e(a.score)+'/100':'Đã nộp · Chờ chấm'):'Đang làm'}</span></div>${button(a.submitted?'Xem kết quả':'Tiếp tục làm',reviewAction,a.id)}</li>`).join('');
 const tone=s=>s>=80?'is-good':s>=50?'is-fair':'is-low';
 const cards=d.worksheets.map(w=>`<article class="worksheet-choice-card ${w.next?'is-next':''} ${w.recommended?'is-recommended':''}"><div class="worksheet-choice-heading">${w.next?`<span class="pill blue">${w.source==='ai'&&d.recommendation?.mode==='ai'?'Nên làm tiếp · AI gợi ý':'Nên làm tiếp'}</span>`:w.recommended&&d.recommendation?.mode==='ai'?'<span class="pill purple">AI gợi ý</span>':''}<span class="choice-slot">Phiếu ${w.slot} · Mức ${w.level}</span></div><h3 translate="no">${e(w.title)}</h3><p class="choice-reason" translate="no">${e(w.reason||w.ruleReason||'')}</p>${w.attempts.length?`<p class="worksheet-choice-result">Lần gần nhất: ${w.attempts[0].submitted?(w.attempts[0].graded?`<span class="score-pill ${tone(w.attempts[0].score)}">${e(w.attempts[0].score)}/100</span>`:'Đã nộp · Chờ giáo viên chấm'):'Đang làm'}</p>`:''}<div class="worksheet-choice-actions">${w.canStart?button(w.attempts.length?'Làm lại phiếu':'Làm phiếu này','worksheet-start',id+'|'+d.kind+'|'+w.id,Boolean(w.next)):`<span class="small muted">${e(w.blocked)}</span>`}${w.attempts[0]?button(w.attempts[0].submitted?'Xem kết quả':'Tiếp tục làm',reviewAction,w.attempts[0].id):''}</div></article>`).join('');
 const ev=d.evidence,list=n=>n.length?n.join(', '):'không có';
 const evidence=ev?`<section class="choice-evidence" aria-label="Căn cứ đề xuất"><div class="evidence-col is-fact"><h4>Dữ kiện quan sát được</h4><ul><li>Phiếu ${e(ev.slot)} vừa nộp: <strong>${e(ev.score)}/100</strong> · ${ev.total-ev.wrong.length-ev.blank.length}/${ev.total} câu đúng</li><li>Câu sai: <strong>${list(ev.wrong)}</strong> · Bỏ trống: <strong>${list(ev.blank)}</strong></li>${ev.topics.length?`<li>Chủ đề giáo viên gắn cho các câu này: ${ev.topics.map(t=>e(t.name)+' ('+t.count+')').join(', ')}</li>`:''}${ev.studentNote?`<li>Em tự ghi là khó: “${e(ev.studentNote)}”</li>`:''}</ul></div><div class="evidence-col is-hypothesis"><h4>Cần xác minh</h4><p>${e(ev.hypothesis)}</p>${button('Xem lời giải các câu sai','attempt',ev.attemptId)}</div></section>`:'';
 showModal('Phiếu đề xuất',`<section class="worksheet-choice-page"><div class="worksheet-choice-intro"><div><h3 translate="no">${e(d.title)}</h3><p>Chọn phiếu thầy cô đã chuẩn bị. Đề xuất chỉ để tham khảo — em quyết định phiếu sẽ làm.</p></div><span class="pill blue">Mức ${d.level}${{1:' · Tốt',2:' · Khá',3:' · Cần củng cố',4:' · Cần hỗ trợ'}[d.level]||''}</span></div>${d.notice?`<p class="notice neutral">${e(d.notice)}</p>`:''}${evidence}${d.recommendation?`<p class="choice-ai-note" translate="no"><span class="pill purple">${d.recommendation.mode==='ai'?'Gợi ý AI · cần đối chiếu':'Gợi ý theo quy tắc'}</span> ${e(d.recommendation.evaluation)}</p>`:''}${!d.notice&&d.native&&d.worksheets.length>1?`<div class="worksheet-suggestion-action">${button('Nhờ AI xếp lại phiếu','worksheet-suggest',id)}<span class="small muted">Chỉ sắp xếp phiếu thầy cô đã chuẩn bị; không tạo đề mới, không tự giao.</span></div>`:''}<div class="worksheet-choice-grid">${cards||`<div class="notice choice-empty"><strong>Mức ${d.level} chưa có phiếu đã phát hành.</strong><p>Thầy cô đã thấy việc này trong mục “Việc cần xử lý”. Trong lúc chờ, em có thể xem lại lời giải của bài đã làm hoặc hỏi Kiến về câu còn vướng.</p></div>`}</div>${!d.native&&!d.notice?button('Mở phiếu luyện tập','worksheet-start',id+'|'+d.kind+'|',true):''}${history?`<section class="worksheet-choice-history"><h3>Phiếu đã làm & đang làm</h3><ul>${history}</ul></section>`:''}<div class="form-actions">${button('Đóng','close')}</div></section>`);
 }catch(error){if(!modal.open||!loading.isConnected)return;showModal('Phiếu đề xuất',`<p role="alert">${e(error.message)}</p>${button('Thử lại','worksheet-choices',id)}`);}
}
function checkinDetail(id) {
  const c=state.checkins.find(c=>c.id===id);if(!c)return;
  if(state.assignments.find(a=>a.id===c.assignment_id)?.practice_mode==='files'){
    const files=state.fileAttempts.filter(t=>t.checkin_id===id),open=files.find(t=>!t.submitted),latest=files[0],review=files.find(t=>t.submitted),ready=state.readiness.some(r=>r.assignmentId===c.assignment_id&&r.level===c.level&&r.ready);
    const note=c.completed?'Giáo viên đã xác nhận hoàn tất.':c.needs_teacher?'Đang chờ giáo viên chấm hoặc xác nhận bước tiếp theo.':!ready&&!open?'Phiếu Word/PDF đúng bài và mức đang được giáo viên chuẩn bị.':'Tải phiếu, làm bài và nộp để giáo viên chấm.';
    showModal('Phiếu luyện tập theo bài học',`${detailMarkup(c)}<div class="notice neutral spaced">${note}</div><div class="form-actions checkin-detail-actions">${!files.length&&!c.completed?button('Sửa kết quả','edit-checkin',id):''}${latest?button(latest.submitted?'Xem bài đã nộp':'Tiếp tục phiếu','lesson-file-open',latest.id):''}${review?button('Hướng ôn tập sau bài làm','work-analysis','files|'+review.id,false,'spark'):''}${!c.completed&&!c.needs_teacher&&(open||ready)?button(open?'Mở phiếu đang làm':'Mở phiếu Word/PDF',open?'lesson-file-open':'lesson-start',open?.id||id,true):button('Đóng','close')}</div>`);return;
  }
  const attempts=state.attempts.filter(t=>t.checkin_id===id),open=attempts.find(t=>!t.submitted),review=attempts.find(t=>t.submitted);
  const ready=state.readiness.some(r=>r.level===c.level&&(!r.assignmentId||r.assignmentId===c.assignment_id)&&r.ready);
  const note=c.completed?'Chu kỳ ôn tập đã hoàn tất. Em có thể xem lại phản hồi hoặc tiếp tục nhiệm vụ khác.':c.needs_teacher?'Kết quả đã lưu. Thầy cô sẽ xem trước khi chuyển mức hoặc mở thêm lượt.':!open&&!ready?'Phiếu đang được giáo viên chuẩn bị. Em chưa cần làm thêm để giữ chuỗi ngày.':'';
  showModal('Bước học tiếp theo',`${detailMarkup(c)}${note?`<div class="notice neutral spaced">${note}</div>`:''}<div class="form-actions checkin-detail-actions">${!attempts.length&&!c.completed?button('Sửa kết quả','edit-checkin',id):''}${review?button('Xem bài đã nộp','attempt',review.id)+button('Hướng ôn tập sau bài làm','work-analysis','questions|'+review.id,false,'spark'):''}${!c.needs_teacher&&!c.completed&&(open||ready)?button(open?'Tiếp tục phiếu':'Bắt đầu phiếu',open?'attempt':'start-attempt',open?open.id:id,true,'arrow'):button('Đóng','close')}</div>`);
}
async function attemptDialog(id) {
  const t=await api(`/attempts/${encodeURIComponent(id)}`),teacher=state.user.role==='teacher';if(await paperUI.openAttempt(t))return;
  let draft={};if(!teacher)try{draft=JSON.parse(sessionStorage.getItem(`draft:${id}`)||localStorage.getItem(`draft:${id}`)||'{}');}catch{}
  // The tab was closed (or the session ended) while the clock ran out offline: hand over what this device
  // still holds. The server keeps it beside the attempt for the teacher and does not score it.
  if(!teacher&&t.submitted&&t.expired&&!t.lateSync&&Object.keys(draft).length){try{const r=await api(`/attempts/${encodeURIComponent(id)}/late`,'POST',{answers:draft});if(r.late)t.lateSync={answers:Object.fromEntries(Object.entries(draft).filter(([k,v])=>t.answers?.[k]!==v))};}catch{}try{sessionStorage.removeItem(`draft:${id}`);localStorage.removeItem(`draft:${id}`);}catch{}}
  // While the attempt is open, choices kept on this device are newer than the server's draft: merge, device wins.
  const selected=t.submitted?(t.answers||{}):{...(t.answers||{}),...draft};
  const lateNumbers=t.lateSync?t.questions.map((q,i)=>t.lateSync.answers[q.id]!==undefined?i+1:0).filter(Boolean):[];
  const lateNotice=lateNumbers.length?`<div class="notice neutral spaced" role="status"><strong>Mất mạng lúc hết giờ.</strong> ${teacher?'Máy của học sinh':'Máy của em'} còn giữ ${lateNumbers.length} câu chưa kịp gửi (câu ${lateNumbers.join(', ')}). Phần này không tính vào điểm${teacher?'; thầy cô có thể mở thêm lượt nếu thấy hợp lý.':'. Thầy cô đã được báo và sẽ quyết định bước tiếp theo.'}</div>`:'';
  const studioBar=`<div class="exam-studio-toolbar"><div class="exam-studio-status"><span class="exam-status-chip ${t.submitted?'is-done':'is-live'}"><span class="live-dot"></span>${t.submitted?'Đã nộp bài':'Đang làm bài'}</span></div><div class="exam-studio-tools"><button type="button" class="btn btn-sm exam-fs-btn" data-action="toggle-exam-fullscreen">${uiIcon('expand')}Toàn màn hình</button></div></div>`;
  const questions=t.questions.map((q,i)=>quizQuestionMarkup(q,i,{submitted:Boolean(t.submitted),selected,teacher})).join('');
  const nativeNav=`<aside class="native-question-nav"><h3>Danh sách câu hỏi</h3><p class="small muted" data-native-progress role="status"></p><div class="native-question-palette">${t.questions.map((q,i)=>'<button type="button" class="exam-palette-btn" data-action="paper-jump" data-id="'+(i+1)+'" data-native-question="'+e(q.id)+'" aria-label="Câu '+(i+1)+'">'+(i+1)+'</button>').join('')}</div><p class="small muted">${t.submitted?'Chọn số câu để xem lại đáp án và lời giải.':'Chọn số để tới câu đó. Bài làm được lưu tự động.'}</p><div class="native-submit">${t.submitted?button('Hoàn tất','close'):'<div class="form-error" role="alert"></div><button class="btn btn-primary" type="submit">Nộp phiếu luyện tập</button>'}</div></aside>`;
  showModal(teacher?'Bài làm của '+t.name:t.submitted?`Kết quả · ${t.worksheet?.slot?'Phiếu '+t.worksheet.slot+' · ':''}Mức ${t.level}`:`${t.worksheet?.slot?'Phiếu '+t.worksheet.slot+' · ':''}Mức ${t.level} · ${t.questions.length} câu`,`${studioBar}${t.referenceDocument?`<a class="btn btn-sm" href="/api/online-worksheets/${e(t.referenceDocument)}/document">Tải file đề tham khảo</a>`:''}${teacher?`<p translate="no">${e(t.title)} · Nộp lúc ${dateTime(t.submitted)}</p><div class="notice neutral">Chế độ xem bài đã nộp. Nội dung giữ nguyên theo phiên bản khi học sinh bắt đầu.</div>${retryTeacherMarkup(t.retryRounds,{e,dateTime})}`:''}${t.submitted?`<div class="result-score">${t.score}<span class="small muted">/100</span></div><p class="result-caption">Kết quả đã được lưu trên hệ thống.</p>${lateNotice}`:'<p>Em có thể đóng phiếu hoặc lỡ tắt tab và mở lại để tiếp tục. Câu trả lời nháp được lưu tự động trên thiết bị và máy chủ.</p>'}${teacher?`<section class="submission-review">${questions}</section><div class="form-actions">${button('Quay lại hỗ trợ','intervene',t.checkin_id,true)}</div>`:`<form id="attempt-form" class="native-quiz-form" data-id="${e(id)}"><div class="native-question-list">${questions}</div>${nativeNav}</form>`}`);
  modal.dataset.studyCheckin=t.checkin_id;modal.dataset.studyKind='questions';modal.dataset.studyAttempt=id;modal.dataset.examSubmitted=String(Boolean(t.submitted));
  if(!teacher){const f=document.querySelector('#attempt-form'),update=()=>{const answers=Object.fromEntries([...new FormData(f)]);f.querySelector('[data-native-progress]').textContent=(t.submitted?'Đã nộp · ':'Đã chọn ')+Object.keys(t.submitted?selected:answers).length+'/'+t.questions.length+' câu';for(const b of f.querySelectorAll('[data-native-question]')){const picked=selected[b.dataset.nativeQuestion]!==undefined||answers[b.dataset.nativeQuestion]!==undefined;b.classList.toggle('is-answered',picked);b.setAttribute('aria-pressed',String(picked));}};f.addEventListener('change',update);update();
   // Choices restored from this device that the server has not seen yet are sent again right away.
   if(!t.submitted&&Object.entries(draft).some(([k,v])=>t.answers?.[k]!==v))setTimeout(()=>f.dispatchEvent(new Event('change',{bubbles:true})),0);
   f.querySelector('.native-question-nav').insertAdjacentHTML('beforeend',button('Hỏi về câu trong phiếu','support-open',t.checkin_id));}
  if(!teacher){const checkin=state.checkins.find(c=>c.id===t.checkin_id),assignment=state.assignments.find(a=>a.id===checkin?.assignment_id);mountNativeQuiz(document.querySelector('#attempt-form'),{questions:t.questions,submitted:Boolean(t.submitted),selected,overview:quizOverviewMarkup({attempt:t,checkin,assignment}),askKien:t.submitted?number=>communityUI.openStudyChat({kind:'questions',attemptId:t.id,question:number}):null,requestHint:(q,question)=>api('/checkins/'+encodeURIComponent(t.checkin_id)+'/tutor','POST',{question,consent:true,context:{kind:'questions',attemptId:t.id,questionId:q.id}})});void mountMathText(document.querySelector('#attempt-form'));if(t.submitted)void retryUI.mountFocus(t);}
  if(t.submitted&&!teacher)document.querySelector('#attempt-form .native-question-nav').insertAdjacentHTML('beforeend',button('Chọn phiếu tiếp theo','worksheet-choices',t.checkin_id,true));
  if(t.submitted){const target=teacher?document.querySelector('#modal .modal-content'):document.querySelector('#attempt-form .native-question-nav');target.insertAdjacentHTML('beforeend',button(teacher?'AI phân tích lỗi & hướng ôn tập':'Hướng ôn tập sau bài làm','work-analysis','questions|'+id));}
  else mountPracticeClock({api,kind:'questions',attempt:t,form:document.querySelector('#attempt-form'),onEnd:async()=>{sessionStorage.removeItem('draft:'+id);localStorage.removeItem('draft:'+id);localStorage.removeItem('edutrack:active-exam');await load();await attemptDialog(id);}});
}
function interveneForm(id) {
  const c=state.checkins.find(c=>c.id===id);if(!c)return;
  const attempts=state.attempts.filter(t=>t.checkin_id===id),fileAttempts=state.fileAttempts.filter(t=>t.checkin_id===id),open=attempts.some(t=>!t.submitted)||fileAttempts.some(t=>!t.graded);
  showModal('Đồng hành cùng '+c.name,`${detailMarkup(c)}${button("Bổ sung nhận xét / nhóm hỗ trợ","feature-feedback",c.id)}<section class="spaced"><h3>Bài luyện tập</h3>${fileAttempts.map(t=>`<div class="reward-item"><span>Word/PDF · ${e(sheetLabel(t))} · ${t.graded?t.score+'/100':t.submitted?'Chờ chấm':'Đang làm'}</span>${t.submitted?button('Xem & chấm','lesson-file-open',t.id):'Chưa nộp'}</div>`).join('')}${attempts.map(t=>`<div class="reward-item"><span>${e(sheetLabel(t))} · ${t.submitted?t.score+'/100':'Đang làm'}</span>${t.submitted?button('Xem bài làm','teacher-review',t.id):'<span class="small muted">Chờ nộp bài</span>'}</div>`).join('')||(fileAttempts.length?'':'<p class="small muted spaced">Học sinh chưa bắt đầu phiếu.</p>')}</section>${open?'<div class="notice neutral spaced">Phiếu đang làm hoặc chờ chấm. Hoàn tất nộp và chấm bài trước khi điều chỉnh lộ trình.</div>':`<form id="intervene-form" data-id="${e(id)}"><div class="form-row spaced">${field('Mức phiếu tiếp theo',`<select name="level">${[4,3,2,1].map(n=>`<option value="${n}" ${n===c.level?'selected':''}>Phiếu ${n} · ${levels[n]}</option>`).join('')}</select>`)}${field('Tổng lượt cho phép ở mức chọn',`<input name="maxAttempts" type="number" min="1" max="${c.planVersion==='teacher-plan:v1'?3:10}" value="${c.max_attempts}" required>`,'Tính cả lượt đã làm; Word/PDF tính riêng từng phiếu 1 và 2. Tăng giới hạn nếu mở lại.')}</div>${field('Lý do / hướng hỗ trợ','<textarea name="reason" maxlength="1000" required placeholder="Ghi nhận điều đã quan sát và lý do điều chỉnh…"></textarea>')}<label class="completion-choice"><input type="checkbox" name="completed" ${c.completed?'checked':''}>Xác nhận hoàn tất chu kỳ ôn tập</label>${formActions('Lưu điều chỉnh')}</form>`}`);
}
function assignmentForm(lessonId='') { showModal('Giao nhiệm vụ mới', `<p>Môn ${e(state.user.subject||'Hóa học')} · Lớp ${e(state.user.classId)}. Chỉ dùng nội dung thuộc đúng mã bài đã chọn.</p><form id="assignment-form"><input name="durationMinutes" type="hidden" value="20"><input name="showAnswersAfterSubmit" type="hidden" value="true"><p class="notice neutral">Mỗi phiếu có 20 phút từ lúc mở. Hết giờ nộp phần bài đã lưu. Trắc nghiệm có điểm và đáp án ngay; Word/PDF xem đáp án sau nộp, điểm chờ giáo viên xác nhận.</p>${field('Bài học',`<select name="lessonId" required>${lessonUI.lessonOptions(lessonId)}</select>`,'Chưa có bài? Tạo ở Bài học & phiếu trước.')}${field('Cách làm phiếu','<select name="practiceMode"><option value="questions">Chọn đáp án trong app · Chấm tự động</option><option value="files">Gõ bài hoặc nộp file · Giáo viên chấm</option></select>')}<input type="hidden" name="worksheetSource" value="online">${field('Tên nhiệm vụ','<input name="title" maxlength="150" required>')}${field('Hạn hoàn thành',`<span class="vietnamese-date-input"><input name="due" type="text" data-vn-date inputmode="numeric" placeholder="dd/mm/yyyy" maxlength="10" autocomplete="off" required><span class="date-calendar-control">${icon('calendar')}<input type="date" data-vn-date-picker lang="vi" aria-label="Chọn ngày trên lịch"></span></span>`,'Ngày/tháng/năm, ví dụ 05/11/2026. Có thể bấm biểu tượng lịch.')}<details class="secondary-details spaced"><summary>Thiết lập nâng cao · ngưỡng điểm và số lượt</summary><div class="panel-body"><div class="form-row">${field('Ngưỡng đạt phiếu (%)','<input name="threshold" type="number" min="50" max="100" value="80" required>')}${field('Lượt làm mỗi phiếu được mở ban đầu (tối đa 3)','<input name="maxAttempts" type="number" min="1" max="3" value="1" required>')}</div><div id="assignment-question-count" hidden>${field('Số câu mỗi phiếu','<input name="questionCount" type="number" min="5" max="20" value="10" required>','Chỉ áp dụng với trắc nghiệm. Word/PDF giữ nguyên nội dung file, không tự đếm hoặc chọn câu.')}</div><h3 class="spaced">Ngưỡng phân mức theo điểm Edunext</h3><div class="form-row">${field('Tốt từ','<input name="good" type="number" min="1" max="100" value="85" required>')}${field('Khá từ','<input name="fair" type="number" min="1" max="99" value="70" required>')}</div>${field('Cần củng cố từ','<input name="basic" type="number" min="0" max="98" value="50" required>','Thấp hơn ngưỡng này là Cần hỗ trợ. Điểm chỉ xác định mức, không xác định nguyên nhân sai.')}</div></details><p class="small muted">Mỗi mức có số phiếu do giáo viên chuẩn bị, mặc định 10 câu/phiếu. Đạt ngưỡng được chuyển lên mức tiếp theo; dùng hết lượt các phiếu đang có mà chưa đạt thì giáo viên hỗ trợ và mở thêm lượt. Cho phép ghi nhận muộn và giữ dấu thời gian. Giáo viên có thể đóng hoặc mở lại nhiệm vụ tại Quản lý lớp & nhiệm vụ.</p>${formActions('Giao cho cả lớp')}</form>`);mountVietnameseDate(modal);const form=$('#assignment-form'),syncMode=()=>{const lesson=state.lessons.find(l=>l.id===form.elements.lessonId.value),published=lesson?.worksheets.filter(w=>w.state==='published')||[];form.elements.practiceMode.value=published.some(w=>w.format==='questions')?'questions':published.length?'files':'questions';if(!form.elements.title.value&&lesson)form.elements.title.value=lesson.title;form.elements.practiceMode.dispatchEvent(new Event('change',{bubbles:true}));};form.elements.lessonId.addEventListener('change',syncMode);syncMode();paperUI.assignmentHelp(form); }
function studentForm() { showModal('Thêm học sinh', `<p>Tài khoản mới sẽ được thêm vào lớp ${e(state.user.classId)}. Gửi mật khẩu ban đầu cho đúng học sinh qua kênh riêng.</p><form id="student-form">${field('Họ và tên','<input name="name" maxlength="120" required autocomplete="off">')}${field('Email','<input name="email" type="email" maxlength="160" required autocomplete="off">')}${field('Mật khẩu ban đầu','<input name="password" type="password" minlength="12" maxlength="200" required autocomplete="new-password">','Tối thiểu 12 ký tự.')}${formActions('Tạo tài khoản')}</form>`); }
function questionForm(id='') {
  const q=state.questions.find(q=>q.id===id);
  showModal(q?'Sửa câu hỏi':'Thêm câu hỏi',`<p>Nội dung do giáo viên biên soạn. Sau khi lưu, câu hỏi chờ duyệt trước khi dùng cho lượt làm mới.</p><form id="question-form" data-id="${e(q?.id||'')}">${field('Chủ đề',`<input name="topic" maxlength="150" value="${e(q?.topic||'Liên kết hóa học')}" required>`)}${field('Mục tiêu học tập',`<input name="objective" maxlength="500" value="${e(q?.objective||'')}">`)}${field('Bài học',`<select name="lessonId" required>${lessonUI.lessonOptions(q?.lesson_id||'')}</select>`)}${field('Nội dung câu hỏi',`<textarea name="prompt" maxlength="1500" required>${e(q?.prompt||'')}</textarea>`)}${field('Ảnh đề / hình minh họa (tối đa 3)','<input name="questionImages" type="file" accept="image/png,image/jpeg,image/webp" multiple>')}${(q?.images||[]).map(src=>`<img class="question-image" src="${e(src)}" alt="Ảnh câu hỏi hiện có">`).join('')}${q?.images?.length?'<label class="completion-choice"><input name="keepImages" type="checkbox" checked>Giữ ảnh hiện có</label>':''}<div class="form-row">${field('Phiếu / mức độ',`<select name="level">${[4,3,2,1].map(n=>`<option value="${n}" ${n===(q?.level||4)?'selected':''}>${n} · ${levels[n]}</option>`).join('')}</select>`)}${field('Kỹ năng',`<select name="skill">${options(groups,q?.skill)}</select>`)}</div>${[0,1,2,3].map(n=>field('Đáp án '+String.fromCharCode(65+n),`<input name="option${n}" maxlength="500" value="${e(q?.options[n]||'')}" required>`)).join('')}${field('Đáp án đúng',`<select name="correct">${[0,1,2,3].map(n=>`<option value="${n}" ${n===(q?.correct||0)?'selected':''}>${String.fromCharCode(65+n)}</option>`).join('')}</select>`)}${field('Lời giải thích',`<textarea name="explanation" maxlength="1500" required>${e(q?.explanation||'')}</textarea>`)}${formActions(q?'Lưu và chuyển chờ duyệt':'Lưu câu hỏi nháp')}</form>`);
}
function exportData() {
  const cell = value => { let s = String(value ?? ''); if (/^[\s]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s)) s = `'${s}`; return `"${s.replaceAll('"','""')}"`; };
  const rows = [['Học sinh','Nhiệm vụ','Điểm Edunext','Nguồn','Mức phiếu','Chờ giáo viên','Ngày check-in'], ...state.checkins.map(c => [c.name,c.title,c.score,c.source,c.level,c.needs_teacher ? 'Có' : 'Không',c.created])];
  const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(row => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'edutrack-ket-qua.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(url),1000);
}

document.addEventListener('click', async event => {
  const target = event.target.closest('[data-action]'); if (!target || target.disabled) return;
  let action = target.dataset.action; const id = target.dataset.id;let countedInteraction=false;
  try {
    const accountActions=['space-teaching','space-admin','logout'];
    if(action==='account-action-confirm'){
     if(!accountActions.includes(id))return;action=id;if(modal.open)modal.close();
    }else if(accountActions.includes(action)){
     const leaving=action==='logout',admin=action==='space-admin';
     showModal(leaving?'Đăng xuất khỏi DeepTrack?':admin?'Chuyển sang Quản trị?':'Chuyển sang Giảng dạy / Chủ nhiệm?',`<div class="account-action-confirm"><p>${leaving?'Bạn sẽ cần đăng nhập lại để tiếp tục sử dụng.':admin?'Mở không gian quản lý tài khoản, lớp học và phân công giáo viên.':'Mở các lớp bộ môn và chủ nhiệm mà bạn được phân công.'}</p><div class="form-actions"><button type="button" class="btn" data-action="close">Ở lại</button><button type="button" class="btn btn-primary" data-action="account-action-confirm" data-id="${e(action)}">${leaving?'Đăng xuất':'Chuyển không gian'}</button></div></div>`);return;
    }
    if(action==='account-class-settings'){showModal(t('Cài đặt lớp & học kỳ'),'<div class="academic-settings-slot"></div>');mountClassSettings(modal.querySelector('.academic-settings-slot'));return;}
    if(action==='registration-status'){
     target.disabled=true;target.setAttribute('aria-busy','true');const oldText=target.textContent;target.textContent='Đang kiểm tra…';
     try{await load();const message=registrationStatusMessage(state.user,state.workspaces);const section=document.querySelector('.approval-screen>section');if(section){let notice=section.querySelector('.registration-status-notice');if(!notice){notice=document.createElement('p');notice.className='registration-status-notice';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');section.querySelector('.approval-actions')?.before(notice);}notice.textContent=message;}else toast(message);}
     catch(error){const message=state.user?'Chưa kiểm tra được trạng thái. Vui lòng thử lại hoặc liên hệ admin nhà trường.':'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để kiểm tra trạng thái.';toast(message);}
     finally{if(target.isConnected){target.disabled=false;target.removeAttribute('aria-busy');target.textContent=oldText;}}return;
    }
    if(action==='refresh-data'){if(!canRefreshLive()){toast('Nội dung đang nhập được giữ lại. Lưu hoặc hoàn tất form để cập nhật.');return;}await refreshLive();return;}
    interactionBusy++;countedInteraction=true;
    if(action==='toggle-exam-fullscreen'){if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});else await document.documentElement.requestFullscreen().catch(()=>{});return;}
    if(action==='result-history')return resultHistoryDialog();
    if(['worksheet-choices','start-attempt','lesson-start'].includes(action)&&state.user.role==='student')return await worksheetChoicesDialog(id);
    if(action==='worksheet-suggest'){target.disabled=true;target.textContent='Đang cập nhật gợi ý…';await api('/recommendations','POST',{checkinId:id});if(modal.open&&target.isConnected)return await worksheetChoicesDialog(id);return;}
    if(action==='worksheet-start'){target.disabled=true;const [checkinId,kind,worksheetId]=id.split('|');const result=await api(kind==='files'?'/file-attempts':'/attempts','POST',{checkinId,...(worksheetId?{worksheetId}:{})});await load();return kind==='files'?await lessonUI.openAttempt(result.id):await attemptDialog(result.id);}
    if(await paperUI.click(action,id))return;if(await retryUI.click(action,id))return;
    if(action==='space-teaching'||action==='space-admin'){state.adminTeachingFor=action==='space-teaching'?state.user.id:null;try{sessionStorage.setItem('deeptrack:space:'+state.user.id,action==='space-teaching'?'teaching':'admin');}catch{}history.replaceState(null,'','/#overview');await withTransition(t('Đang chuyển không gian…'),()=>load());return;}
    if(action==='registration-edit'){state.editRegistration=true;render();return;}
    if(await bugUI.click(action,id))return;
    if(state.user?.isAdmin&&await adminUI.click(action,id))return;
    if(await classroomUI.click(action,id))return;
    if(await communityUI.click(action,id))return;
    if(await workReviewUI.click(action,id))return;
    if(await supportUI.click(action,id))return;
    if(await lessonUI.click(action,id))return;
    if(teacherDashboard.click(action,id))return;
    if(await features.click(action,id))return;
    if(action==='toggle-password'){const input=target.closest('.password-control').querySelector('input');const reveal=input.type==='password';input.type=reveal?'text':'password';target.textContent=t(reveal?'Ẩn':'Hiện');target.setAttribute('aria-label',t(reveal?'Ẩn mật khẩu':'Hiện mật khẩu'));target.setAttribute('aria-pressed',String(reveal));return;}
    if(action==='login-help')return showModal('Bạn đang gặp vấn đề nào?',`<div class="login-help-options"><section><h3>Đăng nhập bằng Google</h3><p>Dùng đúng email đã đăng ký với nhà trường. Tài khoản mới cần hoàn tất thông tin và chờ admin duyệt.</p><button type="button" class="btn btn-primary" data-action="close">Quay lại đăng nhập</button></section><section><h3>Quên mật khẩu DeepTrack</h3><p>Nhờ admin đặt mật khẩu mới. Nếu đã liên kết Google, bạn có thể chọn đăng nhập Google bằng cùng email.</p><a class="btn" href="mailto:thanhpt48@fpt.edu.vn?subject=DeepTrack%20-%20Hỗ%20trợ%20đăng%20nhập">Liên hệ hỗ trợ</a></section><section><h3>Đã đăng ký nhưng chưa vào lớp</h3><p>Đăng nhập, chọn “Kiểm tra trạng thái”. Nếu vẫn chờ xét duyệt, gửi email đăng ký và lớp đề nghị cho admin. Không gửi mật khẩu.</p></section></div>`);
    if (action === 'auth-login' || action === 'auth-signup') { const next=action==='auth-signup'?'#signup':'#login';if(location.hash!==next)location.hash=next;else login();return; }
    if (action === 'google-login' || action === 'link-google') {
      if (!state.authConfig?.googleEnabled) return showModal('Đăng nhập Google chưa được bật', '<p>Nhà trường cần cấu hình kết nối Google cho DeepTrack. Hiện em có thể đăng nhập hoặc đăng ký bằng email và mật khẩu.</p>' + button('Đã hiểu','close'));
      location.assign(action === 'link-google' ? '/auth/google?mode=link' : '/auth/google'); return;
    }
    if (action === 'remove-image') { feedbackImages.splice(Number(id),1); $('#attachment-preview').innerHTML=attachmentMarkup(); return; }
    if (action === 'view-image') { event.preventDefault(); const [cid,index]=id.split(':'); const src=state.checkins.find(c=>c.id===cid)?.images?.[Number(index)]; if(src) showModal('Ảnh nhận xét', '<img class="full-image" src="'+e(src)+'" alt="Ảnh nhận xét">'); return; }
    if (action === 'remove-photo') { profilePhoto=''; $('#profile-photo-preview').innerHTML=avatarMarkup({...personal.profile,photo:''}); $('#profile-photo').value=''; return; }
    if (action === 'shop-filter') { shopFilter=id; render(); return; }
    if (action === 'shop-preview') { const item=getCatalog().find(i=>i.id===id); if(item){ shopPreview[item.type]=shopPreview[item.type]===id?'':id; render(); } return; }
    if (action === 'shop-preview-reset') { shopPreview={frame:'',nameStyle:''}; render(); return; }
    if (action === 'equip-item') { const item=getCatalog().find(i=>i.id===id); if(item){ target.disabled=true; personal=await api('/profile','PATCH',{name:state.user.name,bio:personal.profile.bio||'',photo:personal.profile.photo||'',frame:item.type==='frame'?id:(personal.profile.frame||''),nameStyle:item.type==='nameStyle'?id:(personal.profile.nameStyle||''),reducedMotion:Boolean(personal.profile.reducedMotion),language:personal.profile.language||'vi'}); render(); toast('Đã trang bị '+item.name+'!'); } return; }
    if (action === 'buy') { const item=getCatalog().find(i=>i.id===id); if(!item)return; return showModal('Mở khóa '+item.name, '<p>Đổi '+item.price+' Đồng Kiến để sở hữu vật phẩm. Sau khi đổi, em còn '+(personal.balance-item.price)+' Đồng Kiến. XP và cấp độ vẫn được giữ nguyên.</p>'+button('Đổi '+item.price+' Đồng Kiến','confirm-buy',id,true)); }
    if (action === 'confirm-buy') { target.disabled=true; personal=await api('/shop/buy','POST',{itemId:id}); modal.close(); render(); toast('Đã mở khóa! Em có thể bấm Trang bị ngay tại cửa hàng.'); return; }
    if (action === 'close') { if (!confirmLeaveComposer()) return; return modal.close(); }
    if (action === 'menu') return setNavigation(matchMedia('(max-width:760px)').matches?true:sidebarCollapsed);
    if (action === 'menu-close') return setNavigation(false);
    if (action === 'teacher-review') { await attemptDialog(id); const qid=target.dataset.qid,n=Number(target.dataset.question); if(n){const root=document.querySelector('#modal'),jump=(qid&&root.querySelector(`[data-native-question="${CSS.escape(qid)}"]`))||root.querySelectorAll('[data-action=paper-jump]')[n-1];jump?.click();const card=root.querySelector(`[data-question-id="${CSS.escape(qid||'')}"]`);(card||jump)?.scrollIntoView({block:'center'});card?.classList.add('is-spotlight');} return; }
    if (action === 'student-status') return studentStatus(id);
    if (action.startsWith('demo-')) { if (!$('#login-form')) { history.replaceState(null,'','/#login'); login(); } $('#login-form [name="email"]').value = action === 'demo-teacher' ? 'teacher@edutrack.local' : action==='demo-homeroom'?'homeroom@edutrack.local':'minhanh@edutrack.local'; $('#login-form [name="password"]').value = 'EduTrack2026!'; return; }
    if (action === 'enter-admin') {
      state.user = { id: 'admin-local', name: 'Quản Trị Viên FPT', email: 'thanhpt48@fpt.edu.vn', role: 'teacher', isAdmin: true };
      sessionNotice = '';
      history.replaceState(null, '', '/#admin');
      if (adminUI) await adminUI.refresh();
      render();
      return;
    }
    if (action === 'enter-teacher') {
      state.user = { id: 'teacher-local', name: 'Thầy Lê Hoàng (Giáo viên)', email: 'teacher@edutrack.local', role: 'teacher', isAdmin: false, workspaces: [{classId:'10A1',subject:'Toán'}] };
      sessionNotice = '';
      history.replaceState(null, '', '/#overview');
      render();
      return;
    }
    if (action === 'enter-student') {
      state.user = { id: 'student-local', name: 'Nguyễn Minh Anh (Học sinh)', email: 'minhanh@edutrack.local', role: 'student', isAdmin: false, classId: '10A1' };
      sessionNotice = '';
      history.replaceState(null, '', '/#overview');
      render();
      return;
    }
    if (action === 'filter') { state.filter = id; render(); return; }
    if (action === 'subject-toggle-empty') {state.showEmptySubjects=!state.showEmptySubjects;render();return;}
    if (action === 'subject'&&subjects.some(s=>s.id===id)) {state.subjectFilter=id;state.filter='all';resultFilters={type:'all',status:'all',q:''};render();$(`[data-action="subject"][data-id="${id}"]`)?.focus();return;}
    if (action === 'checkin') return checkinForm(id);
    if (action === 'checkin-detail') return checkinDetail(id);
    if (action === 'edit-checkin') return checkinForm('', state.checkins.find(c => c.id === id));
    if (action === 'intervene') return interveneForm(id);
    if (action === 'assignment') return assignmentForm(id);
    if (action === 'student') return studentForm();
    if (action === 'question') return questionForm(id);
    if (action === 'export') return exportData();
    target.disabled = true;
    if (action === 'logout') { ++loadRevision;await api('/logout','POST',{});state.user = null;state.subjectFilter='all';resultFilters={type:'all',status:'all',q:''};features.resetFilters();communityUI.reset();login();return; }
    if (action === 'attempt') return await attemptDialog(id);
    if (action === 'start-attempt') { const t = await api('/attempts','POST',{checkinId:id}); await load(); return await attemptDialog(t.id); }
    if (action === 'approve') { const q = state.questions.find(q => q.id === id); await api(`/questions/${encodeURIComponent(id)}`,'PATCH',{approved:!q.approved}); await load(); return toast(q.approved ? 'Đã thu hồi duyệt.' : 'Đã duyệt câu hỏi.'); }
    if (action === 'pair-code') { const result = await api('/pair/code','POST',{}); return showModal('Mã kết nối extension', `<p>Bấm biểu tượng DeepTrack trên trình duyệt và nhập mã bên dưới vào ô “Mã kết nối”. Mã dùng một lần và hết hạn lúc ${dateTime(result.expires)}.</p><div class="pair-code">${e(result.code)}</div><p class="small muted">Chỉ nhập vào extension em đã cài. Không chia sẻ mã này cho người khác.</p>${button('Đóng','close')}`); }
    if (action === 'revoke') { await api('/pair/revoke','POST',{}); toast('Đã thu hồi toàn bộ phiên extension và mã kết nối.'); }
  } catch (error) { toast(error.message); }
  finally { if(countedInteraction)interactionBusy=Math.max(0,interactionBusy-1);target.disabled = false; }
});

document.addEventListener('submit', async event => {
  const form = event.target; if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();if(form.dataset.saving)return;form.dataset.saving='true';const values = Object.fromEntries(new FormData(form)); const submit = event.submitter||$('button[type="submit"]',form); const errorBox = $('.form-error',form),submitters=[...form.querySelectorAll('button[type="submit"]')];
  submitters.forEach(b=>b.disabled=true); const isChat=form.id==='community-chat-form'; const oldHTML = submit.innerHTML; if(isChat)submit.classList.add('is-sending'); else submit.textContent = t(form.id==='login-form'?'Đang đăng nhập…':['work-hint-form','work-analyze-form'].includes(form.id)?'Đang phân tích…':'Đang lưu…'); if (errorBox) errorBox.textContent = '';
  interactionBusy++;
  try {
    if(await bugUI.submit(form,values))return;
    if(state.user?.isAdmin&&await adminUI.submit(form,values))return;
    if(form.id==='registration-profile-form'){if(values.requestedClass==='__other')values.requestedClass=values.requestedClassOther||'';delete values.requestedClassOther;await api('/registration','PATCH',values);state.editRegistration=false;await load();toast('Đã gửi thông tin cho admin duyệt.');return;}
    if(await paperUI.submit(form,values,event.submitter?.value))return;
    if(await retryUI.submit(form,values))return;
    if(await classroomUI.submit(form,values))return;
    if(await communityUI.submit(form,values))return;
    if(await workReviewUI.submit(form,values))return;
    if(await supportUI.submit(form,values,event.submitter?.value))return;
    if(await lessonUI.submit(form,values))return;
    if(await features.submit(form,values))return;
    if (form.id === 'login-form') { await withTransition(t('Đang đăng nhập…'),async()=>{await api('/login','POST',values);sessionNotice='';history.replaceState(null,'','/#overview');await load();});return; }
    if (form.id === 'signup-form') {
      if (form.dataset.auth !== 'google' && values.password !== values.confirmPassword) throw new Error('Hai lần nhập mật khẩu chưa khớp.');
      await api('/signup','POST',{...values,authKind:form.dataset.auth});
      if (state.authConfig) state.authConfig.pendingGoogle = null;
      history.replaceState(null,'','/#overview'); await load(); toast(state.user.registration?'Đã tạo tài khoản. Hãy hoàn thiện hồ sơ để gửi duyệt.':'Đã tạo tài khoản học sinh và tham gia lớp.'); return;
    }
    if (form.id === 'profile-form') {
      if (imageBusy) throw new Error('Ảnh đang được xử lý. Chờ một chút nhé.');
      personal=await api('/profile','PATCH',{...values,frame:values.frame??personal.profile.frame??'',nameStyle:values.nameStyle??personal.profile.nameStyle??'',photo:profilePhoto,reducedMotion:values.reducedMotion==='on'});
      setLanguage(personal.profile.language);
      state.user.name=values.name; render(); toast('Đã lưu hồ sơ của em.'); return;
    }
    if (form.id === 'checkin-form' || form.id === 'quick-checkin-form') {
      if (imageBusy) throw new Error('Ảnh đang được xử lý. Chờ một chút nhé.');
      values.images=form.id === 'checkin-form' ? feedbackImages : [];
      const id = form.dataset.id; values.score = Number(values.score);
      const c = await api(id ? `/checkins/${encodeURIComponent(id)}` : '/checkins',id ? 'PATCH' : 'POST',values);
      const status=form.querySelector('.form-error');if(status){status.setAttribute('role','status');status.textContent='Đã lưu kết quả · Đang chọn phiếu ôn tập phù hợp…';}let recommendationFailed=false;try{await api('/recommendations','POST',{checkinId:c.id});}catch{recommendationFailed=true;}await load();modal.close();checkinDetail(c.id);toast(recommendationFailed?'Đã lưu kết quả; chưa tải được gợi ý phiếu.':id?'Đã sửa kết quả.':'Đã lưu và chọn phiếu ôn tập.');return;
    }
    if (form.id === 'attempt-form') {
      const answers = Object.fromEntries(Object.entries(values).map(([k,v]) => [k,Number(v)]));
      await api(`/attempts/${encodeURIComponent(form.dataset.id)}/submit`,'POST',{answers}); sessionStorage.removeItem(`draft:${form.dataset.id}`); try{localStorage.removeItem(`draft:${form.dataset.id}`);localStorage.removeItem('edutrack:active-exam');}catch{} await load(); return await attemptDialog(form.dataset.id);
    }
    if (form.id === 'assignment-form') { values.due=parseVietnameseDate(values.due);values.worksheetSource=values.practiceMode==='questions'?'online':'files';values.durationMinutes=Number(values.durationMinutes);values.showAnswersAfterSubmit=values.showAnswersAfterSubmit==='true';values.threshold = Number(values.threshold); values.maxAttempts = Number(values.maxAttempts); values.questionCount=Number(values.questionCount);values.bands={good:Number(values.good),fair:Number(values.fair),basic:Number(values.basic)};await api('/assignments','POST',values); }
    if (form.id === 'student-form') await api('/students','POST',values);
    if (form.id === 'intervene-form') { values.level = Number(values.level); values.maxAttempts = Number(values.maxAttempts); values.completed = values.completed === 'on'; await api(`/checkins/${encodeURIComponent(form.dataset.id)}/intervene`,'POST',values); }
    if (form.id === 'question-form') { const id=form.dataset.id,previous=state.questions.find(q=>q.id===id),files=[...form.elements.namedItem('questionImages').files];if(files.length>3)throw Error('Mỗi câu tối đa 3 ảnh.');const images=[...(values.keepImages==='on'?previous?.images||[]:[]),...await Promise.all(files.map(f=>prepareImage(f)))];if(images.length>3)throw Error('Mỗi câu tối đa 3 ảnh.'); await api(id ? '/questions/'+encodeURIComponent(id) : '/questions',id ? 'PATCH' : 'POST',{ images,lessonId:values.lessonId,prompt:values.prompt, explanation:values.explanation, skill:values.skill,topic:values.topic,objective:values.objective, level:Number(values.level), correct:Number(values.correct), options:[0,1,2,3].map(i => values[`option${i}`]) }); }
    await load();modal.close();toast('Đã lưu thay đổi.');
  } catch (error) { if (errorBox) errorBox.textContent = t(error.message); else toast(error.message); }
  finally { interactionBusy=Math.max(0,interactionBusy-1);delete form.dataset.saving;submitters.forEach(b=>b.disabled=false);submit.classList.remove('is-sending');submit.innerHTML = oldHTML;if(isChat)communityUI.syncDelivery(); }
});
document.addEventListener('input',event=>{if(event.target.id==='result-query'){resultFilters.q=event.target.value;$('#result-rows').innerHTML=resultsTable();translateUI($('#result-rows'));}});
document.addEventListener('change',event=>{if(['result-type','result-status'].includes(event.target.id)){resultFilters[event.target.id==='result-type'?'type':'status']=event.target.value;render();$('#'+event.target.id)?.focus();}});
document.addEventListener('input', event => { if (event.target.id === 'student-search') { state.query = event.target.value; $('#teacher-rows').innerHTML = filteredTeacherRows(); } });
document.addEventListener('input',event=>{const form=event.target.closest('#lesson-response-form');if(form&&event.target.name==='response')try{sessionStorage.setItem('file-draft:'+form.dataset.id,event.target.value);localStorage.setItem('file-draft:'+form.dataset.id,event.target.value);}catch{}});
document.addEventListener('change',event=>{if(event.target.name!=='lessonId')return;const form=event.target.closest('form'),lesson=state.lessons.find(l=>l.id===event.target.value),topic=form?.elements.namedItem('topic');if(topic&&lesson)topic.value=lesson.topic;});
document.addEventListener('change',async event=>{
  if(event.target.id==='student-subject'){state.subjectFilter=event.target.value;state.filter='all';resultFilters={type:'all',status:'all',q:''};render();$('#student-subject')?.focus();return;}
  if(event.target.id!=='workspace-picker')return;
  const picker=event.target;picker.disabled=true;interactionBusy++;++loadRevision;
  try{await api('/workspaces','POST',state.workspaces[Number(picker.value)]);state.filter='all';state.query='';state.teacherAssignment='all';state.teacherStatus='all';resultFilters={type:'all',status:'all',q:''};features.resetFilters();// Stay on the same page in the new class; views the new workspace lacks fall back to Tổng quan when rendering.
const view=location.hash.slice(1).split(/[/?]/)[0]||'overview';history.replaceState(null,'','/#'+view);await load();}catch(error){toast(error.message);picker.disabled=false;}finally{interactionBusy=Math.max(0,interactionBusy-1);}
});
document.addEventListener('change', event => {
  if(event.target.id !== 'auth-language') return;
  const form=$('#login-form') || $('#signup-form');
  const draft=form ? [...new FormData(form)] : [];
  setLanguage(event.target.value); login();
  const next=$('#login-form') || $('#signup-form');
  for(const [name,value] of draft) if(next?.elements.namedItem(name)) next.elements.namedItem(name).value=value;
});
document.addEventListener('keydown',event=>{
  if(!$('.sidebar.open') || !matchMedia('(max-width:760px)').matches) return;
  if(event.key==='Escape'){event.preventDefault();setNavigation(false);}
  if(event.key==='Tab'){
    const controls=[...$('.sidebar').querySelectorAll('a,button')].filter(el=>el.getClientRects().length&&!el.disabled);
    const first=controls[0],last=controls.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  }
});
window.addEventListener('resize',()=>{ $('.sidebar')?.classList.remove('open');syncNavigation(); });
document.addEventListener('change',event=>{
  const id=event.target.id;
  if(id==='teacher-assignment'||id==='teacher-status'){
    state[id==='teacher-assignment'?'teacherAssignment':'teacherStatus']=event.target.value;
    $('#teacher-rows').innerHTML=filteredTeacherRows();translateUI($('#teacher-rows'));
  }
  if(['question-level','question-status','question-lesson'].includes(id)){
    state[{'question-level':'questionLevel','question-status':'questionStatus','question-lesson':'questionLesson'}[id]]=event.target.value;render();$('#'+id).focus();
  }
});
document.addEventListener('change', event => { const form = event.target.closest('#attempt-form'); if (form && !event.target.disabled) { try { const raw=JSON.stringify(Object.fromEntries([...new FormData(form)].map(([k,v]) => [k,Number(v)]))); sessionStorage.setItem(`draft:${form.dataset.id}`, raw); localStorage.setItem(`draft:${form.dataset.id}`, raw); } catch {} } });
modal.addEventListener('cancel', event => { if (modal.dataset.studyAttempt && modal.dataset.examSubmitted === 'false') { event.preventDefault(); toast('Phòng thi đang khóa phím Esc để tránh thoát nhầm. Hãy nộp bài trước hoặc dùng nút Đóng nếu cần tạm ẩn.'); } else if (!confirmLeaveComposer()) event.preventDefault(); });
for(const type of ['input','change'])document.addEventListener(type,event=>{const form=event.target.closest?.('#modal #lesson-online-form');if(form&&event.isTrusted!==false)saveComposerDraft(form);if(form&&event.target.name==='title')warnDuplicateTitle(form,state.lessons);},true);
window.addEventListener('beforeunload',event=>{if(guardedForm()){event.preventDefault();event.returnValue='';}});
window.addEventListener('hashchange', event => { if (modal.open && !confirmLeaveComposer()) { history.replaceState(null,'',event.oldURL); return; } if (modal.open) modal.close(); if (state.user) {render();void refreshLive();} else login(); window.scrollTo({top:0,behavior:'instant'}); });
window.addEventListener('online', () => toast('Đã kết nối mạng trở lại.'));
window.addEventListener('offline', () => toast('Đang mất mạng. Hãy giữ trang và thử lưu lại khi có kết nối.'));
// Only a real 401 means "signed out"; network or server errors get a retry screen instead of the login form.
// A plain visit to the site root without a session opens the introduction first; links that ask for a form
// (#login, #signup, #lessons…) or carry a Google/invite result (?…) still open the login screen directly.
const signedOut = () => { login(); };
try { state.authConfig = await api('/auth/config'); await load(); } catch (error) { if (error.status === 401) signedOut(); else { app.innerHTML = `<div class="initial-loading" role="alert"><h2>Chưa tải được dữ liệu</h2><p>${e(error.message)}</p><p>Kiểm tra kết nối mạng rồi thử lại. Bài làm đã lưu không bị mất.</p><button type="button" class="btn btn-primary" id="boot-retry">Thử lại</button></div>`; $('#boot-retry').addEventListener('click',()=>location.reload()); } }

document.addEventListener('change',event=>{if(event.target.name==='practiceMode'&&event.target.closest('#assignment-form')){const box=$('#assignment-question-count');box.hidden=event.target.value!=='questions';}});

// Refresh only when it is safe to replace the main view. Modal forms and chosen files stay intact.
for(const event of ['input','change'])document.addEventListener(event,e=>{const form=e.target.closest('#app form');if(form)form.dataset.dirty='true';});
window.addEventListener('focus',()=>void refreshLive());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void refreshLive();});
window.addEventListener('online',()=>void refreshLive());
modal.addEventListener('close',()=>{setTimeout(()=>void refreshLive(),100);});
// A full refresh is a dozen requests per open tab. Coming back to the tab refreshes at once; an idle open tab
// only needs to catch up every two minutes.
setInterval(()=>void refreshLive(),120000);

document.addEventListener('toggle',event=>{if(event.target.id==='xp-menu')event.target.querySelector('summary')?.setAttribute('aria-expanded',String(event.target.open));},true);
document.addEventListener('click',event=>{const menu=document.querySelector('#xp-menu');if(menu?.open&&(!menu.contains(event.target)||event.target.closest('[data-xp-close],.effort-reward-link'))){menu.open=false;menu.querySelector('summary')?.setAttribute('aria-expanded','false');if(event.target.closest('[data-xp-close]'))menu.querySelector('summary')?.focus();}});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){const menu=document.querySelector('#xp-menu');if(menu?.open){menu.open=false;menu.querySelector('summary')?.setAttribute('aria-expanded','false');menu.querySelector('summary')?.focus();}}});

document.addEventListener('change',event=>{if(state.user?.isAdmin)adminUI.change(event.target);});
document.addEventListener('input',event=>{if(state.user?.isAdmin)adminUI.input(event.target);});

document.addEventListener('change',event=>{registrationRoleChanged(event.target);registrationClassChanged(event.target);});

document.addEventListener('submit',event=>{if(['dash-filter','dash-report-form'].includes(event.target.id)){event.preventDefault();event.stopImmediatePropagation();void teacherDashboard.submit(event.target);}},true);
document.addEventListener('change',event=>teacherDashboard.change(event.target));
// Skip link: move focus to the main area without touching the hash, which drives routing.
document.addEventListener('click',event=>{const link=event.target.closest('[data-skip-link]');if(!link)return;event.preventDefault();const main=$('#main-content');if(main){main.setAttribute('tabindex','-1');main.focus();}});
