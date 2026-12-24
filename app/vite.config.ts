import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// site/ 里是内容、录音、配图（指向仓库里的 content、audio、art），体积大，构建时不复制。
export default defineConfig({
  base: './',
  publicDir: 'site',
  plugins: [react()],
  server: { hmr: false, watch: { ignored: ['**/site/**', '**/旧/**'] } }, // 录音有一万多个，盯着它们会把系统的名额占满
  build: { copyPublicDir: false, outDir: 'dist', target: 'es2021', chunkSizeWarningLimit: 900 },
});
