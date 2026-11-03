#!/usr/bin/env node
/**
 * Batch runner for agent benchmarks
 * 
 * Usage:
 *   node bench/run-agent.mjs --model <model-name> --split <core|full|legacy> --config <C0|C2|both>
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
const get = (key, fallback) => {
  const idx = args.indexOf(key);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
};

const model = get('--model', null);
const split = get('--split', 'core');
const configArg = get('--config', 'C2');
const dryRun = args.includes('--dry-run');

if (!model) {
  console.error('Error: --model is required');
  console.error('Usage: node bench/run-agent.mjs --model <name> [--split core|full|legacy] [--config C0|C2|both]');
  process.exit(1);
}

const configs = configArg === 'both' ? ['C0', 'C2'] : [configArg];

async function loadSuite() {
  try {
    return JSON.parse(await readFile('bench/generated-cases.json', 'utf8'));
  } catch {
    const legacy = JSON.parse(await readFile('cases.json', 'utf8'));
    return { cases: legacy.cases, splits: { legacy: { cases: legacy.cases.map(c => c.id) } } };
  }
}

async function main() {
  const suite = await loadSuite();
  
  let caseIds;
  let seeds;
  
  if (split === 'core') {
    caseIds = suite.splits.core.cases;
    seeds = suite.seeds?.core || [1, 2, 3];
  } else if (split === 'full') {
    caseIds = suite.splits.full.cases;
    seeds = suite.seeds?.full || [1, 2, 3, 4, 5];
  } else if (split === 'legacy') {
    caseIds = suite.splits.legacy.cases;
    seeds = [1, 2, 3];
  } else {
    console.error(`Unknown split: ${split}`);
    process.exit(1);
  }
  
  const episodes = [];
  for (const caseId of caseIds) {
    for (const seed of seeds) {
      for (const config of configs) {
        episodes.push({ caseId, seed, config });
      }
    }
  }
  
  console.log(`Benchmark Plan`);
  console.log(`==============`);
  console.log(`Model: ${model}`);
  console.log(`Split: ${split}`);
  console.log(`Configs: ${configs.join(', ')}`);
  console.log(`Cases: ${caseIds.length}`);
  console.log(`Seeds: ${seeds.join(', ')}`);
  console.log(`Total episodes: ${episodes.length}`);
  console.log('');
  
  if (dryRun) {
    console.log('Dry run - no episodes will be executed.');
    console.log('');
    console.log('Episodes:');
    for (const ep of episodes.slice(0, 10)) {
      console.log(`  ${ep.caseId} seed ${ep.seed} config ${ep.config}`);
    }
    if (episodes.length > 10) {
      console.log(`  ... and ${episodes.length - 10} more`);
    }
    return;
  }
  
  console.log('This runner generates episode manifests for external agent execution.');
  console.log('Each model must run through BENCH_AGENT_INSTRUCTIONS.md using the CLI.');
  console.log('');
  
  const manifest = {
    model,
    split,
    configs,
    seeds,
    cases: caseIds,
    episodes: episodes.map(ep => ({
      case_id: ep.caseId,
      seed: ep.seed,
      config: ep.config,
      command: `node bench/agent-cli.mjs start --model ${model} --case ${ep.caseId} --seed ${ep.seed} --config ${ep.config}`,
    })),
    generated_at: new Date().toISOString(),
  };
  
  const manifestPath = `results/agents/${model}/manifest.json`;
  if (!existsSync(`results/agents/${model}`)) {
    await mkdir(`results/agents/${model}`, { recursive: true });
  }
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  
  console.log(`Manifest written to: ${manifestPath}`);
  console.log('');
  console.log('To run the benchmark:');
  console.log('1. Give the agent BENCH_AGENT_INSTRUCTIONS.md');
  console.log('2. Have it execute each episode from the manifest');
  console.log('3. Run: node bench/score.mjs');
}

main().catch(console.error);
