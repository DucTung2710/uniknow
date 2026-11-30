# Findings

- Existing StudentDashboard classroom assignment block is below the entire learning/analytics dashboard. Context exposes all classrooms, old UI did not filter memberships or unpublished assignments.
- TeacherPortal publishes via teacherCreateAssignment; ClassroomGrade10.students and ClassroomAssignment.isPublished define eligible display.
- Existing worksheet/Python modal calls studentSubmitAssignment(classroomId, assignmentId, payload); preserve this route.
- Auto exam action only navigates to exam. ExamRoom has no assignment IDs/submission linking. Label it honestly, do not claim a teacher submission.
- Submission service defaults auto score to9 and timing420; pending-teacher status is real but score should not be displayed as graded while pending. No backend expansion in scope.
- Existing brand ivory/orange, dark variants, Uiverse components retained. Group secondary content with native details for keyboard-accessible progressive disclosure.
