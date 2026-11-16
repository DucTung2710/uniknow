export function workspaceNavigation(user,unread=0){
 const shared=[['notifications','file',`Thông báo${unread?' ('+unread+')':''}`],['profile','users','Hồ sơ']];
 if(user.workspaceRole==='homeroom')return [['overview','home','Tổng quan chủ nhiệm'],['parent-reports','file','Báo cáo phụ huynh'],['forum','chat','Góc hỏi đáp'],...shared];
 return user.role==='teacher'?[['overview','home','Tổng quan'],['tasks','users','Lớp học'],['lessons','book','Bài học & phiếu'],['progress','file','Bài nộp'],['forum','chat','Góc hỏi đáp'],...shared]:[['overview','home','Tổng quan'],['tasks','book','Bài học'],['progress','chart','Kết quả'],['ant','chat','Hỏi Kiến'],['forum','users','Góc hỏi đáp'],['rewards','star','Thành tựu'],...shared];
}
export function workspaceRoute(user,requested){
 const homeroom=user.workspaceRole==='homeroom',teacher=user.role==='teacher';
 const aliases=homeroom?{tasks:'overview'}:{'file-practice':'progress',monitoring:'tasks'};
 const view=aliases[requested]||requested;
 const secondary=homeroom?['contributions']:teacher?['management','questions','history','support','challenges','contributions']:['rewards','learning-profile','shop','extension','support','challenges','contributions'];
 const items=workspaceNavigation(user);
 if(![...items.map(i=>i[0]),...secondary].includes(view))return {view:'overview',parent:'overview'};
 const parents={contributions:'forum',challenges:teacher?'tasks':'rewards',support:'progress',management:'tasks',questions:'lessons',history:'tasks',rewards:'rewards','learning-profile':'progress',shop:'rewards',extension:'profile'};
 return {view,parent:parents[view]||view};
}
export function resultRows(state,{type='all',status='all',q=''}={}){
 const checks=new Map(state.checkins.map(c=>[c.id,c])),assignments=new Map(state.assignments.map(a=>[a.id,a]));
 const rows=[...state.attempts.map(t=>({...t,type:'questions',status:t.submitted?'graded':'open'})),...(state.fileAttempts||[]).map(t=>({...t,type:'files',status:t.graded?'graded':t.submitted?'pending':'open'}))].filter(t=>checks.has(t.checkin_id)).map(t=>{
  const c=checks.get(t.checkin_id),a=assignments.get(c.assignment_id),student=(state.students||[]).find(s=>s.id===(c.user_id||t.user_id));
  return {...t,name:t.name||student?.name,studentCode:student?.studentCode||'',email:student?.email||'',assignmentTitle:a?.title||t.title||'Phiếu luyện tập',subject:a?.subject||'',time:t.graded||t.submitted||t.created};
 });
 const query=q.trim().toLocaleLowerCase('vi');
 return rows.filter(r=>(type==='all'||r.type===type)&&(status==='all'||r.status===status)&&`${r.name||''} ${r.studentCode} ${r.email} ${r.assignmentTitle} ${r.lesson_title||''}`.toLocaleLowerCase('vi').includes(query)).sort((a,b)=>{
  if(state.user?.role==='teacher'&&a.status!==b.status){const order={pending:0,open:1,graded:2};return order[a.status]-order[b.status];}
  return String(b.time).localeCompare(String(a.time))||String(a.id).localeCompare(String(b.id));
 });
}
