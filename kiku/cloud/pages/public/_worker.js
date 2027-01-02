// 只做转发。保留边缘收到的原始 Request，包括 Origin、CF-Connecting-IP 和请求体。
export default {
  fetch(request, env) {
    return env.KIKU_SYNC.fetch(request);
  },
};
