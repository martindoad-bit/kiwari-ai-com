import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** 样式表挪到饭团和名字后面：放在 <head> 里的话，它没下完，那两样也画不出来。脚本照样等它，不会先画出没有样式的页面 */
const cssLater: Plugin = {
  name: 'css-later', apply: 'build',
  transformIndexHtml: { order: 'post', handler(html) { const css: string[] = [], rest = html.replace(/\s*<link rel="stylesheet"[^>]*>/g, (x) => { css.push(x.trim()); return ''; }); return rest.replace('</body>', `${css.join('')}</body>`); } },
};

// site/ 里是内容、录音、配图（指向仓库里的 content、audio、art），体积大，构建时不复制。
export default defineConfig({
  base: './',
  publicDir: 'site',
  plugins: [react(), cssLater],
  server: { hmr: false, watch: { ignored: ['**/site/**', '**/旧/**'] } }, // 录音有一万多个，盯着它们会把系统的名额占满
  build: { copyPublicDir: false, outDir: 'dist', target: 'es2021', chunkSizeWarningLimit: 900 },
});
