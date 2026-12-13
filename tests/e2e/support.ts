import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import type { PublicPlayer, Result, RingMember } from '../../src/api/client';
import { SERVICE, api, rawRpc } from '../db/helpers';

export const GAME = 'demo';
export const ADMIN = 'demo';
export const SHOTS = new URL('../../shots-build/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

export function must<T>(r: Result<T>): { ok: true } & T {
  if (!r.ok) throw new Error(`API 실패: ${JSON.stringify(r)}`);
  return r;
}

export async function resetDemo(): Promise<void> {
  const r = await rawRpc(SERVICE, 'svc_reset_game', { p_game: GAME });
  if (r.status !== 200) throw new Error(`demo 초기화 실패: ${r.text}`);
}

export async function drawDemo(): Promise<RingMember[]> {
  must(await api.adminDraw(GAME, ADMIN));
  return must(await api.stageRing(GAME, ADMIN)).ring;
}

export async function players(): Promise<PublicPlayer[]> {
  return must(await api.publicState(GAME)).players;
}

export async function playerByName(name: string): Promise<PublicPlayer> {
  const p = (await players()).find((x) => x.name === name);
  if (!p) throw new Error(`${name} 없음`);
  return p;
}

export async function shot(page: Page, name: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${SHOTS}${name}.png` });
}

export { api };
