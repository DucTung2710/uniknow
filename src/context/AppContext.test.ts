import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { ServerVault } from '../server/serverVault';
import { SEED_USERS } from '../data/seedData';
import { encryptVaultState } from '../utils/securityCrypto';
import {
  mergeHydratedUsers,
  normalizeHydratedUser,
  userMatchesIdentifier,
} from '../utils/adminHelpers';
import type { User } from '../types';

function installBrowserMocks(initialLocalStorage: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initialLocalStorage));
  const sessionStore = new Map<string, string>();
  const storageMock = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, String(val));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
  const sessionMock = {
    getItem: (key: string) => sessionStore.get(key) ?? null,
    setItem: (key: string, val: string) => {
      sessionStore.set(key, String(val));
    },
    removeItem: (key: string) => {
      sessionStore.delete(key);
    },
  };

  Object.assign(globalThis, {
    localStorage: storageMock,
    sessionStorage: sessionMock,
    window: {
      location: { hash: '' },
      localStorage: storageMock,
      sessionStorage: sessionMock,
      addEventListener: () => {},
      removeEventListener: () => {},
      matchMedia: () => ({
        matches: false,
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
    },
  });
}

describe('AppProvider vault hydration resilience', () => {
  it('accepts cookie login without a JSON token and never restores legacy credentials', async () => {
    installBrowserMocks({ g10_universe_active_session: JSON.stringify({ token: 'legacy-token', userId: 'u_admin_root' }) });
    const originalFetch = globalThis.fetch;
    const { AppProvider, useApp } = await import('./AppContext');
    let context: ReturnType<typeof useApp> | undefined;
    function Probe() { context = useApp(); return React.createElement('span', null, 'probe'); }
    renderToString(React.createElement(AppProvider, null, React.createElement(Probe)));
    assert.equal(context!.currentUser, null);
    assert.equal(localStorage.getItem('g10_universe_active_session'), null);
    const user = SEED_USERS.find(user => user.role === 'STUDENT')!;
    globalThis.fetch = (async () => Response.json({ success: true, user: { ...user, password: undefined, class_status: 'none' } })) as typeof fetch;
    try {
      const result = await context!.login(user.username, 'valid-server-password', true);
      assert.equal(result.success, true);
      assert.equal(result.user?.id, user.id);
      assert.equal(localStorage.getItem('g10_universe_active_session'), null);
      assert.equal(sessionStorage.getItem('g10_universe_active_session'), null);
      globalThis.fetch = (async () => { throw new Error('server offline'); }) as typeof fetch;
      assert.equal((await context!.login(user.username, 'Hocsinh123!')).success, false);
    } finally { globalThis.fetch = originalFetch; }
  });

  it('mounts safely when localStorage contains student-bootstrap redacted users (no email/username)', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'appctx-repro-'));
    try {
      const vault = new ServerVault({ filePath: path.join(tmpDir, 'vault.json') });
      const snap = vault.getSnapshotForUser({ sub: 'u_student_demo' });
      const nonSeedRedacted = {
        id: 'usr_server_other',
        fullName: 'Bạn Học Mới',
        role: 'STUDENT',
        grade: 11,
        schoolName: 'THPT Demo',
        className: '11A2',
        eloRating: 1300,
        xpPoints: 50,
        streakDays: 2,
      };

      installBrowserMocks({
        g10_universe_master_state_v2: encryptVaultState({
          users: [...snap.users, nonSeedRedacted],
        }),
      });

      const { AppProvider } = await import('./AppContext');
      const html = renderToString(
        React.createElement(AppProvider, null, React.createElement('span', null, 'mounted'))
      );
      assert.ok(html.includes('mounted'));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('mounts safely when localStorage contains null or incomplete user entries', async () => {
    installBrowserMocks({
      g10_universe_master_state_v2: encryptVaultState({
        users: [null, {}, { id: 'u_partial_only', fullName: 'Partial User' }],
      }),
    });

    const { AppProvider } = await import('./AppContext');
    const html = renderToString(
      React.createElement(AppProvider, null, React.createElement('span', null, 'fallback-ok'))
    );
    assert.ok(html.includes('fallback-ok'));
  });

  it('preserves full existing user fields when merging redacted server snapshots and avoids empty credential collisions', () => {
    const merged = mergeHydratedUsers(SEED_USERS, [
      {
        id: 'u_admin_root',
        fullName: 'Quản trị viên (Cập nhật)',
        role: 'SUPER_ADMIN',
        grade: 12,
        eloRating: 1650,
        xpPoints: 1250,
        streakDays: 10,
      },
      {
        id: 'usr_redacted_peer',
        fullName: 'Bạn Cùng Lớp',
        role: 'STUDENT',
        grade: 10,
        eloRating: 1210,
        xpPoints: 20,
        streakDays: 1,
      },
    ]);

    const admin = merged.find((u) => u.id === 'u_admin_root');
    assert.ok(admin);
    assert.equal(admin.email, 'quantri.deeplearning@thpt-fpt.edu.vn');
    assert.equal(admin.fullName, 'Quản trị viên (Cập nhật)');
    assert.equal(admin.eloRating, 1650);

    const peer = merged.find((u) => u.id === 'usr_redacted_peer');
    assert.ok(peer);
    assert.equal(peer.email, '');
    assert.equal(peer.username, '');
    assert.equal(peer.password, '');
    assert.deepEqual(peer.selectedSubjects, []);
    assert.deepEqual(peer.eloHistory, []);
    assert.equal(userMatchesIdentifier(peer, ''), false);
    assert.equal(userMatchesIdentifier({ email: undefined, username: undefined } as unknown as User, 'a@b.vn'), false);
    assert.equal(normalizeHydratedUser(null), null);
    assert.equal(normalizeHydratedUser({ fullName: 'Missing ID' }), null);
  });
});
