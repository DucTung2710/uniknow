export type HashAppRoute =
  | 'not-found'
  | 'landing'
  | 'auth'
  | 'join-class'
  | 'waiting-approval'
  | 'dashboard'
  | 'learn'
  | 'phong-lab'
  | 'exam_hub'
  | 'exam'
  | 'arena'
  | 'chat'
  | 'leaderboard'
  | 'feedback'
  | 'teacher'
  | 'admin';

export const VALID_APP_ROUTES: readonly HashAppRoute[] = [
  'not-found',
  'landing',
  'auth',
  'join-class',
  'waiting-approval',
  'dashboard',
  'learn',
  'phong-lab',
  'exam_hub',
  'exam',
  'arena',
  'chat',
  'leaderboard',
  'feedback',
  'teacher',
  'admin',
] as const;

const VALID_ROUTE_SET = new Set<string>(VALID_APP_ROUTES);

export function isProtectedRoute(route: HashAppRoute): boolean {
  return !['landing', 'auth', 'not-found', 'learn', 'phong-lab', 'exam_hub', 'leaderboard'].includes(route);
}

/**
 * Parses a URL hash (e.g. "#/dashboard", "#exam", "#/arena?pin=123456") into a valid AppRoute.
 * Returns null for an absent hash and not-found for an unrecognized route.
 */
export function parseRouteFromHash(rawHash: string): HashAppRoute | null {
  if (!rawHash) return null;
  const cleaned = rawHash
    .replace(/^#/, '')
    .replace(/^\/+/, '')
    .split(/[?#]/)[0]
    .replace(/\/+$/, '')
    .trim()
    .toLowerCase();

  if (!cleaned) return 'landing';
  if (VALID_ROUTE_SET.has(cleaned)) {
    return cleaned as HashAppRoute;
  }
  return 'not-found';
}

export type ActiveLabKind = 'jetbot' | 'logic3d' | 'python';
export type StudyMode = 'theory' | 'flashcards' | 'sandbox';

export function readStudyTargetFromHash(rawHash: string): { subjectId: string; mode: StudyMode } | null {
  if (parseRouteFromHash(rawHash) !== 'learn') return null;
  const params = new URLSearchParams(rawHash.split('?')[1] || '');
  const subjectId = params.get('subject') || '';
  const mode = params.get('study') || 'theory';
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(subjectId) || !['theory', 'flashcards', 'sandbox'].includes(mode)) return null;
  return { subjectId, mode: mode as StudyMode };
}

export function createStudyHash(subjectId: string, mode: StudyMode): string {
  return `#/learn?subject=${encodeURIComponent(subjectId)}&study=${mode}`;
}

export function readActiveLabFromHash(rawHash: string): ActiveLabKind | null {
  if (parseRouteFromHash(rawHash) !== 'phong-lab') return null;
  const lab = new URLSearchParams(rawHash.split('?')[1] || '').get('lab');
  return lab === 'jetbot' || lab === 'logic3d' || lab === 'python' ? lab : null;
}

export function formatRouteHash(route: HashAppRoute, currentHash = ''): string {
  const studyTarget = route === 'learn' ? readStudyTargetFromHash(currentHash) : null;
  if (studyTarget) return createStudyHash(studyTarget.subjectId, studyTarget.mode);
  const lab = route === 'phong-lab' ? readActiveLabFromHash(currentHash) : null;
  if (lab) return `#/phong-lab?lab=${lab}`;
  return `#/${route}`;
}

export function canAccessRouteForRole(route: HashAppRoute, role?: string | null): boolean {
  if (route === 'admin') return role === 'SUPER_ADMIN';
  if (route === 'teacher') return role === 'TEACHER' || role === 'SUPER_ADMIN';
  return true;
}

export function getDefaultRouteForRole(role?: string | null): HashAppRoute {
  if (role === 'SUPER_ADMIN') return 'admin';
  if (role === 'TEACHER') return 'teacher';
  return 'dashboard';
}
