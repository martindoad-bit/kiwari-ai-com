// 登录态随页面固定。换账号时整页重新打开，旧页面和路上的请求都不能改用新账号的记录。
const KEY = 'kiku.session';
const valid = (s) => typeof s?.user === 'string' && /^bobodao00[1-5]$/.test(s.user) && typeof s.token === 'string' && /^[a-f0-9]{64}$/.test(s.token);
function saved() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (valid(s)) return Object.freeze({ user: s.user, token: s.token });
  } catch { /* 未登录或本机存储不可用 */ }
  return null;
}
export const session = saved();
const matches = () => { const s = saved(); return session?.user === s?.user && session?.token === s?.token; };
export const current = () => !!session && matches();
// 001 沿用单人版原键。登录前没有可用的学习记录。
export const personalKey = (key) => !session ? null : session.user === 'bobodao001' ? 'kiku.' + key : 'kiku.' + session.user + '.' + key;

let leaving = false;
function restart() {
  if (leaving) return;
  leaving = true;
  document.body.hidden = true;
  history.replaceState(null, '', location.pathname);
  location.reload();
}
export function watchSession() {
  const check = () => { if (!matches()) restart(); };
  addEventListener('storage', (e) => { if (e.key === null || e.key === KEY) check(); });
  addEventListener('pageshow', check);
  document.addEventListener('visibilitychange', check);
  check();
}
export function signIn(s) {
  if (!matches()) return restart();
  if (!valid(s)) return false;
  try { localStorage.setItem(KEY, JSON.stringify({ user: s.user, token: s.token })); } catch { return false; }
  restart();
  return true;
}
export function logout() {
  // 别的标签页已经换过账号时，旧请求返回 401 也不能把新账号登出。
  if (current()) {
    try { localStorage.removeItem(KEY); } catch { return false; }
  }
  restart();
  return true;
}
