const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const run = promisify(execFile);

test('the actual approval workflow jq command formats every API outcome', async () => {
  const workflow = fs.readFileSync('.github/workflows/ebay-archive.yml', 'utf8');
  const filter = workflow.match(/jq -r '([^']+)' venus-review.json/)[1];
  for (const [response, expected] of [
    [{ approved: 3, decisionDate: '2026-10-09' }, 'Saved 3 approvals for 2026-10-09.'],
    [{ approved: 0, reason: 'No eligible items.' }, 'No approvals saved: No eligible items.'],
    [{ approved: 0 }, 'No approvals saved: unknown reason'],
    [{ skipped: true, reason: 'Not due yet.' }, 'Not due yet.'],
    [{ alreadyRan: true }, 'Today’s approvals are already saved.'],
  ]) {
    const { stdout: result } = await run('jq', ['-n', '-r', '--argjson', 'response', JSON.stringify(response), '$response | (' + filter + ')'], { encoding: 'utf8', timeout: 5000 });
    assert.ok(result.includes(expected), result);
  }
});
