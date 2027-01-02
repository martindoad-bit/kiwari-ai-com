// 【系统：变形】门：别的系统只从这里拿。先读 docs/系统.md、docs/寺子屋.md。
/**
 * 全是纯函数：data 是 await loadForms()，box 是 getForms()，day 是 dayNo（第几天），seed 随便一个字串（开一组换一个）。这里不存、不出声，也没有给人看的字。
 *
 * 练（页·变形）：
 *   next(data, box, 'verb', day)                            「接着练」接的是哪种形：{ form: 'ta', first: true }。null：都是练过的，混着来
 *   group(data, box, day, { of: 'verb', seed })              接着练，一组。进来的时候算一次，放在 state 里；别跟着 box 重算，答一题就变了
 *   group(data, box, day, { of: 'verb', form: 'te', rule: 'te.mu', seed })   只练一种形、只练一条规则（rule 不写就是整种形）。编号不对给 []
 *     只练一条规则，全是点词尾；rule 写 'use' 是只练「用对」，全是句子。都是它占三分之二，掺三分之一像的（别的规则、容易混的形，没练过的也掺，不放讲解），不然不看题也按得对
 *     不会没题：没有这种形、没有这条规则、没有句子（分三类的 'use'）才给 []；当天都出过了，就拿出过的再来
 *     一组不一定正好二十题：只有一个词的规则（行く）短一点，答错了会变长。题数看 length，别写死
 *   一题一题走：
 *     q.teach      头一回碰到这种形。先放 q.form 的讲解，记 sawForm(q.form, day)，再出这一题
 *     q.k 'tail'   点词尾：q.from（読む）→ q.form；空是 q.stem + 空，stem 是空的就整个词空着（不空的，stem + 对的键就是 q.right.ja）；键 q.keys，一行一行摆，别换位置
 *     q.k 'line'   放进句子：q.line.zh、q.line.ja；键 q.keys，写 ja，照给的次序摆（一题一个次序，别自己再排）。不说要哪种形
 *     judge(q, key)   → { ok, made, madeRuby?, why?, also?, blame? }。why 是代码和参数，每种什么意思写在 ask.ts 的 Why 上面。key：tail 的是键上的字，line 的是 x.key。揭晓的整个词用 q.right（ある → ない，拿 stem 拼就错了），他拼出来的是 made，带注音的是 madeRuby（{運|はこ}して）
 *     记一笔 addForm(q.id, ok, q.k, day)，只记头一下点的；有 also 的不记（不是他要的那种形，算不进「用对」，也不算错）。没记的这一句，这一组里不会再来，往后当没出过；
 *                  有 blame 的再记一笔：addForm(blame, false, q.k, day)。点错成哪种形、哪条规则，它也算错一回
 *     答错了 setQs(again(data, 新的 box, day, qs, 第几题, seed))，隔三题会再来：词尾错了换个词，句子错了换一句同一种形的
 *     注音：q.from.ruby、q.right.ruby、句子的键 x.ruby、说的 s.ruby，都是 {読|よ}む
 * 看中文，一口气说：
 *   canSay(box)                                             出不出这个入口。says(data, box, day, { seed })  十个词，每个词五个样子（ます て た ない 辞书形）
 *   说完他自己点哪几个没说对，每个样子记一笔：q.shapes.forEach((s) => addForm(s.id, 说对了没有, 'say', day))
 * 看：
 *   formRows(data, box, 'verb', day)                        变形首页，每种形一条：{ id, state, done, all, rules, use }。state：new 没练过、on 在练、done 熟了；熟了 done 条，一共 all 条，「用对」也算一条
 *   formRow(data, box, 'te', day)                           一种形的表：rules 里每条规则的 state，只看点词尾；use 是放进句子用得对不对，没有句子的（分三类）是 null。没有这种形，整个是 null
 * 寺子屋、首页（不用等 forms.json）：
 *   formsLine(box)、formsLine(box, 'adj')                   现在学到哪种形的编号（te），没练过是 null。名字从文案拿
 */
export { judge, type Answer, type Ask, type LineQ, type Look, type SayQ, type TailQ, type Why } from './ask';
export { again, group, next, says, type Want } from './group';
export { canSay, formRow, formRows, formsLine, type FormRow, type RuleRow, type State } from './grow';
