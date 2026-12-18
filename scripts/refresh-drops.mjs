#!/usr/bin/env node
/* 货架流水线单步刷新（GitHub Action 与本地试跑共用）：
 *   1) 以仓库当前 public/data/drops.json 作中文名基线
 *   2) 跑 build-drops.mjs 抓官方 warframe.com/droptables → 覆写 public/data/drops.json
 *   3) 用基线回填中文名（物品 zh、来源 sourceZh / categoryZh，仅当基线有非空值）
 *   4) 重打版本号（stamp-data-versions）
 * 退出码 0 = 成功；非 0 = 失败（工作流据退出码与 git diff 决定是否提交）
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stampDataVersions } from './stamp-data-versions.mjs';

const SCRIPTS = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.dirname(SCRIPTS);
const DATA = path.join(REPO, 'public', 'data');
const FRESH = path.join(DATA, 'drops.json');

function runNode(script, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script], { cwd, windowsHide: true });
    let err = '';
    child.stderr.on('data', (d) => { err += String(d); });
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${script} exit ${code}: ${err.slice(-800)}`));
    });
    child.on('error', reject);
  });
}

/* 用基线回填中文名：物品 zh、来源 sourceZh/categoryZh（仅当基线有非空值） */
function mergeZh(fresh, base) {
  if (!base || !Array.isArray(base.items)) return { merged: fresh, recovered: 0 };
  const bz = new Map();
  for (const it of base.items) {
    if (it && it.en) bz.set(String(it.en), it);
  }
  const bsrc = new Map();
  for (const it of base.items) {
    for (const s of (it && Array.isArray(it.sources) ? it.sources : [])) {
      const key = String((s && s.source) || '');
      if (key && !bsrc.has(key)) bsrc.set(key, s);
    }
  }
  let recovered = 0;
  const items = [];
  for (const it of (fresh.items || [])) {
    const out = { ...it };
    const b = bz.get(String(it.en || ''));
    if (b && b.zh && b.zh !== it.zh) { out.zh = b.zh; recovered++; }
    if (Array.isArray(out.sources)) {
      out.sources = out.sources.map((s) => {
        const bs = bsrc.get(String(s.source || ''));
        const ns = { ...s };
        if (bs) {
          if (bs.sourceZh && (!ns.sourceZh || ns.sourceZh === ns.source)) { ns.sourceZh = bs.sourceZh; recovered++; }
          if (bs.categoryZh && (!ns.categoryZh || ns.categoryZh === ns.category)) { ns.categoryZh = bs.categoryZh; }
        }
        return ns;
      });
    }
    items.push(out);
  }
  const merged = { meta: fresh.meta, items };
  if (merged.meta) {
    merged.meta.items = items.length;
    merged.meta.records = items.reduce((n, i) => n + (Array.isArray(i.sources) ? i.sources.length : 0), 0);
  }
  return { merged, recovered };
}

async function main() {
  const t0 = Date.now();
  let base = null;
  try { base = JSON.parse(fs.readFileSync(FRESH, 'utf8')); } catch { base = null; }
  await runNode(path.join(SCRIPTS, 'build-drops.mjs'), REPO);
  const fresh = JSON.parse(fs.readFileSync(FRESH, 'utf8'));
  const { merged, recovered } = mergeZh(fresh, base);
  fs.writeFileSync(FRESH, `${JSON.stringify(merged)}\n`);
  const versions = await stampDataVersions(DATA);
  console.log(`refresh done: lastUpdate=${merged.meta?.lastUpdate} items=${merged.meta?.items} records=${merged.meta?.records} zhRecovered=${recovered} dropsVersion=${versions.drops} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

main().catch((e) => {
  console.error('refresh FAILED:', (e && e.message) ? e.message : String(e));
  process.exitCode = 1;
});