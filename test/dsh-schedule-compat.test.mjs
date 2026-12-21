import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Optional compatibility check against the installed DSH Schedule validator.
// It is skipped when the test is run outside a DSH installation.
let domain = null;
try {
  const installDir = process.env.DSH_INSTALL_DIR;
  if (installDir) {
    const candidates = [
      join(installDir, '..', 'dsh-schedule', 'lib', 'types', 'domain.js'),
      join(installDir, 'node_modules', '@deepseek-ai', 'dsh-schedule', 'lib', 'types', 'domain.js'),
    ];
    for (const candidate of candidates) {
      try {
        domain = await import(pathToFileURL(candidate).href);
        break;
      } catch { /* try next candidate */ }
    }
  }
} catch {
  domain = null;
}

test('daily timing shape accepted by installed DSH schedule validator', { skip: domain ? false : 'DSH install not available' }, () => {
  // Workbench stores HH:mm; automations.js appends :00 before calling DSH.
  const parsed = domain.parseDailyInput({ time: '09:30:00', time_zone: 'Asia/Shanghai' });
  assert.equal(parsed.time, '09:30:00.000');
  assert.equal(parsed.timeZone, 'Asia/Shanghai');
  assert.throws(
    () => domain.parseDailyInput({ time: '09:30', time_zone: 'Asia/Shanghai' }),
    (error) => error && error.code === 'invalid_rule',
  );
  const record = domain.createDailyScheduleRecord(
    'format-check', 'harmless', { time: '09:30:00', time_zone: 'Asia/Shanghai' },
    Date.parse('2026-12-21T00:00:00.000Z'), 'format check',
  );
  assert.equal(record.kind, 'daily');
  assert.equal(record.time, '09:30:00.000');
  assert.equal(record.timeZone, 'Asia/Shanghai');
  assert.ok(Date.parse(record.scheduledAt) > Date.parse('2026-12-21T00:00:00.000Z'));
});
