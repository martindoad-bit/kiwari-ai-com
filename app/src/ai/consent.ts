/** 第一次用 AI 时说清楚会发什么出去；答应一次就记住。全 App 共用 */
const KEY = 'kiwari.ai.ok';
let now = false;
export const agreed = (): boolean => { try { return now || localStorage.getItem(KEY) === '1'; } catch { return now; } };
export const agree = () => { now = true; try { localStorage.setItem(KEY, '1'); } catch { /* 存不进去，这次打开期间有效 */ } };
