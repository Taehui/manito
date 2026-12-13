import { defineConfig } from 'vitest/config';

// 로컬 Supabase(`pnpm db:start`)에 대고 도는 검사. 순서대로 돌린다.
export default defineConfig({
  test: {
    include: ['tests/db/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 120_000,
    hookTimeout: 60_000,
  },
});
