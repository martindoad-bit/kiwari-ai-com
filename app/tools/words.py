#!/usr/bin/env python3
"""把每句日文切成能点的词。
一个能点的词 = 名词（连着前面的「お」「ご」），或者动词、形容词连着后面变形的尾巴（書いといてください → 書いといて＋ください）。
助词、句号不能点。固定说法（すみません、お願いします……）整个算一个词。
写 tools/tok.json {句子: [[起, 止, 词]]} 和 tools/words-todo.json [{ja, read, pos, n, ex:[…]}]（词典要写哪些词）。
"""
import json, glob, re, collections, sys, warnings
warnings.filterwarnings('ignore')
from sudachipy import dictionary, tokenizer
ROOT = __file__.rsplit('/tools/', 1)[0]
tk = dictionary.Dictionary().create(); B = tokenizer.Tokenizer.SplitMode.B
FIXED = '''すみませんでした|すみません|すいません|ありがとうございました|ありがとうございます|ありがとう|どうもありがとうございます|お願いいたします|お願い致します|お願いします|いらっしゃいませ|いらっしゃい|かしこまりました|かしこまりです|承知しました|承知いたしました|申し訳ございません|申し訳ありません|申し訳ないです|申し訳ない|失礼いたします|失礼いたしました|失礼します|失礼しました|おはようございます|おはよう|こんにちは|こんばんは|お疲れさまでした|お疲れさまです|お疲れさま|お疲れ様です|お疲れ様でした|お疲れ|お世話になっております|お世話になります|お世話になりました|よろしくお願いいたします|よろしくお願いします|よろしくお願い致します|よろしく|いただきます|ごちそうさまでした|ごちそうさまです|ごちそうさま|お待たせいたしました|お待たせしました|お待たせ|お大事にどうぞ|お大事になさってください|お大事に|少々お待ちください|少々お待ちくださいませ|お待ちください|ごめんなさい|ごめんください|ごめん|はじめまして|おめでとうございます|おめでとう|お邪魔します|お邪魔しました|行ってきます|行ってらっしゃい|いってらっしゃい|ただいま戻りました|お帰りなさい|とんでもないです|とんでもない|もしもし|おやすみなさい|かもしれません|かもしれない|なるほど|さようなら|お先に失礼します|お先です|おかげさまで|それでは|ではまた|じゃあまた|また今度|このまま|そのまま|このあと|そのあと|このあたり|この辺|その辺|どういう|こういう|そういう|いつでも|何でも|なんでも|どこでも|お構いなく|お気をつけて|気をつけて|気にしないで|気にしないでください|もう一度|もう一回|もう少し|もうちょっと|お変わりないですか|お変わりない|仕方ない|しょうがない|間違いない|問題ない|どうしました|どうされました|どうかしました|そうですね|そうですか|そうなんですね|そうなんですか|そうなんです|そうなんだ|いいですね|いいえ|どういたしまして|こちらこそ|お言葉に甘えて|遠慮なく|せっかくなので|とりあえず|できれば|よかったら|よろしければ|もしよければ|もしよかったら|ちなみに|というか|っていうか|ということは|というと|たしかに|確かに|なんか|なんとなく|なんとか|だいたい|ところで|それなら|それだと|そしたら|だったら|すると|なので|だから|ですから|ただ|でも|けど|だけど|それと|あとは|やっぱり|やっぱ|やはり|お先にどうぞ|どうぞお先に|お手数おかけします|お手数ですが|恐れ入ります|恐れ入りますが|おそれいります|助かります|助かりました|お気持ちだけ|結構です'''.split('|')
FIX = re.compile('|'.join(sorted(map(re.escape, FIXED), key=len, reverse=True)))
hira = lambda s: ''.join(chr(ord(c) - 96) if 'ァ' <= c <= 'ヶ' else c for c in s)
CONTENT = {'名詞', '代名詞', '動詞', '形容詞', '形状詞', '副詞', '接続詞', '感動詞', '連体詞', '接尾辞', '接頭辞'}
HELP = {'居る', 'いる', 'おる', '置く', 'おく', 'とく', 'どく', 'しまう', 'ちゃう', 'じゃう', 'てる', 'でる', 'とる', 'く', 'くる', '来る', 'いく', '行く', 'もらう', 'いただく', '頂く', 'くださる', '下さる', 'くれる', 'みる', 'ある', 'なさる', 'いたす', 'まいる', 'ござる', 'あげる', 'られる', 'れる', 'せる', 'させる', 'ます', 'たい', 'ない', 'てく', 'とる'}

COMPOUND = set()   # 语料里挨着出现 3 次以上的名词＋名词，合起来是一个词：在留カード、電話番号
KEEP = set('お茶 お金 お菓子 お腹 お湯 お酒 お水 お皿 お店 お釣り おつり お客 お客様 お客さん お母さん お父さん お姉さん お兄さん お世話 おすすめ お勧め お土産 おかわり お代わり おしぼり お通し お札 お弁当 おにぎり お好み焼き お手洗い お風呂 お盆 お正月 お祭り お見舞い お祝い お礼 お互い お子様 お子さん おかず お米 お守り お寺 お宅 お先 ご飯 ご馳走 ごみ ご覧'.split())
FILL = {'あー', 'えー', 'あっ', 'えーと', 'えっ', 'え', 'あ', 'ん', 'ふう', 'おっ', 'うーん', 'うん', 'まあ', 'ねえ', 'ほら', 'さあ'}

def spans(ja):
    """[[起, 止, 原形, 原形读音, 词性]]"""
    out = []; pos = 0; done = []
    # 固定说法的头尾都要落在词的边上：「いただく」里的「ただ」不算
    edge = {0}; q = 0
    for t in tk.tokenize(ja, tokenizer.Tokenizer.SplitMode.A): q += len(t.surface()); edge.add(q)
    at = 0
    while m := FIX.search(ja, at):
        cand = [w for w in FIXED if ja.startswith(w, m.start()) and m.start() in edge and m.start() + len(w) in edge]
        if cand: w = max(cand, key=len); done.append((m.start(), m.start() + len(w), w)); at = m.start() + len(w)
        else: at = m.start() + 1
    def part(a, b):
        ms = []; p = a
        for t in tk.tokenize(ja[a:b], B):
            ms.append((p, p + len(t.surface()), t)); p += len(t.surface())
        i = 0
        while i < len(ms):
            s, e, t = ms[i]; po = t.part_of_speech(); k = po[0]
            # 数词后面的量词不点（円、分、階）
            if i and ms[i - 1][2].part_of_speech()[1:2] == ('数詞',) and k in ('名詞', '接尾辞') and len(t.surface()) <= 2: i += 1; continue
            if k not in CONTENT or (k == '名詞' and po[1] == '数詞'): i += 1; continue
            j = i + 1
            # お／ご＋名词
            if k == '接頭辞':
                if j < len(ms) and ms[j][2].part_of_speech()[0] in ('名詞', '動詞', '形容詞', '形状詞', '副詞') and t.surface() in ('お', 'ご', '御'):
                    s2, e2, t2 = ms[j]; k = t2.part_of_speech()[0]; t = t2; po = t2.part_of_speech(); j += 1; e = e2
                    if po[1] == '数詞': i = j; continue
                else: i += 1; continue
            if k == '接尾辞': i += 1; continue
            lem, read = t.dictionary_form(), None
            if k == '名詞' and po[2] == 'サ変可能' and j < len(ms) and ms[j][2].dictionary_form() in ('する', 'いたす', 'できる', 'なさる', 'くださる', '下さる'):
                pass   # 確認する → 点「確認」
            if k in ('動詞', '形容詞') or (k == '形状詞'):
                last = j
                while k != '形状詞' and last < len(ms):
                    q = ms[last][2]; qp = q.part_of_speech(); d = q.dictionary_form()
                    if qp[0] == '助動詞' and q.surface() not in ('です', 'でしょう', 'だろう', 'なら', 'だ', 'でし', 'でしょ', 'っす', 'らしい', 'じゃ', 'みたい', 'な'): last += 1; continue
                    if qp[0] == '助詞' and q.surface() in ('て', 'で', 'ちゃ', 'じゃ', 'たり', 'だり') and qp[1] == '接続助詞': last += 1; continue
                    if qp[0] in ('動詞', '形容詞') and qp[1] == '非自立可能' and d in HELP and ms[last - 1][2].surface()[-1:] in 'てでとち' and ms[last - 1][2] is not t: last += 1; continue
                    break
                j = last; e = ms[j - 1][1]
                # ください、いただけますか 这些另外成词
            out.append([s, e, lem, t, k, po])
            i = j
    p = 0
    for a, b, w in done:
        if a > p: part(p, a)
        out.append([a, b, w, None, '固定说法', ()]); p = b
    if p < len(ja): part(p, len(ja))
    return out

_r = {}
def reading(lem):
    if lem in _r: return _r[lem]
    r = hira(''.join(m.reading_form() or m.surface() for m in tk.tokenize(lem, tokenizer.Tokenizer.SplitMode.C)))
    _r[lem] = r; return r

SKIP = {'する', 'なる', 'ある', 'いる', '居る', 'こと', 'もの', 'の', 'ん', 'よう', 'そう', 'ござる', 'です', 'って', 'ワン', 'さん', 'ー', 'おる', '有る'}
def main():
    S = collections.OrderedDict()
    for f in sorted(glob.glob(ROOT + '/site/content/[0-9]*.json')):
        d = json.load(open(f))
        for c in d.get('clips', []):
            for i, l in enumerate(c['lines']): S.setdefault(l['ja'], []).append((f"{c['id']}/{i}", l['zh']))
        for a in d.get('asks', []):
            for v in a['variants']:
                S.setdefault(v['ja'], []).append((a['id'], v['zh']))
                if v.get('reply'): S.setdefault(v['reply']['ja'], []).append((a['id'], v['reply']['zh']))
            for r in a['replies']: S.setdefault(r['ja'], []).append((a['id'], r['zh']))
        for k in ('say', 'keywords'):
            for l in d.get(k, []): S.setdefault(l['ja'], []).append((d['id'], l['zh']))
        for t in d.get('tests', []):
            S.setdefault(t['listen']['ja'], []).append((t['id'], t['listen']['zh']))
            for o in [t['correct']] + t['wrong']: S.setdefault(o['ja'], []).append((t['id'], o['zh']))
    try: extra = json.load(open(ROOT + '/tools/long-new.json'))
    except FileNotFoundError: extra = []
    for c in extra:
        for i, l in enumerate(c['lines']): S.setdefault(l['ja'], []).append((f"{c['id']}/{i}", l['zh']))
    pair = collections.Counter()
    for ja, use in S.items():
        if not re.search('[ぁ-んァ-ヶ]', ja): continue
        r = spans(ja)
        for a, b in zip(r, r[1:]):
            if a[1] == b[0] and a[4] == b[4] == '名詞' and a[3] and b[3] and '固有名詞' not in (a[5][1], b[5][1]) and ja[b[0]:b[1]] == b[2]: pair[a[2] + b[2]] += 1
    bad = re.compile(r'(時|分|日|月|年|円|今日|明日|昨日|今|前|後|方|私|僕|全部|一番|両方|以上|以下)$|^(今日|明日|昨日|今|私|僕|全部|毎日|来週|今週|先週|来月|今月)')
    COMPOUND.update(k for k, n in pair.items() if n >= 3 and not bad.search(k))
    base = set()
    for ja in S:
        if re.search('[ぁ-んァ-ヶ]', ja): base.update(x[2] for x in spans(ja))
    tok = {}; W = collections.OrderedDict()
    for ja, use in S.items():
        L = []
        if not re.search('[ぁ-んァ-ヶ]', ja): continue
        raw = spans(ja); merged = []
        for x in raw:
            a = merged[-1] if merged else None
            if a and a[1] == x[0] and a[4] == '名詞' and x[4] == '名詞' and (a[2] + x[2]) in COMPOUND and x[3]: a[1] = x[1]; a[2] += x[2]; a[5] = x[5]
            else: merged.append(list(x))
        for s, e, lem, t, k, po in merged:
            if lem in FILL: continue
            if re.fullmatch(r'[ぁ-ん一-鿿]{2,}ー+', lem) or re.search(r'[ぁ-ん]ー+$', lem): lem = lem.rstrip('ー')
            if lem in SKIP or re.fullmatch(r'[ぁ-んー]', lem) or re.fullmatch(r'[0-9A-Za-z０-９ -]{1,2}', lem): continue
            if po and po[0] == '名詞' and po[1] == '固有名詞' and po[2] in ('人名',): continue
            if lem[0] in 'おご' and lem not in KEEP and lem not in FIXED and lem[1:] in base and len(lem) > 2: lem = lem[1:]
            L.append([s, e, lem])
            w = W.setdefault(lem, {'ja': lem, 'pos': k, 'n': 0, 'ex': []}); w['n'] += 1
            if len(w['ex']) < 4 and all(x[0] != ja for x in w['ex']): w['ex'].append([ja, use[0][1], ja[s:e]])
        tok[ja] = L
    for w in W.values(): w['read'] = reading(w['ja'])
    json.dump(tok, open(ROOT + '/tools/tok.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(sorted(W.values(), key=lambda w: -w['n']), open(ROOT + '/tools/words-todo.json', 'w'), ensure_ascii=False, indent=0)
    print('句', len(tok), '词', len(W), '只出现一次', sum(w['n'] == 1 for w in W.values()))
if __name__ == '__main__': main()
