import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}', 'shared/**/*.ts', 'server/**/*.ts'],
      exclude: ['src/main.tsx', 'src/**/*.d.ts', 'server/gemini.ts', 'src/lib/media.ts'],
      thresholds: { lines: 80, functions: 80, statements: 80, branches: 70 },
      reporter: ['text-summary', 'html'],
    },
  },
});
