#!/usr/bin/env node
/**
 * 双装配一致性验证。
 *
 * 对 doc/transcript/ 下每个输入文件：
 *   1) 以代码装配（默认）运行；
 *   2) 以配置装配（--config plugins.config.json）运行；
 *   3) 两次输出必须逐字节相同；
 *   4) 若 doc/transcript/expected/<name>.out 存在，也必须逐字节相同。
 *
 * 用法：
 *   node scripts/verify-assembly.mjs                  # 校验
 *   node scripts/verify-assembly.mjs --write-expected # 生成期望输出
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..');
const transcriptDir = join(repoRoot, 'doc', 'transcript');
const expectedDir = join(transcriptDir, 'expected');
const cliEntry = join(repoRoot, 'src', 'presentation', 'cli.ts');
const configPath = join(repoRoot, 'plugins.config.json');
const writeExpected = process.argv.includes('--write-expected');

const sandbox = mkdtempSync(join(tmpdir(), 'svg-assembly-'));
const workDir = join(sandbox, 'work');
mkdirSync(join(workDir, 'a-dir'), { recursive: true });
mkdirSync(join(workDir, 'b-dir'), { recursive: true });
writeFileSync(join(workDir, 'demo.svg'), '<svg/>');
writeFileSync(join(workDir, 'plain.txt'), 'plain');

function run(extraArgs, inputPath) {
  const result = spawnSync(
    process.execPath,
    [cliEntry, ...extraArgs],
    {
      cwd: workDir,
      input: readFileSync(inputPath),
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`cli exited with ${String(result.status)}: ${result.stderr}`);
  }
  return result.stdout;
}

let failures = 0;
try {
  const inputs = readdirSync(transcriptDir)
    .filter((name) => name.endsWith('.txt'))
    .sort();

  for (const name of inputs) {
    const inputPath = join(transcriptDir, name);
    const codeOutput = run([], inputPath);
    const configOutput = run(['--config', configPath], inputPath);

    if (codeOutput !== configOutput) {
      failures += 1;
      console.error(`FAIL ${name}: code assembly and config assembly differ`);
      continue;
    }

    const expectedPath = join(expectedDir, name.replace(/\.txt$/, '.out'));
    if (writeExpected) {
      mkdirSync(expectedDir, { recursive: true });
      writeFileSync(expectedPath, codeOutput);
      console.log(`WROTE ${expectedPath}`);
      continue;
    }

    let expected;
    try {
      expected = readFileSync(expectedPath, 'utf8');
    } catch {
      console.error(`FAIL ${name}: missing expected output ${expectedPath}`);
      failures += 1;
      continue;
    }
    if (codeOutput !== expected) {
      failures += 1;
      console.error(`FAIL ${name}: output differs from expected`);
      continue;
    }

    const baselinePath = join(transcriptDir, 'baseline', name.replace(/\.txt$/, '.out'));
    let hasBaseline = false;
    try {
      const baseline = readFileSync(baselinePath, 'utf8');
      const builtins = run(['--builtins-only'], inputPath);
      if (builtins !== baseline) {
        failures += 1;
        console.error(`FAIL ${name}: --builtins-only differs from Phase 1 baseline`);
        continue;
      }
      hasBaseline = true;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    console.log(
      `PASS ${name} (${codeOutput.split('\n').length - 1} lines)${hasBaseline ? ' + Phase 1 baseline' : ''}`,
    );
  }
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}

if (failures > 0) {
  console.error(`${failures} transcript(s) failed`);
  process.exit(1);
}
