import type { AuditLogEntry, ExamAttempt, ParameterNumericRule, Question, User } from '../types';

/** Neutralize spreadsheet formula prefixes and wrap value cleanly per RFC 4180. */
export function formatCsvCell(raw: unknown): string {
  const str = String(raw ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Serialize filtered audit log entries into UTF-8 BOM CSV text. */
export function exportAuditLogsToCsv(logs: AuditLogEntry[]): string {
  const header = ['ID', 'Thời gian (UTC)', 'Actor', 'Hành động', 'Đối tượng', 'Trước khi sửa', 'Sau khi sửa'];
  const rows = logs.map((log) =>
    [
      log.id,
      log.timestamp,
      log.actorEmail,
      log.actionType,
      log.targetId,
      log.beforeValue,
      log.afterValue,
    ]
      .map(formatCsvCell)
      .join(',')
  );
  return '\uFEFF' + [header.map(formatCsvCell).join(','), ...rows].join('\r\n');
}

/** Filter audit logs by search query, actor, action type, and UTC date bounds. */
export function filterAuditLogs(
  logs: AuditLogEntry[],
  filters: {
    query?: string;
    actorEmail?: string;
    actionType?: string;
    fromDate?: string;
    toDate?: string;
  }
): AuditLogEntry[] {
  const q = (filters.query || '').trim().toLowerCase();
  const actor = (filters.actorEmail || '').trim().toLowerCase();
  const action = (filters.actionType || '').trim();
  const fromDate = (filters.fromDate || '').trim();
  const toDate = (filters.toDate || '').trim();

  return logs.filter((log) => {
    if (actor && actor !== 'all' && log.actorEmail.toLowerCase() !== actor) return false;
    if (action && action !== 'all' && log.actionType !== action) return false;
    const dayStr = String(log.timestamp || '').slice(0, 10);
    if (fromDate && dayStr && dayStr < fromDate) return false;
    if (toDate && dayStr && dayStr > toDate) return false;
    if (!q) return true;
    const hay = `${log.id} ${log.actorEmail} ${log.actionType} ${log.targetId} ${log.beforeValue} ${log.afterValue}`.toLowerCase();
    return hay.includes(q);
  });
}

/** Extract numeric template placeholders `{{var}}` while ignoring derived sign keys. */
export function extractTemplateVariableNames(templates: (string | undefined)[]): string[] {
  const vars = new Set<string>();
  const regex = /\{\{(\w+)\}\}/g;
  for (const tpl of templates) {
    if (!tpl) continue;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(tpl)) !== null) {
      const name = match[1];
      if (!name.startsWith('sign_') && !name.startsWith('signed_') && name !== 'direction') {
        vars.add(name);
      }
    }
  }
  return Array.from(vars);
}

/** Build or supplement parameterRules so every template placeholder gets generated values. */
export function ensureParameterRulesForQuestion(
  existingRules: ParameterNumericRule[] | undefined,
  templates: (string | undefined)[]
): ParameterNumericRule[] {
  const current = Array.isArray(existingRules) ? [...existingRules] : [];
  const existingNames = new Set(current.map((r) => r.varName));
  for (const name of extractTemplateVariableNames(templates)) {
    if (!existingNames.has(name)) {
      current.push({ varName: name, min: 2, max: 12, step: 1, mustBeInteger: true });
      existingNames.add(name);
    }
  }
  return current;
}

/** Compute live 10-bucket score distribution and standard deviation from exam attempts. */
export function computeBellCurveFromAttempts(attempts: ExamAttempt[]): {
  buckets: { range: string; count: number; pct: number }[];
  totalCount: number;
  mean: number;
  stdDev: number;
} {
  const ranges = [
    { range: '0-2', min: 0, max: 2 },
    { range: '2-3', min: 2, max: 3 },
    { range: '3-4', min: 3, max: 4 },
    { range: '4-5', min: 4, max: 5 },
    { range: '5-6', min: 5, max: 6 },
    { range: '6-7', min: 6, max: 7 },
    { range: '7-8', min: 7, max: 8 },
    { range: '8-9', min: 8, max: 9 },
    { range: '9-9.5', min: 9, max: 9.5 },
    { range: '9.5-10', min: 9.5, max: 10.001 },
  ];

  const validScores = attempts
    .map((a) => Number(a.scoreScale10))
    .filter((s) => Number.isFinite(s) && s >= 0 && s <= 10);

  const counts = ranges.map(() => 0);
  for (const score of validScores) {
    const idx = ranges.findIndex((r, i) =>
      i === ranges.length - 1 ? score >= r.min && score <= 10 : score >= r.min && score < r.max
    );
    if (idx >= 0) counts[idx] += 1;
  }

  const maxCount = Math.max(1, ...counts);
  const buckets = ranges.map((r, i) => ({
    range: r.range,
    count: counts[i],
    pct: validScores.length > 0 ? Math.round((counts[i] / maxCount) * 100) : 0,
  }));

  if (validScores.length === 0) {
    return { buckets, totalCount: 0, mean: 0, stdDev: 0 };
  }

  const mean = validScores.reduce((sum, v) => sum + v, 0) / validScores.length;
  const variance =
    validScores.reduce((sum, v) => sum + (v - mean) * (v - mean), 0) / validScores.length;

  return {
    buckets,
    totalCount: validScores.length,
    mean: Number(mean.toFixed(2)),
    stdDev: Number(Math.sqrt(variance).toFixed(2)),
  };
}

/** Merge custom/overridden questions and tombstone deletions atop seeded banks cleanly. */
export function mergeQuestionBank(
  baseQuestions: Question[],
  customQuestions: Question[],
  deletedQuestionIds: string[] = []
): Question[] {
  const deletedSet = new Set(deletedQuestionIds);
  const byId = new Map<string, Question>();
  for (const q of customQuestions) {
    if (q && q.id && !deletedSet.has(q.id)) byId.set(q.id, q);
  }
  for (const q of baseQuestions) {
    if (q && q.id && !deletedSet.has(q.id) && !byId.has(q.id)) {
      byId.set(q.id, q);
    }
  }
  return Array.from(byId.values());
}

function stripUndefinedFields(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/** Merge raw or redacted user payloads with safe defaults so omitted server fields never crash UI callers. */
export function normalizeHydratedUser(
  rawUser: unknown,
  fallbackUser?: User,
  defaultPassword: string = ''
): User | null {
  if (!rawUser || typeof rawUser !== 'object') return null;
  const candidate = rawUser as Partial<User>;
  if (typeof candidate.id !== 'string' || !candidate.id.trim()) return null;

  const definedIncoming = stripUndefinedFields(candidate as Record<string, unknown>);
  const merged = { ...(fallbackUser ?? {}), ...definedIncoming } as Partial<User>;
  const str = (val: unknown, fallback = ''): string => (typeof val === 'string' ? val : fallback);
  const num = (val: unknown, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val) ? val : fallback;

  const nextRole = merged.role || 'STUDENT';
  const nextPendingAdmin = nextRole === 'SUPER_ADMIN' ? false : Boolean(merged.pendingAdminPromotion);

  const result: User = {
    ...merged,
    id: candidate.id.trim(),
    email: str(merged.email),
    username: str(merged.username),
    fullName: str(merged.fullName, 'Học viên'),
    password: str(merged.password, defaultPassword),
    role: nextRole,
    pendingAdminPromotion: nextPendingAdmin,
    grade: num(merged.grade, 10),
    schoolName: str(merged.schoolName),
    className: str(merged.className),
    textbookSet: merged.textbookSet || 'KNTT',
    selectedSubjects: Array.isArray(merged.selectedSubjects) ? merged.selectedSubjects : [],
    eloRating: num(merged.eloRating, 1200),
    xpPoints: num(merged.xpPoints, 0),
    streakDays: num(merged.streakDays, 0),
    trustScore: num(merged.trustScore, 100),
    calibrationMatchesPlayed: num(merged.calibrationMatchesPlayed, 0),
    isRankedEligible: typeof merged.isRankedEligible === 'boolean' ? merged.isRankedEligible : false,
    isActive: typeof merged.isActive === 'boolean' ? merged.isActive : true,
    isImmutableRoot: Boolean(merged.isImmutableRoot),
    createdAt: str(merged.createdAt),
    subjectMastery:
      merged.subjectMastery && typeof merged.subjectMastery === 'object' ? merged.subjectMastery : {},
    eloHistory: Array.isArray(merged.eloHistory) ? merged.eloHistory : [],
  };
  // Server JSON drops undefined keys, so stale fallback values must be cleared explicitly.
  if (nextRole !== 'TEACHER') delete result.teacherStatus;
  if (!nextPendingAdmin) {
    delete result.adminQueueRequestedAt;
    delete result.adminQueueRequestedBy;
    delete result.adminQueueNote;
  }
  return result;
}

/** Merge incoming server users atop existing user state without wiping preserved fields with undefined. */
export function mergeHydratedUsers(
  existingUsers: User[],
  incomingUsers: unknown[],
  defaultPassword: string = ''
): User[] {
  const byId = new Map<string, User>();
  for (const existing of existingUsers) {
    const normalized = normalizeHydratedUser(existing, undefined, defaultPassword);
    if (normalized) byId.set(normalized.id, normalized);
  }
  for (const raw of incomingUsers) {
    if (!raw || typeof raw !== 'object') continue;
    const rawId = (raw as { id?: unknown }).id;
    const fallback = typeof rawId === 'string' ? byId.get(rawId.trim()) : undefined;
    const merged = normalizeHydratedUser(raw, fallback, fallback?.password ?? defaultPassword);
    if (merged) byId.set(merged.id, merged);
  }
  return Array.from(byId.values());
}

/** Compare user email or username safely against already-lowercased identifiers. */
export function userMatchesIdentifier(
  user: Pick<User, 'email' | 'username'> | null | undefined,
  emailLower: string,
  usernameLower: string = emailLower
): boolean {
  const email = typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '';
  const username = typeof user?.username === 'string' ? user.username.trim().toLowerCase() : '';
  return (
    (Boolean(emailLower) && email === emailLower) ||
    (Boolean(usernameLower) && username === usernameLower)
  );
}
