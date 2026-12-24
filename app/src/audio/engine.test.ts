/** 只有一个 <audio>，反复换录音：上一条要跳到哪，不能带到下一条去 */
import { beforeEach, expect, it, vi } from 'vitest';
import { FakeAudio } from './engine.fixture';

beforeEach(() => { FakeAudio.all = []; vi.resetModules(); vi.stubGlobal('Audio', FakeAudio); vi.stubGlobal('window', globalThis); vi.stubGlobal('document', { baseURI: 'http://x/' }); vi.stubGlobal('requestAnimationFrame', () => 0); vi.stubGlobal('cancelAnimationFrame', () => {}); });
const job = () => ({ stopped: vi.fn(), ended: vi.fn(), failed: vi.fn() });

it('刚要跳到半截、还没打开就换了一条：新的从头放', async () => {
  const { start } = await import('./engine');
  start(job(), 'http://x/audio/a.mp3', 12, 1); start(job(), 'http://x/audio/b.mp3', 0, 1); FakeAudio.all[0].open();
  expect(FakeAudio.all[0].currentTime).toBe(0);
});
it('要从半截放的，还是从半截', async () => { const { start } = await import('./engine'); start(job(), 'http://x/audio/a.mp3', 12, 1); FakeAudio.all[0].open(); expect(FakeAudio.all[0].currentTime).toBe(12); });
it('同一条，停了再从头', async () => { const { start } = await import('./engine'); start(job(), 'http://x/audio/a.mp3', 12, 1); FakeAudio.all[0].open(); start(job(), 'http://x/audio/a.mp3', 0, 1); expect(FakeAudio.all[0].currentTime).toBe(0); });
