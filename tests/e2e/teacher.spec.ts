import { type Browser, type Page, expect, test } from '@playwright/test';
import type { RingMember } from '../../src/api/client';
import { GAME, api, drawDemo, must, playerByName, resetDemo, shot } from './support';

const SIZES = [
  { width: 390, height: 844, tag: '' },
  { width: 360, height: 640, tag: '@360x640' },
];

async function phone(browser: Browser, size: { width: number; height: number }): Promise<Page> {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => {
    throw e;
  });
  return page;
}

async function pickByName(page: Page, name: string, query: string) {
  await page.getByRole('button', { name: '내 마니또 확인하기' }).click();
  await expect(page.locator('[data-screen=pick]')).toBeVisible();
  await page.getByRole('searchbox').fill(query);
  await page.locator(`[data-name="${name}"]`).click();
  await page.getByRole('button', { name: '네, 맞아요' }).click();
  await expect(page.locator('[data-screen=pin]')).toBeVisible();
}

async function typePin(page: Page, pin: string) {
  for (const d of pin) await page.getByRole('button', { name: d, exact: true }).click();
}

function giverOf(ring: RingMember[], name: string): string {
  const i = ring.findIndex((m) => m.name === name);
  return ring[(i - 1 + ring.length) % ring.length]!.name;
}
function receiverOf(ring: RingMember[], name: string): string {
  const i = ring.findIndex((m) => m.name === name);
  return ring[(i + 1) % ring.length]!.name;
}

for (const size of SIZES) {
  test.describe(`교사 화면 ${size.width}x${size.height}`, () => {
    let ring: RingMember[] = [];

    test.beforeAll(async () => {
      await resetDemo();
      ring = await drawDemo();
    });

    test('검색으로 이름을 골라 처음 확인하고, 힌트를 남긴다', async ({ browser }) => {
      const me = '이서연';
      const page = await phone(browser, size);
      await page.goto(`/?g=${GAME}`);
      await expect(page.locator('[data-screen=home]')).toBeVisible();
      await expect(page.getByText('40명 중 0명이 확인했어요')).toBeVisible();
      await shot(page, `home${size.tag}`);

      await page.getByRole('button', { name: '내 마니또 확인하기' }).click();
      await expect(page.locator('[data-group]')).not.toHaveCount(0);
      // 성씨 묶음: 김씨 10명, 이씨 7명.
      await expect(page.locator('[data-group="김"] [data-name]')).toHaveCount(10);
      await expect(page.locator('[data-group="이"] [data-name]')).toHaveCount(7);
      await shot(page, `pick${size.tag}`);

      await page.getByRole('searchbox').fill('이서');
      await expect(page.locator('[data-name]')).toHaveCount(1);
      // 초성 검색도 된다.
      await page.getByRole('searchbox').fill('ㅇㅅㅇ');
      await expect(page.locator(`[data-name="${me}"]`)).toBeVisible();
      await page.getByRole('searchbox').fill('이서');
      await shot(page, `pick-search${size.tag}`);
      await page.locator(`[data-name="${me}"]`).click();
      await expect(page.getByText(`${me} 선생님 맞으신가요?`)).toBeVisible();
      await page.getByRole('button', { name: '네, 맞아요' }).click();

      await expect(page.locator('[data-screen=pin][data-mode=create]')).toBeVisible();
      await typePin(page, '12');
      await shot(page, `pin${size.tag}`);
      await typePin(page, '34');
      await expect(page.locator('[data-screen=pin][data-mode=confirm]')).toBeVisible();
      // 확인 번호가 다르면 처음부터 다시 정한다.
      await typePin(page, '9999');
      await expect(page.locator('[data-error=mismatch]')).toBeVisible();
      await typePin(page, '1234');
      await typePin(page, '1234');

      await expect(page.locator('[data-screen=reveal]')).toBeVisible();
      // 공개된 이름은 기본으로 가려져 있다.
      await expect(page.locator('[data-testid=manito-name]')).toHaveCount(0);
      await page.getByRole('button', { name: '눌러서 보기' }).click();
      await expect(page.locator('[data-testid=manito-name]')).toContainText(receiverOf(ring, me));
      await page.waitForTimeout(900);
      await shot(page, `reveal${size.tag}`);

      await page.getByRole('button', { name: '화면 가리기' }).click();
      await expect(page.locator('[data-testid=manito-name]')).toHaveCount(0);

      await page.getByRole('button', { name: '나를 뽑은 분께 작은 힌트 남기기 (선택)' }).click();
      await page.getByRole('textbox', { name: '내 힌트' }).fill('요즘 손이 자주 터요. 따뜻한 차도 좋아해요.');
      await shot(page, `wish-sheet${size.tag}`);
      await page.getByRole('button', { name: '저장하기' }).click();
      await expect(page.getByText('남겼어요. 나를 뽑은 분만 봐요.')).toBeVisible();
      await expect(page.getByRole('button', { name: '내가 남긴 작은 힌트 고치기' })).toBeVisible();
      await page.context().close();
    });

    test('다시 들어오면 비밀번호로 로그인한다', async ({ browser }) => {
      const me = '이서연';
      const page = await phone(browser, size);
      await page.goto(`/?g=${GAME}`);
      await expect(page.getByText('40명 중 1명이 확인했어요')).toBeVisible();
      await pickByName(page, me, '이서');
      await expect(page.locator('[data-screen=pin][data-mode=login]')).toBeVisible();
      await typePin(page, '0000');
      await expect(page.locator('[data-error=wrong]')).toContainText('4번 더 틀리면');
      await typePin(page, '1234');
      await expect(page.locator('[data-screen=reveal]')).toBeVisible();
      await page.getByRole('button', { name: '눌러서 보기' }).click();
      await expect(page.locator('[data-testid=manito-name]')).toContainText(receiverOf(ring, me));
      // 같은 기기에서 새로 고치면 비밀번호 없이 바로 돌아온다.
      await page.reload();
      await expect(page.locator('[data-screen=reveal]')).toBeVisible();
      await page.context().close();
    });

    test('비밀번호를 5번 틀리면 잠금 안내가 나온다', async ({ browser }) => {
      const victim = ring.map((m) => m.name).find((n) => n !== '이서연' && n !== giverOf(ring, '이서연'))!;
      const p = await playerByName(victim);
      must(await api.claim(GAME, p.id, '2468'));
      const page = await phone(browser, size);
      await page.goto(`/?g=${GAME}`);
      await pickByName(page, victim, victim.slice(0, 2));
      await expect(page.locator('[data-screen=pin][data-mode=login]')).toBeVisible();
      for (let i = 1; i <= 4; i++) {
        await typePin(page, '1111');
        await expect(page.locator('[data-error=wrong]')).toContainText(`${5 - i}번 더 틀리면`);
      }
      await typePin(page, '1111');
      const locked = page.locator('[data-error=locked]');
      await expect(locked).toContainText('5번 틀려서 잠겼어요');
      await expect(locked).toContainText('10분 뒤');
      await expect(locked).toContainText('운영자에게');
      await expect(page.getByRole('button', { name: '1', exact: true })).toBeDisabled();
      await shot(page, `pin-locked${size.tag}`);
      await page.context().close();
    });

    test('남긴 힌트는 나를 뽑은 선생님 화면에 보인다', async ({ browser }) => {
      const me = '이서연';
      const giver = giverOf(ring, me);
      const page = await phone(browser, size);
      await page.goto(`/?g=${GAME}`);
      await pickByName(page, giver, giver.slice(0, 2));
      await typePin(page, '5555');
      await typePin(page, '5555');
      await expect(page.locator('[data-screen=reveal]')).toBeVisible();
      await page.getByRole('button', { name: '눌러서 보기' }).click();
      await expect(page.locator('[data-testid=manito-name]')).toContainText(me);
      await expect(page.locator('[data-testid=manito-wish]')).toContainText('요즘 손이 자주 터요. 따뜻한 차도 좋아해요.');
      await page.waitForTimeout(900);
      await shot(page, `reveal-wish${size.tag}`);
      await page.context().close();
    });
  });
}
