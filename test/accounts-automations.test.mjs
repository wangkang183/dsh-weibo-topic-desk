import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createWeiboStore,
  localDateInZone,
  buildAutomationSchedulePrompt,
} from '../store.js';
import { createAutomationManager } from '../automations.js';
import { createTools } from '../tools.js';

const VALID_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR4AWPcAgQMQMDEAAUAK84C1D4gczgAAAAASUVORK5CYII=',
  'base64',
);
const DAILY_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?$/;

function tempEnv() {
  const root = mkdtempSync(join(tmpdir(), 'weibo-auto-test-'));
  const store = createWeiboStore({ dataDir: join(root, 'data') });
  return { root, store, cleanup() { rmSync(root, { recursive: true, force: true }); } };
}

function fakeSchedule(options = {}) {
  let sequence = 0;
  const tasks = new Map();
  const calls = { create: 0, edit: 0, list: 0, catalog: 0, view: 0 };
  function checkRequest(request) {
    const timing = request && request.timing;
    if (timing && timing.kind === 'daily' && !DAILY_TIME.test(String(timing.daily && timing.daily.time))) {
      const error = new Error('daily must contain time HH:mm:ss');
      error.code = 'invalid_rule';
      throw error;
    }
    if (timing && timing.kind === 'rrule' && !/^DTSTART;TZID=[^:]+:\d{8}T\d{6}\nRRULE:FREQ=DAILY;UNTIL=\d{8}T\d{6}Z$/.test(String(timing.rrule || ''))) {
      const error = new Error('invalid RRULE daily period');
      error.code = 'invalid_rule';
      throw error;
    }
  }
  const api = {
    tasks,
    calls,
    async create(request) {
      calls.create += 1;
      if (options.failCreate) throw new Error('creation provider unavailable');
      checkRequest(request);
      const id = `SC-${++sequence}`;
      const entry = {
        id,
        status: 'active',
        title: request.title,
        prompt: request.prompt,
        timing: request.timing,
        target: request.target,
        scheduledAt: '2026-12-22T01:30:00.000Z',
        createdAt: '2026-12-21T01:00:00.000Z',
        updatedAt: '2026-12-21T01:00:00.000Z',
      };
      tasks.set(id, entry);
      return { ...entry };
    },
    async edit(request) {
      calls.edit += 1;
      const entry = tasks.get(request.id);
      if (!entry) return { id: request.id, code: 'schedule_not_found' };
      if (request.action === 'delete') {
        tasks.delete(request.id);
        return { id: request.id, deleted: true };
      }
      if (request.patch.timing) {
        checkRequest({ timing: request.patch.timing });
        entry.timing = request.patch.timing;
      }
      if (request.patch.title !== undefined) entry.title = request.patch.title;
      if (request.patch.prompt !== undefined) entry.prompt = request.patch.prompt;
      if (typeof request.patch.active === 'boolean') entry.status = request.patch.active ? 'active' : 'paused';
      return { ...entry };
    },
    async list() {
      calls.list += 1;
      return { items: [...tasks.values()].map((entry) => ({ ...entry })), total: tasks.size };
    },
    async view(request) {
      calls.view += 1;
      const entry = tasks.get(request.id);
      return entry ? { ...entry } : { id: request.id, code: 'schedule_not_found' };
    },
    deliver(id, scheduledAt, deliveredAt = scheduledAt) {
      const entry = tasks.get(id);
      if (!entry) throw new Error('fake schedule task not found');
      entry.lastDelivery = {
        scheduledAt,
        deliveredAt,
        messageId: `M-${++sequence}`,
        targetSessionId: 'S-fake',
      };
    },
  };
  if (!options.noCatalog) {
    api.catalog = async () => {
      calls.catalog += 1;
      return [...tasks.values()].map((entry) => ({ ...entry }));
    };
  }
  return api;
}

function readyAccount(store, nickname = '摄影小号', name = '摄影号') {
  const account = store.addAccount({ nickname, name, note: 'Chrome 第二个窗口' }).account;
  return store.reportAccount({ accountId: account.id, status: 'ready' }).account;
}

const TEST_PERIOD = { startDate: '2026-12-22', endDate: '2099-12-31' };

test('accounts: add, duplicate guard, pending gate, verify-to-ready, rename reset and report errors', () => {
  const { store, cleanup } = tempEnv();
  try {
    const pending = store.addAccount({ nickname: ' 摄影小号 ', name: '摄影号', note: '备注' }).account;
    assert.match(pending.id, /^AC-[0-9A-F]{6}$/);
    assert.equal(pending.nickname, '摄影小号');
    assert.equal(pending.status, 'pending');
    assert.throws(() => store.addAccount({ nickname: '摄影小号' }), /已经登记/);

    assert.throws(
      () => store.createJob({ type: 'publish', topicName: '摄影', content: '早安', confirmed: true, accountId: pending.id }),
      /尚未就绪/,
    );
    const check = store.createJob({ type: 'account_check', accountId: pending.id }).job;
    assert.equal(check.type, 'account_check');
    assert.equal(check.accountNickname, '摄影小号');
    assert.equal(check.topicName, '');
    assert.match(check.prompt, /切换账号/);
    assert.match(check.prompt, /weibo_account_report/);
    assert.match(check.prompt, /不发文、不点赞、不评论/);
    assert.doesNotMatch(check.prompt, /打开超话主页/);
    assert.throws(
      () => store.createJob({ type: 'account_check', accountId: 'AC-NOPE' }),
      /找不到要校验的账号/,
    );
    assert.throws(() => store.createJob({ type: 'account_check' }), /accountId/);
    assert.throws(
      () => store.updateAccount({ id: pending.id, nickname: '不能改' }),
      /待执行\/执行中/,
    );

    const ready = store.reportAccount({ accountId: pending.id, status: 'ready', error: 'should clear' }).account;
    assert.equal(ready.status, 'ready');
    assert.equal(ready.lastError, '');
    assert.ok(ready.lastCheckedAt);
    assert.ok(ready.lastReadyAt);
    const publish = store.createJob({
      type: 'publish', topicName: '摄影', content: '早安', confirmed: true, accountId: pending.id,
    }).job;
    assert.equal(publish.accountId, pending.id);
    assert.equal(publish.accountNickname, '摄影小号');
    assert.match(publish.prompt, /执行账号：摄影小号/);
    assert.match(publish.prompt, /选择昵称与「摄影小号」完全一致的账号/);
    assert.match(publish.prompt, /weibo_account_report/);

    // Account-check job has a queued snapshot too: rename is blocked until it ends.
    assert.throws(
      () => store.updateAccount({ id: pending.id, nickname: '摄影主号' }),
      /待执行\/执行中/,
    );
    store.updateJob({ jobId: check.id, status: 'cancelled' });
    store.updateJob({ jobId: publish.id, status: 'cancelled' });
    const renamed = store.updateAccount({ id: pending.id, nickname: '摄影主号', name: '主号', note: '换备注' }).account;
    assert.equal(renamed.nickname, '摄影主号');
    assert.equal(renamed.status, 'pending');
    assert.equal(renamed.lastCheckedAt, '');
    store.reportAccount({ accountId: pending.id, status: 'expired', error: '登录页要求扫码' });
    const listed = store.listAccounts().accounts;
    assert.equal(listed.length, 1);
    assert.equal(listed[0].status, 'expired');
    assert.match(listed[0].lastError, /扫码/);
    assert.throws(() => store.reportAccount({ accountId: pending.id, status: 'unknown' }), /只能是 pending/);
    assert.equal(store.viewState().stats.accounts, 1);
    assert.equal(store.viewState().stats.accountsReady, 0);
  } finally {
    cleanup();
  }
});

test('account_check completion needs evidence, account report and unchanged nickname snapshot', () => {
  const { root, store, cleanup } = tempEnv();
  try {
    const account = store.addAccount({ nickname: '摄影小号' }).account;
    const job = store.createJob({ type: 'account_check', accountId: account.id }).job;
    store.updateJob({ jobId: job.id, status: 'running' });
    assert.throws(() => store.updateJob({ jobId: job.id, status: 'done', summary: '已切换' }), /weibo_evidence_archive/);
    const png = join(root, 'account.png');
    writeFileSync(png, VALID_PNG);
    const shot = store.archiveEvidence({ jobId: job.id, filePath: png, title: '账号校验：摄影小号', purpose: 'context' });
    assert.equal(shot.evidence.purpose, 'context');
    assert.throws(
      () => store.updateJob({ jobId: job.id, status: 'done', summary: '已切换但忘了回写账号状态' }),
      /weibo_account_report/,
    );
    store.reportAccount({ accountId: account.id, status: 'ready' });
    const done = store.updateJob({ jobId: job.id, status: 'done', summary: '已切换到摄影小号并核实昵称' }).job;
    assert.equal(done.status, 'done');
    assert.equal(done.verified, undefined);
  } finally {
    cleanup();
  }
});

test('a queued job with a stale/legacy nickname snapshot is refused before it can start', () => {
  const { store, cleanup } = tempEnv();
  try {
    const account = readyAccount(store);
    const job = store.createJob({ type: 'like', topicName: '摄影', targetUrl: 'https://weibo.com/123/ABC', confirmed: true, accountId: account.id }).job;
    // Simulate an upgrade/legacy state where the ledger nickname changed outside the normal guarded path.
    const file = join(store.dataDir, 'state.json');
    const data = JSON.parse(readFileSync(file, 'utf8'));
    data.accounts[0].nickname = '改名后的账号';
    data.accounts[0].status = 'ready';
    writeFileSync(file, JSON.stringify(data));
    assert.throws(
      () => store.updateJob({ jobId: job.id, status: 'running' }),
      /昵称已变更/,
    );
    assert.equal(store.jobDetail(job.id).job.status, 'queued');
  } finally {
    cleanup();
  }
});

test('daily automation manager: create, catalog describe, update, pause/resume, rollback and delete', async () => {
  const { store, cleanup } = tempEnv();
  try {
    const account = readyAccount(store);
    const schedule = fakeSchedule();
    const manager = createAutomationManager({
      store, getSchedule: () => schedule, getWorkspace: () => 'C:\\Users\\demo\\weibo-workspace',
    });
    const { automation } = await manager.create({
      type: 'publish', accountId: account.id, title: '摄影号早安分享', topicName: '摄影', content: '早安，今天也要记录生活。',
      time: '09:30', timeZone: 'Asia/Shanghai', ...TEST_PERIOD, confirmed: true,
    });
    assert.match(automation.id, /^AU-[0-9A-F]{6}$/);
    assert.match(automation.scheduleId, /^SC-/);
    assert.equal(automation.time, '09:30');
    assert.equal(automation.accountNickname, '摄影小号');
    assert.equal(automation.active, true);
    assert.equal(schedule.tasks.size, 1);
    const task = schedule.tasks.get(automation.scheduleId);
    // The task period is encoded as a local DTSTART + inclusive UNTIL rule.
    assert.deepEqual(task.timing, {
      kind: 'rrule',
      rrule: 'DTSTART;TZID=Asia/Shanghai:20261222T093000\nRRULE:FREQ=DAILY;UNTIL=20991231T155959Z',
    });
    assert.deepEqual(task.target, { kind: 'new', create: { cwd: 'C:\\Users\\demo\\weibo-workspace' } });
    assert.match(task.prompt, new RegExp(automation.id));
    assert.match(task.prompt, /weibo_automation_run/);
    assert.match(task.prompt, /occurrence_at/);
    assert.match(task.prompt, /occurrenceAt/);
    assert.match(task.prompt, /outcome="duplicate"/);
    assert.ok(task.title.includes('摄影号早安分享'));
    const schedulePrompt = buildAutomationSchedulePrompt(automation);
    assert.match(schedulePrompt, /只调用一次/);
    assert.match(schedulePrompt, /原样复制 occurrence_at/);

    const described = await manager.describe();
    assert.equal(described.schedulerAvailable, true);
    assert.equal(described.automations.length, 1);
    assert.equal(described.automations[0].runtime.status, 'active');
    assert.equal(described.automations[0].runtime.scheduledAt, '2026-12-22T01:30:00.000Z');
    assert.ok(schedule.calls.catalog >= 1, 'describe prefers schedule.catalog()');
    const offlineManager = createAutomationManager({ store, getSchedule: () => null, getWorkspace: () => '' });
    const offline = await offlineManager.describe();
    assert.equal(offline.schedulerAvailable, false);
    assert.equal(offline.automations[0].runtime.status, 'unavailable');
    await assert.rejects(
      () => offlineManager.create({ type: 'like', accountId: account.id, topicName: '摄影', targetUrl: 'https://weibo.com/123/ABC', time: '10:00', timeZone: 'Asia/Shanghai', ...TEST_PERIOD, confirmed: true }),
      /定时服务当前不可用/,
    );

    // Renaming with no active jobs keeps automation + stored schedule coherent.
    const renamedPending = store.updateAccount({ id: account.id, nickname: '摄影新号' }).account;
    assert.equal(renamedPending.status, 'pending');
    assert.equal(store.getAutomation(automation.id).automation.accountNickname, '摄影新号');
    assert.doesNotMatch(schedule.tasks.get(automation.scheduleId).prompt, /摄影小号|摄影新号/);
    store.reportAccount({ accountId: account.id, status: 'ready' });
    store.updateAccount({ id: account.id, nickname: '摄影小号' });
    store.reportAccount({ accountId: account.id, status: 'ready' });
    assert.equal(store.getAutomation(automation.id).automation.accountNickname, '摄影小号');

    // Validation failures do not create schedule rows.
    await assert.rejects(
      () => manager.create({ type: 'like', accountId: account.id, topicName: '摄影', targetUrl: 'https://weibo.com/123/ABC', time: '25:00', timeZone: 'Asia/Shanghai', ...TEST_PERIOD, confirmed: true }),
      /HH:mm/,
    );
    await assert.rejects(
      () => manager.create({ type: 'like', accountId: account.id, topicName: '摄影', targetUrl: 'https://weibo.com/123/ABC', time: '10:00', timeZone: 'Mars/Olympus', ...TEST_PERIOD, confirmed: true }),
      /IANA 时区/,
    );
    await assert.rejects(
      () => manager.create({ type: 'like', accountId: account.id, topicName: '摄影', targetUrl: 'https://weibo.com/123/ABC', time: '10:00', timeZone: 'Asia/Shanghai', ...TEST_PERIOD }),
      /明确确认/,
    );
    await assert.rejects(
      () => manager.create({ type: 'like', accountId: account.id, topicName: '摄影', targetUrl: 'https://weibo.com/123/ABC', time: '10:00', timeZone: 'Asia/Shanghai', startDate: '2026-12-26', endDate: '2026-12-25', confirmed: true }),
      /结束日期不能早于开始日期/,
    );
    await assert.rejects(
      () => manager.create({ type: 'like', accountId: account.id, topicName: '摄影', targetUrl: 'https://weibo.com/123/ABC', time: '10:00', timeZone: 'Asia/Shanghai', startDate: '2026-12-22', endDate: '', confirmed: true }),
      /结束日期/,
    );
    assert.equal(schedule.tasks.size, 1);

    const updated = await manager.update({
      id: automation.id, type: 'comment', accountId: account.id, title: '摄影号每天评论', topicName: '摄影',
      topicUrl: 'https://weibo.com/p/100808abc/super_index', targetUrl: 'https://weibo.com/123/ABC',
      expectedSnippet: '晨光', content: '构图真舒服！', time: '20:15', timeZone: 'Asia/Shanghai', ...TEST_PERIOD, confirmed: true,
    });
    assert.equal(updated.automation.type, 'comment');
    assert.equal(updated.automation.time, '20:15');
    assert.equal(updated.automation.content, '构图真舒服！');
    assert.equal(schedule.tasks.get(automation.scheduleId).timing.kind, 'rrule');
    assert.match(schedule.tasks.get(automation.scheduleId).timing.rrule, /T201500\n/);
    assert.ok(schedule.tasks.get(automation.scheduleId).title.includes('20:15'));
    assert.ok(schedule.calls.edit >= 1);

    const paused = await manager.setActive({ id: automation.id, active: false });
    assert.equal(paused.automation.active, false);
    assert.equal(schedule.tasks.get(automation.scheduleId).status, 'paused');
    assert.equal((await manager.describe()).automations[0].runtime.status, 'paused');
    const resumed = await manager.setActive({ id: automation.id, active: true });
    assert.equal(resumed.automation.active, true);
    assert.equal(schedule.tasks.get(automation.scheduleId).status, 'active');

    // A deleted DSH task is reported as missing (not silently recreated).
    schedule.tasks.delete(automation.scheduleId);
    const missing = await manager.describe();
    assert.equal(missing.automations[0].runtime.status, 'missing');
    schedule.tasks.set(automation.scheduleId, task);
    await manager.remove({ id: automation.id });
    assert.equal(schedule.tasks.size, 0);
    assert.equal(store.viewState().automations.length, 0);

    // A finished period is reported and cannot be re-enabled without extending it.
    const past = await manager.create({
      type: 'like', accountId: account.id, title: '已结束周期', topicName: '摄影', targetUrl: 'https://weibo.com/123/ABC',
      time: '10:00', timeZone: 'Asia/Shanghai', startDate: '2020-01-01', endDate: '2020-01-02', confirmed: true,
    });
    const pastDescribed = await manager.describe();
    assert.equal(pastDescribed.automations[0].runtime.periodState, 'ended');
    await manager.setActive({ id: past.automation.id, active: false });
    await assert.rejects(
      () => manager.setActive({ id: past.automation.id, active: true }),
      /任务周期已于 2020-01-02 结束/,
    );
    await manager.remove({ id: past.automation.id });
    assert.equal(schedule.tasks.size, 0);

    const failing = fakeSchedule({ failCreate: true });
    const manager2 = createAutomationManager({ store, getSchedule: () => failing, getWorkspace: () => '' });
    await assert.rejects(
      () => manager2.create({ type: 'like', accountId: account.id, topicName: '摄影', targetUrl: 'https://weibo.com/123/ABC', time: '10:00', timeZone: 'Asia/Shanghai', ...TEST_PERIOD, confirmed: true }),
      /创建每日定时失败/,
    );
    assert.equal(store.viewState().automations.length, 0);
  } finally {
    cleanup();
  }
});

test('daily run: occurrence-bound dedupe, stale occurrence rejection, ready-account gate and delete protection', async () => {
  const { store, cleanup } = tempEnv();
  try {
    const account = readyAccount(store);
    const schedule = fakeSchedule();
    const manager = createAutomationManager({ store, getSchedule: () => schedule, getWorkspace: () => undefined });
    const { automation } = await manager.create({
      type: 'publish', accountId: account.id, title: '早安分享', topicName: '摄影', content: '早安。',
      time: '09:30', timeZone: 'Asia/Shanghai', ...TEST_PERIOD, confirmed: true,
    });
    assert.throws(() => store.deleteAccount({ id: account.id }), /定时任务正在使用/);
    const occurrence1 = '2026-12-22T01:30:00.000Z';

    // No DSH delivery receipt exists yet: refuse instead of guessing from wall-clock/timezone.
    await assert.rejects(
      () => manager.runAutomation({ automationId: automation.id, occurrenceAt: occurrence1 }),
      /没有记录最近一次投递/,
    );
    await assert.rejects(
      () => manager.runAutomation({ automationId: automation.id }),
      /occurrenceAt/,
    );
    schedule.deliver(automation.scheduleId, occurrence1, '2026-12-22T01:30:02.000Z');
    const first = await manager.runAutomation({ automationId: automation.id, occurrenceAt: occurrence1 });
    assert.equal(first.outcome, 'created');
    assert.equal(first.occurrenceAt, occurrence1);
    assert.equal(first.job.occurrenceAt, occurrence1);
    assert.equal(first.job.automationId, automation.id);
    assert.equal(first.job.accountId, account.id);
    assert.equal(first.job.confirmed, true);
    assert.match(first.prompt, /来源：每日定时自动化/);
    assert.match(first.prompt, new RegExp(occurrence1.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(first.prompt, /选择昵称与「摄影小号」完全一致的账号/);

    // A queued job keeps the nickname snapshot: renaming is refused while it is active.
    assert.throws(
      () => store.updateAccount({ id: account.id, nickname: '摄影新号' }),
      /待执行\/执行中/,
    );

    // Changing the timezone/time must not let the same occurrence create a second public job.
    const updated = await manager.update({
      id: automation.id, type: 'publish', accountId: account.id, title: '早安分享', topicName: '摄影',
      content: '早安，洛杉矶。', time: '09:05', timeZone: 'America/Los_Angeles', ...TEST_PERIOD, confirmed: true,
    });
    assert.equal(updated.automation.timeZone, 'America/Los_Angeles');
    assert.deepEqual(schedule.tasks.get(automation.scheduleId).timing, {
      kind: 'rrule',
      rrule: 'DTSTART;TZID=America/Los_Angeles:20261222T090500\nRRULE:FREQ=DAILY;UNTIL=21000101T075959Z',
    });
    const duplicateAfterEdit = await manager.runAutomation({ automationId: automation.id, occurrenceAt: occurrence1 });
    assert.equal(duplicateAfterEdit.outcome, 'duplicate');
    assert.equal(duplicateAfterEdit.job.id, first.job.id);
    assert.equal(duplicateAfterEdit.prompt, '');

    // Even if the day's job got blocked, the same occurrence never starts another public action.
    store.updateJob({ jobId: first.job.id, status: 'running' });
    store.updateJob({ jobId: first.job.id, status: 'blocked', error: '登录失效' });
    assert.equal((await manager.runAutomation({ automationId: automation.id, occurrenceAt: occurrence1 })).outcome, 'duplicate');

    // Pausing does not turn a repeated delivery of an already-created occurrence into an error/new job.
    await manager.setActive({ id: automation.id, active: false });
    assert.equal((await manager.runAutomation({ automationId: automation.id, occurrenceAt: occurrence1 })).outcome, 'duplicate');
    const occurrence2 = '2026-12-23T17:05:00.000Z';
    schedule.deliver(automation.scheduleId, occurrence2, '2026-12-23T17:05:03.000Z');
    await assert.rejects(
      () => manager.runAutomation({ automationId: automation.id, occurrenceAt: occurrence2 }),
      /已暂停/,
    );
    await manager.setActive({ id: automation.id, active: true });
    const next = await manager.runAutomation({ automationId: automation.id, occurrenceAt: occurrence2 });
    assert.equal(next.outcome, 'created');
    assert.notEqual(next.job.id, first.job.id);
    assert.equal(next.occurrenceAt, occurrence2);

    // A stale/newly fabricated occurrence that does not match DSH's latest delivery is rejected.
    const occurrence3 = '2026-12-24T17:05:00.000Z';
    schedule.deliver(automation.scheduleId, occurrence3, '2026-12-24T17:05:04.000Z');
    await assert.rejects(
      () => manager.runAutomation({ automationId: automation.id, occurrenceAt: '2026-12-25T17:05:00.000Z' }),
      /不一致/,
    );
    assert.equal(store.listJobs({ limit: 100 }).jobs.filter((job) => job.automationId === automation.id).length, 2);

    // Account expired: no new job is silently created or switched to another account.
    store.reportAccount({ accountId: account.id, status: 'expired', error: '重新登录' });
    await assert.rejects(
      () => manager.runAutomation({ automationId: automation.id, occurrenceAt: occurrence3 }),
      /登录失效/,
    );
    assert.equal(store.listJobs({ limit: 100 }).jobs.filter((job) => job.automationId === automation.id).length, 2);
    store.reportAccount({ accountId: account.id, status: 'ready' });
    const third = await manager.runAutomation({ automationId: automation.id, occurrenceAt: occurrence3 });
    assert.equal(third.outcome, 'created');

    // After that job exists, a repeated delivery still returns duplicate even when paused + expired.
    await manager.setActive({ id: automation.id, active: false });
    store.reportAccount({ accountId: account.id, status: 'expired', error: '重新登录' });
    const lateDuplicate = await manager.runAutomation({ automationId: automation.id, occurrenceAt: occurrence3 });
    assert.equal(lateDuplicate.outcome, 'duplicate');
    assert.equal(lateDuplicate.job.id, third.job.id);

    // A delivery outside the task period is refused even when DSH says it was delivered.
    await manager.setActive({ id: automation.id, active: true });
    store.reportAccount({ accountId: account.id, status: 'ready' });
    const outsideOccurrence = '2100-01-01T17:05:00.000Z';
    schedule.deliver(automation.scheduleId, outsideOccurrence, '2100-01-01T17:05:04.000Z');
    await assert.rejects(
      () => manager.runAutomation({ automationId: automation.id, occurrenceAt: outsideOccurrence }),
      /不在任务周期 2026-12-22 至 2099-12-31 内/,
    );
    assert.equal(store.listJobs({ limit: 100 }).jobs.filter((job) => job.automationId === automation.id).length, 3);

    // Timezone helper still behaves correctly around UTC midnight.
    const instant = new Date('2026-12-21T16:30:00.000Z');
    assert.equal(localDateInZone('Asia/Shanghai', instant), '2026-12-22');
    assert.equal(localDateInZone('America/Los_Angeles', instant), '2026-12-21');

    await manager.remove({ id: automation.id });
    assert.throws(() => store.deleteAccount({ id: account.id }), /待执行\/执行中/);
    for (const job of store.listJobs({ limit: 100 }).jobs) {
      if (job.accountId === account.id && (job.status === 'queued' || job.status === 'running')) {
        store.updateJob({ jobId: job.id, status: 'cancelled' });
      }
    }
    assert.equal(store.deleteAccount({ id: account.id }).deleted, true);
  } finally {
    cleanup();
  }
});

test('promotion content variants rotate by local date, with validation', async () => {
  const { store, cleanup } = tempEnv();
  try {
    const account = readyAccount(store);
    const schedule = fakeSchedule();
    const manager = createAutomationManager({ store, getSchedule: () => schedule, getWorkspace: () => '' });
    const { automation } = await manager.create({
      type: 'publish', accountId: account.id, title: '造势文案轮换', topicName: '摄影',
      content: '主文案：今天的舞台值得期待。', variants: ['备选一：把期待写进每一次应援。', '备选二：正向安利，从一首歌开始。'],
      time: '09:00', timeZone: 'Asia/Shanghai', ...TEST_PERIOD, confirmed: true,
    });
    assert.deepEqual(automation.variants, ['备选一：把期待写进每一次应援。', '备选二：正向安利，从一首歌开始。']);
    const cases = [
      ['2026-12-22T01:00:00.000Z', '主文案：今天的舞台值得期待。'],
      ['2026-12-23T01:00:00.000Z', '备选一：把期待写进每一次应援。'],
      ['2026-12-24T01:00:00.000Z', '备选二：正向安利，从一首歌开始。'],
      ['2026-12-25T01:00:00.000Z', '主文案：今天的舞台值得期待。'],
    ];
    for (const [occurrence, expected] of cases) {
      schedule.deliver(automation.scheduleId, occurrence, occurrence);
      const run = await manager.runAutomation({ automationId: automation.id, occurrenceAt: occurrence });
      assert.equal(run.outcome, 'created');
      assert.equal(run.job.content, expected);
      assert.match(run.prompt, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
    assert.equal(store.listJobs({ limit: 20 }).jobs.filter((job) => job.automationId === automation.id).length, 4);
    await assert.rejects(
      () => manager.create({
        type: 'publish', accountId: account.id, topicName: '摄影', content: '主文案',
        variants: ['1', '2', '3', '4', '5'], time: '10:00', timeZone: 'Asia/Shanghai', ...TEST_PERIOD, confirmed: true,
      }),
      /最多填写 4 条备选/,
    );
    await assert.rejects(
      () => manager.create({
        type: 'comment', accountId: account.id, topicName: '摄影', content: '主评论', variants: ['长'.repeat(501)],
        targetUrl: 'https://weibo.com/123/ABC', time: '10:00', timeZone: 'Asia/Shanghai', ...TEST_PERIOD, confirmed: true,
      }),
      /不能超过 500 个字符/,
    );
    await manager.remove({ id: automation.id });
  } finally {
    cleanup();
  }
});

test('new agent tools expose accounts, reports, automations and occurrence-validated daily run', async () => {
  const { store, cleanup } = tempEnv();
  try {
    const schedule = fakeSchedule();
    const manager = createAutomationManager({ store, getSchedule: () => schedule, getWorkspace: () => 'C:\\ws' });
    const tools = createTools(store, manager);
    const byName = Object.fromEntries(tools.map((tool) => [tool.name, tool]));
    const createdAccount = JSON.parse(await byName.weibo_accounts.execute({}));
    assert.deepEqual(createdAccount.accounts, []);
    const added = store.addAccount({ nickname: '摄影小号' }).account;
    const reported = JSON.parse(await byName.weibo_account_report.execute({ accountId: added.id, status: 'ready' }));
    assert.equal(reported.account.status, 'ready');
    const readable = JSON.parse(await byName.weibo_accounts.execute({}));
    assert.equal(readable.accounts[0].nickname, '摄影小号');

    const checkJob = JSON.parse(await byName.weibo_job_create.execute({ type: 'account_check', accountId: added.id }));
    assert.equal(checkJob.job.type, 'account_check');
    assert.match(checkJob.job.prompt, /切换账号/);

    const auto = await manager.create({
      type: 'like', accountId: added.id, title: '每天给晨光点赞', topicName: '摄影', targetUrl: 'https://weibo.com/123/ABC',
      time: '08:00', timeZone: 'Asia/Shanghai', ...TEST_PERIOD, confirmed: true,
    });
    const listed = JSON.parse(await byName.weibo_automations.execute({}));
    assert.equal(listed.schedulerAvailable, true);
    assert.equal(listed.automations[0].id, auto.automation.id);
    assert.equal(listed.automations[0].runtime.status, 'active');
    const occurrence = '2026-12-22T00:00:00.000Z';
    schedule.deliver(auto.automation.scheduleId, occurrence, '2026-12-22T00:00:02.000Z');
    const run = JSON.parse(await byName.weibo_automation_run.execute({ automationId: auto.automation.id, occurrenceAt: occurrence }));
    assert.equal(run.outcome, 'created');
    const duplicate = JSON.parse(await byName.weibo_automation_run.execute({ automationId: auto.automation.id, occurrenceAt: occurrence }));
    assert.equal(duplicate.outcome, 'duplicate');
    assert.equal(duplicate.prompt, '');
    await assert.rejects(
      () => byName.weibo_automation_run.execute({ automationId: auto.automation.id }),
      /occurrenceAt/,
    );
    const runSchema = byName.weibo_automation_run.parameters;
    assert.deepEqual(runSchema.required, ['automationId', 'occurrenceAt']);
    assert.ok(byName.weibo_job_create.parameters.properties.accountId);
    assert.ok(byName.weibo_evidence_archive.parameters.properties.purpose);
  } finally {
    cleanup();
  }
});
