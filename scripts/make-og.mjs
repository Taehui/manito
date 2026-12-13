#!/usr/bin/env node
// 단톡방 미리보기 그림(public/og.png, 1200x630)을 만든다.  pnpm og
/* global document */
import { chromium } from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const css = (pkg) => `file://${root}node_modules/@fontsource/${pkg}/index.css`;

const flags = Array.from({ length: 17 }, (_, i) => {
  const cols = ['#E4483A', '#F7C636', '#8CCBEB', '#FFFDF8', '#F5A8BD', '#2E6A43'];
  const x = 20 + i * 70;
  const y = 8 + Math.sin((i / 16) * Math.PI) * 26;
  return `<polygon points="${x},${y} ${x + 52},${y} ${x + 26},${y + 62}" fill="${cols[i % cols.length]}" filter="url(#s)"/>`;
}).join('');

const outline = Array.from({ length: 28 }, (_, k) => {
  const t = (k / 28) * Math.PI * 2;
  return `${(Math.cos(t) * 9).toFixed(1)}px ${(Math.sin(t) * 9).toFixed(1)}px 0 #FFFDF8`;
}).join(',');

const html = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${css('jua')}"><link rel="stylesheet" href="${css('gowun-dodum')}">
<style>
html,body{margin:0}
body{width:1200px;height:630px;overflow:hidden;background:#4E8B5C;font-family:'Gowun Dodum';color:#2F2925;position:relative}
.felt{position:absolute;inset:0;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.75' numOctaves='3' seed='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .08 0 0 0 0 .2 0 0 0 0 .1 0 0 0 1.3 -.5'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23f)'/%3E%3C/svg%3E")}
.word{position:absolute;left:70px;top:200px;display:flex;filter:drop-shadow(3px 6px 3px rgba(20,36,22,.35))}
.word span{font-family:Jua;font-size:205px;line-height:1;text-shadow:${outline}}
.year{position:absolute;left:100px;top:118px;font-family:Jua;font-size:62px;color:#FFFDF8;transform:rotate(-2deg);filter:drop-shadow(1px 3px 1px rgba(20,36,22,.35))}
.card{position:absolute;right:60px;top:190px;width:370px;padding:30px 30px 26px;background:#FFFDF8;transform:rotate(2deg);box-shadow:3px 6px 4px rgba(20,36,22,.3)}
.card b{display:block;font-family:Jua;font-weight:400;font-size:46px}
.card span{display:block;margin-top:10px;font-size:28px;line-height:1.4}
.org{position:absolute;right:90px;top:450px;padding:12px 24px;background:#E4D2AF;font-size:28px;transform:rotate(-2deg);box-shadow:2px 4px 2px rgba(20,36,22,.3)}
.tape{position:absolute;left:-20px;top:-14px;width:110px;height:34px;background:rgba(240,229,197,.92);transform:rotate(-24deg)}
</style></head><body><div class="felt"></div>
<svg width="1200" height="110" style="position:absolute;left:0;top:0"><defs><filter id="s"><feDropShadow dx="1.5" dy="3" stdDeviation="1.2" flood-opacity=".35"/></filter></defs>
<path d="M-10 8 Q 600 60 1210 8" stroke="#FFFDF8" stroke-width="4" fill="none"/><path d="M-10 8 Q 600 60 1210 8" stroke="#E4483A" stroke-width="4" stroke-dasharray="7 7" fill="none"/>${flags}</svg>
<div class="year">2026 교사</div>
<div class="word"><span style="color:#E4483A;transform:rotate(-7deg)">마</span><span style="color:#F7C636;transform:rotate(4deg) translateY(-12px)">니</span><span style="color:#8CCBEB;transform:rotate(-2deg)">또</span></div>
<div class="card"><i class="tape"></i><b>12월 27일(주일)</b><span>월례회에서 한 명씩 공개해요.<br>내 마니또를 확인해 주세요!</span></div>
<div class="org">맑은샘광천교회 유치부</div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const file = join(mkdtempSync(join(tmpdir(), 'og-')), 'og.html');
writeFileSync(file, html);
await page.goto(`file://${file}`, { waitUntil: 'load' });
await page.evaluate(async () => {
  await document.fonts.load('40px Jua', '2026교사마니또12월27일주일');
  await document.fonts.load('40px "Gowun Dodum"', '월례회에서 한 명씩 공개해요내마니또를확인해주세요맑은샘광천교회유치부!.');
  await document.fonts.ready;
});
await page.waitForTimeout(300);
await page.screenshot({ path: `${root}public/og.png` });
await browser.close();
console.log('public/og.png');
