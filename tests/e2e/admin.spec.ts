import { expect, test } from '@playwright/test';
import { ADMIN, GAME, api, must, playerByName, players, resetDemo, shot } from './support';

test('운영자: 추첨하고, 한 사람을 초기화한다. 받은 응답 어디에도 추첨 결과가 없다', async ({ browser }) => {
  await resetDemo();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR' });
  const page = await ctx.newPage();
  const bodies: { fn: string; text: string }[] = [];
  page.on('response', async (res) => {
    const m = /\/rest\/v1\/rpc\/(\w+)/.exec(res.url());
    if (m?.[1]) bodies.push({ fn: m[1], text: await res.text().catch(() => '') });
  });

  await page.goto(`/admin.html?g=${GAME}`);
  await page.getByPlaceholder('운영자 암호').fill('틀린암호');
  await page.getByRole('button', { name: '들어가기' }).click();
  await expect(page.getByText('운영자 암호가 맞지 않아요.')).toBeVisible();
  await page.getByPlaceholder('운영자 암호').fill(ADMIN);
  await page.getByRole('button', { name: '들어가기' }).click();
  await expect(page.locator('[data-screen=admin]')).toBeVisible();
  await expect(page.locator('[data-phase=setup]')).toBeVisible();
  await expect(page.locator('.arow')).toHaveCount(40);

  // 추첨
  await page.getByRole('button', { name: '추첨 시작' }).click();
  await expect(page.getByText('40명으로 추첨할까요?')).toBeVisible();
  await page.getByRole('button', { name: '추첨하기' }).click();
  await expect(page.locator('[data-phase=open]')).toBeVisible();
  await expect(page.getByRole('button', { name: '추첨 시작' })).toHaveCount(0);

  // 교사 한 명이 확인한 뒤 새로 고치면 현황판에 보인다.
  const target = '김하늘';
  const p = await playerByName(target);
  must(await api.claim(GAME, p.id, '1234'));
  await page.getByRole('button', { name: '새로 고침' }).click();
  await expect(page.locator(`[data-name="${target}"]`)).toHaveAttribute('data-status', 'done');
  await expect(page.locator('[data-stat="확인함"]')).toContainText('1');

  await page.getByLabel('아직 안 한 사람만').check();
  await expect(page.locator('.arow')).toHaveCount(39);
  await page.getByLabel('아직 안 한 사람만').uncheck();
  await shot(page, 'admin');

  // 초기화
  await page.locator(`[data-name="${target}"]`).getByRole('button', { name: '초기화' }).click();
  await expect(page.getByText(`${target} 선생님을 초기화할까요?`)).toBeVisible();
  await page.getByRole('button', { name: '초기화하기' }).click();
  await expect(page.locator(`[data-name="${target}"]`)).toHaveAttribute('data-status', 'todo');
  const after = await playerByName(target);
  expect(after.claimed).toBe(false);
  // 고리는 그대로라 다시 확인할 수 있다.
  const again = must(await api.claim(GAME, p.id, '4321'));
  expect(must(await api.myManito(again.token)).manito.name).not.toBe(target);

  // 운영자 화면이 받은 모든 응답
  expect(bodies.length).toBeGreaterThan(4);
  const fns = new Set(bodies.map((b) => b.fn));
  expect([...fns].sort()).toEqual(['admin_board', 'admin_draw', 'admin_reset_player']);
  for (const b of bodies) {
    expect(b.text, b.fn).not.toContain('ring_pos');
    expect(b.text, b.fn).not.toMatch(/"(manito|receiver|ring)"/);
    const json = JSON.parse(b.text) as { players?: Record<string, unknown>[] };
    for (const row of json.players ?? []) {
      expect(Object.keys(row).sort()).toEqual(['claimed_at', 'honorific', 'id', 'locked', 'name', 'opened_at']);
    }
  }
  // 화면 DOM에도 짝 정보가 없다(행은 이름순).
  const names = await page.locator('.arow').evaluateAll((els) => els.map((e) => e.getAttribute('data-name') ?? ''));
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'ko')));
  await ctx.close();
});

test('운영자 화면은 휴대폰에서도 넘치지 않는다', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ko-KR' });
  const page = await ctx.newPage();
  await page.goto(`/admin.html?g=${GAME}`);
  await page.getByPlaceholder('운영자 암호').fill(ADMIN);
  await page.getByRole('button', { name: '들어가기' }).click();
  await expect(page.locator('[data-screen=admin]')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await shot(page, 'admin@390x844');
  await ctx.close();
});

test('운영자: 전체 초기화는 기록과 추첨 결과를 지우고 명단 40명은 남긴다', async ({ browser }) => {
  await resetDemo();
  const p = await playerByName('김하늘');
  must(await api.claim(GAME, p.id, '1234'));
  must(await api.adminDraw(GAME, ADMIN));

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR' });
  const page = await ctx.newPage();
  page.on('dialog', () => {
    throw new Error('브라우저 기본 대화상자를 쓰면 안 된다');
  });
  await page.goto(`/admin.html?g=${GAME}`);
  await page.getByPlaceholder('운영자 암호').fill(ADMIN);
  await page.getByRole('button', { name: '들어가기' }).click();
  await expect(page.locator('[data-phase=open]')).toBeVisible();
  await expect(page.locator('[data-stat="확인함"]')).toContainText('1/40');

  await page.getByRole('button', { name: '전체 초기화' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('모든 선생님의 비밀번호, 확인 기록, 추첨 결과를 지워요. 명단은 그대로예요.')).toBeVisible();
  await expect(dialog.getByText('마니또 짝이 모두 사라지고 다시 추첨해야 해요.')).toBeVisible();
  const go = dialog.getByRole('button', { name: '모두 지우기' });
  await expect(go).toBeDisabled();
  const input = dialog.getByRole('textbox');
  await input.fill('초기');
  await expect(go).toBeDisabled();
  await input.fill('초기화 ');
  await expect(go).toBeDisabled();
  await input.fill('초기화');
  await expect(go).toBeEnabled();
  await shot(page, 'admin-reset');

  await go.click();
  await expect(page.getByRole('status')).toContainText('전체 초기화했어요');
  await expect(page.locator('[data-phase=setup]')).toBeVisible();
  await expect(page.locator('[data-stat="확인함"]')).toContainText('0/40');
  await expect(page.locator('.arow')).toHaveCount(40);
  await expect(page.getByRole('button', { name: '추첨 시작' })).toBeVisible();
  expect((await players()).filter((x) => x.claimed)).toHaveLength(0);
  await ctx.close();
});
