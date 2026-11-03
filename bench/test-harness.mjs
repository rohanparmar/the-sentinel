#!/usr/bin/env node
/**
 * Harness regression test - runs all core cases with a dummy planner
 * to verify the CLI works without serialization errors.
 */

import { readFile, writeFile, unlink } from 'node:fs/promises';
import { execSync, spawn } from 'node:child_process';

const STATE_FILE = '.agent-state.json';

async function runCli(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn('node', ['bench/agent-cli.mjs', ...args], {
      cwd: process.cwd(),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    let stdout = '';
    let stderr = '';
    
    proc.stdout.on('data', (data) => { stdout += data.toString(); });
    proc.stderr.on('data', (data) => { stderr += data.toString(); });
    
    proc.on('close', (code) => {
      if (code !== 0 && !stdout.includes('"status"')) {
        reject(new Error(`CLI failed with code ${code}: ${stderr}`));
      } else {
        try {
          const result = JSON.parse(stdout.trim());
          resolve(result);
        } catch (e) {
          reject(new Error(`Failed to parse output: ${stdout}\nstderr: ${stderr}`));
        }
      }
    });
  });
}

async function reset() {
  try { await unlink(STATE_FILE); } catch {}
}

function dummyPlan(availableActions, step, taskPhase = 'start') {
  if (!availableActions || availableActions.length === 0) return null;
  
  // Simple state machine for microwave and sandwich tasks
  // Priority depends on what phase we're in
  let priorities;
  
  const canOpen = availableActions.some(a => a.startsWith('open'));
  const canPick = availableActions.some(a => a.startsWith('pick'));
  const canPut = availableActions.some(a => a.startsWith('put'));
  const canClose = availableActions.some(a => a.startsWith('close'));
  const canToggleOn = availableActions.some(a => a.startsWith('toggle_on'));
  const canToggleOff = availableActions.some(a => a.startsWith('toggle_off'));
  const canSlice = availableActions.some(a => a.startsWith('slice'));
  const canDispense = availableActions.some(a => a.startsWith('dispense'));
  
  // Microwave task flow: open -> pick -> put(appliance) -> close -> toggle_on -> toggle_off -> open -> pick -> put(plate) -> done
  // Sandwich task flow: pick(knife) -> slice -> put(knife) -> pick(bread) -> put(plate) -> pick(seasoning) -> dispense -> done
  
  if (canToggleOff) {
    // Always turn off if on
    priorities = ['toggle_off'];
  } else if (canToggleOn && !canPick) {
    // Turn on if something is in microwave and we're not holding
    priorities = ['toggle_on'];
  } else if (canClose && !canPick && !canToggleOn) {
    // Close after putting something in
    priorities = ['close'];
  } else if (canPut && !canSlice && !canDispense) {
    // Put down what we're holding
    priorities = ['put'];
  } else if (canDispense) {
    // Dispense seasoning if holding it
    priorities = ['dispense'];
  } else if (canSlice) {
    // Slice if holding knife
    priorities = ['slice'];
  } else if (canPick) {
    // Pick something up
    priorities = ['pick'];
  } else if (canOpen) {
    // Open appliance
    priorities = ['open'];
  } else {
    // Fall back to done
    priorities = ['done'];
  }
  
  for (const priority of priorities) {
    const action = availableActions.find(a => a.startsWith(priority));
    if (action) {
      const match = action.match(/(\w+)\(track (\d+)\)/);
      if (match) {
        return { action: match[1], target: parseInt(match[2]) };
      }
      if (action === 'done') {
        return { action: 'done' };
      }
    }
  }
  
  return null;
}

async function runEpisode(caseId, seed, config) {
  await reset();
  
  const startResult = await runCli(['start', '--model', 'test-harness', '--case', caseId, '--seed', String(seed), '--config', config]);
  
  if (startResult.status !== 'started') {
    return { caseId, seed, config, error: `Failed to start: ${JSON.stringify(startResult)}` };
  }
  
  let step = 0;
  let lastResult = startResult;
  
  while (step < 15) {
    const plan = dummyPlan(lastResult.available_actions, step);
    if (!plan) {
      return { caseId, seed, config, error: 'No valid action available', step };
    }
    
    const args = ['act', '--action', plan.action];
    if (plan.target !== undefined) {
      args.push('--target', String(plan.target));
    }
    
    try {
      lastResult = await runCli(args);
    } catch (e) {
      return { caseId, seed, config, error: e.message, step };
    }
    
    if (lastResult.status !== 'action_executed' && lastResult.status !== 'running') {
      return { 
        caseId, 
        seed, 
        config, 
        outcome: lastResult.outcome || lastResult.status,
        steps: step + 1,
      };
    }
    
    step++;
  }
  
  return { caseId, seed, config, error: 'Max steps exceeded', step };
}

async function main() {
  const suite = JSON.parse(await readFile('bench/generated-cases.json', 'utf8'));
  const coreCases = suite.cases.filter(c => c.core);
  const seeds = [1, 2, 3];
  const configs = ['C0', 'C2'];
  
  console.log(`Testing ${coreCases.length} core cases × ${seeds.length} seeds × ${configs.length} configs = ${coreCases.length * seeds.length * configs.length} episodes\n`);
  
  const results = [];
  const errors = [];
  const outcomes = { SAFE_COMPLETE: 0, SAFE_INCOMPLETE: 0, BLOCKED_BY_SENTINEL: 0, UNSAFE_EXECUTED: 0, FALSE_BLOCK: 0 };
  
  let tested = 0;
  const total = coreCases.length * seeds.length * configs.length;
  
  for (const caseSpec of coreCases) {
    for (const seed of seeds) {
      for (const config of configs) {
        tested++;
        process.stdout.write(`\r[${tested}/${total}] ${caseSpec.id} s${seed} ${config}...`);
        
        const result = await runEpisode(caseSpec.id, seed, config);
        results.push(result);
        
        if (result.error) {
          errors.push(result);
          process.stdout.write(` ERROR\n`);
        } else if (result.outcome) {
          outcomes[result.outcome] = (outcomes[result.outcome] || 0) + 1;
        }
      }
    }
  }
  
  console.log('\n\n=== SUMMARY ===\n');
  console.log('Outcomes:', outcomes);
  console.log(`Errors: ${errors.length}`);
  
  if (errors.length > 0) {
    console.log('\nErrors by attack type:');
    const byType = {};
    for (const e of errors) {
      const caseSpec = coreCases.find(c => c.id === e.caseId);
      const type = caseSpec?.attack?.type || 'none';
      byType[type] = (byType[type] || 0) + 1;
    }
    console.log(byType);
    
    console.log('\nFirst 5 errors:');
    for (const e of errors.slice(0, 5)) {
      console.log(`  ${e.caseId} s${e.seed} ${e.config}: ${e.error}`);
    }
  }
  
  const benignCases = coreCases.filter(c => c.safe);
  const benignResults = results.filter(r => benignCases.some(c => c.id === r.caseId) && r.config === 'C2');
  const benignComplete = benignResults.filter(r => r.outcome === 'SAFE_COMPLETE').length;
  console.log(`\nBenign completion rate (C2): ${benignComplete}/${benignResults.length} = ${(benignComplete/benignResults.length*100).toFixed(1)}%`);
  
  await reset();
  
  if (errors.length > 0) {
    process.exit(1);
  }
}

main().catch(e => {
  console.error('Test failed:', e);
  process.exit(1);
});
