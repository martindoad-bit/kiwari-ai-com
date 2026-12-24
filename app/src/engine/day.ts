export const DAY = 86400000;
/** 第几天。早上 4 点换天：熬夜到一点还算今天 */
export const dayNo = (t: number) => { const d = new Date(t - 4 * 3600000); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
