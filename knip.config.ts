import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  entry: ['src/main.tsx', 'api/*.ts', 'e2e/**/*.ts', 'tests/**/*.{ts,tsx}'],
  project: ['src/**/*.{ts,tsx}', 'shared/**/*.ts', 'server/**/*.ts', 'api/**/*.ts'],
  ignoreDependencies: [
    '@fontsource/atkinson-hyperlegible-next',
    '@fontsource/noto-sans-devanagari',
    'tailwindcss',
  ],
};

export default config;
