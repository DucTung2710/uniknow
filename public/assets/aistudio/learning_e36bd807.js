// Presentation decisions from saved records. Authoritative grading stays on the server.
export const STUDY_TIMEZONE = 'Asia/Bangkok';
export function assignmentOptionLabel(assignment){
  const title=String(assignment.title||'');
  const due=String(assignment.due||'').match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/);
  return due?`${title} · ${due[3]}/${due[2]}/${due[1]}`:title;
}
export function subjectId(name) {
  const normalized=String(name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  return ({toan:'math','toan hoc':'math',van:'literature','ngu van':'literature',anh:'english','tieng anh':'english',ly:'physics','vat li':'physics','vat ly':'physics',hoa:'chemistry','hoa hoc':'chemistry',sinh:'biology','sinh hoc':'biology',tin:'informatics','tin hoc':'informatics'})[normalized]||normalized;
}
export function subjectScope(state,subject='all') {
  if(subject==='all')return state;
  const assignments=state.assignments.filter(a=>subjectId(a.subject)===subjectId(subject)),assignmentIds=new Set(assignments.map(a=>a.id));
  const checkins=state.checkins.filter(c=>assignmentIds.has(c.assignment_id)),checkinIds=new Set(checkins.map(c=>c.id));
  return {...state,assignments,checkins,attempts:state.attempts.filter(t=>checkinIds.has(t.checkin_id)),fileAttempts:(state.fileAttempts||[]).filter(t=>checkinIds.has(t.checkin_id))};
}
export const dayKey = value => new Intl.DateTimeFormat('en-CA', {timeZone:STUDY_TIMEZONE,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
export function learningNext({assignments=[],checkins=[],attempts=[],readiness=[],fileAttempts=[]}) {
  const hadAssignments=assignments.length;
  assignments=assignments.filter(a=>!a.closed);
  checkins=checkins.filter(c=>assignments.some(a=>a.id===c.assignment_id));
  const byId = new Map(checkins.map(c=>[c.id,c]));
  const fileOpen=fileAttempts.find(t=>!t.submitted&&byId.has(t.checkin_id)&&!byId.get(t.checkin_id).completed&&!byId.get(t.checkin_id).needs_teacher);if(fileOpen)return {kind:'file-resume',checkin:byId.get(fileOpen.checkin_id),attempt:fileOpen};
  const open = attempts.find(a=>!a.submitted && byId.has(a.checkin_id) && !byId.get(a.checkin_id).completed && !byId.get(a.checkin_id).needs_teacher);
  if (open) return {kind:'resume',checkin:byId.get(open.checkin_id),attempt:open};
  const active = checkins.filter(c=>!c.completed && !c.needs_teacher);
  const ready = c => readiness.find(r=>r.level===c.level&&(!r.assignmentId||r.assignmentId===c.assignment_id))?.ready === true;
  const practice = active.find(ready);
  if (practice) return {kind:assignments.find(a=>a.id===practice.assignment_id)?.practice_mode==='files'?'file-practice':'practice',checkin:practice};
  const fresh = assignments.find(a=>!checkins.some(c=>c.assignment_id===a.id));
  if (fresh) return {kind:'checkin',assignment:fresh};
  const waiting = checkins.find(c=>!c.completed && c.needs_teacher);
  if (waiting) return {kind:'waiting',checkin:waiting};
  if (active.length) return {kind:'preparing',checkin:active[0]};
  return {kind:hadAssignments ? 'complete' : 'empty'};
}
export function activitySummary(checkins, attempts, timestamp=Date.now()) {
  const activities=[...checkins.map(c=>c.created),...attempts.filter(a=>a.submitted).map(a=>a.submitted)];
  const days=new Set(activities.map(dayKey)); const today=dayKey(timestamp);
  let cursor=timestamp,streak=0;if(!days.has(today))cursor-=86400000;
  while(days.has(dayKey(cursor))){streak++;cursor-=86400000;}
  return {streak,today:days.has(today),practiceCount:attempts.filter(a=>a.submitted).length};
}
export function classRecords({students=[],assignments=[],checkins=[]}, timestamp=Date.now()) {
  const today=dayKey(timestamp);
  return students.flatMap(student=>assignments.map(assignment=>{
    const checkin=checkins.find(c=>c.user_id===student.id && c.assignment_id===assignment.id);
    const status=checkin ? checkin.completed ? 'complete' : checkin.needs_teacher ? 'waiting' : 'practice' : assignment.due<today ? 'overdue' : 'missing';
    return {student,assignment,checkin,status};
  }));
}
