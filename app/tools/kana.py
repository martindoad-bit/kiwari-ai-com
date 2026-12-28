"""给日文台词标假名。

    from kana import kana
    kana('夜のしちじに二人で来られます。')  →  よるのしちじにふたりでこられます。

输入用 tts 字段（数字已经写成汉字）。规则分三层，前面的优先：
  1. RULES   按原文里的词定读法（多音字、熟字训、人名地名）
  2. 数字＋量词  NUM / COUNTERS，自己算，不靠分词器
  3. 其余交给 pyopenjtalk 分词，只取汉字部分的读音；原文是假名的照抄（所以 は、へ、を、长音都不会变）
用法：
  python3 tools/kana.py                 生成 tools/kana.json（手改过的几句会被冲掉，跑完先看 git diff）
  python3 tools/kana.py --long          只把 long-new.json 里新的句子加进来，老的一句不动。读音用写稿的人给的，脚本切的只拿来对，对不上的列出来
  python3 tools/kana.py 句子            看一句的读法
  python3 tools/test_kana.py            跑测试
"""
import glob, json, os, re, sys
import pyopenjtalk

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KAN = '一-龥々〆ヶ'
JA = re.compile(r'[ぁ-んァ-ヶー一-龥々〆]+')
hira = lambda s: ''.join(chr(ord(c) - 0x60) if 'ァ' <= c <= 'ヶ' else c for c in s)
has_kanji = lambda s: re.search('[一-龥々〆ヶ]', s) is not None

# ───────────────────────── 阿拉伯数字、英文 → 能读的写法（tts 字段已经转好，直接喂 ja 时才用到）
KNUM = '〇一二三四五六七八九'
def kanji(n):
    n = int(n)
    if n == 0: return 'ゼロ'
    out = ''
    for v, m in ((10**8, '億'), (10**4, '万')):
        if n >= v: out += kanji(n // v) + m; n %= v
    for v, m in ((1000, '千'), (100, '百'), (10, '十')):
        if n >= v:
            q = n // v; out += ('' if q == 1 else KNUM[q]) + m; n %= v
    return out + (KNUM[n] if n else '')
DIG = dict(zip('0123456789', ['ゼロ', 'イチ', 'ニ', 'サン', 'ヨン', 'ゴー', 'ロク', 'ナナ', 'ハチ', 'キュー']))
WORDS = {'LINE': 'ライン', 'Wi-Fi': 'ワイファイ', 'WiFi': 'ワイファイ', 'PayPay': 'ペイペイ', 'Suica': 'スイカ', 'PASMO': 'パスモ', 'SIM': 'シム', 'eSIM': 'イーシム',
         'GB': 'ギガ', 'TV': 'テレビ', 'OK': 'オーケー', 'Zoom': 'ズーム', 'VISA': 'ビザ', 'Visa': 'ビザ', 'PIN': 'ピン', '1LDK': 'ワンエルディーケー', '2LDK': 'ニーエルディーケー',
         '1DK': 'ワンディーケー', '2DK': 'ニーディーケー', '1K': 'ワンケー', '1R': 'ワンルーム', 'iD': 'アイディー', '%': 'パーセント', '％': 'パーセント', '#': 'シャープ'}
LET = dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ', ['エー', 'ビー', 'シー', 'ディー', 'イー', 'エフ', 'ジー', 'エイチ', 'アイ', 'ジェー', 'ケー', 'エル', 'エム', 'エヌ', 'オー', 'ピー', 'キュー', 'アール', 'エス', 'ティー', 'ユー', 'ブイ', 'ダブリュー', 'エックス', 'ワイ', 'ゼット']))
def spell(s):
    if not re.search(r'[0-9A-Za-z%％#]', s): return s
    s = re.sub(r'\d{2,4}-\d{2,4}-\d{3,4}', lambda m: '、'.join(''.join(DIG[c] for c in p) for p in m[0].split('-')), s)
    s = re.sub(r'#(\d+)', lambda m: 'シャープ' + ''.join(DIG[c] for c in m[1]), s)
    s = re.sub(r'(\d+)-(\d+)(?:-(\d+))?', lambda m: 'の'.join(kanji(x) for x in m.groups() if x), s)
    s = re.sub(r'(?<!\d)0時', 'れいじ', s); s = re.sub(r'(?<![\d,.])0\d{2,}', lambda m: ''.join(DIG[c] for c in m[0]), s)
    s = re.sub(r'(\d+)度(\d)分', lambda m: kanji(m[1]) + '度' + kanji(m[2]) + 'ぶ', s)
    s = re.sub(r'(\d+)\.(\d+)', lambda m: kanji(m[1]) + '点' + ''.join(DIG[c] for c in m[2]), s)
    s = re.sub(r'(\d{1,2}):(\d{2})', lambda m: kanji(m[1]) + '時' + (kanji(m[2]) + '分' if int(m[2]) else ''), s)
    for k in sorted(WORDS, key=len, reverse=True): s = s.replace(k, WORDS[k])
    s = re.sub(r'\d[\d,]*', lambda m: kanji(m[0].replace(',', '')), s)
    if re.search(r'[A-Za-z]+ [A-Za-z]+', s): return s          # 整句英文照抄
    return re.sub(r'(?<![A-Za-z])[A-Z]+(?![a-z])', lambda m: ''.join(LET[c] for c in m[0]), s)

# ───────────────────────── 数字
ONES = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう']
HUND = ['', 'ひゃく', 'にひゃく', 'さんびゃく', 'よんひゃく', 'ごひゃく', 'ろっぴゃく', 'ななひゃく', 'はっぴゃく', 'きゅうひゃく']
THOU = ['', 'せん', 'にせん', 'さんぜん', 'よんせん', 'ごせん', 'ろくせん', 'ななせん', 'はっせん', 'きゅうせん']
def parse(s):
    """汉字数字 → 整数；〇一二三 这种逐位写的也认。"""
    if len(s) > 1 and not re.search('[十百千万億]', s): return int(''.join(str(KNUM.index(c)) for c in s))
    tot = sec = d = 0
    for c in s:
        if c in KNUM: d = KNUM.index(c)
        elif c in '十百千': sec += (d or 1) * {'十': 10, '百': 100, '千': 1000}[c]; d = 0
        else: tot += (sec + d or 1) * {'万': 10**4, '億': 10**8}[c]; sec = d = 0
    return tot + sec + d
def below(n):
    """1–9999 拆成 [千, 百, 十, 个]，返回各段读音（空段去掉）"""
    a, b, c, d = n // 1000, n // 100 % 10, n // 10 % 10, n % 10
    return [x for x in (THOU[a], HUND[b], ('' if c == 1 else ONES[c]) + 'じゅう' if c else '', ONES[d]) if x]
def number(n):
    if n == 0: return ['ゼロ']
    out = []
    for v, m in ((10**8, 'おく'), (10**4, 'まん')):
        if n >= v:
            p = below(n // v)
            if p[-1] == 'せん' and len(p) == 1: p = ['いっせん']
            out += [''.join(p) + m]; n %= v
    return out + (below(n) if n else [])

# 量词：(接在后面的读音, 类型, 个别数字的特别读法)
# 类型 k: いっか ろっか はっか じゅっか ひゃっか；s: いっさい はっさい じゅっさい；t: 同 s；h: いっぽん さんぼん ろっぽん はっぽん じゅっぽん ひゃっぽん
#      f: 同 h，但 3 读 ぷ（さんぷん さんぱく）；p: いっぱつ 类外来语（ぺーじ、ぽいんと）只有 10 变 じゅっ；'': 不变音
C = {}
def add(names, read, kind='', **sp):
    for n in names.split('|'): C[n] = (read, kind, {int(k[1:]): v for k, v in sp.items()})
add('時', 'じ', n0='れいじ', n4='よじ', n7='しちじ', n9='くじ')
add('時間', 'じかん', n4='よじかん', n7='ななじかん', n9='くじかん')
add('時半', 'じはん', n4='よじはん', n7='しちじはん', n9='くじはん')
add('分', 'ふん', 'f'); add('分間', 'ふんかん', 'f')
add('人', 'にん', n1='ひとり', n2='ふたり', n4='よにん', n7='しちにん')
add('人分', 'にんぶん', n1='ひとりぶん', n2='ふたりぶん', n4='よにんぶん', n7='しちにんぶん')
add('人前', 'にんまえ', n4='よにんまえ', n7='しちにんまえ')
add('名', 'めい'); add('月', 'がつ', n4='しがつ', n7='しちがつ', n9='くがつ'); add('年', 'ねん', n4='よねん'); add('年間', 'ねんかん', n4='よねんかん')
add('円', 'えん', n4='よえん')
add('本', 'ほん', 'h'); add('杯', 'はい', 'h'); add('匹', 'ひき', 'h'); add('泊', 'はく', 'f'); add('票', 'ひょう', 'h'); add('発', 'はつ', 'f')
add('個', 'こ', 'k'); add('回', 'かい', 'k'); add('階', 'かい', 'k', n3='さんがい'); add('か月|ヶ月|ヵ月|カ月', 'かげつ', 'k'); add('か所|ヶ所|箇所', 'かしょ', 'k')
add('件', 'けん', 'k'); add('軒', 'けん', 'k', n3='さんげん'); add('課', 'か', 'k'); add('級', 'きゅう', 'k'); add('曲', 'きょく', 'k')
add('歳|才', 'さい', 's', n20='はたち'); add('週間', 'しゅうかん', 's'); add('冊', 'さつ', 's'); add('席', 'せき', 's'); add('足', 'そく', 's', n3='さんぞく'); add('種類', 'しゅるい', 's'); add('社', 'しゃ', 's')
add('点', 'てん', 't'); add('通', 'つう', 't'); add('滴', 'てき', 't'); add('丁目', 'ちょうめ', 't'); add('着', 'ちゃく', 't'); add('店舗', 'てんぽ', 't'); add('頭', 'とう', 't'); add('丁', 'ちょう', 't')
add('枚', 'まい'); add('番', 'ばん'); add('度', 'ど'); add('割', 'わり'); add('号', 'ごう'); add('号室', 'ごうしつ'); add('号車', 'ごうしゃ'); add('台', 'だい'); add('倍', 'ばい'); add('秒', 'びょう'); add('番線', 'ばんせん')
add('膳', 'ぜん'); add('錠', 'じょう'); add('畳', 'じょう', n4='よじょう'); add('話', 'わ'); add('列', 'れつ'); add('両', 'りょう'); add('段', 'だん'); add('部', 'ぶ'); add('文字', 'もじ', n1='ひともじ', n2='ふたもじ')
add('桁', 'けた', n1='ひとけた', n2='ふたけた')
add('つ', '', n1='ひとつ', n2='ふたつ', n3='みっつ', n4='よっつ', n5='いつつ', n6='むっつ', n7='ななつ', n8='やっつ', n9='ここのつ')
add('口', 'くち', n1='ひとくち', n2='ふたくち'); add('皿', 'さら', n1='ひとさら', n2='ふたさら'); add('箱', 'はこ', 'h', n1='ひとはこ', n2='ふたはこ', n3='さんぱこ'); add('袋', 'ふくろ', n1='ひとふくろ', n2='ふたふくろ')
add('組', 'くみ', n1='ひとくみ', n2='ふたくみ'); add('言', 'こと', n1='ひとこと', n2='ふたこと'); add('部屋', 'へや', n1='ひとへや', n2='ふたへや'); add('晩', 'ばん', n1='ひとばん', n2='ふたばん'); add('声', 'こえ', n1='ひとこえ')
add('駅', 'えき', n1='ひとえき', n2='ふたえき'); add('通り', 'とおり', n1='ひととおり', n2='ふたとおり')
add('キロ', 'きろ', 'k', n8='はちきろ'); add('センチ', 'せんち', 'p'); add('ページ', 'ぺーじ', 'p'); add('パーセント', 'ぱーせんと', 'p'); add('ポイント', 'ぽいんと', 'p'); add('パターン', 'ぱたーん', 'p')
add('パック', 'ぱっく', n1='ひとぱっく', n2='ふたぱっく'); add('グラム', 'ぐらむ'); add('ギガ', 'ぎが'); add('サイズ', 'さいず'); add('ミリ', 'みり')
DAY = {1: 'いちにち', 2: 'ふつか', 3: 'みっか', 4: 'よっか', 5: 'いつか', 6: 'むいか', 7: 'なのか', 8: 'ようか', 9: 'ここのか', 10: 'とおか', 14: 'じゅうよっか', 20: 'はつか', 24: 'にじゅうよっか'}
SOKU = {'いち': 'いっ', 'ろく': 'ろっ', 'はち': 'はっ', 'じゅう': 'じゅっ', 'ひゃく': 'ひゃっ'}
HA = {'は': 'ぱ', 'ひ': 'ぴ', 'ふ': 'ぷ', 'へ': 'ぺ', 'ほ': 'ぽ'}
BA = {'は': 'ば', 'ひ': 'び', 'ふ': 'ぶ', 'へ': 'べ', 'ほ': 'ぼ'}
CNT = '|'.join(sorted(C, key=len, reverse=True))
NUM = re.compile(rf'([〇一二三四五六七八九十百千万億]+)(月(?![曜額会])|日間|日(?!曜)|(?!月)(?:{CNT}))?')
def count(n, c):
    if c is None: return hira(''.join(number(n)))
    if c in ('日', '日間'):                       # 17日 じゅうしちにち、19日 じゅうくにち
        r = DAY.get(n) or ''.join(number(n)[:-1]) + {7: 'しち', 9: 'く'}.get(n % 10, number(n)[-1]) + 'にち'
        return r + ('かん' if c == '日間' else '')
    read, kind, sp = C[c]
    if n in sp: return sp[n]
    p = number(n) if n else ['ゼロ']
    # 14人 じゅうよにん、19時 じゅうくじ：个位照特别读法，但 1、2 不照（11人 じゅういちにん）
    d = n % 10
    if n > 10 and d in sp and d not in (0, 1, 2) and c not in ('つ', '階', '軒', '足', '箱'): return hira(''.join(p[:-1])) + sp[d]
    if n > 10 and d == 3 and d in sp: return hira(''.join(p[:-1])) + sp[3]
    last = p[-1]; unit = next((k for k in ('じゅう', 'びゃく', 'ぴゃく', 'ひゃく', 'せん', 'ぜん', 'まん') if last.endswith(k)), last)
    base = {'びゃく': 'ひゃく', 'ぴゃく': 'ひゃく'}.get(unit, unit)
    soku = {'k': ('いち', 'ろく', 'はち', 'じゅう', 'ひゃく'), 'h': ('いち', 'ろく', 'はち', 'じゅう', 'ひゃく'), 'f': ('いち', 'ろく', 'はち', 'じゅう', 'ひゃく'),
            's': ('いち', 'はち', 'じゅう'), 't': ('いち', 'はち', 'じゅう'), 'p': ('じゅう',)}.get(kind, ())
    if base in soku:
        last = last[:-1] + 'っ'
        if kind in 'hf' and read[0] in HA: read = HA[read[0]] + read[1:]
    elif kind == 'h' and unit in ('さん', 'せん', 'ぜん', 'まん') and read[0] in BA: read = BA[read[0]] + read[1:]
    elif kind == 'f' and unit in ('さん', 'よん', 'せん', 'ぜん', 'まん') and not (unit == 'よん' and c in ('泊', '発')): read = HA[read[0]] + read[1:]
    return hira(''.join(p[:-1]) + last) + read
def many(c):
    """何＋量词、数＋量词"""
    read, kind, sp = C[c]
    if c in ('口', '箱', '皿', '袋', '組', '通り', '言', '部屋'): return read
    if kind == 'h': return BA.get(read[0], read[0]) + read[1:]
    if kind == 'f': return HA.get(read[0], read[0]) + read[1:]
    if c == '軒': return 'げん'
    if c == '足': return 'ぞく'
    return read

# ───────────────────────── 词：正则 → 读音（字符串，或接收 match 的函数）。写在前面的优先
RULES = []
def rule(pat, read): RULES.append((re.compile(pat), read))
def words(s):
    for p in s.split():
        w, r = p.split('='); rule(w, r)

# 整段就是一个字
for w, r in {'明': 'めい', '小': 'しょう', '中': 'ちゅう', '大': 'だい', '空': 'から', '角': 'かど', '数': 'かず'}.items(): rule(f'^{w}$', r)

# 数字开头、但不是「数＋量词」的词
words('''一緒=いっしょ 一覧=いちらん 一括=いっかつ 一応=いちおう 一般=いっぱん 一部だけ=いちぶだけ 一瞬=いっしゅん 一切=いっさい 一旦=いったん 一段と=いちだんと 一気に=いっきに
一段落=いちだんらく 一方=いっぽう 一類=いちるい 一丁=いっちょう 二重=にじゅう 二次会=にじかい 三日坊主=みっかぼうず 三国志=さんごくし 七味=しちみ 五差路=ごさろ 環七=かんなな
千円札=せんえんさつ 円玉=えんだま 千葉=ちば 千代田=ちよだ 北千住=きたせんじゅ 千住=せんじゅ 三鷹=みたか 三田線=みたせん 四川=しせん 四国=しこく 八王子=はちおうじ
いちにち中=いちにちじゅう 一日中=いちにちじゅう 十分に=じゅうぶんに''')
rule('数(?=[十百千万])', 'すう'); rule('数日', 'すうじつ')
words('人数=にんずう 枚数=まいすう 個数=こすう 回数=かいすう 端数=はすう お手数=おてすう 手数料=てすうりょう')
rule('(?<=[日月年円間人通回個枚食本数額])分(?![けかっ割類])', 'ぶん')

# 何
words('何色=なにいろ 何味=なにあじ 何系=なにけい 何語=なにご 何線=なにせん 何曜日=なんようび 何丁目=なんちょうめ 何番地=なんばんち 何年度=なんねんど 何屋=なにや 何両目=なんりょうめ 何頃=なんごろ')
rule('何口', 'なにぐち')
rule(f'何(?!{CNT}|日)(?=で|だ|の(?!か)|て|と|な)', 'なん')   # 何で、何です、何の、何て、何と
rule(f'何(?!{CNT}|日)', 'なに')

# 来る
rule('来(?=ら?れ|な[いくきかけ]|させ|よう)', 'こ')

# 方：かた（人、方法）／ほう。两种都有的地方按前面的词分
rule('(?<=次の)方|(?<=心当たりの)方|(?<=ない)方|(?<=番の)方|(?<=ばんの)方', 'かた')
words('方面=ほうめん 方向=ほうこう 方法=ほうほう 両方=りょうほう 片方=かたほう 先方=せんぽう 夕方=ゆうがた 地方=ちほう 漢方=かんぽう')

rule('(?<=[のるたいな])方(?=$|[はがにをもとでのっ]|どう|なん|から)', 'かた')   # 本稿里「ほう」都写假名，写汉字的都是 かた

# 行き先的「〜行き」
rule('(?<=三鷹|新宿|千葉|方面|渋谷|中野|東京|高尾|大宮|空港|原町|田原|成田|大阪|横浜)行き(?!ま|た|ません|方)', 'ゆき')

# 地名、人名、姓氏
words('''李=り 王様=おうさま 赤羽=あかばね 明大前=めいだいまえ 荻窪=おぎくぼ 成都=せいと 阿佐ケ谷=あさがや 高田馬場=たかだのばば 日本人=にほんじん 外国人=がいこくじん 村上=むらかみ 日本国=にほんこく 日本語=にほんご''')

# 多音字、熟字训、分词器读错的词
words('''お持ち=おもち 御社名=おんしゃめい 御社=おんしゃ ビル風=びるかぜ これで開く=これであく 番号札=ばんごうふだ 緑の札=みどりのふだ 頼ん=たのん 預け=あずけ 麻婆豆腐=まーぼーどうふ 鶏の=とりの  通じ=つうじ 息止め=いきとめ 上がっ=あがっ お降り=おおり 月日=がっぴ 生年月日=せいねんがっぴ
体中=からだじゅう 家中=いえじゅう 部屋中=へやじゅう 今日中=きょうじゅう 明日中=あしたじゅう 今年中=ことしじゅう 人いな=ひといな 他に=ほかに 他は=ほかは いつ日本来=いつにほんき 上下線=じょうげせん
火が通っ=ひがとおっ 通ってる道=とおってるみち 開かな=あかな 高そう=たかそう 山だから=やまだから 空にし=からにし''')
rule('(?<![一-龥スド])会社', 'かいしゃ')
rule('(?<![大実自国作])家(?![賃族電具庭内事中])', 'いえ')
rule('(?<![一-龥])年に(?=一回)', 'ねんに')
rule('(?<=の)分から', 'ぶんから')
rule('(?<=月)一日|(?<=月の)一日', 'ついたち')
rule('辛(?=[いくか口さそ])', 'から')
rule('(?<![一-龥])山(?=$|[かだでにはがをの])', 'やま')
rule('(?<=時に)開き', 'あき')
rule('(?<=家に)入れない|^入れない(?=んです)', 'はいれない')

# 分词器切错或读错
words('''お召し上がり=おめしあがり お腹=おなか 割引=わりびき いちばん下=いちばんした 下四桁=しもよんけた 下のほう=したのほう 向いて=むいて 気が向い=きがむい 港南口=こうなんぐち 南口=みなみぐち
回鍋肉=ほいこーろー 大盛り=おおもり 中盛り=ちゅうもり 月末締め=げつまつじめ  お水=おみず 言って=いって 首都高=しゅとこう 食器=しょっき 診療所=しんりょうじょ
外出たら=そとでたら 小型犬=こがたけん 熱出し=ねつだし お書き=おかき お作り=おつくり お引き=おひき お済み=おすみ 入り次第=はいりしだい 色々=いろいろ''')
rule('(?<![来先今翌一二三四五六七八九十])月末', 'げつまつ')
rule('下(?=でお?渡し|でお受け)', 'した')
rule('^様(?!子)', 'さま')
rule('(?<![三四六])角(?![度質煮])', 'かど')
rule('(?<![一-龥])紙(?=とエ)', 'かみ')
rule('(?<![一-龥])台(?=から)', 'だい')
rule('(?<!関)係(?!長|員)', 'かかり')
rule('(?<=[のたるう])者', 'もの')
rule('(?<=を)行(?=[いうわえおっ])', 'おこな')
rule('(?<=じゅっぷん)後', 'ご')
rule('(?<=の)分(?![けかっ割類])', 'ぶん')
rule('(?<=度)([一二三四五六七八九])分', lambda m: count(parse(m[1]), None) + 'ぶ')
rule('(?<=よく)降り|降り(?=そう)', 'ふり')

BACK = dict(zip('一二三四五六七八九十', [('いち',), ('に',), ('さん',), ('よん', 'し'), ('ご',), ('ろく',), ('なな', 'しち'), ('はち',), ('きゅう', 'く'), ('じゅう',)]))
def _tokens(s):
    """分词，返回 [(原文, 读音, 词)]。pyopenjtalk 的 string 和原文一字不差时才用；对不上就整段报错。"""
    out, i = [], 0
    for w in pyopenjtalk.run_frontend(s):
        x = w['string']
        if not s.startswith(x, i):                # 「いちにち」会被它改写成「一・にち」
            x = next((k for k in BACK.get(x, ()) if s.startswith(k, i)), None)
            if x is None: raise ValueError(f'分词对不上原文：{s} / {w["string"]}')
        i += len(x); out.append((x, hira(w['read'].replace('’', '')), w))
    if i != len(s): raise ValueError(f'分词漏字：{s}')
    return out

def _chunk(s, trace):
    spans = []; used = [False] * len(s)
    def take(a, b, r, why):
        if a == b or any(used[a:b]): return
        spans.append((a, b, r, why)); used[a:b] = [True] * (b - a)
    for pat, read in RULES:
        for m in pat.finditer(s):
            r = read(m) if callable(read) else m.expand(read)
            if r is not None: take(m.start(), m.end(), r, '词')
    for m in NUM.finditer(s):
        c = m[2]
        take(m.start(), m.end(), count(parse(m[1]), c), '数')
    for m in re.finditer(rf'([何数])({CNT}|日間|日)', s):
        c = m[2]; r = {'日': 'にち', '日間': 'にちかん'}.get(c) or many(c)
        take(m.start(), m.end(), {'何': 'なん', '数': 'すう'}[m[1]] + r, '数')
    out = []; spans.sort()
    def plain(a, b):
        """[a,b) 里没有规则管：用整段分词的结果；词跨了边界就把这一小段单独再分一次。"""
        if a >= b: return
        toks, i = [], 0
        for x, r, w in full:
            if i >= a and i + len(x) <= b: toks.append((x, r, w))
            elif i < b and i + len(x) > a: toks = None; break
            i += len(x)
        if toks is None: toks = _tokens(s[a:b])
        for x, r, w in toks: out.append((x, hira(x) if not has_kanji(x) else r, w))
    full = _tokens(s) if has_kanji(s) else []
    if not has_kanji(s): return hira(s)
    i = 0
    for a, b, r, why in spans:
        plain(i, a); out.append((s[a:b], r, None)); i = b
    plain(i, len(s))
    if trace is not None: trace += out
    return ''.join(r for _, r, _ in out)

WEEK = dict(zip('月火水木金土日', ['げつ', 'か', 'すい', 'もく', 'きん', 'ど', 'にち']))
def kana(text, trace=None):
    """text：tts 字段。标点、空格原样保留。"""
    text = spell(text); out = ''; i = 0
    if re.search(r'[A-Za-z]+ [A-Za-z]+', text): return text
    # 「二、三日」是一个约数，读 にさんにち，中间不停顿
    text = re.sub(rf'([一二三四五六七八])、([二三四五六七八九])(日|{CNT})', lambda m: count(parse(m[1]), None) + (count(parse(m[2]), None) + 'にち' if m[3] == '日' else count(parse(m[2]), m[3])), text)
    text = re.sub('何(?=…+で)', 'なん', text)
    text = re.sub('(?<![一-龥])[月火水木金土日](?=・[月火水木金土日])|(?<=[月火水木金土日]・)[月火水木金土日](?![一-龥])', lambda m: WEEK[m[0]], text)
    text = re.sub('(?:ゼロ|イチ|ニ|サン|ヨン|ゴー|ロク|ナナ|ハチ|キュー){3,}', lambda m: m[0].replace('キュー', 'キュウ'), text)   # 报号码：九 写 きゅう
    for m in JA.finditer(text):
        out += text[i:m.start()] + _chunk(m[0], trace); i = m.end()
        if trace is not None: trace.append(('|', '|', None))
    return out + text[i:]

# ───────────────────────── 生成 tools/kana.json
# 标点以原句为准：tts 为了停顿多加、少写过标点的几句，在这里直接给定
FIXED = {
    '110番から115番の方、4番窓口までお越しください。': 'ひゃくじゅうばんからひゃくじゅうごばんのかた、よんばんまどぐちまでおこしください。',
    '110番から115番の方': 'ひゃくじゅうばんからひゃくじゅうごばんのかた',
    '番号札107番のお客様、2番窓口へどうぞ。': 'ばんごうふだひゃくななばんのおきゃくさま、にばんまどぐちへどうぞ。',
    '……番号札117番のお客様、4番窓口へどうぞ。': '……ばんごうふだひゃくじゅうななばんのおきゃくさま、よんばんまどぐちへどうぞ。',
    'いえ、最後は4670です。': 'いえ、さいごはよんろくななぜろです。',
    '「王様」の「王」と書いて、ワンと読みます。': '「おうさま」の「おう」とかいて、わんとよみます。',
    'ありがとうございます。お部屋は5階の503です。': 'ありがとうございます。おへやはごかいのごーまるさんです。',
    '燃えるのは月・木ね。': 'もえるのはげつ・もくね。',
    # 稿里少写了一个「お」（14.L51/10）
    '明日のお昼ですね。では、メールでお送りしてもよろしいでしょうか？': 'あしたのおひるですね。では、めーるでおおくりしてもよろしいでしょうか？',
}
def long_lines():
    """新写的长对话：读音是写稿的人给的（跟别处一样写成平假名），配音也照它念"""
    return [(f"{c['id']}/{i}", l['ja'], FIXED.get(l['ja']) or hira(l['kana'])) for c in json.load(open(os.path.join(ROOT, 'tools/long-new.json'), encoding='utf-8')) for i, l in enumerate(c['lines'])]
def add_long():
    p = os.path.join(ROOT, 'tools/kana.json'); out = json.load(open(p, encoding='utf-8'));
    for at, ja, k in long_lines():
        if out.setdefault(ja, k) != k: print('同一句两种读法：', at, ja, '｜', out[ja], '｜', k)
        elif (auto := hira(kana(ja))) != k: print('跟脚本切的不一样：', at, ja, '｜稿', k, '｜脚本', auto)
        if re.search('[一-龥々ァ-ヴ0-9A-Za-z]', k): print('没标干净：', at, k)
    json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); print(len(out), '句')
def phrases(root):
    """所有要标假名的句子：(出处, 词条)。自测的中文选项（zh 和 ja 一样）跳过。"""
    for f in sorted(glob.glob(os.path.join(root, '*.json'))):
        u = json.load(open(f, encoding='utf-8'))
        if not (isinstance(u, dict) and 'asks' in u): continue
        for c in u['clips']:
            for i, l in enumerate(c['lines']): yield f"{c['id']}/{i}", l
        for a in u['asks']:
            for k in ('variants', 'replies'):
                for i, v in enumerate(a[k]): yield f"{a['id']}/{k[0]}{i}", v
        for k in ('say', 'keywords'):
            for i, v in enumerate(u[k]): yield f"{u['id']}/{k}{i}", v
        for t in u['tests']:
            for k, v in [('listen', t['listen']), ('correct', t['correct'])] + [(f'wrong{i}', w) for i, w in enumerate(t['wrong'])]:
                if k == 'listen' or v['ja'] != v['zh']: yield f"{t['id']}/{k}", v
def build():
    out, src = {}, {}
    for i, p in phrases(os.path.join(ROOT, 'site/content')):
        k = FIXED.get(p['ja']) or kana(p.get('tts') or p['ja'])
        if out.setdefault(p['ja'], k) != k: print('同一句两种读法：', p['ja'], '｜', src[p['ja']], out[p['ja']], '｜', i, k)
        src.setdefault(p['ja'], i)
    for i, ja, k in long_lines(): out.setdefault(ja, k)
    bad = [(j, k) for j, k in out.items() if re.search('[一-龥々ァ-ヴ0-9]', k)]
    for b in bad: print('没标干净：', *b)
    json.dump(out, open(os.path.join(ROOT, 'tools/kana.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(len(out), '句')
if __name__ == '__main__':
    if sys.argv[1:] == ['--long']: add_long()
    elif sys.argv[1:]: print('\n'.join(kana(t) for t in sys.argv[1:]))
    else: build()
