/**
 * Runtime mode detection (production vs demo) and display name formatting.
 * Defaults to 'production' unless VITE_APP_MODE is explicitly set to 'demo'.
 */

export type AppRuntimeMode = 'production' | 'demo';

function readAppModeEnv(): string | undefined {
  const viteVal =
    typeof import.meta !== 'undefined' ? import.meta.env?.VITE_APP_MODE : undefined;
  const nodeProcess = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process;
  const nodeVal = nodeProcess?.env?.VITE_APP_MODE;
  return viteVal || nodeVal;
}

function resolveAppMode(): AppRuntimeMode {
  const raw = String(readAppModeEnv() ?? '')
    .trim()
    .toLowerCase();
  return raw === 'demo' ? 'demo' : 'production';
}

export const APP_MODE: AppRuntimeMode = resolveAppMode();
export const IS_DEMO_MODE: boolean = APP_MODE === 'demo';
export const IS_PRODUCTION_MODE: boolean = APP_MODE === 'production';

export function formatDisplayUserName(fullName?: string | null): string {
  const raw = String(fullName || '');
  if (IS_PRODUCTION_MODE) {
    return raw.replace(/\s*\(demo\)/gi, '').trim();
  }
  return raw.trim();
}
