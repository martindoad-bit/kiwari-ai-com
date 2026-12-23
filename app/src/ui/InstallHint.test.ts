import { expect, it } from 'vitest';
import { iosSafari } from './InstallHint';

it('只认 iPhone / iPad 上的 Safari', () => {
  const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ', mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15';
  expect(iosSafari(ios + 'Version/18.5 Mobile/15E148 Safari/604.1', 5)).toBe('iPhone');
  expect(iosSafari(mac, 5)).toBe('iPad');
  expect(iosSafari(mac, 0)).toBeNull();
  for (const other of ['CriOS/140.0.7339.39 Mobile/15E148 Safari/604.1', 'Version/18.0 EdgiOS/140.0 Mobile/15E148 Safari/604.1', 'Mobile/15E148 MicroMessenger/8.0.50(0x18003234) NetType/WIFI Language/zh_CN'])
    expect(iosSafari(ios + other, 5)).toBeNull();
});
