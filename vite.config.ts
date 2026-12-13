import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** 本地 dev 在根路径，构建给 GitHub Pages 走 /chdl/ */
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/chdl/' : '/',
  server: { host: '127.0.0.1', port: 5199 },
}));
