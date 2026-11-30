# Teacher compact findings

- Confirmed screenshot is TeacherPortal roster tab, not public landing or shared shell.
- Existing header repeated class name and counts through nav, invitation and three task cards before roster.
- Preserve existing teacher actions/state/context contracts. Summary cards remain on overview; all five tabs remain reachable.
- New teacher-only CSS retains existing cream/orange visual system, reduces spacing, enforces 44px controls, keeps five tabs in one horizontally scrollable row on narrow widths, and gives add-student controls four columns only at >=1024px.
- Invitation code is selectable and always shown beside the selector. Copy awaits clipboard and reports unavailable/rejected writes honestly.
- Existing TeacherPortal automatic-grading copy change predated this task and is retained.
- No formatter dependency exists. No dependency added; follow current project style and validate TypeScript/build/diff.
- `rg` is unavailable in PowerShell; use Get-ChildItem/Select-String instead.
- First typecheck found missing third addToast argument; corrected before final validation.
- Restricted roster status remains distinct in Vietnamese; no privilege/authorization/data changes.
