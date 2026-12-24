/**
 * 说话的人用哪张脸。改头像只改这里。图是 site/art/f-名字.webp（tools/make-art.py 裁的）。
 * 人物分男女，只配对得上的声音（voices.json）；动物不分。对不上的用图标，再没有就写名字的第一个字。
 */
import {
  BedDouble, BellRing, Building, ClipboardList, ConciergeBell, Droplets, Headset, HeartPulse, KeyRound, Landmark, Megaphone, MonitorSpeaker, Package, Phone, Pill, ScanBarcode, ScanHeart, Scissors,
  Shield, Siren, Stethoscope, Store, TrainFront, Truck, User, Wrench, type LucideIcon,
} from 'lucide-react';

export type Voice = 'f' | 'm';
/** 从上往下，第一条对得上的算数。at：只在这些大场景（'2'）、小节（'2.4'）、段落（'1.1-44'）里；voice：只配这种声音 */
export interface Rule { who: string; at?: string; voice?: Voice; face: string }
export const FACES: Rule[] = [
  // 便利店里站柜台的是蓝色那位；同一节里在超市的，女声用菜店阿姨，男声用图标
  { who: '店员', at: '1.1-07 1.1-08 1.1-14 1.1-35 1.1-36 1.1-37 1.1-38 1.1-39 1.1-40 1.1-41 1.1-42 1.1-43 1.1-44 1.1-45 1.1-46 1.1-48 1.4-02 1.4-05 1.4-12 1.4-13', voice: 'f', face: 'grocer' },
  { who: '店员', at: '1.1-07 1.1-08 1.1-14 1.1-35 1.1-36 1.1-37 1.1-38 1.1-39 1.1-40 1.1-41 1.1-42 1.1-43 1.1-44 1.1-45 1.1-46 1.1-48', face: '' },
  { who: '店员 店员A', at: '1.1 1.2 1.8 1.4-01 1.4-07 1.4-10 1.4-11 0.1-15 0.1-21 0.2-01 4.1-19 11.9-03', face: 'ting' },
  // 吃饭的地方：咖啡店是熊；别的男声是戴帽子的伙计，女声是三花猫
  { who: '店员 店主', at: '2.4 2.1-05 2.2-05 2.8-17 2.8-19 2.7-08', face: 'bear' },
  { who: '寿司师傅 老板', at: '2 3.4', face: 'cat' },
  { who: '店员 店员A 服务员', at: '2 9 0.1-05 0.1-16 0.1-24 0.1-29 0.2-04 0.2-09', voice: 'm', face: 'qiang' },
  { who: '店员 店员A 老板娘 服务员', at: '2 9 0.1-05 0.1-16 0.1-24 0.1-29 0.2-04 0.2-09 4.8-11 3.4-04 7.7-04', voice: 'f', face: 'calico' },
  { who: '店长', at: '7.7 7.8', face: 'bear' },
  // 门口和路上
  { who: '快递员', face: 'puppy' }, { who: '司机', at: '6.2', face: 'puppy' },
  { who: '司机', at: '4.3 3.4 0', voice: 'm', face: 'driver' },
  { who: '邮局职员', face: 'sparrow' },
  { who: '维修工 上门师傅', face: 'tanuki' },
  { who: '管理员 老爷爷', voice: 'm', face: 'caretaker' },
  { who: '老奶奶', voice: 'f', face: 'grandma' },
  { who: '车内广播 车站广播', face: 'station' },
  { who: '邻居 附近邻居 新邻居 一楼的人 楼上的人 旁边的人 同层的人 阿姨 房东 妈妈', at: '0 3 6.7 6.9', voice: 'f', face: 'grocer' },
  { who: '邻居 附近邻居 新邻居 楼上的人 楼下的人 旁边的人 同层的人 跑步的人 路人', at: '0 3 6.7 6.9', voice: 'm', face: 'otter' },
  { who: '朋友 朋友的朋友 女士 大学生 成员 高中生 参加的人 同学们', at: '2 3 9 0', voice: 'f', face: 'friend' },
  { who: '朋友 朋友的朋友 大学生', at: '2 3 9 0', voice: 'm', face: 'otter' },
  { who: '前辈 同事 上班族 同期 后辈 聚餐组织人 打工的同事', voice: 'm', face: 'colleague' },
  { who: '同事 同期 后辈 聚餐组织人 打工的同事', voice: 'f', face: 'friend' },
];

/** 不放玩偶和人物的：看病、买药、紧急情况、出事故、家里出急事、身体不舒服。「你」也用素的 */
export const PLAIN = new Set((
  '5 8 6.10 1.6 0.1-03 0.1-10 0.1-17 0.1-18 0.1-22 0.2-02 0.2-03 0.2-06 0.2-13 0.2-15 0.8-03 0.8-04 0.8-05 0.8-09 0.8-13 0.8-15 1.9-07 1.9-12 3.7-12 4.1-13 4.1-19 4.3-02 4.6-10 '
  + '7.4-01 7.4-04 7.4-05 7.4-06 7.4-08 7.4-09 7.4-10 7.4-11 7.4-12 10.1-04 10.1-08 10.1-13 10.1-14 10.1-15 10.1-19 10.1-22 10.1-28 10.2-01 10.2-04 10.2-09 10.2-11 10.3-04 10.3-07 10.3-14 10.4-01 10.4-04 10.4-09 10.5-09 10.5-13'
).split(' '));

/** 录音跟说的那个人对不上：写的是老爷爷、女前辈，声音是反过来的。重配以前不放人物，配哪张都别扭 */
export const ODD = new Set('1.1-44 2.2-14 2.7-04 3.1-04 3.1-10 3.1-11 3.1-19 3.1-33 3.3-10 3.4-13 3.4-20 3.5-06 3.5-17 3.7-09 3.9-04 3.9-05 4.1-04 4.1-12 7.2-02 7.4-02 7.4-06 7.4-13 7.5-03 7.6-04 7.7-03 7.7-09 7.9-01 7.9-02'.split(' '));

/** 没有人物时的图标。后面带 A、B 的不用图标，写那个字母 */
const ICONS: [string, LucideIcon][] = [
  ['店员 店长 店主 老板 老板娘 菜店老板 服务员 寿司师傅', Store], ['前台 引导员 办事员 主办方', ConciergeBell], ['酒店前台', BedDouble], ['工作人员 窗口 咨询台 牙科前台 志愿者', ClipboardList],
  ['医生 牙医', Stethoscope], ['护士 检修的人', HeartPulse], ['药剂师', Pill], ['检查技师', ScanHeart],
  ['警察 保安 门卫', Shield], ['119接线员 火灾报警器', Siren], ['接线员 咨询员 管理中心', Headset],
  ['站务员', TrainFront], ['司机 仓库主管', Truck], ['快递员 邮局职员', Package],
  ['车内广播 车站广播 店内广播 防灾广播 馆内广播 广播 车内广播（英语） 新闻播音员 电视 主持人', Megaphone], ['自动语音 机器语音 ATM语音', MonitorSpeaker], ['收银机', ScanBarcode], ['叫号', BellRing],
  ['银行职员 保险公司', Landmark], ['理发师', Scissors], ['管理公司 管理员 住户', Building], ['房产中介', KeyRound], ['维修工 上门师傅 开锁师傅 施工的人', Wrench], ['燃气公司', Droplets], ['打电话的人', Phone],
  ['男士 女士 年轻男士 旁边的人 路人 行人 对方 乘客 客人 邻座的人 上门的人 来参观的人 参加的人 成员 大家 楼上的人 楼下的人 一楼的人 同层的人 跑步的人 别的部门的人 附近邻居 邻居 新邻居 朋友 朋友的朋友', User],
];
const ICON = new Map(ICONS.flatMap(([names, icon]) => names.split(' ').map((n) => [n, icon] as const)));
/** 数据里「店员 A」中间有空格，表里不写 */
export const bare = (speaker: string) => speaker.replace(/\s/g, '');
export const iconOf = (speaker: string): LucideIcon | undefined => ICON.get(bare(speaker));
