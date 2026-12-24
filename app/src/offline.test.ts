import fs from 'node:fs';
import { expect, it } from 'vitest';
import { SCENES, UNITS } from './content';
import { SAVED, sizeOf, soundsIn } from './offline';

it('内容里所有的录音都算上：整段的、单句的、问法、示范；一样的只算一次', () => {
  expect([...soundsIn({ clips: [{ track: { path: 'full/1.mp3', starts: [0] }, lines: [{ recording: 'a.mp3' }, { recording: 'b.mp3' }] }], asks: [{ variants: [{ recording: 'a.mp3', reply: { recording: 'c.mp3' } }, { recording: '' }] }] })]).toEqual(['full/1.mp3', 'a.mp3', 'b.mp3', 'c.mp3']);
});
it('一共几段、多大：大场景连着长对话；一个都没挑就是全部', () => {
  const unit = sizeOf(['5.3']), scene = sizeOf(['5']), all = sizeOf([]);
  expect(unit.clips).toBeGreaterThanOrEqual(UNITS['5.3'].clips.length); expect(scene.clips).toBeGreaterThan(unit.clips);
  for (const s of SCENES) for (const p of [String(s.no), ...s.units]) expect(sizeOf([p]).kb, p).toBeGreaterThan(100);
  expect(all.kb).toBeGreaterThan(scene.kb * 5);
  // 几件事共用的录音只存一份，整个地方不会比一件一件加起来还大（长对话有整段录音，另算）
  expect(unit.kb).toBeLessThan(scene.kb);
});
it('仓库的名字，两边一样', () => { expect(fs.readFileSync('tools/sw.template.js', 'utf8')).toContain(`const SAVED = '${SAVED}'`); });
it('哪儿都要的几张图，两边一样', () => { const list = (p: string) => /\['town\.avif'[^\]]*\]/.exec(fs.readFileSync(p, 'utf8'))?.[0]; expect(list('src/offline.ts')).toBeTruthy(); expect(list('src/offline.ts')).toBe(list('tools/offline-size.mjs')); });
