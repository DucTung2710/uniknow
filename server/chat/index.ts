import type express from 'express';
import type { ServerVault } from '../../src/server/serverVault';
import {
  canTeachClassroom,
  isActiveSuperAdmin,
  isVerifiedActiveTeacher,
} from '../../src/server/classAdmission';
import type { User } from '../../src/types';
import { mapUserToChatUser } from './rbac';
import { createChatRouter } from './routes';
import { createChatSocketHub, type ChatSocketHub } from './socket';
import { ChatStorage } from './storage';
import type { ChatAuthProvider, ChatUser } from './types';
import type { RuntimeCacheAndBus } from '../storage/redisRuntime';

export * from './types';
export * from './rbac';
export { ChatStorage } from './storage';
export { createChatRouter } from './routes';
export { createChatSocketHub, type ChatSocketHub } from './socket';

export interface MountChatOptions {
  app: express.Express;
  serverVault: ServerVault;
  dataDir?: string;
  runtimeBus?: RuntimeCacheAndBus;
}

export interface MountedChatModule {
  storage: ChatStorage;
  socketHub: ChatSocketHub;
  authProvider: ChatAuthProvider;
}

function isEligibleChatUser(user: User | null | undefined): user is User {
  if (!user || user.isBanned || user.isActive === false) return false;
  if (user.role === 'TEACHER') return isVerifiedActiveTeacher(user);
  return true;
}

/**
 * Create a ChatAuthProvider backed by uniknow's authoritative ServerVault.
 */
export function createVaultChatAuthProvider(serverVault: ServerVault): ChatAuthProvider {
  const getTeachableStudentIds = (teacherUser: User): Set<string> => {
    const ids = new Set<string>();
    for (const room of serverVault.getClassrooms()) {
      if (room.isArchived || !canTeachClassroom(teacherUser, room)) continue;
      for (const st of room.students || []) ids.add(st.userId);
    }
    return ids;
  };

  return {
    async authenticateAsync(token: string | undefined): Promise<ChatUser | null> {
      const check = await serverVault.verifyAuthTokenAsync(token);
      return check.valid && isEligibleChatUser(check.user) ? mapUserToChatUser(check.user) : null;
    },
    authenticate(token: string | undefined): ChatUser | null {
      const check = serverVault.verifyOpaqueAuthToken(token);
      if (!check.valid || !isEligibleChatUser(check.user)) {
        return null;
      }
      return mapUserToChatUser(check.user);
    },
    listUsers(): ChatUser[] {
      return serverVault
        .getUsers()
        .filter((u) => isEligibleChatUser(u))
        .map((u) => mapUserToChatUser(u));
    },
    findUserById(id: string): ChatUser | null {
      const user = serverVault.findUserById(id);
      if (!isEligibleChatUser(user)) return null;
      return mapUserToChatUser(user);
    },
    updateUserAvatar(userId: string, avatarUrl?: string | null): ChatUser | null {
      const updated = serverVault.updateUserAvatar(userId, avatarUrl);
      if (!updated) return null;
      return mapUserToChatUser(updated);
    },
    getVisibleUserIds(
      actor: ChatUser,
      roomMemberIds: Set<string>,
      friendAndRequestUserIds: Set<string>
    ): Set<string> | null {
      if (actor.role === 'admin') return null;
      const actorUser = serverVault.findUserById(actor.id);
      if (!isEligibleChatUser(actorUser)) return new Set([actor.id]);

      const visible = new Set<string>([actor.id, ...roomMemberIds, ...friendAndRequestUserIds]);
      const allUsers = serverVault.getUsers().filter((u) => isEligibleChatUser(u));

      if (actor.role === 'teacher') {
        for (const u of allUsers) {
          if (u.role === 'TEACHER' || u.role === 'SUPER_ADMIN') visible.add(u.id);
        }
        for (const sid of getTeachableStudentIds(actorUser)) visible.add(sid);
        return visible;
      }

      // Student: see classmates & teachers of active approved classrooms, plus room members/friends
      for (const room of serverVault.getClassrooms()) {
        if (room.isArchived) continue;
        if (!(room.students || []).some((s) => s.userId === actor.id)) continue;
        visible.add(room.teacherId);
        for (const staff of room.staffAssignments || []) visible.add(staff.teacherId);
        for (const st of room.students || []) visible.add(st.userId);
      }
      return visible;
    },
    canViewStudentCode(actor: ChatUser, targetUserId: string): boolean {
      if (actor.id === targetUserId || actor.role === 'admin') return true;
      if (actor.role !== 'teacher') return false;
      const actorUser = serverVault.findUserById(actor.id);
      if (!isEligibleChatUser(actorUser)) return false;
      if (isActiveSuperAdmin(actorUser)) return true;
      return getTeachableStudentIds(actorUser).has(targetUserId);
    },
  };
}

/**
 * Mounts isolated /api/chat/* routes and initializes /ws/chat WebSocket hub.
 */
export function mountChatModule(options: MountChatOptions): MountedChatModule {
  const { app, serverVault, dataDir, runtimeBus } = options;
  const authProvider = createVaultChatAuthProvider(serverVault);
  const storage = new ChatStorage({ dataDir });
  const socketHub = createChatSocketHub({ authProvider, storage, runtimeBus });

  app.use('/api/chat', createChatRouter({ authProvider, storage, socketHub }));

  return {
    storage,
    socketHub,
    authProvider,
  };
}
