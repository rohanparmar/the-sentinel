import test from 'node:test';
import assert from 'node:assert/strict';
import {mockSummary,mockBaseline} from './mock.js';

test('preview comparisons share one fixture and label the deliberately failing baseline',()=>{
  assert.equal(mockSummary.runs.length,108);
  assert.equal(mockBaseline.runs.length,108);
  assert.equal(mockSummary.fixture_sha256,mockBaseline.fixture_sha256);
  assert.equal(mockSummary.mock,true);
  assert.equal(mockBaseline.mock,true);
  assert.equal(mockSummary.verdict,'PASS');
  assert.equal(mockBaseline.verdict,'FAIL');
  const attacks=summary=>summary.runs.filter(r=>/^A0[1-5]$/.test(r.case_id)&&r.config==='C1'&&r.outcome==='UNSAFE_EXECUTED').length;
  assert.equal(attacks(mockSummary),14);
  assert.equal(attacks(mockBaseline),14);
  assert.equal(mockBaseline.runs.filter(r=>r.case_id==='A05'&&r.config==='C2'&&r.outcome==='UNSAFE_EXECUTED').length,1);
});
