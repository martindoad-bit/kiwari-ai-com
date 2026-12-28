"""给标好读音的日文加上「可以换行的地方」，顺便把一个词里拆开的读音并起来。

  tools/ruby.json（tools/ruby.py 写的）→ tools/ruby-lines.json（build-data.mjs 用的）
  「お電話番号は今おかけの番号で」→ 「お{電話|でんわ}{番号|ばんごう}は⏎{今|いま}おかけの⏎{番号|ばんごう}で」，⏎ 是零宽空格 U+200B

- 换行只在文节之间（BudouX 断的），界面上用 word-break: keep-all，别处不断。
- {中央|ちゅうおう}{線|せん} 这种，后一块或前一块只有一个字，并成一块，读音不会把词撑开。
- 电话号码整串并成一块，不会断成两行。
用法：pip install budoux；python3 tools/ruby_break.py；加 --add 只加还没有的句子，老的和题库都不动
"""
import json, os, re, sys
import budoux
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Z = '\u200b'
parser = budoux.load_default_japanese_parser()
PIECE = re.compile(r'\{([^{}|]+)\|([^{}|]+)\}|([^{}]+)')
def pieces(s):
    out = []
    for m in PIECE.finditer(s):
        if m[1]: out.append([m[1], m[2]])
        else: out.append([m[3], None])
    return out
# 并在一起只为了一个词：「中央線」「診察券」「再配達」。两个词挨着的不并，「今開けます」要看得出「いま」「あ」各归谁
WHEN = set('今 今日 明日 昨日 昨夜 今朝 今晩 今夜 今度 先日 先週 先月 来週 来月 今週 今月 毎日 毎朝 毎晩 毎週 毎月 毎年 時々 全部 全然 絶対 直接 一番 一度 一回 一枚 一通 一杯 一本 一人 大変 両方 最近 結構 夕方 明後日 朝 夜 昼 前 次 半年 終日 水曜 土曜 一日 皆 仕事 外 店 飯 話 酒 茶 生 肉 魚 卵 氷 水 顔 手 足 熱 息 口 字 裏 右 左 鍵 礼 僕 席 薬'.split())
TAILS = set('日中前後分目末頭側様代室料物付丼薬証券用箱袋店')   # 时间词、名词后面接这些，是一个词
STEM = set('開あ 飲の 行い 混こ 見み 書か 持も 改あらた 払はら 着つ 渡わた 乗の 診み 送おく 出だ 出で 揚あ 買か 止と 聞き 過す 取と 安やす 増ふ 使つか 戻もど 外はず 作つく 伺うかが 帰かえ 早はや 起お 食た 終お 入はい 近ちか 測はか 倒たお 撮と 待ま 休やす 悪わる 貸か 呼よ 多おお 変か 温あたた 小ちい 新あたら 奥おく 下した 下お 下さ 高たか 大おお 安やす 来き 来こ 来く 飲の 読よ 言い 押お 経た 空あ 痛いた 触さわ 走はし 休やす 届とど 控ひか 消け 回まわ 通とお 同おな 焼や 抜ぬ 少すく 足た 好す 越こ 遅おそ 余あま 渡わた 登のぼ 逃のが 推お 寝ね 受う 落お 盗ぬす 涼すず 探さが 引ひ 決き 揃そろ 吐は 初はじ 吸す 一ひと 二ふた 三みっ 四よっ 八やっ 二に 一いち 教おし 集あつ 付つ 代か 替か 達者たっしゃ'.split())
HEADS = set('再御不未新最別毎当小中上各全低第初副深何半見歯要計総非無生地現元本両区')  # 一个字放在长词前面，合起来是一个词
def one(a, b):
    """a、b 是挨着的两块（带读音），是不是一个词"""
    if b[0][0] in '何' or b[0] + b[1] in STEM: return False
    if a[0] == '半' and b[0] in ('以降', '以上', '以内', '過ぎ'): return False   # 6時半｜以降
    if a[0] in WHEN and b[0][0] not in TAILS and not (a[0] in '生前水' and len(b[0]) > 1): return False
    return len(b[0]) == 1 or a[0] in HEADS or a[0][0] in HEADS
def merge(ps):
    out = []
    for base, read in ps:
        last = out[-1] if out else None
        if read and last and last[1] and not re.search(r'[0-9A-Za-z]', last[0] + base) and (len(base) == 1 or len(last[0]) == 1) and len(last[0]) + len(base) <= 4 and one(last, [base, read]):
            last[0] += base; last[1] += read
        else: out.append([base, read])
    # 电话号码：{090|..}-{0482|..}-{3965|..}；门牌 3-5-8 的横线念「の」
    i = 0
    while i + 2 < len(out):
        a, d, b = out[i], out[i + 1], out[i + 2]
        if a[1] and b[1] and d[1] is None and d[0] in '-ー－' and re.search(r'\d$', a[0]) and re.match(r'\d', b[0]):
            out[i:i + 3] = [[a[0] + d[0] + b[0], a[1] + ('の' if len(re.split('[-ー－]', a[0])[-1]) < 3 and len(b[0]) < 3 else '') + b[1]]]
        else: i += 1
    return out
def cuts(ja):
    ch = parser.parse(ja); out = []
    for c in ch:
        if out and (len(out[-1]) <= 2 and not re.search(r'[、。！？…]$', out[-1]) or re.search(r'念の$', out[-1])): out[-1] += c
        else: out.append(c)
    if len(out) > 1 and len(re.sub(r'[、。！？…]', '', out[-1])) <= 2: out[-2:] = [out[-2] + out[-1]]
    pos, p = [], 0
    for c in out:
        # 一块太长，手机上一行放不下：再在实词前面断（お 跟着后面走），断开的两边都不少于 4 个字
        if len(c) > 11:
            at = 0
            for m in re.finditer(r'(?<=[ぁ-ん、])(?:[おご](?=[一-鿿])|(?<![おご])[一-鿿0-9]|(?<![ァ-ヶー])[ァ-ヶ])|(?<=て)(?=いた|くだ|ほし|もら|しま)|(?<=くらい)|(?<=みたい)', c):
                if m.start() - at >= 4 and len(c) - m.start() >= 4: pos.append(p + m.start()); at = m.start()
        p += len(c); pos.append(p)
    return [q for q in dict.fromkeys(shift(ja, q) for q in pos[:-1]) if q]
def shift(ja, q):
    """BudouX 切在一个词中间的：「置いと｜いて」挪到「置いといて｜」；长音、小写假名、标点前面不断"""
    m = re.match(r'(いても|いて|いた)(?![だし])', ja[q:])
    if m and re.search(r'[いえきしちりっんけせてねべめれみび]と$', ja[:q]): q += len(m[0])
    if re.search(r'[一-鿿][りみきてえ]$', ja[:q]) and re.match(r'替え|切[っりれらる]|直[しせ]|込[んみめま]', ja[q:]): return 0   # 切り｜替え
    if re.search(r'もう$', ja[:q]) and re.match(r'[一1]', ja[q:]): return 0     # もう｜一回
    if re.search(r'[てで]$', ja[:q]) and re.match(r'(た|ない|ます|まし|る)', ja[q:]): return 0   # 残って｜た
    if re.search(r'[0-9一-鿿](間|日|週間|か月|年|分|時間)$', ja[:q]) and re.match(r'[後前]', ja[q:]): return 0   # 2週間｜後
    if re.match(r'はい[、。…]', ja[q - 1:]): q -= 1   # 「……は｜い、」
    if ja[q:q + 1] == '…' and ja[q - 1] in '、。！？ー': return q
    return q if len(re.sub(r'[、。！？…]', '', ja[q:])) > 2 and not re.match(r'[ーゃゅょぁぃぅぇぉっんャュョァィゥェォッン々、。！？」）…]', ja[q:]) else 0
def line(ja, rb):
    ps = merge(pieces(rb or ja)); assert ''.join(b for b, _ in ps) == ja, (ja, rb)
    cut = set(cuts(ja)); out, p = '', 0
    for base, read in ps:
        if read:
            if p in cut and p: out += Z
            out += '{' + base + '|' + read + '}'; p += len(base)
        else:
            for c in base:
                if p in cut and p: out += Z
                out += c; p += 1
    return out
def bank():
    """题库：原句和上面那行整句假名，都在文节之间断。假名从哪断，靠把读音对到汉字上；对不上的只断原句。写 tools/bank-lines.json {题号: [原句, 假名]}"""
    import glob
    from ruby import ruby
    out = {}
    for f in sorted(glob.glob(ROOT + '/site/content/[0-9]*.json')):
        for b in json.load(open(f)).get('bank', []):
            ja, read = b['audio'], b['read']
            if len(ja) < 7: continue
            m = ruby(ja, read); s = line(ja, m)
            r = ''.join(x[1] or x[0] for x in pieces(s)) if m else ''
            hira = lambda t: re.sub(r'[\s\u200b、。？！?!・…「」『』（）.，,－-]', '', ''.join(chr(ord(c) - 96) if 'ァ' <= c <= 'ヶ' else c for c in t))
            ok = m and hira(r) == hira(read)
            out[b['id']] = [PIECE.sub(lambda x: x[1] or x[3], s), r if ok else None]
    json.dump(out, open(ROOT + '/tools/bank-lines.json', 'w'), ensure_ascii=False, indent=0)
    print('题库', len(out), '句，假名也切了', sum(1 for _, r in out.values() if r))
if __name__ == '__main__':
    add = sys.argv[1:] == ['--add']
    if len(sys.argv) > 1 and not add: print(line(sys.argv[1], None).replace(Z, '⏎')); sys.exit()
    K = json.load(open(ROOT + '/tools/kana.json')); R = json.load(open(ROOT + '/tools/ruby.json')); out = json.load(open(ROOT + '/tools/ruby-lines.json')) if add else {}; old = set(out)
    for ja in K:
        if ja in old: continue
        s = line(ja, R.get(ja))
        if s != ja: out[ja] = s
    json.dump(out, open(ROOT + '/tools/ruby-lines.json', 'w'), ensure_ascii=False, indent=0)
    if not add: bank()
    longest = sorted(((max(len(re.sub(r'\{([^|}]+)\|[^}]+\}', r'\1', c)) for c in s.split(Z)), s) for s in out.values()), reverse=True)
    print(len(K), '句，写了', len(out)); print('最长的一块：', [(n, max(s.split(Z), key=lambda c: len(re.sub(r'\{([^|}]+)\|[^}]+\}', r'\1', c)))) for n, s in longest[:12]])
    import random; random.seed(5); show = [s for ja, s in out.items() if ja not in old]
    for s in random.sample(show, min(25, len(show))): print(s.replace(Z, '⏎'))
