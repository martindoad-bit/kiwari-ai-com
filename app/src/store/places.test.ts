import { expect, it } from 'vitest';
import { emptyLearn, fixLearn, oldPlaces, toV15 } from './shape';

const at = (scene: number, unit: string | null) => ({ scene, unit });
it('以前记着的「役所 · 银行开户」，读进来就在银行；只记了役所的还是役所', () => {
  expect(fixLearn({ ...emptyLearn(), recent: [at(11, '11.6'), at(11, null), at(1, '1.6'), at(6, '6.3'), at(1, '2.1'), at(2, '2.6')] }).recent).toEqual([at(16, '11.6'), at(11, null), at(17, '1.6'), at(18, '6.3'), at(1, null), at(9, '2.6')]);
});
it('写给旧版本的，用它们认得的号', () => {
  const l = { ...emptyLearn(), recent: [at(16, '11.6'), at(16, null), at(9, '2.6'), at(9, '9.1')] };
  const old = [at(11, '11.6'), at(11, null), at(2, '2.6'), at(9, '9.1')]; expect(oldPlaces(l).recent).toEqual(old); expect(toV15(l, 'ja')).toMatchObject({ recent: old, range: { scene: 11 } });
  // 旧版本存一次再回来，还是在银行
  expect(fixLearn(toV15(l, 'ja')).recent.filter((x) => x.unit)).toEqual(l.recent.filter((x) => x.unit));
});
