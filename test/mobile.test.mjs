import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildMobileBrief, buildMobileDeskData, buildMobileStrip, createMobileActions,
  mobileDeskView, registerDshGo,
} from '../mobile.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const V2_COMPONENTS = [
  'stack', 'row', 'text', 'metric', 'chart', 'compare', 'steps', 'callout', 'options', 'confirm',
  'list', 'keyValue', 'progress', 'table', 'actions', 'image', 'textField', 'number', 'stepper',
  'toggle', 'slider', 'select', 'segmented', 'chips', 'date', 'time', 'rating', 'form', 'tabs',
  'collapsible', 'accordion', 'carousel', 'timeline', 'grid', 'badge', 'tag', 'avatar', 'codeBlock',
  'divider', 'spacer', 'emptyState', 'gallery',
];

function richState() {
  return {
    stats: {
      automationsActive: 2, casesOpen: 2, accountsReady: 2, accounts: 3, evidence: 6, posts: 12,
      comments: 34, jobs: 9, blocked: 1, failed: 0, cases: 3,
    },
    automations: [
      { id: 'AU-1', type: 'publish', topicName: '摄影', time: '09:00', startDate: '2026-12-22', endDate: '2026-12-25', timeZone: 'Asia/Shanghai', active: true, scheduleId: 'SC-1', variants: ['备选一', '备选二'] },
      { id: 'AU-2', type: 'comment', topicName: '舞台', time: '20:30', startDate: '2026-12-01', endDate: '2026-12-20', timeZone: 'Asia/Shanghai', active: false, scheduleId: 'SC-2', variants: [] },
      { id: 'AU-3', type: 'like', topicName: '新歌', time: '12:15', startDate: '2026-12-21', endDate: '2026-12-30', timeZone: 'Asia/Shanghai', active: false, scheduleId: 'SC-3', variants: [] },
    ],
    cases: [
      { id: 'CS-AAAAAA', title: '不实传言核查记录', category: 'rumor', severity: 'high', status: 'open', claim: '某账号公开声称未经证实的说法。', facts: '已核对公开来源与时间线。', response: '只澄清事实，不攻击个人。', evidenceIds: ['EV-1', 'EV-2'], recordIds: ['R-1'], updatedAt: '2026-12-21T09:00:00.000Z' },
      { id: 'CS-BBBBBB', title: '断章取义截图', category: 'misleading', severity: 'medium', status: 'verifying', claim: '截取了半句话。', facts: '待补全上下文。', response: '补上完整原文。', evidenceIds: ['EV-3'], recordIds: [], updatedAt: '2026-12-20T09:00:00.000Z' },
      { id: 'CS-CCCCCC', title: '已处理的旧案', category: 'other', severity: 'low', status: 'closed', claim: '旧说法', facts: '已核对', response: '已澄清', evidenceIds: [], recordIds: [], updatedAt: '2026-12-10T09:00:00.000Z' },
    ],
    evidence: [
      { id: 'EV-1', title: '公开页面截图', purpose: 'hit', createdAt: '2026-12-21T08:00:00.000Z' },
      { id: 'EV-2', title: '评论区上下文', purpose: 'context', createdAt: '2026-12-21T08:01:00.000Z' },
    ],
    jobs: [
      { id: 'J-1', type: 'browse', topicName: '摄影', status: 'blocked', counts: { evidence: 2, posts: 3, comments: 0 } },
      { id: 'J-2', type: 'interact', topicName: '舞台', status: 'running', counts: { evidence: 1, posts: 0, comments: 2 } },
    ],
  };
}

function collectNodes(view) {
  const nodes = [];
  let maxDepth = 0;
  const walk = (value, depth) => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      for (const item of value) walk(item, depth);
      return;
    }
    if (typeof value.type === 'string') {
      nodes.push(value);
      depth += 1;
      if (depth > maxDepth) maxDepth = depth;
    }
    for (const child of Object.values(value)) {
      if (child && typeof child === 'object') walk(child, depth);
    }
  };
  walk(view, 0);
  return { nodes, maxDepth };
}

test('DSH Go manifest declares unique, bounded native surfaces opening the desk panel', () => {
  assert.equal(pkg.dshGo.v, 1);
  assert.ok(Buffer.byteLength(JSON.stringify(pkg.dshGo), 'utf8') <= 16 * 1024);
  const surfaces = pkg.dshGo.contributes;
  const ids = [...(surfaces['composer.actions'] || []), ...(surfaces['message.actions'] || []), ...(surfaces['composer.strip'] || []), ...(surfaces.panels || [])].map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids.sort(), ['brief', 'desk', 'open-desk']);
  assert.equal(surfaces['composer.actions'][0].effect.type, 'open');
  assert.equal(surfaces['composer.actions'][0].effect.page, 'panel:desk');
  assert.equal([...surfaces['composer.actions'][0].label.zh].length <= 10, true);
  assert.equal([...surfaces['composer.actions'][0].label.en].length <= 10, true);
  assert.equal(surfaces['composer.strip'][0].panel, 'desk');
  const panel = surfaces.panels[0];
  assert.equal(panel.id, 'desk');
  assert.equal(panel.presentation, 'sheet');
  assert.ok(panel.placement.includes('features'));
  assert.ok(panel.placement.includes('chat.panel'));
  assert.ok(panel.placement.includes('plugin'));
  assert.ok([...panel.title.zh].length <= 16 && [...panel.title.en].length <= 16);
  assert.equal(pkg.dshGo.icon, 'star');
  assert.equal(pkg.dshGo.title.zh, '超话工作台');
  assert.ok(pkg.files.includes('mobile.js'));
  assert.match(pkg.engines.dsh, />=0\.3\.0-rc\.2/);
});

test('native view is a valid v2 tree within budget and falls back to a v1 summary', () => {
  const zh = mobileDeskView({}, { protocol: 1, app: '2.2.0', locale: 'zh-CN', components: V2_COMPONENTS });
  assert.equal(zh.v, 2);
  assert.equal(zh.type, 'stack');
  assert.equal(zh.title, '超话工作台');
  assert.equal(zh.accent, 'orange');
  const { nodes, maxDepth } = collectNodes(zh);
  assert.ok(nodes.length <= 120, `node count ${nodes.length}`);
  assert.ok(maxDepth <= 8, `depth ${maxDepth}`);
  assert.ok(Buffer.byteLength(JSON.stringify(zh), 'utf8') <= 32 * 1024);
  const tabs = nodes.find((node) => node.type === 'tabs');
  assert.ok(tabs);
  assert.deepEqual(tabs.items.map((item) => item.label), ['今日', '造势', '反黑', '证据']);
  const actions = nodes.find((node) => node.type === 'actions');
  assert.deepEqual(actions.items.map((item) => item.action), ['copyBrief', 'refresh']);
  const serialized = JSON.stringify(zh);
  for (const binding of ['data.stats.activePlans', 'data.stats.openCases', 'data.plans', 'data.openCases', 'data.closedCases', 'data.focus.claim', 'data.summaryRows']) {
    assert.ok(serialized.includes(`"$":"${binding}"`), `missing binding ${binding}`);
  }
  assert.ok(nodes.some((node) => node.type === 'callout' && /网页版超话工作台|web workbench/.test(node.text)));
  assert.equal(nodes.some((node) => node.type === 'textField' || node.type === 'form'), false);

  const en = mobileDeskView({}, { protocol: 1, app: '2.2.0', locale: 'en-US', components: V2_COMPONENTS });
  assert.equal(en.title, 'Weibo Desk');
  assert.deepEqual(en.children[5].items.map((item) => item.label), ['Today', 'Plans', 'Cases', 'Evidence']);
  assert.match(JSON.stringify(en), /Copy today brief/);

  const fallback = mobileDeskView({}, { protocol: 1, app: '0.10.0', locale: 'zh-CN', components: ['stack', 'text', 'keyValue', 'list'] });
  assert.equal(fallback.v, undefined);
  assert.equal(fallback.title, '超话工作台');
  assert.ok(Buffer.byteLength(JSON.stringify(fallback), 'utf8') <= 32 * 1024);
  assert.match(JSON.stringify(fallback), /data\.summaryRows/);
});

test('mobile data model localises, prioritises, clips and provides empty placeholders', () => {
  const now = new Date('2026-12-21T11:58:00+08:00');
  const data = buildMobileDeskData(richState(), 'zh-CN', now);
  assert.deepEqual(data.stats, {
    activePlans: 2, openCases: 2, readyAccounts: 2, totalAccounts: 3, evidence: 6, posts: 12,
    comments: 34, jobs: 9, blocked: 1, failed: 0, cases: 3, readyLabel: '2 / 3',
  });
  assert.ok(data.alerts.some((item) => /被阻塞/.test(item.title) && item.tone === 'warn'));
  assert.ok(data.alerts.some((item) => /高严重度案件/.test(item.title) && item.tone === 'bad'));
  assert.equal(data.plans[0].trailing, '暂停');
  assert.deepEqual(data.plans[0].action, { id: 'togglePlan', args: { planId: 'AU-1' } });
  assert.match(data.plans[0].subtitle, /轮换 3 条/);
  assert.equal(data.plans[1].trailing, '已结束');
  assert.equal(data.plans[1].action, undefined);
  assert.equal(data.plans[2].trailing, '启用');
  assert.equal(data.openCases[0].action.id, 'closeCase');
  assert.equal(data.openCases[0].action.args.caseId, 'CS-AAAAAA');
  assert.equal(data.openCases[0].trailing, '结案');
  assert.equal(data.closedCases[0].action.id, 'reopenCase');
  assert.equal(data.closedCases[0].trailing, '重开');
  assert.equal(data.focus.title, '不实传言核查记录');
  assert.match(data.focus.claim, /^被质疑说法：/);
  assert.match(data.focus.facts, /^事实核对：/);
  assert.match(data.focus.response, /^建议口径：/);
  assert.equal(data.evidence[0].trailing, '命中证据');
  assert.equal(data.jobs[0].icon, 'warning');
  assert.equal(data.jobs[1].icon, 'refresh');
  assert.deepEqual(data.summaryRows[0], ['启用计划', '2']);
  assert.equal(data.updatedLabel, '数据更新于 11:58');
  assert.ok(Buffer.byteLength(JSON.stringify(data), 'utf8') < 32 * 1024);
  assert.deepEqual(JSON.parse(JSON.stringify(data)), data);

  const en = buildMobileDeskData(richState(), 'en-US', now);
  assert.equal(en.plans[0].trailing, 'Pause');
  assert.equal(en.plans[1].trailing, 'Ended');
  assert.equal(en.openCases[0].trailing, 'Close');
  assert.equal(en.closedCases[0].trailing, 'Reopen');
  assert.match(en.openCases[0].subtitle, /High · Open/);
  assert.equal(en.evidence[0].trailing, 'Hit');
  assert.match(en.updatedLabel, /^Updated 11:58/);
  assert.ok(en.alerts.some((item) => /blocked task/.test(item.title)));

  const empty = buildMobileDeskData({ stats: {}, automations: [], cases: [], evidence: [], jobs: [] }, 'zh-CN', now);
  assert.equal(empty.alerts.length, 1);
  assert.equal(empty.alerts[0].tone, 'warn');
  assert.match(empty.alerts[0].title, /还没有已就绪/);
  const clear = buildMobileDeskData({ stats: { accountsReady: 1, accounts: 1 } }, 'zh-CN', now);
  assert.equal(clear.alerts[0].tone, 'good');
  assert.equal(empty.plans.length, 1);
  assert.equal(empty.plans[0].action, undefined);
  assert.equal(empty.openCases.length, 1);
  assert.equal(empty.openCases[0].action, undefined);
  assert.equal(empty.closedCases.length, 1);
  assert.equal(empty.evidence.length, 1);
  assert.equal(empty.jobs.length, 1);
  assert.equal(empty.focus.title, '还没有反黑案件');

  const stripZh = buildMobileStrip(richState(), 'zh-CN');
  const stripEn = buildMobileStrip(richState(), 'en-US');
  assert.equal(stripZh, '造势 2 · 反黑 2 · 证据 6');
  assert.equal(stripEn, 'P2 · Cases 2 · Ev 6');
  assert.ok([...stripZh].length <= 24 && [...stripEn].length <= 24);

  const briefZh = buildMobileBrief(richState(), 'zh-CN', now);
  const briefEn = buildMobileBrief(richState(), 'en-US', now);
  assert.match(briefZh, /超话工作台 · 今日摘要/);
  assert.match(briefZh, /不实传言核查记录/);
  assert.match(briefZh, /被质疑说法：/);
  assert.match(briefZh, /事实核对：/);
  assert.match(briefZh, /建议口径：/);
  assert.match(briefZh, /公开回应或举报前请人工核实/);
  assert.match(briefEn, /Today brief/);
  assert.ok(briefZh.length <= 5000 && briefEn.length <= 5000);
});

test('native actions only perform explicit local/scheduling operations with validation', async () => {
  const state = richState();
  const plan = state.automations[0];
  const cases = state.cases;
  const calls = [];
  let failNext = false;
  const store = {
    viewState() { return state; },
    getAutomation(id) {
      const found = state.automations.find((item) => item.id === id);
      if (!found) throw new Error('not found');
      return { automation: found };
    },
    getCase(id) {
      const found = cases.find((item) => item.id === id);
      if (!found) throw new Error('not found');
      return { case: found };
    },
    updateCase({ id, status }) {
      const found = cases.find((item) => item.id === id);
      if (!found) throw new Error('not found');
      if (!['open', 'verifying', 'ready', 'closed'].includes(status)) throw new Error('invalid status');
      found.status = status;
      return { case: found };
    },
  };
  const manager = {
    async setActive(input) {
      calls.push(input);
      if (failNext) throw new Error('调度写入失败');
      plan.active = input.active;
      return { automation: plan };
    },
  };
  const actions = createMobileActions(store, manager);
  assert.deepEqual(actions.refresh(), [{ type: 'refresh', id: 'desk' }]);

  const copied = actions.copyBrief({}, { locale: 'zh-CN' });
  assert.match(copied.copy, /不实传言核查记录/);
  assert.equal(copied.toast, '摘要已复制');
  assert.ok(copied.copy.length <= 8000);
  assert.equal(actions.copyBrief({}, { locale: 'en-US' }).toast, 'Brief copied');

  const closed = actions.closeCase({}, { locale: 'zh-CN', value: { caseId: 'CS-AAAAAA' } });
  assert.equal(cases[0].status, 'closed');
  assert.equal(closed[0].type, 'toast');
  assert.equal(closed[1].type, 'refresh');
  assert.equal(actions.closeCase({}, { locale: 'zh-CN', value: { caseId: 'CS-AAAAAA' } }).toast, '案件已经结案');
  assert.match(actions.closeCase({}, { locale: 'zh-CN', value: { caseId: 'missing' } }).toast, /找不到/);
  assert.equal(actions.reopenCase({}, { locale: 'zh-CN', value: { caseId: 'CS-AAAAAA' } })[0].text, '案件已重新打开');
  assert.equal(cases[0].status, 'open');

  const pending = actions.togglePlan({}, { locale: 'zh-CN', value: { planId: 'AU-1' } });
  assert.equal(pending.pending.label, '正在暂停计划');
  assert.equal(typeof pending.result, 'function');
  const paused = await pending.result();
  assert.deepEqual(calls[0], { id: 'AU-1', active: false });
  assert.equal(plan.active, false);
  assert.equal(paused.toast, '已暂停计划');
  const resume = actions.togglePlan({}, { locale: 'zh-CN', value: { planId: 'AU-1' } });
  assert.equal(resume.pending.label, '正在启用计划');
  assert.equal((await resume.result()).toast, '已启用计划');
  assert.equal(plan.active, true);
  assert.equal((await actions.togglePlan({}, { locale: 'en-US', value: { planId: 'AU-1' } }).result({ aborted: true })).toast, 'Cancelled');

  failNext = true;
  const failed = await actions.togglePlan({}, { locale: 'zh-CN', value: { planId: 'AU-1' } }).result();
  assert.match(failed.toast, /^未能更新计划：/);
  assert.equal(plan.active, true);
  assert.match(actions.togglePlan({}, { locale: 'zh-CN', value: { planId: 'missing' } }).toast, /找不到/);
  assert.equal(actions.togglePlan({}, { locale: 'zh-CN', value: {} }).pending, undefined);
  assert.equal(calls.length, 3); // pause, resume, failed attempt (aborted signal is not dispatched)
});

test('registerDshGo wires panel, strip and host actions only when the bridge exists', () => {
  const registrations = {};
  const fakeDshGo = {
    panel(id, definition) { registrations.panel = { id, ...definition }; },
    strip(id, dataFn) { registrations.strip = { id, dataFn }; },
  };
  let injected = null;
  const ctx = {
    inject(names, callback) {
      injected = names;
      return callback({ dshGo: fakeDshGo });
    },
  };
  registerDshGo(ctx, { viewState: () => richState() }, {});
  assert.deepEqual(injected, ['dshGo']);
  assert.equal(registrations.panel.id, 'desk');
  assert.equal(registrations.panel.view, mobileDeskView);
  assert.equal(typeof registrations.panel.data, 'function');
  assert.equal(typeof registrations.panel.actions.copyBrief, 'function');
  assert.equal(registrations.strip.id, 'brief');

  const emissions = [];
  const cleanupStrip = registrations.strip.dataFn({}, (data) => emissions.push(data), { locale: 'zh-CN' });
  assert.equal(emissions.length, 1);
  assert.equal(emissions[0].text, '造势 2 · 反黑 2 · 证据 6');
  cleanupStrip();
  const cleanupPanel = registrations.panel.data({}, (data) => emissions.push(data), { locale: 'en-US' });
  assert.equal(emissions.length, 2);
  assert.equal(emissions[1].stats.openCases, 2);
  cleanupPanel();

  assert.doesNotThrow(() => registerDshGo({}, {}, {}));
  assert.doesNotThrow(() => registerDshGo({ inject: (_names, callback) => callback({}) }, {}, {}));
});
