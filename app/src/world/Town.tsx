/** 首页方图上的字和花：地方的名字，角上落着的花，读屏念的名字 */
import { home } from '../copy';
import type { Bloom } from '../review/home';
import { Blossom } from './Blossom';
import { signOf } from './names';
import './Town.css';

/** 地方的名字。光看它想不到里面有什么的，下面有一行小字；没有小字的，名字上下居中 */
export const Sign = ({ no }: { no: number }) => <span className="tw-sign"><b>{signOf(no)}</b>{home.subs[no] ? <small>{home.subs[no]}</small> : null}</span>;
/** 落在角上的花：一朵、一枝，都熟了的两边各一枝。放进一个 position:relative 的格子里 */
export const Flowers = ({ no, bloom }: { no: number; bloom?: Bloom }) => (bloom ? <>
  <Blossom key={bloom} id={`s${no}-${bloom}`} size={bloom === 'petal' ? 19 : 27} petal={bloom === 'petal'} className={`tw-bl ${bloom}`} />
  {bloom === 'full' ? <Blossom id={`s${no}-both`} size={27} className="tw-bl left" /> : null}
</> : null);
/** 读屏念的：「寺子屋，动词变形、数字」 */
export const spotName = (no: number) => home.spot(signOf(no), home.subs[no]);
