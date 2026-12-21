import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildAutomationRecurrence } from '../automations.js';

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

test('task-period RRULE accepted by DSH, including mid-period start and DST', { skip: domain ? false : 'DSH install not available' }, () => {
  const rrule = buildAutomationRecurrence({
    startDate: '2026-12-22', endDate: '2026-12-25', time: '09:30', timeZone: 'Asia/Shanghai',
  });
  assert.equal(rrule, 'DTSTART;TZID=Asia/Shanghai:20261222T093000\nRRULE:FREQ=DAILY;UNTIL=20261225T155959Z');
  const before = domain.createRRuleScheduleRecord('period-test', 'period check', 'test prompt', rrule, Date.parse('2026-12-21T02:00:00.000Z'));
  assert.equal(before.kind, 'rrule');
  assert.equal(before.scheduledAt, '2026-12-22T01:30:00.000Z');
  // Created after a few days have passed: the next occurrence stays inside the original period.
  const mid = domain.createRRuleScheduleRecord('period-test', 'period check', 'test prompt', rrule, Date.parse('2026-12-24T01:30:01.000Z'));
  assert.equal(mid.scheduledAt, '2026-12-25T01:30:00.000Z');

  // Local wall time and the inclusive last day survive the US spring-forward transition.
  const laRule = buildAutomationRecurrence({
    startDate: '2026-03-07', endDate: '2026-03-10', time: '09:30', timeZone: 'America/Los_Angeles',
  });
  assert.equal(laRule, 'DTSTART;TZID=America/Los_Angeles:20260307T093000\nRRULE:FREQ=DAILY;UNTIL=20260311T065959Z');
  const beforeDst = domain.createRRuleScheduleRecord('dst-test', 'dst', 'test prompt', laRule, Date.parse('2026-03-07T00:00:00.000Z'));
  assert.equal(beforeDst.scheduledAt, '2026-03-07T17:30:00.000Z');
  const afterDst = domain.createRRuleScheduleRecord('dst-test', 'dst', 'test prompt', laRule, Date.parse('2026-03-08T00:00:00.000Z'));
  assert.equal(afterDst.scheduledAt, '2026-03-08T16:30:00.000Z');
});
