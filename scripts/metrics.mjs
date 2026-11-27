#!/usr/bin/env node
/**
 * 指标生成脚本（CLI 范围）。
 *
 * 用法：node scripts/metrics.mjs [baseRef] [headRef]
 *   baseRef 默认 final，headRef 默认 p2；缺少 tag 时可直接传提交 SHA。
 *
 * 输出：docs/metrics/generated.md（文件清单、行数按内核/装配处/插件拆分、
 * 圈复杂度近似增量）。所有数字来自 git 历史，不接受手填。
 *
 * 说明：
 * - 行数 = git show <ref>:<path> 的行数（含空行与注释）；
 * - 圈复杂度为近似值：统计 if/for/while/case/catch、&&、||、??、三元 ? 的出现次数；
 * - VSCode 扩展（vscode-extension/**）单独列出，不计入 CLI 拆分；
 * - 依赖包（node_modules、out、dist）不在 git 中，天然被排除。
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const baseRef = process.argv[2] ?? 'final';
const headRef = process.argv[3] ?? 'p2';

function git(args) {
  return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 });
}

function resolve(ref) {
  try {
    return git(['rev-parse', '--verify', `${ref}^{commit}`]).trim();
  } catch {
    console.error(`error: cannot resolve ref: ${ref}`);
    process.exitCode = 1;
    return null;
  }
}

const baseCommit = resolve(baseRef);
const headCommit = resolve(headRef);
if (baseCommit === null || headCommit === null) {
  process.exit(1);
}

const DECISION_PATTERNS = [
  /\bif\b/g,
  /\bfor\b/g,
  /\bwhile\b/g,
  /\bcase\b/g,
  /\bcatch\b/g,
  /&&/g,
  /\|\|/g,
  /\?\?/g,
  /\?(?!\.)/g,
];

function complexity(text) {
  let total = 0;
  for (const pattern of DECISION_PATTERNS) {
    total += (text.match(pattern) ?? []).length;
  }
  return total;
}

function classify(path) {
  if (path.startsWith('src/kernel/')) return 'kernel';
  if (path.startsWith('src/assembly/')) return 'assembly';
  if (path.startsWith('src/plugins/')) return 'plugins';
  return 'core';
}

function listFiles(ref) {
  return git(['ls-tree', '-r', '--name-only', ref])
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function readFile(ref, path) {
  return git(['show', `${ref}:${path}`]);
}

function lineCount(text) {
  if (text.length === 0) return 0;
  const lines = text.split(/\r?\n/);
  return lines[lines.length - 1] === '' ? lines.length - 1 : lines.length;
}

function snapshot(ref) {
  const files = [];
  for (const path of listFiles(ref)) {
    if (!path.endsWith('.ts')) continue;
    if (!path.startsWith('src/') && !path.startsWith('vscode-extension/')) continue;
    const text = readFile(ref, path);
    files.push({ path, lines: lineCount(text), complexity: complexity(text) });
  }
  return files;
}

function summarize(files) {
  const byCategory = new Map();
  for (const file of files) {
    const category = classify(file.path);
    const entry = byCategory.get(category) ?? { files: 0, lines: 0, complexity: 0 };
    entry.files += 1;
    entry.lines += file.lines;
    entry.complexity += file.complexity;
    byCategory.set(category, entry);
  }
  return byCategory;
}

function formatDelta(after, before) {
  const delta = after - before;
  return delta > 0 ? `+${delta}` : String(delta);
}

function render() {
  const baseFiles = snapshot(baseCommit);
  const headFiles = snapshot(headCommit);
  const baseSummary = summarize(baseFiles);
  const headSummary = summarize(headCommit === baseCommit ? baseFiles : headFiles);

  const categories = ['kernel', 'assembly', 'plugins', 'core'];
  const aggregate = { base: { files: 0, lines: 0, complexity: 0 }, head: { files: 0, lines: 0, complexity: 0 } };
  for (const category of categories) {
    const b = baseSummary.get(category) ?? { files: 0, lines: 0, complexity: 0 };
    const h = headSummary.get(category) ?? { files: 0, lines: 0, complexity: 0 };
    aggregate.base.files += b.files;
    aggregate.base.lines += b.lines;
    aggregate.base.complexity += b.complexity;
    aggregate.head.files += h.files;
    aggregate.head.lines += h.lines;
    aggregate.head.complexity += h.complexity;
  }

  const vscodeFiles = headFiles.filter((file) => file.path.startsWith('vscode-extension/'));
  const cliHead = headFiles.filter((file) => file.path.startsWith('src/'));

  const lines = [];
  lines.push('# 指标（脚本生成）');
  lines.push('');
  lines.push(`- 生成命令：node scripts/metrics.mjs ${baseRef} ${headRef}`);
  lines.push(`- 对比：${baseRef} = ${baseCommit.slice(0, 7)} → ${headRef} = ${headCommit.slice(0, 7)}`);
  lines.push('- 范围：CLI（src/**）按内核 / 装配处 / 插件 / Phase 1 继承代码拆分；VSCode 扩展单独列出。');
  lines.push('- 行数含空行与注释；圈复杂度为近似计数（见脚本注释）。');
  lines.push('');
  lines.push('## 1. 行数与复杂度增量');
  lines.push('');
  lines.push('| 类别 | 基线文件 | 基线行数 | 当前文件 | 当前行数 | 行数增量 | 基线复杂度 | 当前复杂度 | 复杂度增量 |');
  lines.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const category of categories) {
    const b = baseSummary.get(category) ?? { files: 0, lines: 0, complexity: 0 };
    const h = headSummary.get(category) ?? { files: 0, lines: 0, complexity: 0 };
    lines.push(
      `| ${category} | ${b.files} | ${b.lines} | ${h.files} | ${h.lines} | ${formatDelta(h.lines, b.lines)} | ${b.complexity} | ${h.complexity} | ${formatDelta(h.complexity, b.complexity)} |`,
    );
  }
  lines.push(
    `| **合计** | ${aggregate.base.files} | ${aggregate.base.lines} | ${aggregate.head.files} | ${aggregate.head.lines} | ${formatDelta(aggregate.head.lines, aggregate.base.lines)} | ${aggregate.base.complexity} | ${aggregate.head.complexity} | ${formatDelta(aggregate.head.complexity, aggregate.base.complexity)} |`,
  );
  lines.push('');
  lines.push('## 2. 当前文件清单（CLI）');
  lines.push('');
  lines.push('| 文件 | 类别 | 行数 | 复杂度（近似） |');
  lines.push('|---|---|---:|---:|');
  for (const file of cliHead.sort((a, b) => a.path.localeCompare(b.path))) {
    lines.push(`| ${file.path} | ${classify(file.path)} | ${file.lines} | ${file.complexity} |`);
  }
  lines.push('');
  lines.push('## 3. VSCode 扩展（单独统计，不计入 CLI）');
  lines.push('');
  if (vscodeFiles.length === 0) {
    lines.push('（当前 ref 中无 vscode-extension 源码）');
  } else {
    lines.push('| 文件 | 行数 | 复杂度（近似） |');
    lines.push('|---|---:|---:|');
    for (const file of vscodeFiles.sort((a, b) => a.path.localeCompare(b.path))) {
      lines.push(`| ${file.path} | ${file.lines} | ${file.complexity} |`);
    }
  }
  lines.push('');
  return lines.join('\n');
}

const outputDir = join(repoRoot, 'docs', 'metrics');
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'generated.md'), render(), 'utf8');
console.log('written docs/metrics/generated.md');
