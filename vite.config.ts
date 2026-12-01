import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Playing requires a Google sign-in (every playthrough goes to the ranking). A production build without the
// ranking configured would let people play without signing in, so `vite build` refuses to run without it.
// (Dev mode and tests work without it.) Set ALLOW_BUILD_WITHOUT_RANKING=1 only for local checks of the build.
export default defineConfig(({ command, mode }) => {
  if (command === 'build' && !process.env.ALLOW_BUILD_WITHOUT_RANKING) {
    const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env };
    const missing = ['VITE_RANKING_API', 'VITE_GOOGLE_CLIENT_ID'].filter((k) => !env[k]);
    if (missing.length) {
      throw new Error(`Missing ${missing.join(' and ')}: the published game must require the Google sign-in. Set them in .env.local or in the hosting's build settings (see .env.example).`);
    }
  }
  return { plugins: [react()], base: './' };
});
