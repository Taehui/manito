import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  // 카카오톡 미리보기는 og:image가 절대 주소여야 한다. 배포할 때 VITE_PUBLIC_URL=https://.../manito/ 를 준다.
  const publicUrl = loadEnv(mode, process.cwd(), 'VITE_').VITE_PUBLIC_URL ?? '';
  return {
    // 상대 경로로 빌드해 GitHub Pages 하위 경로(/manito/)든 어디든 그대로 올릴 수 있다.
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      { name: 'public-url', transformIndexHtml: (html: string) => html.replaceAll('%PUBLIC_URL%', publicUrl) },
    ],
    envPrefix: 'VITE_',
    build: {
      target: 'es2020',
      rollupOptions: {
        // 교사(index), 운영자(admin), 발표(stage) 세 페이지. 있는 것만 넣는다.
        input: Object.fromEntries(
          ['index', 'admin', 'stage'].map((name) => [name, resolve(import.meta.dirname, `${name}.html`)]).filter(([, file]) => existsSync(file!)),
        ),
      },
    },
    test: {
      include: ['tests/unit/**/*.test.{ts,tsx}'],
      environment: 'jsdom',
    },
  };
});
