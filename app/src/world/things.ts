/**
 * 每件事的短名和像素小图。图是 site/art/i-名字.webp，用 <Pix name={thing(u).icon} /> 画。
 * 同一个地方里不重样；诊所、买药、报警、出急事的不放人和玩偶。图标负责认事：垃圾袋（trash）和购物袋（bag）、取号（number-ticket）和小票（receipt）、自助机（scanner）和有人收银（bag）各是各的。
 * 每张都是对着那件事的内容（site/content/编号.json）定的，不照名字猜。v3 美术包（essentials 24 张）到了以后，原来顶着的、替身都换成了正式的；只剩报警（8.2）一张注着「裁」：从交番的画里裁的一角，包里没有警察的小图。
 * 以后再缺图，照老办法注明：「顶」拿意思最近的顶着；「替」是 tools/art-stand-ins.py 先画的一张，正式图画好了同名换上；「裁」是从那个地方的画里裁的一角。要画什么写在 docs/画图清单.md。
 */
import { UNITS } from '../content';
import { things } from '../copy/things';

const ICON: Record<string, string> = {
  '1.1': 'bag', '1.2': 'chicken-coffee', '1.3': 'scanner', '1.4': 'tea', '1.5': 'shirt', '1.6': 'medicine', '1.7': 'receipt', '1.8': 'purse', '1.9': 'speaker',
  '2.1': 'diner', '2.2': 'qiang-menu', '2.3': 'milk', '2.4': 'bear', '2.5': 'ramen', '2.6': 'beer', '2.7': 'qiang-serve', '2.8': 'purse',
  '3.1': 'caretaker-wave', '3.2': 'huahua-listen', '3.3': 'huahua', '3.4': 'suitcase', '3.5': 'otter', '3.6': 'calendar', '3.7': 'ramen', '3.8': 'phone', '3.9': 'train',
  '4.1': 'map', '4.2': 'train', '4.3': 'driver', '4.4': 'speaker', '4.5': 'station', '4.6': 'clock', '4.7': 'tickets', '4.8': 'suitcase', '4.9': 'ic',
  '5.1': 'phone-call', '5.2': 'ic', '5.3': 'thermometer', '5.4': 'notebook', '5.5': 'receipt', '5.6': 'medicine', '5.7': 'stethoscope',
  '6.1': 'parcel', '6.2': 'parcel-note', '6.3': 'sparrow', '6.4': 'tanuki', '6.5': 'house', '6.6': 'bulb', '6.7': 'trash', '6.8': 'huahua-think', '6.9': 'gift', '6.10': 'warning',
  '7.1': 'colleague', '7.2': 'notebook', '7.3': 'huahua-speak', '7.4': 'thermometer', '7.5': 'ting-speak', '7.6': 'huahua-think', '7.7': 'clipboard', '7.8': 'calendar', '7.9': 'ting-bow',
  '8.1': 'ambulance', '8.2': 'koban' /* 裁 */, '8.3': 'whistle', '8.4': 'purse', '8.5': 'umbrella', '8.6': 'passport', '8.7': 'warning', '8.8': 'ic',
  '9.1': 'tea', '9.2': 'sharing-plate', '9.3': 'purse', '9.4': 'huahua-joy',
  '10.1': 'calendar', '10.2': 'clock', '10.3': 'passport', '10.4': 'huahua-think', '10.5': 'phone-call',
  '11.1': 'number-ticket', '11.2': 'house', '11.3': 'umbrella', '11.4': 'clipboard', '11.5': 'passport', '11.6': 'purse', '11.7': 'phone', '11.8': 'ic', '11.9': 'hanko',
  '12.1': 'house', '12.2': 'key', '12.3': 'contract', '12.4': 'suitcase',
  '13.1': 'badge', '13.2': 'colleague', '13.3': 'building', '13.4': 'clipboard', '13.5': 'huahua-speak', '13.6': 'huahua-think', '13.7': 'ting-bow',
  '14.1': 'phone-call', '14.2': 'notebook', '14.3': 'ting-phone', '14.4': 'huahua-speak', '14.5': 'calendar',
  '15.1': 'scissors', '15.2': 'shirt', '15.3': 'towel',
  '0.1': 'huahua-think', '0.2': 'clipboard', '0.3': 'purse', '0.4': 'clock', '0.5': 'dango', '0.6': 'phone-call', '0.7': 'sandwich', '0.8': 'number-ticket', '0.9': 'speaker', '0.10': 'huahua-listen', '0.11': 'friend', '0.12': 'bag',
};
export interface Thing { /** 短名：结账 */ name: string; /** <Pix> 的名字 */ icon: string }
/** 哪件事都有；编号不对的，名字是空的 */
export const thing = (unit: string): Thing => ({ name: things[unit] ?? UNITS[unit]?.name ?? '', icon: ICON[unit] ?? 'map' });

/**
 * 一句一句新写的长对话（x.L51 起）自己的小图。一件事里装着好几样东西，「逛店和试衣服」里的这一段是买洗衣机，放衬衫就不对了。
 * 40 段一段一段对着内容看过：只写跟那件事的小图不一样的，没写的就用那件事的。配了场景图的也写，图读不出来的时候用得上。
 * 只用别的事已经在用的图（下载的时候才都带得上，有测试）。不放这一段里没有的人；画里那个人在这一段说话的可以（3.L52 就是那位前辈）。
 * 没有正好的，放旁边沾得上的，注「缺」：洗衣机、大阪烧、眼镜、围巾、路由器。画好了换上。
 */
export const LONG_ICON: Record<string, string> = {
  '1.L51': 'parcel' /* 缺：洗衣机。约的是送货 */, '1.L52': 'gift', '2.L51': 'diner' /* 缺：大阪烧。章鱼烧是另一样东西，不拿来顶 */, '2.L52': 'diner' /* 坐吧台，不喝酒 */,
  '3.L51': 'gift', '3.L52': 'colleague', '4.L53': 'train', '5.L51': 'stethoscope' /* 边上有颗牙 */, '5.L52': 'clipboard' /* 带去的体检结果 */,
  '6.L51': 'parcel' /* 搬家的纸箱 */, '6.L52': 'phone' /* 缺：路由器。打给客服 */, '6.L53': 'bulb' /* 灯泡和水龙头：停水 */, '7.L52': 'clipboard',
  '9.L51': 'sharing-plate', '9.L52': 'huahua-think' /* 缺：围巾。冒汗的是你 */, '10.L52': 'parcel-note', '11.L51': 'ic', '13.L52': 'clipboard', '14.L51': 'phone-call', '14.L52': 'phone-call', '15.L52': 'clipboard' /* 缺：眼镜。验光的单子 */,
};
/** 一段对话的小图，<Pix> 的名字。unit 是它归在哪件事：spotOf(clip.id, homeOf(clip.id)) */
export const spotOf = (id: string, unit: string): string => LONG_ICON[id] ?? thing(unit).icon;
