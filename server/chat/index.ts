import type express from 'express';
import type { ServerVault } from '../../src/server/serverVault';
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

/**
 * Create a ChatAuthProvider backed by uniknow's authoritative ServerVault.
 */
export function createVaultChatAuthProvider(serverVault: ServerVault): ChatAuthProvider {
  return {
    async authenticateAsync(token: string | undefined): Promise<ChatUser | null> {
      const check = await serverVault.verifyAuthTokenAsync(token);
      return check.valid && check.user ? mapUserToChatUser(check.user) : null;
    },
    authenticate(token: string | undefined): ChatUser | null {
      const check = serverVault.verifyOpaqueAuthToken(token);
      if (!check.valid || !check.user || check.user.isBanned || !check.user.isActive) {
        return null;
      }
      return mapUserToChatUser(check.user);
    },
    listUsers(): ChatUser[] {
      return serverVault
        .getUsers()
        .filter((u) => !u.isBanned && u.isActive)
        .map((u) => mapUserToChatUser(u));
    },
    findUserById(id: string): ChatUser | null {
      const user = serverVault.findUserById(id);
      if (!user || user.isBanned || !user.isActive) return null;
      return mapUserToChatUser(user);
    },
    updateUserAvatar(userId: string, avatarUrl?: string | null): ChatUser | null {
      const updated = serverVault.updateUserAvatar(userId, avatarUrl);
      if (!updated) return null;
      return mapUserToChatUser(updated);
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
