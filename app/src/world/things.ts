/**
 * 每件事的短名和像素小图。图是 site/art/i-名字.webp，用 <Pix name={thing(u).icon} /> 画。
 * 同一个地方里不重样；诊所、买药、报警、出急事的不放人和玩偶。后面注了「顶」的，拿意思最近的顶着；注了「替」的，是 tools/art-stand-ins.py 先画的一张，正式图画好了同名换上；注了「裁」的，是从那个地方的画里裁的一角，做成一张小画片。要画什么写在 docs/画图清单.md「V17 小图」。
 */
import { UNITS } from '../content';
import { things } from '../copy/things';

const ICON: Record<string, string> = {
  '1.1': 'bag', '1.2': 'bento' /* 顶 */, '1.3': 'till' /* 裁 */, '1.4': 'tea', '1.5': 'friend' /* 顶 */, '1.6': 'medicine', '1.7': 'receipt', '1.8': 'purse', '1.9': 'speaker' /* 替 */,
  '2.1': 'diner', '2.2': 'qiang-menu', '2.3': 'milk', '2.4': 'bear', '2.5': 'ramen', '2.6': 'takoyaki' /* 顶 */, '2.7': 'qiang-serve', '2.8': 'purse',
  '3.1': 'caretaker-wave', '3.2': 'huahua-listen', '3.3': 'huahua', '3.4': 'suitcase', '3.5': 'otter', '3.6': 'calendar' /* 替 */, '3.7': 'ramen', '3.8': 'phone', '3.9': 'train',
  '4.1': 'map', '4.2': 'train', '4.3': 'driver', '4.4': 'speaker' /* 替 */, '4.5': 'station', '4.6': 'clock' /* 替 */, '4.7': 'tickets', '4.8': 'suitcase', '4.9': 'ic',
  '5.1': 'phone-call' /* 替 */, '5.2': 'ic', '5.3': 'thermometer', '5.4': 'notebook', '5.5': 'receipt', '5.6': 'medicine', '5.7': 'clipboard' /* 替 */,
  '6.1': 'parcel', '6.2': 'receipt', '6.3': 'sparrow', '6.4': 'tanuki', '6.5': 'house', '6.6': 'bulb' /* 替 */, '6.7': 'bag' /* 顶 */, '6.8': 'huahua-think', '6.9': 'berry' /* 顶 */, '6.10': 'warning' /* 替 */,
  '7.1': 'colleague', '7.2': 'notebook', '7.3': 'huahua-speak', '7.4': 'thermometer', '7.5': 'ting-speak', '7.6': 'huahua-think', '7.7': 'clipboard' /* 替 */, '7.8': 'calendar' /* 替 */, '7.9': 'ting-bow',
  '8.1': 'phone-call' /* 替 */, '8.2': 'koban' /* 裁 */, '8.3': 'speaker' /* 替 */, '8.4': 'purse', '8.5': 'umbrella', '8.6': 'passport', '8.7': 'warning' /* 替 */, '8.8': 'ic',
  '9.1': 'tea', '9.2': 'dango' /* 顶 */, '9.3': 'purse', '9.4': 'huahua-joy',
  '10.1': 'calendar' /* 替 */, '10.2': 'clock' /* 替 */, '10.3': 'passport', '10.4': 'huahua-think', '10.5': 'phone-call' /* 替 */,
  '11.1': 'receipt' /* 顶 */, '11.2': 'house', '11.3': 'umbrella', '11.4': 'clipboard' /* 替 */, '11.5': 'passport', '11.6': 'purse', '11.7': 'phone', '11.8': 'ic', '11.9': 'stamp' /* 顶 */,
  '12.1': 'house', '12.2': 'key', '12.3': 'receipt' /* 顶 */, '12.4': 'suitcase',
  '13.1': 'desk' /* 裁 */, '13.2': 'colleague', '13.3': 'office' /* 裁 */, '13.4': 'clipboard' /* 替 */, '13.5': 'huahua-speak', '13.6': 'huahua-think', '13.7': 'ting-bow',
  '14.1': 'phone-call' /* 替 */, '14.2': 'notebook', '14.3': 'ting-phone', '14.4': 'huahua-speak', '14.5': 'calendar' /* 替 */,
  '15.1': 'hair' /* 裁 */, '15.2': 'bag' /* 顶 */, '15.3': 'towel',
  '0.1': 'huahua-think', '0.2': 'clipboard' /* 替 */, '0.3': 'purse', '0.4': 'clock' /* 替 */, '0.5': 'dango', '0.6': 'phone-call' /* 替 */, '0.7': 'sandwich', '0.8': 'receipt' /* 顶 */, '0.9': 'speaker' /* 替 */, '0.10': 'huahua-listen', '0.11': 'friend', '0.12': 'bag',
};
export interface Thing { /** 短名：结账 */ name: string; /** <Pix> 的名字 */ icon: string }
/** 哪件事都有；编号不对的，名字是空的 */
export const thing = (unit: string): Thing => ({ name: things[unit] ?? UNITS[unit]?.name ?? '', icon: ICON[unit] ?? 'map' });
