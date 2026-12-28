/**
 * 说话的人用哪张脸。改头像只改这里。图是 site/art/f-名字.webp：GPT 画好的（美术包 v2 的那些是 tools/make-art.py 裁的；v3 的九位 reception-f chief-m clerk-m clerk-f counter-m counter-f client-m client-f station-m 是 tools/make-faces.py 裁的），和拿 v2 那七个人换了头发、帽子、衣服变出来顶着的（也是 make-faces.py）。
 * 人说话就得有脸。人分男女，只配对得上的声音（voices.json）；动物不分。只有机器、广播、电话那头看不见的人，用物件（THINGS）。
 */
export type Voice = 'f' | 'm';
/** 从上往下，第一条对得上的算数。at：只在这些大场景（'2'）、小节（'2.4'）、段落（'1.1-44'）里；voice：只配这种声音；face：先挑前面的，一段里被别人占了才往后挑 */
export interface Rule { who: string; at?: string; voice?: Voice; face: string }
export const FACES: Rule[] = [
  // 便利店里站柜台的是蓝色那位；别的店里，男的绿帽子，女的蓝绿头巾。衣服店、理发店是黑衣服那两位，药妆店穿白大褂
  { who: '店员 店员A', at: '1.1-07 1.1-08 1.1-14 1.1-35 1.1-36 1.1-37 1.1-38 1.1-39 1.1-40 1.1-41 1.1-42 1.1-43 1.1-44 1.1-45 1.1-46 1.1-48 1.4-02 1.4-05 1.4-12 1.4-13', voice: 'f', face: 'grocer clerk-f' },
  { who: '店员 店员A', at: '1.1-07 1.1-08 1.1-14 1.1-35 1.1-36 1.1-37 1.1-38 1.1-39 1.1-40 1.1-41 1.1-42 1.1-43 1.1-44 1.1-45 1.1-46 1.1-48', voice: 'm', face: 'clerk-m' },
  { who: '店员 店员A', at: '1.1 1.2 1.8 1.4-01 1.4-07 1.4-10 1.4-11 0.1-15 0.1-21 0.2-01 4.1-19 11.9-03', face: 'ting clerk-f' },
  { who: '店员', at: '1.6', voice: 'm', face: 'pharmacist-m' }, { who: '店员', at: '1.6', voice: 'f', face: 'pharmacist-f' },
  { who: '店员 店主', at: '1.5 15.1', voice: 'm', face: 'stylist-m' }, { who: '店员 店主', at: '1.5 15.1', voice: 'f', face: 'stylist-f' }, { who: '理发师', voice: 'm', face: 'stylist-m' }, { who: '理发师', voice: 'f', face: 'stylist-f' },
  // 吃饭的地方：咖啡店是熊；别的男声是戴帽子的伙计，女声是三花猫
  { who: '店员 店主', at: '2.4 2.1-05 2.2-05 2.8-17 2.8-19 2.7-08', face: 'bear' },
  { who: '寿司师傅 老板', at: '2 3.4', face: 'cat' },
  { who: '店员 服务员', at: '2 9 0.1-05 0.1-16 0.1-24 0.1-29 0.2-04 0.2-09', voice: 'm', face: 'qiang clerk-m' },
  { who: '店员 老板娘 服务员', at: '2 9 0.1-05 0.1-16 0.1-24 0.1-29 0.2-04 0.2-09 4.8-11 3.4-04 7.7-04', voice: 'f', face: 'calico clerk-f' },
  { who: '店长', at: '7.7 7.8', face: 'bear' },
  { who: '店员 菜店老板', voice: 'm', face: 'clerk-m' }, { who: '店员 店主', voice: 'f', face: 'clerk-f' }, { who: '店长 店主', voice: 'm', face: 'neighbor-m' }, { who: '老板', voice: 'm', face: 'director' },
  // 门口和路上
  { who: '快递员', face: 'puppy' }, { who: '司机', at: '6.2', face: 'puppy' },
  { who: '司机', voice: 'm', face: 'driver' },
  { who: '站务员', voice: 'm', face: 'station-m' }, { who: '站务员', voice: 'f', face: 'station' }, { who: '工作人员', at: '4.7', voice: 'f', face: 'station' },
  { who: '邮局职员', face: 'sparrow' }, { who: '仓库主管', voice: 'f', face: 'caretaker-f' },
  { who: '维修工 上门师傅 施工的人', face: 'tanuki' },
  { who: '管理员 老爷爷', voice: 'm', face: 'caretaker' }, { who: '管理员', voice: 'f', face: 'caretaker-f' }, { who: '管理公司', voice: 'm', face: 'guard-m' }, { who: '管理公司', voice: 'f', face: 'counter-f' },
  { who: '保安 门卫', voice: 'f', face: 'guard-f' }, { who: '保安 门卫', voice: 'm', face: 'guard-m' },
  { who: '老奶奶', voice: 'f', face: 'grandma' },
  // 看病：男医生是戴眼镜有胡子的兔子，女医生是兔子奶奶。药剂师、护士是人
  { who: '医生 牙医', voice: 'm', face: 'doctor' }, { who: '医生 牙医', voice: 'f', face: 'rabbit' },
  { who: '药剂师 检查技师 检修的人 按摩师', voice: 'm', face: 'pharmacist-m' }, { who: '药剂师', voice: 'f', face: 'pharmacist-f' }, { who: '护士 检修的人 按摩师 牙科前台', voice: 'f', face: 'nurse' },
  { who: '车内广播 车站广播', face: 'station' },
  // 街坊
  { who: '孩子', face: 'child' }, { who: '学生 大学生 高中生 同学们', voice: 'f', face: 'student-f' }, { who: '学生 高中生', voice: 'm', face: 'student-m' },
  { who: '老师', voice: 'f', face: 'teacher-f' }, { who: '老师', voice: 'm', face: 'teacher-m' }, { who: '教练', voice: 'f', face: 'staff-f' },
  { who: '邻居 附近邻居 新邻居 一楼的人 楼上的人 旁边的人 同层的人 阿姨 房东 妈妈', at: '0 3 6.7 6.9', voice: 'f', face: 'grocer neighbor-f' },
  { who: '邻居 附近邻居 新邻居 楼上的人 楼下的人 旁边的人 同层的人 跑步的人 路人', at: '0 3 6.7 6.9', voice: 'm', face: 'otter neighbor-m' },
  { who: '上门的人', voice: 'm', face: 'staff-m' }, { who: '上门的人', voice: 'f', face: 'staff-f' },
  { who: '朋友 朋友的朋友 女士 成员 参加的人 大家 对方', at: '2 3 9 0', voice: 'f', face: 'friend neighbor-f' },
  { who: '朋友 朋友的朋友 大学生 队友们', at: '2 3 9 0', voice: 'm', face: 'otter neighbor-m' },
  { who: '女士 乘客', at: '3 4', voice: 'f', face: 'friend neighbor-f' }, { who: '男士 年轻男士', at: '3', voice: 'm', face: 'otter' }, { who: '男士 年轻男士 乘客', at: '4 14', voice: 'm', face: 'colleague client-m' },
  // 公司：前辈是戴眼镜那位，课长灰头发，部长秃顶有胡子。有名有姓的客户、同事，一个名字一张脸
  { who: '前辈 同事 上班族 同期 后辈 聚餐组织人 打工的同事', voice: 'm', face: 'colleague staff-m' },
  { who: '同事 同期 后辈 聚餐组织人 打工的同事', voice: 'f', face: 'friend staff-f' },
  { who: '课长 上司 主任 面试官', voice: 'm', face: 'chief-m director' }, { who: '部长', voice: 'm', face: 'director' }, { who: '课长 上司 组长 系长 面试官 社长', voice: 'f', face: 'chief-f' },
  { who: '前台 酒店前台 引导员', voice: 'f', face: 'reception-f' }, { who: '前台 酒店前台 引导员', voice: 'm', face: 'reception-m' },
  { who: '工作人员 窗口 办事员 咨询台 志愿者', voice: 'm', face: 'counter-m' }, { who: '工作人员 窗口 办事员 咨询台 志愿者', voice: 'f', face: 'counter-f' },
  { who: '组长 总务 销售 员工 主办方 代表 主持人 房产中介', voice: 'm', face: 'staff-m client-m' }, { who: '负责人', at: '3 12', voice: 'm', face: 'staff-m client-m' }, { who: '总务 员工 主任 别的部门的人 主持人 前辈', voice: 'f', face: 'staff-f client-f' }, { who: '负责人', at: '12', voice: 'f', face: 'staff-f' },
  { who: '客户 负责人 来参观的人 人事 银行职员', voice: 'm', face: 'client-m staff-m' }, { who: '客户 负责人 来参观的人 银行职员', voice: 'f', face: 'client-f staff-f' },
  { who: '李', voice: 'm', face: 'director' }, { who: '李 渡边 西村', voice: 'f', face: 'chief-f' }, { who: '佐藤 伊藤', voice: 'm', face: 'client-m staff-m' }, { who: '田中 小林', voice: 'm', face: 'staff-m client-m' }, { who: '渡边 森 高橋', voice: 'm', face: 'counter-m client-m' }, { who: '中川 松本', voice: 'm', face: 'neighbor-m' }, { who: '铃木', voice: 'm', face: 'reception-m' }, { who: '山本', voice: 'm', face: 'chief-m' }, { who: '新人', voice: 'm', face: 'student-m' },
  { who: '佐藤 中村 岡本', voice: 'f', face: 'client-f staff-f' }, { who: '田中 伊藤 小林', voice: 'f', face: 'staff-f client-f' }, { who: '中川 小松', voice: 'f', face: 'neighbor-f' }, { who: '铃木 山本 木下', voice: 'f', face: 'counter-f' },
];
/** 上面一条都对不上的，按声音挑一个普通人；声音也听不出男女的，用动物 */
export const ANYONE: Record<Voice | 'none', string> = { m: 'neighbor-m client-m staff-m', f: 'neighbor-f client-f staff-f', none: 'otter bear tanuki' };

/**
 * 真出事的：报警急救、家里出急事、地震、台风停运、警察打来的。不放玩偶、不放动物，只用下面这几位，都不笑开。「你」也换成一个普通人。看病、买药、请病假照平常。
 * 名字-calm 是同一个角色出事时用的那一张。v3 正式的九位嘴角带笑，美术交代了「紧急场景不要自动替换」：平常的换了，出事的没跟着换，站务员、店员、窗口、客户这七位在这里用 -calm。
 * 沉着的正式图还没画，-calm 现在还是原来顶着的那一张（tools/make-faces.py）。v3 那九张不写进 GRAVE、NEARBY、CALM（cast.test.ts 会查）；make-faces.py 也照 CALM 认：写在 CALM 里的脸，正式的来了不自动换
 */
export const PLAIN = new Set('8 6.10 1.9-07 1.9-12 4.1-13 4.6-10 10.5-09 10.5-13'.split(' '));
export const GRAVE: Rule[] = [
  { who: '警察', voice: 'm', face: 'police-m' }, { who: '警察', voice: 'f', face: 'police-f' }, { who: '站务员', voice: 'm', face: 'station-m-calm' }, { who: '司机', voice: 'm', face: 'driver-calm' }, { who: '孩子', face: 'child' },
  { who: '管理员 管理公司', voice: 'm', face: 'guard-m' }, { who: '管理员', voice: 'f', face: 'caretaker-f' }, { who: '工作人员 管理公司', voice: 'f', face: 'counter-f-calm' }, { who: '工作人员', voice: 'm', face: 'counter-m-calm' },
  { who: '店员', voice: 'm', face: 'clerk-m-calm' }, { who: '店员', voice: 'f', face: 'clerk-f-calm' }, { who: '乘客 新闻播音员', voice: 'm', face: 'client-m-calm' }, { who: '车主 新闻播音员', voice: 'f', face: 'client-f-calm' },
];
export const NEARBY: Record<Voice | 'none', string> = { m: 'neighbor-m client-m-calm', f: 'neighbor-f client-f-calm', none: 'client-m-calm' };
/** 出事的时候旁边能站的人：神情平静 */
export const CALM = new Set('you police-m police-f station-m-calm driver-calm child guard-m caretaker-f counter-m-calm counter-f-calm clerk-m-calm clerk-f-calm client-m-calm client-f-calm neighbor-m neighbor-f'.split(' '));

/** 录音跟说的那个人对不上：写的是老爷爷、女前辈，声音是反过来的。重配以前用动物，动物不分男女 */
export const ODD = new Set('1.1-44 2.2-14 2.7-04 3.1-04 3.1-10 3.1-11 3.1-19 3.1-33 3.3-10 3.4-13 3.4-20 3.5-06 3.5-17 3.7-09 3.9-04 3.9-05 4.1-04 4.1-12 7.2-02 7.4-02 7.4-06 7.4-13 7.5-03 7.6-04 7.7-03 7.7-09 7.9-01 7.9-02'.split(' '));
export const BEASTS: Rule[] = [{ who: '老板娘', face: 'calico' }, { who: '店员 店长 面试官 上司 课长', face: 'bear' }, { who: '*', face: 'otter tanuki bear cat' }];

/**
 * 不是人在说话，或者电话那头看不见是谁：用物件（site/art/i-*.webp）。从上往下，第一条对得上的算数。打给认识的人（课长、朋友），还是用脸。
 * 没有画的对话，最上面摆着那件事的小图（things.ts），这里别跟它同一张（world.test.ts 会查）。
 * 火灾报警器（走廊里喊「火事です」的那只）跟广播用同一张 i-speaker：正式图画的是天花板上一只圆喇叭，往下出声。不用 i-warning：那张的正式图是路上立的三角警示牌，是交通事故的。
 */
export interface Stand { who: string; at?: string; pic: string }
export const THINGS: Stand[] = [
  { who: '119接线员 对方 田中 铃木 咨询员', at: '8.1 10.5', pic: 'i-phone' }, { who: '119接线员 接线员 咨询员 管理中心 燃气公司 保险公司 开锁师傅 打电话的人', pic: 'i-phone-call' }, { who: '对方', at: '10', pic: 'i-phone-call' }, { who: '自动语音', pic: 'i-phone' },
  { who: '收银机 ATM语音 机器语音', pic: 'i-ic' }, { who: '叫号', pic: 'i-tickets' }, { who: '店内广播', pic: 'i-store' }, { who: '车内广播', at: '8.5', pic: 'i-train' }, { who: '车站广播', at: '4.6-10 8.5', pic: 'i-train' }, { who: '车内广播（英语）', pic: 'i-train' }, { who: '电视', pic: 'i-tower' }, { who: '火灾报警器 防灾广播 馆内广播 广播', pic: 'i-speaker' },
];
/** 复习里换过说法的句子，没写是谁说的：用这件事里最常站在对面的那位。跑 SHOW=1 npx vitest run src/world 会打出来 */
export const USUAL: Record<string, string> = {
  '0.1': 'station-m', '0.2': 'clerk-f', '0.4': 'reception-f', '0.8': 'i-tickets', '0.9': 'i-ic',
  '1.1': 'ting', '1.2': 'ting', '1.3': 'i-ic', '1.4': 'clerk-m', '1.5': 'stylist-m', '1.6': 'pharmacist-m', '1.7': 'clerk-m', '1.8': 'ting', '1.9': 'i-store',
  '2.1': 'calico', '2.2': 'calico', '2.3': 'qiang', '2.4': 'bear', '2.5': 'qiang', '2.6': 'qiang', '2.7': 'qiang', '2.8': 'calico',
  '3.1': 'otter', '3.2': 'colleague', '3.3': 'staff-m', '3.4': 'friend', '3.5': 'otter', '3.6': 'friend', '3.7': 'colleague', '3.8': 'friend', '3.9': 'otter',
  '4.1': 'colleague', '4.2': 'station-m', '4.3': 'driver', '4.4': 'station', '4.5': 'station', '4.6': 'station', '4.7': 'station-m', '4.8': 'reception-f', '4.9': 'station-m',
  '5.1': 'reception-f', '5.2': 'reception-f', '5.3': 'doctor', '5.4': 'doctor', '5.5': 'reception-f', '5.6': 'pharmacist-f', '5.7': 'nurse',
  '6.1': 'puppy', '6.2': 'i-phone-call', '6.3': 'sparrow', '6.4': 'guard-m', '6.5': 'tanuki', '6.6': 'i-phone-call', '6.7': 'caretaker', '6.8': 'neighbor-m', '6.9': 'grocer', '6.10': 'i-phone-call',
  '7.1': 'colleague', '7.2': 'chief-m', '7.3': 'chief-m', '7.4': 'chief-m', '7.5': 'colleague', '7.6': 'chief-m', '7.7': 'bear', '7.8': 'bear', '7.9': 'chief-m',
  '8.1': 'i-phone', '8.2': 'police-m', '8.3': 'neighbor-f', '8.4': 'police-f', '8.5': 'i-speaker', '8.6': 'police-m', '8.7': 'driver-calm', '8.8': 'i-phone-call',
  '9.1': 'friend', '9.2': 'colleague', '9.3': 'colleague', '9.4': 'colleague',
  '10.1': 'reception-f', '10.2': 'clerk-f', '10.3': 'clerk-m', '10.4': 'clerk-m', '10.5': 'i-phone',
  '11.1': 'counter-f', '11.2': 'counter-f', '11.3': 'counter-m', '11.4': 'counter-m', '11.5': 'counter-f', '11.6': 'client-f', '11.7': 'clerk-m', '11.8': 'client-m', '11.9': 'counter-m',
  '12.1': 'clerk-f', '12.2': 'staff-f', '12.3': 'staff-m', '12.4': 'counter-f',
  '13.1': 'reception-f', '13.2': 'client-m', '13.3': 'client-f', '13.4': 'chief-m', '13.5': 'client-f', '13.6': 'chief-m', '13.7': 'chief-m',
  '14.1': 'reception-f', '14.2': 'reception-f', '14.3': 'client-m', '14.4': 'reception-f', '14.5': 'client-f',
  '15.1': 'stylist-f', '15.2': 'clerk-m', '15.3': 'counter-f',
};
/** 你：平常是花花，出了事是街上走着的一个人 */
export const ME = 'huahua', ME_GRAVE = 'you';
/** 数据里「店员 A」中间有空格，表里不写 */
export const bare = (speaker: string) => speaker.replace(/\s/g, '');

/**
 * 一句一句新写的长对话（编号 x.L51 起，稿在 tools/long-new.json）里谁用哪张。改它们的头像只改这里；场景图在 art.ts 的 LONG_ART。
 * 为什么单写一张表，不按那件事（units）去套上面的规则：它们不是短对话接起来的，规则要的「哪一段」和男女声（voices.json 照短对话的录音估）这里都没有；同一件事里的店又不是同一种（1.5 有服装店也有家电店，15.2 有洗衣店也有眼镜店），套出来还得一段段看。不如一段一行，看着图定。
 * 写法：说话的人（中文名，不带空格）→「声音 图」，f、m 是女声男声，图是脸的名字，i- 开头的是物件。主要跟你说话的那位写在最前面。
 * 挑脸照上面的老规矩：课长是灰头发那位，自己的、客户的都是；公司的同事、男的朋友，几段里是同一个人，就是同一张脸；男医生是戴眼镜的兔子。跟老规矩不一样的几处写在旁边。
 * 声音跟着录音走（tools/speak-cast.json）：那边换了男女声，这里要跟着换，world.test.ts 会报。
 */
export const WRITTEN: Record<string, Record<string, string>> = {
  '1.L51': { 店员: 'm clerk-m' }, '1.L52': { 店员: 'f clerk-f' }, '1.L53': { 店员: 'f clerk-f' },
  '2.L51': { 店员: 'f calico', 朋友: 'm otter' }, '2.L52': { 店主: 'm cat', 邻座的人: 'm neighbor-m' }, // 小饭馆的店主自己掌勺：戴厨师帽的猫
  '3.L51': { 朋友: 'm otter' }, '3.L52': { 前辈: 'm colleague' }, '3.L53': { 朋友: 'm otter', 铃木: 'm neighbor-m' }, // 铃木是一起玩的朋友，不穿上班的外套
  '4.L51': { 站务员: 'm station-m' }, '4.L52': { 酒店前台: 'f reception-f', 司机: 'm driver' }, '4.L53': { 站务员: 'm station-m' },
  '5.L51': { 牙医: 'm doctor', 牙科前台: 'f nurse' }, '5.L52': { 医生: 'm doctor', 护士: 'f nurse' }, '5.L53': { 医生: 'm doctor' },
  '6.L51': { 上门师傅: 'm tanuki' }, '6.L52': { 接线员: 'f i-phone-call' }, '6.L53': { 管理员: 'm caretaker' },
  '7.L51': { 课长: 'm chief-m', 总务: 'f staff-f' }, '7.L52': { 同事: 'f friend' }, '7.L53': { 前辈: 'f clerk-f', 同事: 'm clerk-m', 店长: 'm bear' }, // 在店里打工，一起上班的穿围裙，不穿西装
  // 出事的，只用 CALM 里的。老奶奶不用 grandma（眯着眼笑），用灰头发、包头巾、不笑开的那位
  '8.L51': { '119接线员': 'm i-phone', 老奶奶: 'f caretaker-f' }, '8.L52': { 工作人员: 'm counter-m-calm', 邻居: 'f neighbor-f' },
  '9.L51': { 前辈: 'f staff-f', 课长: 'm chief-m' }, '9.L52': { 课长: 'm chief-m', 同事: 'f friend' },
  '10.L51': { 酒店前台: 'f reception-f' }, '10.L52': { 接线员: 'f i-phone-call' }, '10.L53': { 前台: 'f reception-f' },
  '11.L51': { 工作人员: 'f counter-f' }, '11.L52': { 工作人员: 'm counter-m' }, '11.L53': { 工作人员: 'f counter-f' },
  '12.L51': { 负责人: 'm staff-m' }, '12.L52': { 管理公司: 'm counter-m' }, '12.L53': { 房产中介: 'f staff-f' }, // 谈房租的坐在办公室里，跟退租时那位 counter-f 一套衣服；戴制帽的 guard-m 是管报修、管噪音的
  '13.L51': { 课长: 'm chief-m', 佐藤: 'f client-f' }, '13.L52': { 课长: 'm chief-m', 田中: 'f staff-f' },
  '14.L51': { 中村: 'f client-f' }, '14.L52': { 森: 'm counter-m', 前台: 'f reception-f' },
  '15.L51': { 理发师: 'f stylist-f' }, '15.L52': { 店员: 'f pharmacist-f' }, '15.L53': { 店员: 'm clerk-m' }, // 眼镜店，在给你测视力：戴眼镜、穿白大褂的那位
};
