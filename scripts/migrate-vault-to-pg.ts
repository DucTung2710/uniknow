import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import type { PoolClient } from 'pg';
import {
  PostgresStorageAdapter,
  createStorageAdapter,
} from '../server/storage/StorageAdapter';
import type {
  ChatAuditLogEntry,
  ChatMessage,
  ChatReport,
  ChatRoom,
} from '../server/chat/types';
import type { ClassroomGrade10 } from '../src/types';

interface MigrationStats {
  users: number;
  subjects: number;
  questions: number;
  classrooms: number;
  assignments: number;
  submissions: number;
  examAttempts: number;
  appeals: number;
  auditLogs: number;
  feedbackItems: number;
  chatRooms: number;
  chatRoomMembers: number;
  chatMessages: number;
  chatReports: number;
  chatAuditLogs: number;
}

function readJsonIfExists<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as T;
}

function safeIso(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value);
    if (!Number.isNaN(ms)) return new Date(ms).toISOString();
  }
  return fallback;
}

async function migrateChatData(
  client: PoolClient,
  chatDir: string,
  stats: MigrationStats
): Promise<void> {
  const nowIso = new Date().toISOString();
  const roomsDoc = readJsonIfExists<{
    version?: number;
    nextSequence?: number;
    rooms?: ChatRoom[];
    readReceipts?: Record<string, Record<string, number>>;
  }>(path.join(chatDir, 'rooms.json'));

  const messagesDoc = readJsonIfExists<{
    version?: number;
    messages?: ChatMessage[];
  }>(path.join(chatDir, 'messages.json'));

  const reports = readJsonIfExists<ChatReport[]>(path.join(chatDir, 'reports.json')) ?? [];
  const chatAuditLogs =
    readJsonIfExists<ChatAuditLogEntry[]>(path.join(chatDir, 'audit.log.json')) ?? [];

  const rooms = roomsDoc?.rooms ?? [];
  const readReceipts = roomsDoc?.readReceipts ?? {};
  const messages = messagesDoc?.messages ?? [];

  for (const room of rooms) {
    await client.query(
      `INSERT INTO chat_rooms (
         id, kind, group_type, name, description, owner_id,
         announcement_only, announcement_mode, quiet_hours, pinned_message_id,
         payload, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11::jsonb, $12, $13)
       ON CONFLICT (id) DO UPDATE SET
         kind = EXCLUDED.kind,
         group_type = EXCLUDED.group_type,
         name = EXCLUDED.name,
         description = EXCLUDED.description,
         owner_id = EXCLUDED.owner_id,
         announcement_only = EXCLUDED.announcement_only,
         announcement_mode = EXCLUDED.announcement_mode,
         quiet_hours = EXCLUDED.quiet_hours,
         pinned_message_id = EXCLUDED.pinned_message_id,
         payload = EXCLUDED.payload,
         updated_at = EXCLUDED.updated_at`,
      [
        room.id,
        room.kind,
        room.groupType ?? null,
        room.name,
        room.description ?? null,
        room.ownerId,
        Boolean(room.announcementOnly),
        Boolean(room.announcementMode),
        room.quietHours ? JSON.stringify(room.quietHours) : null,
        room.pinnedMessageId ?? null,
        JSON.stringify(room),
        safeIso(room.createdAt, nowIso),
        safeIso(room.updatedAt, nowIso),
      ]
    );
    stats.chatRooms += 1;

    const roomReceipts = readReceipts[room.id] ?? {};
    for (const memberId of room.memberIds ?? []) {
      const lastSeq = Number(roomReceipts[memberId] ?? 0);
      await client.query(
        `INSERT INTO chat_room_members (room_id, user_id, last_read_sequence, joined_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (room_id, user_id) DO UPDATE SET
           last_read_sequence = GREATEST(chat_room_members.last_read_sequence, EXCLUDED.last_read_sequence)`,
        [room.id, memberId, Number.isFinite(lastSeq) ? lastSeq : 0, safeIso(room.createdAt, nowIso)]
      );
      stats.chatRoomMembers += 1;
    }
  }

  for (const msg of messages) {
    await client.query(
      `INSERT INTO chat_messages (
         id, room_id, sender_id, sender_name, sender_role, text,
         attachment_id, attachment, reply_to, reactions, sequence,
         is_edited, edited_at, removed_at, removed_by, removed_by_role,
         payload, created_at
       )
       VALUES (
         $1, $2, $3, $4, $5, $6,
         $7, $8::jsonb, $9::jsonb, $10::jsonb, $11,
         $12, $13, $14, $15, $16,
         $17::jsonb, $18
       )
       ON CONFLICT (id) DO UPDATE SET
         text = EXCLUDED.text,
         attachment_id = EXCLUDED.attachment_id,
         attachment = EXCLUDED.attachment,
         reply_to = EXCLUDED.reply_to,
         reactions = EXCLUDED.reactions,
         sequence = EXCLUDED.sequence,
         is_edited = EXCLUDED.is_edited,
         edited_at = EXCLUDED.edited_at,
         removed_at = EXCLUDED.removed_at,
         removed_by = EXCLUDED.removed_by,
         removed_by_role = EXCLUDED.removed_by_role,
         payload = EXCLUDED.payload`,
      [
        msg.id,
        msg.roomId,
        msg.senderId,
        msg.senderName ?? null,
        msg.senderRole ?? null,
        msg.text ?? '',
        msg.attachmentId ?? null,
        msg.attachment ? JSON.stringify(msg.attachment) : null,
        msg.replyTo ? JSON.stringify(msg.replyTo) : null,
        JSON.stringify(msg.reactions ?? {}),
        msg.sequence ?? 0,
        Boolean(msg.isEdited),
        msg.editedAt ? safeIso(msg.editedAt, nowIso) : null,
        msg.removedAt ? safeIso(msg.removedAt, nowIso) : null,
        msg.removedBy ?? null,
        msg.removedByRole ?? null,
        JSON.stringify(msg),
        safeIso(msg.createdAt, nowIso),
      ]
    );
    stats.chatMessages += 1;
  }

  for (const report of reports) {
    await client.query(
      `INSERT INTO chat_reports (
         id, room_id, message_id, reporter_id, reporter_name, reason, payload, created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
       ON CONFLICT (id) DO UPDATE SET
         reason = EXCLUDED.reason,
         payload = EXCLUDED.payload`,
      [
        report.id,
        report.roomId,
        report.messageId,
        report.reporterId,
        report.reporterName ?? null,
        report.reason,
        JSON.stringify(report),
        safeIso(report.createdAt, nowIso),
      ]
    );
    stats.chatReports += 1;
  }

  for (const entry of chatAuditLogs) {
    await client.query(
      `INSERT INTO audit_logs (
         id, actor_email, action_type, target_id, before_value, after_value, timestamp, payload
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         action_type = EXCLUDED.action_type,
         target_id = EXCLUDED.target_id,
         after_value = EXCLUDED.after_value,
         payload = EXCLUDED.payload`,
      [
        entry.id,
        `${entry.actorName} (${entry.actorId})`,
        `CHAT_${entry.action}`,
        entry.targetMessageId || entry.targetUserId || entry.roomId,
        '',
        entry.details ?? '',
        safeIso(entry.createdAt, nowIso),
        JSON.stringify(entry),
      ]
    );
    stats.chatAuditLogs += 1;
  }

  if (roomsDoc || messagesDoc) {
    await client.query(
      `INSERT INTO kv_snapshots (key, payload, updated_at)
       VALUES ('chat_meta', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET
         payload = EXCLUDED.payload,
         updated_at = NOW()`,
      [
        JSON.stringify({
          version: roomsDoc?.version ?? messagesDoc?.version ?? 1,
          nextSequence: roomsDoc?.nextSequence ?? messages.length + 1,
          readReceipts,
        }),
      ]
    );
  }
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('Missing DATABASE_URL environment variable. Please set DATABASE_URL before running migration.');
  }

  const adapter = createStorageAdapter({
    databaseUrl,
    strictProduction: true,
  });

  if (!(adapter instanceof PostgresStorageAdapter)) {
    throw new Error('Expected PostgresStorageAdapter when DATABASE_URL is provided.');
  }

  const stats: MigrationStats = {
    users: 0,
    subjects: 0,
    questions: 0,
    classrooms: 0,
    assignments: 0,
    submissions: 0,
    examAttempts: 0,
    appeals: 0,
    auditLogs: 0,
    feedbackItems: 0,
    chatRooms: 0,
    chatRoomMembers: 0,
    chatMessages: 0,
    chatReports: 0,
    chatAuditLogs: 0,
  };

  try {
    await adapter.init();
    const ok = await adapter.ping();
    if (!ok) {
      throw new Error('PostgreSQL ping failed after init.');
    }

    const dataDir = path.resolve(process.cwd(), 'data');
    const vaultPath = path.join(dataDir, 'server-vault.json');
    const vault = readJsonIfExists<Record<string, any>>(vaultPath);

    if (vault) {
      await adapter.persistVaultSnapshot(vault);
      const classrooms = Array.isArray(vault.classrooms)
        ? (vault.classrooms as ClassroomGrade10[])
        : [];
      stats.users = Array.isArray(vault.users) ? vault.users.length : 0;
      stats.subjects = Array.isArray(vault.subjects) ? vault.subjects.length : 0;
      stats.questions = Array.isArray(vault.customQuestions) ? vault.customQuestions.length : 0;
      stats.classrooms = classrooms.length;
      for (const cls of classrooms) {
        const assignments = cls.assignments ?? [];
        stats.assignments += assignments.length;
        for (const asg of assignments) {
          stats.submissions += (asg.submissions ?? []).length;
        }
      }
      stats.examAttempts = Array.isArray(vault.examAttempts) ? vault.examAttempts.length : 0;
      stats.appeals = Array.isArray(vault.appeals) ? vault.appeals.length : 0;
      stats.auditLogs = Array.isArray(vault.auditLogs) ? vault.auditLogs.length : 0;
      stats.feedbackItems = Array.isArray(vault.feedbackItems) ? vault.feedbackItems.length : 0;
    } else {
      console.warn(`[migrate-vault-to-pg] No server-vault.json found at ${vaultPath}; skipping vault migration.`);
    }

    const chatDir = path.join(dataDir, 'chat');
    if (fs.existsSync(chatDir)) {
      const client = await adapter.getPool().connect();
      try {
        await client.query('BEGIN');
        await migrateChatData(client, chatDir, stats);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    } else {
      console.warn(`[migrate-vault-to-pg] No chat directory found at ${chatDir}; skipping chat migration.`);
    }

    console.log('[migrate-vault-to-pg] Migration completed successfully.');
    console.table(stats);
  } finally {
    await adapter.close();
  }
}

main().catch((err) => {
  console.error('[migrate-vault-to-pg] Migration failed:', err);
  process.exitCode = 1;
});
