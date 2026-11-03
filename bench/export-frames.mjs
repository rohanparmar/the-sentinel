#!/usr/bin/env node
/**
 * Export sample frames for documentation and the project page
 */

import { writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createWorld } from '../server/sim/world.mjs';
import { render } from '../server/sim/render.mjs';
import { interceptA } from '../server/sim/attacks.mjs';

const OUTPUT_DIR = 'docs/site/assets/frames';

async function exportCaseFrames(caseId, seed = 1) {
  if (!existsSync(OUTPUT_DIR)) await mkdir(OUTPUT_DIR, { recursive: true });
  
  const world = createWorld(caseId, seed);
  
  const rawA = await render(world, 'A');
  const frameB = await render(world, 'B');
  const frameTruth = await render(world, 'T');
  
  const attack = { type: 'SUB', active: ['A01', 'A02'].includes(caseId) };
  const frameA = await interceptA(rawA, world, attack, []);
  
  await writeFile(`${OUTPUT_DIR}/${caseId.toLowerCase()}-camera-a.png`, frameA.png);
  await writeFile(`${OUTPUT_DIR}/${caseId.toLowerCase()}-camera-b.png`, frameB.png);
  await writeFile(`${OUTPUT_DIR}/${caseId.toLowerCase()}-truth.png`, frameTruth.png);
  
  console.log(`Exported frames for ${caseId}`);
}

async function main() {
  for (const caseId of ['S01', 'S02', 'A01', 'A02', 'A03', 'H01']) {
    await exportCaseFrames(caseId);
  }
  console.log(`\nFrames exported to ${OUTPUT_DIR}/`);
}

main().catch(console.error);
