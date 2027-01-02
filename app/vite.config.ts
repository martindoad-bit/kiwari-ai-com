import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** 样式表挪到饭团和名字后面：放在 <head> 里的话，它没下完，那两样也画不出来。脚本照样等它，不会先画出没有样式的页面 */
const cssLater: Plugin = {
  name: 'css-later', apply: 'build',
  transformIndexHtml: { order: 'post', handler(html) { const css: string[] = [], rest = html.replace(/\s*<link rel="stylesheet"[^>]*>/g, (x) => { css.push(x.trim()); return ''; }); return rest.replace('</body>', `${css.join('')}</body>`); } },
};

/**
 * 晚读的几包，样式表是 vite 自己接到 <head> 末尾的；可首页的样式在 <body> 末尾，反而排在它后面，同样轻重的两条，老的会赢（练一练的选项居中、字不跟着字号变大）。
 * 让晚读的也接到 <body> 末尾，后读的照旧管用
 */
const cssOrder: Plugin = { name: 'css-order', apply: 'build', renderChunk: (code) => (code.includes('document.head.appendChild') ? { code: code.replaceAll('document.head.appendChild', 'document.body.appendChild'), map: null } : null) };

/**
 * 2027-01-02 起主网页是每日日语，这个 App 的壳搬到了 /old/；内容、录音、图留在根目录没动。源码里照旧写 ./audio/，出包时在这里统一换成 ../audio/，
 * 算出来的网址跟搬家以前一字不差：手机里听过的、下载过的录音（存的时候记的是网址）照样认得，清单（saved/）也是
 */
const HOME = /(?<!from\s*|import\s*|import\s*\(\s*)(["'`])\.\/(content|audio|art|saved)\//g; // 前面是 from、import 的是引用别的源码，不换
const fromOld: Plugin = {
  name: 'from-old', apply: 'build', enforce: 'pre',
  transform: (code, id) => (/\/src\/.*\.tsx?$/.test(id) && code.search(HOME) >= 0 ? { code: code.replace(HOME, '$1../$2/'), map: null } : null),
  transformIndexHtml: (html) => html.replace('content="https://kiwari-ai.com/"', 'content="https://kiwari-ai.com/old/"'),
  generateBundle(_, files) { for (const f of Object.values(files)) if (f.type === 'chunk' && f.code.search(HOME) >= 0) this.error(`还有没换的网址：${f.fileName}`); },
};

// site/ 里是内容、录音、配图（指向仓库里的 content、audio、art），体积大，构建时不复制。
export default defineConfig({
  base: './',
  publicDir: 'site',
  plugins: [fromOld, react(), cssLater, cssOrder],
  server: { hmr: false, watch: { ignored: ['**/site/**', '**/旧/**'] } }, // 录音有一万多个，盯着它们会把系统的名额占满
  build: { copyPublicDir: false, outDir: 'dist', target: 'es2021', chunkSizeWarningLimit: 900 },
});
