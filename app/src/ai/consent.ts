/** 第一次把东西发出去之前，说清会发什么；点了「发出去」就记住，全 App 共用 */
const KEY = 'kiwari.ai.ok';
let now = false;
export const agreed = (): boolean => { try { return now || localStorage.getItem(KEY) === '1'; } catch { return now; } };
export const agree = () => { now = true; try { localStorage.setItem(KEY, '1'); } catch { /* 存不进去，这次打开期间有效 */ } };
/** 收回：下次发之前再问一遍 */
export const unagree = () => { now = false; try { localStorage.removeItem(KEY); } catch { /* 本来就没存进去 */ } };
