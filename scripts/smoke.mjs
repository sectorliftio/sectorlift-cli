import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const bin = fileURLToPath(new URL('../bin/sectorlift.js', import.meta.url));

function execute(args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [bin, ...args]);
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (s) => { stdout += s; });
    child.stderr.setEncoding('utf8').on('data', (s) => { stderr += s; });
    child.on('error', (error) => resolve({ code: 1, stdout, stderr: error.message }));
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

const cases = [
  [['info']],
  [['services', '--limit', '2']],
  [['agents', 'atlas']],
  [['how-it-works']],
  [['booking']],
  [['audit']],
  [['blog', '--limit', '2']],
  [['faqs', '--limit', '2']],
  [['search', 'sales coaching', '--limit', '2']],
  [['page', '/how-we-work']],
  [['contact']],
  [['ask', 'onboarding', '--limit', '1']],
  [['offers', '--limit', '1']],
  [['team', '--availability', 'core', '--all']],
  [['blog', '--all']],
  [['--help']],
  [['--version']],
];
const failures = [
  [['page', '/this-page-does-not-exist-sectorlift-cli'], 1],
  [['unknown-command'], 2],
];

let failed = 0;
for (const [args] of cases) {
  const modes = args[0].startsWith('--') ? ['text'] : ['json', 'text'];
  let ok = true;
  const problems = [];
  for (const mode of modes) {
    const r = await execute(mode === 'json' ? [...args, '--json'] : args);
    if (r.code !== 0 || !r.stdout.trim() || r.stderr.trim()) {
      ok = false;
      problems.push(mode + ': exit ' + r.code + ' ' + r.stderr.trim());
    }
    if (mode === 'json') {
      try { JSON.parse(r.stdout); } catch {
        ok = false;
        problems.push('invalid JSON output');
      }
    }
  }
  if (!ok) failed++;
  console.log((ok ? 'PASS ' : 'FAIL ') + 'sectorlift ' + args.map((a) => /\s/.test(a) ? JSON.stringify(a) : a).join(' ') +
    (modes.length === 2 ? ' (text and JSON)' : '') + (problems.length ? ' — ' + problems.join('; ') : ''));
}
for (const [args, expected] of failures) {
  const r = await execute([...args, '--json']);
  let parsed;
  try { parsed = JSON.parse(r.stderr); } catch { parsed = null; }
  const ok = r.code === expected && !r.stdout && parsed?.error;
  if (!ok) failed++;
  console.log((ok ? 'PASS ' : 'FAIL ') + 'sectorlift ' + args.join(' ') + ' --json (expected exit ' + expected + ', got ' + r.code + ')');
}
console.log(failed ? failed + ' live check(s) failed.' : 'All live checks passed.');
process.exitCode = failed ? 1 : 0;
