import type {ServerVault} from '../../src/server/serverVault';
/** Test-only authoritative approved roster; production students must use the request API. */
export function enrollFixtureStudent(vault:ServerVault,studentId='u_student_demo') {
 const student=vault.findUserById(studentId);
 const teacher=vault.getUsers().find(u=>u.role==='TEACHER');
 if(!student||!teacher)throw Error('Missing admission fixture identities');
 const id='approved-fixture-'+studentId;
 vault.upsertClassroom({id,inviteCode:'FIXTURE-'+studentId,className:'10A1 Approved fixture',schoolName:'THPT',
 academicYear:'2026 - 2027',textbookSet:'KNTT',primarySubjectId:'math10',teacherId:teacher.id,
 teacherFullName:teacher.fullName,teacherEmail:teacher.email,announcementBanner:'',autoApproveJoinRequests:false,
 pendingJoinStudentIds:[],assignments:[],createdAt:new Date().toISOString(),students:[{
 userId:student.id,username:student.username,fullName:student.fullName,email:student.email,groupTeamName:'Tổ 1',
 eloRating:student.eloRating,xpPoints:student.xpPoints,streakDays:student.streakDays,trustScore:student.trustScore,
 rosterStatus:'ACTIVE',assignmentsSubmitted:0,assignmentsTotal:0,averageClassScore10:0,
 teacherPrivateNote:'Approved test fixture',retakeTokensGranted:0,joinedAt:new Date().toISOString()}]});
}
