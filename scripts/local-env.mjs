#!/usr/bin/env node
// 로컬 Supabase의 주소와 키를 .env.local에 적는다. .env.local은 git이 무시한다.
//   pnpm env:local
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const out = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'ignore'],
});
const json = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1));
if (!json.ANON_KEY || !json.SERVICE_ROLE_KEY) {
  console.error('로컬 Supabase 키를 찾지 못했습니다. `pnpm db:start`를 먼저 실행하세요.');
  process.exit(1);
}
const lines = [
  `VITE_SUPABASE_URL=${json.API_URL}`,
  `VITE_SUPABASE_ANON_KEY=${json.ANON_KEY}`,
  `SUPABASE_URL=${json.API_URL}`,
  `SUPABASE_SERVICE_KEY=${json.SERVICE_ROLE_KEY}`,
  '',
];
writeFileSync(new URL('../.env.local', import.meta.url), lines.join('\n'));
console.log('.env.local 을 썼습니다:', json.API_URL);
