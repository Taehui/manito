import { type Page, expect, test } from '@playwright/test';
import type { RingMember } from '../../src/api/client';
import { ADMIN, GAME, drawDemo, resetDemo, shot } from './support';

const SIZES = [
  { width: 1920, height: 1080, tag: '' },
  { width: 1280, height: 720, tag: '@1280x720' },
];

/** 아직 공개되지 않은 이름이 DOM(속성 포함) 어디에도 없는지. known = 드러난 사람 수. */
async function expectHidden(page: Page, ring: RingMember[], known: number, label: string) {
  const html = await page.content();
  const leaked = ring
    .slice(known)
    .filter((m) => html.includes(m.name))
    .map((m) => m.name);
  expect(leaked, `${label}: 공개 전 이름이 DOM에 있음`).toEqual([]);
}

async function stateOf(page: Page) {
  const el = page.locator('.stage');
  return { k: await el.getAttribute('data-state'), step: await el.getAttribute('data-step') };
}

for (const size of SIZES) {
  test(`발표 화면 ${size.width}x${size.height}: 40명을 끝까지 넘긴다`, async ({ browser }) => {
    await resetDemo();
    const ring = await drawDemo();
    const n = ring.length;
    expect(n).toBe(40);

    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, locale: 'ko-KR' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => {
      throw e;
    });

    await page.goto(`/stage.html?g=${GAME}`);
    await page.getByPlaceholder('운영자 암호').fill(ADMIN);
    await page.getByRole('button', { name: '고리 받기' }).click();
    await expect(page.locator('.stage[data-state=intro]')).toBeVisible();
    await expect(page.locator('.stage-root[data-fonts=ready]')).toBeAttached();
    await expectHidden(page, ring, 0, 'intro');
    // 진행 표시 40칸: 공개 전에는 번호만.
    await expect(page.locator('.slot')).toHaveCount(40);
    await expect(page.locator('.slot[data-known="1"]')).toHaveCount(0);
    if (!size.tag) await shot(page, 'stage-intro');

    let offlineFrom = Infinity;
    const lateRequests: string[] = [];
    page.on('request', (r) => {
      if (Date.now() >= offlineFrom) lateRequests.push(r.url());
    });

    let prevReceiver: string | null = null;
    for (let k = 0; k < n; k++) {
      await page.keyboard.press('Space');
      await expect(page.locator('.stage')).toHaveAttribute('data-state', 'ask');
      await expect(page.locator('.stage')).toHaveAttribute('data-step', String(k));
      const giver = page.locator('[data-testid=giver] .nm');
      await expect(giver).toHaveText(ring[k]!.name);
      if (prevReceiver !== null) expect(ring[k]!.name, `${k}번째 주는 사람 = ${k - 1}번째 받는 사람`).toBe(prevReceiver);
      await expect(page.locator('[data-testid=receiver]')).toHaveCount(0);
      await expectHidden(page, ring, k + 1, `ask(${k})`);
      await expect(page.locator('[data-testid=remaining]')).toContainText(`남은 순서 ${n - k}명`);
      await expect(page.locator('.slot[data-known="1"]')).toHaveCount(k + 1);
      if (k === 4) {
        await page.waitForTimeout(1200);
        await shot(page, `stage-ask${size.tag}`);
      }

      await page.keyboard.press('Space');
      await expect(page.locator('.stage')).toHaveAttribute('data-state', 'drum');
      await expectHidden(page, ring, k + 1, `drum(${k})`);

      if (k === 0) {
        // 두근두근은 2초 뒤 저절로 공개된다.
        await expect(page.locator('.stage')).toHaveAttribute('data-state', 'reveal', { timeout: 3500 });
      } else {
        await page.keyboard.press('Space');
        await expect(page.locator('.stage')).toHaveAttribute('data-state', 'reveal');
      }
      const receiver = ring[(k + 1) % n]!.name;
      await expect(page.locator('[data-testid=receiver] .nm')).toHaveText(receiver);
      await expectHidden(page, ring, Math.min(k + 2, n), `reveal(${k})`);
      prevReceiver = receiver;
      if (k === 4) {
        await page.waitForTimeout(1300);
        await shot(page, `stage-reveal${size.tag}`);
      }

      if (k === 9) {
        // 뒤로 가기: 질문으로 돌아갔다가 다시 공개.
        await page.keyboard.press('ArrowLeft');
        await expect(page.locator('.stage')).toHaveAttribute('data-state', 'ask');
        await expectHidden(page, ring, k + 1, 'back');
        await page.keyboard.press('Space');
        await page.keyboard.press('Space');
        await expect(page.locator('.stage')).toHaveAttribute('data-state', 'reveal');
      }

      if (k === 17) {
        // 중간에 새로 고쳐도 같은 차례다. 고리는 저장해 둔 것을 쓰고 다시 받지 않는다.
        const before = await stateOf(page);
        const rpc: string[] = [];
        page.on('request', (r) => {
          if (r.url().includes('/rest/v1/')) rpc.push(r.url());
        });
        await page.reload();
        await expect(page.locator('.stage-root[data-fonts=ready]')).toBeAttached();
        expect(await stateOf(page)).toEqual(before);
        await expect(page.locator('[data-testid=receiver] .nm')).toHaveText(receiver);
        expect(rpc, '새로 고친 뒤 서버를 부르지 않는다').toEqual([]);
      }

      if (k === 18) {
        // 이제 네트워크를 끊는다. 끝까지 아무 요청 없이 가야 한다.
        await ctx.setOffline(true);
        await ctx.route('**/*', (route) => route.abort());
        offlineFrom = Date.now();
      }
    }

    await page.keyboard.press('Space');
    await expect(page.locator('.stage')).toHaveAttribute('data-state', 'finale');
    const fin = page.locator('[data-testid=finale] .fname');
    await expect(fin).toHaveCount(n);
    expect(await fin.allTextContents()).toEqual(ring.map((m) => m.name));
    await page.waitForTimeout(2600);
    await shot(page, `finale${size.tag}`);
    expect(lateRequests, '네트워크를 끊은 뒤 요청').toEqual([]);

    // 화면 밖으로 넘친 글자가 없다.
    const clipped = await page.evaluate(() => {
      const stage = document.querySelector('.stage')!.getBoundingClientRect();
      return [...document.querySelectorAll('.ftag, .fbanner, .fphoto')]
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.left < stage.left - 1 || r.right > stage.right + 1 || r.top < stage.top - 1 || r.bottom > stage.bottom + 1).length;
    });
    expect(clipped).toBe(0);
    await ctx.close();
  });
}
