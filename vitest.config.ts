import { configDefaults, defineConfig } from 'vitest/config';
// Old working copies under .claude/ hold their own, outdated tests: run only this project's.
export default defineConfig({ test: { testTimeout: 300000, exclude: [...configDefaults.exclude, '.claude/**'] } });
