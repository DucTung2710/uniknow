import type { LabCompletionReport, LabKind } from '../types';
import { getClientAuthHeaders } from './securityCrypto';

export interface SubmitLabReportPayload {
  labKind: LabKind;
  lessonId: string;
  lessonTitle: string;
  status: string;
  scoreLabel?: string;
  durationSec?: number;
  runCount?: number;
  code?: string;
}

export interface SubmitLabReportResponse {
  ok: boolean;
  report: LabCompletionReport;
  deliveredCount: number;
  classroomNames: string[];
}

export async function submitLabReport(payload: SubmitLabReportPayload): Promise<SubmitLabReportResponse> {
  const res = await fetch('/api/labs/reports', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...getClientAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Không gửi được báo cáo tới giáo viên.');
  }
  return data as SubmitLabReportResponse;
}

export async function fetchTeacherLabReports(): Promise<{ items: LabCompletionReport[]; unreadCount: number }> {
  const res = await fetch('/api/teacher/lab-reports', {
    method: 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      ...getClientAuthHeaders(),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Không tải được thông báo phòng Lab.');
  }
  return data as { items: LabCompletionReport[]; unreadCount: number };
}

export async function markTeacherLabReportsRead(reportIds?: string[]): Promise<{ ok: boolean; updated: number }> {
  const res = await fetch('/api/teacher/lab-reports/read', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...getClientAuthHeaders(),
    },
    body: JSON.stringify(reportIds && reportIds.length > 0 ? { reportIds } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Không cập nhật được trạng thái đã đọc.');
  }
  return data as { ok: boolean; updated: number };
}
