#!/usr/bin/env node
/**
 * Kiwari Copywriting Guardrail (npm run lint:copy)
 *
 * Mechanically enforces docs/COPYWRITING.md across all user-facing strings in src/.
 * Strips single-line & multi-line comments and explicitly excludes SearchSheet's
 * bilingual search synonym dictionary (e.g. "刷卡").
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.resolve(__dirname, '../src');

/**
 * Forbidden rhetoric, metaphors, homework pressure, and internal jargon in UI copy.
 * Keep in sync with docs/COPYWRITING.md.
 */
const BANNED_TERMS = [
  // Metaphors & slang
  { term: "硬骨头", reason: "禁止口语比喻，改用「较难」或「近期要办」" },
  { term: "打穿", reason: "禁止游戏化口号，改用「熟悉 / 已听完」" },
  { term: "接住了", reason: "禁止不自然比喻，改用「说出来了」" },
  { term: "没接住", reason: "禁止不自然比喻，改用「还没有，加入复习」" },
  { term: "保命", reason: "禁止过度戏剧化修辞，改用「常用回应」" },
  { term: "换换口味", reason: "禁止食物比喻，改用「也可以试试这些」" },
  { term: "练耳朵", reason: "禁止身体比喻，改用「听对话」" },
  { term: "磨耳朵", reason: "禁止身体比喻，改用「多听几遍」" },
  { term: "抓瞎", reason: "禁止俗语，改用「偏难」" },
  { term: "鸡肋", reason: "禁止俗语" },
  { term: "毕业", reason: "禁止游戏化/应试口号，改用「已完成」" },
  { term: "通关", reason: "禁止游戏化口号，改用「已完成」" },
  { term: "拿下", reason: "禁止口号化表达，改用「已听完 / 有把握」" },
  { term: "刷一遍", reason: "禁止应试刷题语气，改用「听一遍」" },
  { term: "就很棒", reason: "禁止教练式夸奖，改用平实陈述（如「即可」）" },
  { term: "太棒了", reason: "禁止教练式夸奖" },

  // Homework / punch-in pressure
  { term: "今天任务", reason: "禁止每日作业打卡语气" },
  { term: "打卡", reason: "禁止打卡压力语气" },
  { term: "连胜", reason: "禁止游戏化连胜压力" },

  // Internal algorithm / engineering jargon
  { term: "舒适区", reason: "禁止把算法术语暴露到 UI，改用「当前基准 / 推荐难度基准」" },
  { term: "顺势升阶", reason: "禁止算法术语，改用「进阶一点」" },
  { term: "复用句型", reason: "禁止算法术语，改用「换个场景」" },
  { term: "跨场景复用", reason: "禁止算法术语，改用「在不同场合通用」" },
  { term: "L4 长对话", reason: "已废弃旧分层名，改用「L4 实战」" },
  { term: "挑战", reason: "改用平实说法" },
  { term: "加油", reason: "不哄人" },
  { term: "恭喜", reason: "不哄人" },
  { term: "难点", reason: "改用「新在哪」" },
  { term: "算法", reason: "内部用词" },
  { term: "升阶", reason: "内部用词" },
  { term: "升档", reason: "内部用词，说「下一段会难一点」" },
  { term: "VOICEVOX", reason: "禁止在 UI 提及音频合成引擎" },
];

// Files where legacy v3 code or search synonym dictionaries live (exempt specific lines/files)
const EXEMPT_FILES = new Set([
  "src/v3/SearchSheet.tsx", // bilingual user-query synonym table
]);

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** Strip block & line comments while preserving line count for accurate reporting. */
function stripComments(src) {
  let out = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  out = out.replace(/(^|[^:\\])\/\/.*$/gm, "$1");
  return out;
}

const violations = [];

for (const file of walk(SRC_DIR)) {
  const rel = path.relative(path.resolve(__dirname, ".."), file).replace(/\\/g, "/");
  if (EXEMPT_FILES.has(rel)) continue;
  const raw = fs.readFileSync(file, "utf8");
  const stripped = stripComments(raw);
  const lines = stripped.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Only inspect lines that contain CJK characters or VOICEVOX
    if (!/[\u4e00-\u9fff]|VOICEVOX/.test(line)) continue;
    for (const rule of BANNED_TERMS) {
      if (line.includes(rule.term)) {
        violations.push({
          file: rel,
          line: i + 1,
          term: rule.term,
          reason: rule.reason,
          snippet: line.trim().slice(0, 100),
        });
      }
    }
  }
}

if (violations.length > 0) {
  console.error(`\n[lint:copy] Found ${violations.length} copywriting violation(s) (see docs/COPYWRITING.md):\n`);
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line}  banned "${v.term}" -> ${v.reason}`);
    console.error(`    ${v.snippet}\n`);
  }
  process.exit(1);
}

console.log("[lint:copy] OK — zero copywriting violations across src/.");
