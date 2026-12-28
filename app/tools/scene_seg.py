"""场合放在大卡片里、居中分行，断行不能把词拆开（酸 / 奶饮料）。浏览器自带的分词常切错，所以提前切好。
用法：pip install jieba；python3 tools/scene_seg.py   → 写 tools/scene-seg.json：{段落编号: "早上，|你买|一瓶|酸奶饮料|和|一根|香蕉，"}
「|」是可以换行的地方。改了场合以后要重跑，再跑 npm run data。
"""
import glob, json, os, re, logging
import jieba
jieba.setLogLevel(logging.ERROR)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for w in '酸奶饮料 网购 问诊表 山手线 鼻炎药 既往歴 日语教室 用药手册 剪头发 一百 房产中介 管理公司 搬家公司 预约单 挂号单 处方药 药剂师 牙医 收据 发票 退税 登录密码 电车站 公交车 出租车 地铁站 车内广播 站台上 店里 家里 手机店 眼镜店 干洗店 咖啡杯 冰咖啡 热咖啡 生啤 乌龙茶 炸鸡块 汉堡排 拉面店 便当 饭团 会客室 会议室 前台 邻居 房东 中介 定食屋 点菜单 收银台 付款机 购物袋 积分卡 在留卡 站台门 快递员 站务员 配送员 营业员 店员 服务员 工作人员 审查员 警察 收银员 引导员 男组长 女组长 课长 部长 不动产 居酒屋 便利店 意面小馆 午市套餐 个人编号卡 区役所 市役所 入管 药妆店 牙科 整骨院 健身房 打工 面试官 月票 对号座 自由席 末班车 首班车 换乘 早高峰 晚高峰 二手 一个人 一瓶 一盒 一份 一杯 一位 一件 一条 一张 两个 两位 两瓶 三个 第一次 第二天 住民票 燃气费 燃气费单 水费单 电费单 联络单 不在联络单 受理中心 结算单 通知单 房源表 材料单 入馆证 对接人 叫号机 补票机 保温柜 百元店 家电店 量贩店 和食店 定食店 荞麦面店 汉堡店 烤鸡店 按摩店 厨具店 家居用品店 回转寿司店 二手店 花店 面包店 书店 水道局 入管局 邮局 中央线 东西线 课税证明 信息系统部 口香糖 检票口 电梯口 账单 等位单 申请表 申请单 登记表 报名表 点餐机 售票机 复印机 贩卖机 自动贩卖机 取号机 洗碗机 吹风机 安检口 出口 入口 候诊室 诊疗室 更衣室 休息室 急诊科 皮肤科 耳鼻科 内科 外科 骨科 眼科 儿科 京王线 井之头线 千代田线 银座线 小田急线 京急线 京叶线 半藏门线 丸之内线 副都心线 日比谷线 埼京线 总武线 东海道线 南北线 三田线 新宿线 浅草线 有乐町线 快递柜 炸物店 烤串店 牛丼店 蔬菜店 检票机 茶水间 纸箱 排班表 分类表 比较表 失物招领处 自来水局 管理员室 X光室 停放处 就诊卡 新干线票 东京站 新宿站 上野站 品川站 涩谷站 池袋站 换乘站 车站前 车站前面 车站里 下周一 下周二 下周三 下周四 下周五 下周六 下周日 日本酒 新买的 三个人 四个人 五个人 六个人 十个人 八个人 右下边 右上边 荻洼站 正要 一整天 上周一 上周二 上周三 上周四 上周五 上周六 上周日 好几天 好几周 好几次 好几个 下个月底 下个月初 上个月底 自家烘焙 搬进来 停下来 蹲下来 收银台前 取餐台前 运动用品店 体育馆 都不在家 区立体育馆 整个开场 货架上 拿铁 热拿铁 冰拿铁 煎饺 味噌汤 鸡蛋卷 饮料名 料理课 体验课 学习会 交换会 夏日祭 商店街 聊天框 充电宝 器械区 花粉季 流感季 入浴剂 头疼药 头痛药 代田桥 表参道 中野区 开锁店 快剪店 咖喱店 汉堡排店 锅具店 中华店 咖啡店 修理柜台 售票柜台 取餐台 吧台 纸车票 纸质车票 自由座 听清 店长 店员 晚点证明 港化学 小馆子 保险证 正式员工 展位 芝士汉堡 照烧汉堡 鳕鱼汉堡 汉堡套餐 混合咖啡 滴滤咖啡 冰拿铁 热拿铁 热可可 冰红茶 姜汁汽水 奶油培根意面 番茄酱意面 意面午餐 天妇罗 高汤鸡蛋卷 烤串拼盘 炸鸡套餐 每日套餐 对号座 自由座 眼药水 止咳药 退烧药 头疼药 保修卡 保修单 礼品小票 小碟子 烤饭团 营业所 受理中心 查询号 个人编号卡 半程马拉松 在留期限 验血 燃气表 燃气灶 后视镜 流感季 住民税 コーポさくら さくら 课税证明 财务 中川 渡边 丸山物流 青叶商事 日向食品 双肩包 航站楼 三丁目 四丁目 五丁目 路口 毛巾 辣椒油 樱町 绿町 大手町 永田町 青叶町 若叶町 下下周一 下下周二 下下周三 下下周四 下下周五 运单号 这个月 两个月 三个月 半个月 几个月 个月 一月中旬 项目名 总务部 营业部 制造部 说明完 出入证 门卫 插线板 老咖啡馆 丸屋 樱花公寓 樱花食堂 税务证明 初期费用 每周二 才去 要到下个月'.split():
    jieba.add_word(w, 100000)
TAIL = set('的了着过吗呢吧啊们上下里中内外前后边时地得儿到完好出来去起进回住们')   # 不放行首
HEAD = set('在从把被跟和给对向往到一不没很这那几第每两再又也都还就才最更会要想能可只先别让请是有用')  # 不放行尾
PUNCT = '，。、；：！？）」』…'
def seg(s, tidy=False):   # tidy：标点后面一定能换行。新写的长对话用；老的场合开了会动 123 条，先不动
    out = []
    for w in jieba.cut(s, HMM=False):
        if out and (w[0] in PUNCT or (len(w) == 1 and w in TAIL and not (tidy and out[-1][-1] in PUNCT)) or (len(out[-1]) == 1 and out[-1] in HEAD) or out[-1][-1] in '「『（'
                    or (re.fullmatch(r'[0-9A-Za-z \u2011-]', w[0]) and re.search(r'[0-9A-Za-z \u2011-]$', out[-1])) or w == ' ' or (re.match(r'[ぁ-んァ-ヶー]', w) and re.search(r'[ぁ-んァ-ヶー]$', out[-1])) or out[-1].endswith(' ')
                    or (re.search(r'[0-9一二三四五六七八九十半几两]$', out[-1]) and len(w) <= 2 and out[-1][-1] not in PUNCT)):
            out[-1] += w
        else: out.append(w)
    # 单独一个字的，跟后面的粘在一起
    r = []
    for w in out:
        if r and len(r[-1]) == 1 and r[-1] not in PUNCT: r[-1] += w
        else: r.append(w)
    # 句尾只剩一个字的，跟前面短的连着：「窗口|问。」→「窗口问。」
    k = 1
    while k < len(r):
        if re.fullmatch(r'[^，。、；：！？][，。、；：！？]', r[k]) and r[k - 1][-1] not in PUNCT and len(r[k - 1]) <= 4: r[k - 1:k + 1] = [r[k - 1] + r[k]]
        else: k += 1
    # 太长的粘连（超过 9 个字）没必要，照原样；整句还原检查
    assert ''.join(r) == s, s
    return '|'.join(r)
if __name__ == '__main__':
    res = {}
    FIX = json.load(open(ROOT + '/tools/scene-fix.json'))   # 改过的场合先盖上：不用等 npm run data 写进内容
    for f in glob.glob(ROOT + '/site/content/[0-9]*.json'):
        for c in json.load(open(f))['clips']: res[c['id']] = seg(FIX.get(c['id'], c['scene']))
    if os.path.exists(ROOT + '/tools/long.json'):
        for x in json.load(open(ROOT + '/tools/long.json')): res[x['id']] = seg(x['scene'])
    if os.path.exists(ROOT + '/tools/long-new.json'):   # 新写的长对话放最后：下面这些词只给它们加
        for w in '上个月 下个月 去不了 虾蟹 点半 下班后 来邮件 上的数 实际的货 右膝 想合送 两个人 搬家公司 客户公司 网络公司 温泉旅馆 避难指示 税务课 这个月底 送到 听中介'.split(): jieba.add_word(w, 100000)
        for x in json.load(open(ROOT + '/tools/long-new.json')): res[x['id']] = seg(x['scene'], True)
    json.dump(dict(sorted(res.items())), open(ROOT + '/tools/scene-seg.json', 'w'), ensure_ascii=False, indent=0)
    import random; random.seed(3)
    print(len(res), '段'); [print(res[k]) for k in random.sample(sorted(res), 30)]
    long = [(len(p), p) for v in res.values() for p in v.split('|')]; print(sorted(long, reverse=True)[:12])
