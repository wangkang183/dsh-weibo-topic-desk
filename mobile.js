/**
 * DSH Go mobile companion for the Weibo topic desk.
 *
 * The host half stays in the DSH engine. DSH Go renders a native JSON view
 * from this module (no plugin JavaScript runs inside the Flutter app):
 *   - panel `desk`: a fast, phone-sized brief / promotion / anti-smear / evidence
 *     panel opened from the chat plugin sheet, the features list or the capsule;
 *   - strip `brief`: a one-line status strip above the composer.
 *
 * Only safe, explicit local operations are exposed as native actions:
 * refresh, copy a brief, pause/resume a promotion plan, close/reopen a case.
 * Public posting, editing case details, account verification and evidence
 * pack export remain in the web workbench (mobile-responsive web island).
 * The panel never sends messages, publishes, reports, or touches credentials.
 */

const DEFAULT_TIME_ZONE = 'Asia/Shanghai';
const MAX_PLAN_ROWS = 8;
const MAX_OPEN_CASES = 8;
const MAX_CLOSED_CASES = 5;
const MAX_EVIDENCE_ROWS = 10;
const MAX_JOB_ROWS = 5;

const TYPE_META = {
  publish: { icon: 'send', label: ['发微博', 'Post'] },
  comment: { icon: 'reply', label: ['评论', 'Comment'] },
  like: { icon: 'heart', label: ['点赞', 'Like'] },
};

const CASE_STATUS = {
  open: { label: ['待处理', 'Open'], tone: 'warn' },
  verifying: { label: ['核对中', 'Verifying'], tone: 'info' },
  ready: { label: ['可回应', 'Ready'], tone: 'good' },
  closed: { label: ['已结案', 'Closed'], tone: 'muted' },
};

const CASE_SEVERITY = {
  high: { label: ['高', 'High'], tone: 'bad', rank: 0 },
  medium: { label: ['中', 'Medium'], tone: 'warn', rank: 1 },
  low: { label: ['低', 'Low'], tone: 'good', rank: 2 },
};

const CASE_CATEGORY = {
  rumor: ['谣言 / 不实', 'Rumor'],
  misleading: ['误导性内容', 'Misleading'],
  harassment: ['人身攻击', 'Harassment'],
  privacy: ['隐私风险', 'Privacy'],
  other: ['其他风险', 'Other'],
};

const JOB_TYPE = {
  browse: ['浏览超话', 'Browse'],
  penetrate: ['内容穿透', 'Penetrate'],
  interact: ['发帖互动', 'Interact'],
  account_check: ['账号校验', 'Account check'],
};

const JOB_STATUS = {
  queued: { label: ['排队中', 'Queued'], tone: 'muted', icon: 'clock' },
  running: { label: ['执行中', 'Running'], tone: 'info', icon: 'refresh' },
  done: { label: ['已完成', 'Done'], tone: 'good', icon: 'check' },
  blocked: { label: ['已阻塞', 'Blocked'], tone: 'warn', icon: 'warning' },
  failed: { label: ['失败', 'Failed'], tone: 'bad', icon: 'error' },
};

const EVIDENCE_PURPOSE = {
  context: ['过程留档', 'Context'],
  hit: ['命中证据', 'Hit'],
  result: ['结果核实', 'Result'],
  blocked: ['阻塞留档', 'Blocked'],
};

function isEnglish(locale) {
  return String(locale || '').toLowerCase().startsWith('en');
}

function text(value, max = 160) {
  const chars = Array.from(String(value == null ? '' : value).replace(/\s+/g, ' ').trim());
  if (chars.length <= max) return chars.join('');
  return `${chars.slice(0, Math.max(0, max - 1)).join('')}…`;
}

function pick(meta, locale, fallback = '') {
  if (!meta) return fallback;
  if (Array.isArray(meta.label)) return isEnglish(locale) ? meta.label[1] : meta.label[0];
  if (Array.isArray(meta)) return isEnglish(locale) ? meta[1] : meta[0];
  return fallback;
}

function dateInZone(date, timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || DEFAULT_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(date);
    const map = {};
    for (const part of parts) map[part.type] = part.value;
    if (map.year && map.month && map.day) return `${map.year}-${map.month}-${map.day}`;
  } catch { /* fall through to UTC+8 */ }
  return new Date(date.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function formatTime(date, locale) {
  try {
    return new Intl.DateTimeFormat(isEnglish(locale) ? 'en-GB' : 'zh-CN', {
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).format(date);
  } catch {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
}

function formatDay(value) {
  const raw = String(value || '');
  return /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(5, 10) : '';
}

function planStatus(automation, locale, now) {
  if (automation.endDate && dateInZone(now, automation.timeZone) > automation.endDate) {
    return { label: isEnglish(locale) ? 'Ended' : '周期结束', tone: 'muted', ended: true };
  }
  if (!automation.active) return { label: isEnglish(locale) ? 'Paused' : '已暂停', tone: 'warn', ended: false };
  return { label: isEnglish(locale) ? 'Active' : '启用中', tone: 'good', ended: false };
}

function statsFor(state) {
  const stats = (state && state.stats) || {};
  return {
    activePlans: Number(stats.automationsActive) || 0,
    openCases: Number(stats.casesOpen) || 0,
    readyAccounts: Number(stats.accountsReady) || 0,
    totalAccounts: Number(stats.accounts) || 0,
    evidence: Number(stats.evidence) || 0,
    posts: Number(stats.posts) || 0,
    comments: Number(stats.comments) || 0,
    jobs: Number(stats.jobs) || 0,
    blocked: Number(stats.blocked) || 0,
    failed: Number(stats.failed) || 0,
    cases: Number(stats.cases) || 0,
  };
}

/** One-line composer status strip (DSH Go surface `composer.strip`). */
export function buildMobileStrip(state, locale = 'zh') {
  const s = statsFor(state);
  if (isEnglish(locale)) return text(`P${s.activePlans} · Cases ${s.openCases} · Ev ${s.evidence}`, 24);
  return text(`造势 ${s.activePlans} · 反黑 ${s.openCases} · 证据 ${s.evidence}`, 24);
}

/**
 * Build the complete data model pushed to the native panel. The view is static
 * and binds into these paths, so updates are tiny data emits (never re-send CSS
 * or HTML). Every list includes a clear placeholder row when empty.
 */
export function buildMobileDeskData(state, locale = 'zh', now = new Date()) {
  const en = isEnglish(locale);
  const tx = (zh, english) => (en ? english : zh);
  const s = statsFor(state);
  const stats = {
    ...s,
    readyLabel: `${s.readyAccounts} / ${s.totalAccounts}`,
  };
  const jobs = (state && state.jobs) || [];
  const automations = (state && state.automations) || [];
  const cases = (state && state.cases) || [];
  const evidence = (state && state.evidence) || [];

  const alerts = [];
  if (!s.readyAccounts) {
    alerts.push({ title: tx('还没有已就绪的微博账号', 'No ready Weibo account yet'), icon: 'account', tone: 'warn' });
  }
  if (s.blocked > 0) {
    alerts.push({ title: tx(`${s.blocked} 个任务被阻塞，需要处理`, `${s.blocked} blocked task${s.blocked === 1 ? '' : 's'} need attention`), icon: 'warning', tone: 'warn' });
  }
  if (s.failed > 0) {
    alerts.push({ title: tx(`${s.failed} 个任务失败`, `${s.failed} failed task${s.failed === 1 ? '' : 's'}`), icon: 'error', tone: 'bad' });
  }
  const highOpen = cases.filter((item) => item.status !== 'closed' && item.severity === 'high').length;
  if (highOpen > 0) {
    alerts.push({ title: tx(`${highOpen} 个高严重度案件待处理`, `${highOpen} high-severity case${highOpen === 1 ? '' : 's'} open`), icon: 'flag', tone: 'bad' });
  }
  if (!alerts.length) {
    alerts.push({ title: tx('当前没有需要立即处理的事项', 'Nothing urgent right now'), icon: 'check', tone: 'good' });
  }

  const plans = automations.slice(0, MAX_PLAN_ROWS).map((automation) => {
    const meta = TYPE_META[automation.type] || { icon: 'calendar', label: ['计划', 'Plan'] };
    const status = planStatus(automation, locale, now);
    const topic = text(automation.topicName || automation.title || tx('未命名超话', 'Untitled topic'), 28);
    const variantCount = 1 + ((Array.isArray(automation.variants) && automation.variants.length) || 0);
    const rotate = variantCount > 1 ? ` · ${tx(`轮换 ${variantCount} 条`, `${variantCount} rotating texts`)}` : '';
    const hasToggle = !status.ended && Boolean(automation.scheduleId);
    const trailing = status.ended ? tx('已结束', 'Ended') : hasToggle ? (automation.active ? tx('暂停', 'Pause') : tx('启用', 'Resume')) : tx('不可用', 'Unavailable');
    return {
      title: `${pick(meta, locale)} · ${topic}`,
      subtitle: `${automation.time || '--:--'} · ${formatDay(automation.startDate)} → ${formatDay(automation.endDate)} · ${status.label}${rotate}`,
      trailing,
      icon: meta.icon,
      tone: status.tone,
      ...(hasToggle ? { action: { id: 'togglePlan', args: { planId: automation.id } } } : {}),
    };
  });
  if (!plans.length) {
    plans.push({
      title: tx('还没有造势计划', 'No promotion plans yet'),
      subtitle: tx('在网页工作台里安排第一条正向内容。', 'Create your first positive post in the web workbench.'),
      icon: 'calendar', tone: 'muted',
    });
  }

  const rank = (severity) => (CASE_SEVERITY[severity] ? CASE_SEVERITY[severity].rank : 1);
  const openCasesRaw = cases
    .filter((item) => item.status !== 'closed')
    .slice()
    .sort((a, b) => rank(a.severity) - rank(b.severity) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const closedCasesRaw = cases
    .filter((item) => item.status === 'closed')
    .slice()
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

  const caseRow = (item, mode) => {
    const sev = CASE_SEVERITY[item.severity] || CASE_SEVERITY.medium;
    const statusMeta = CASE_STATUS[item.status] || CASE_STATUS.open;
    const category = pick(CASE_CATEGORY[item.category] || CASE_CATEGORY.other, locale);
    const counts = `${tx('证据', 'ev')} ${(item.evidenceIds || []).length} · ${tx('记录', 'rec')} ${(item.recordIds || []).length}`;
    return {
      title: text(item.title, 34),
      subtitle: `${category} · ${pick(sev, locale)} · ${pick(statusMeta, locale)} · ${counts}`,
      trailing: mode === 'closed' ? tx('重开', 'Reopen') : tx('结案', 'Close'),
      icon: 'flag',
      tone: mode === 'closed' ? 'muted' : sev.tone,
      action: { id: mode === 'closed' ? 'reopenCase' : 'closeCase', args: { caseId: item.id } },
    };
  };
  const openCases = openCasesRaw.slice(0, MAX_OPEN_CASES).map((item) => caseRow(item, 'open'));
  if (!openCases.length) {
    openCases.push({ title: tx('没有未结案件', 'No open cases'), subtitle: tx('遇到具体不实说法时，在网页工作台建案并关联公开证据。', 'Create a case with public evidence in the web workbench.'), icon: 'check', tone: 'good' });
  }
  const closedCases = closedCasesRaw.slice(0, MAX_CLOSED_CASES).map((item) => caseRow(item, 'closed'));
  if (!closedCases.length) {
    closedCases.push({ title: tx('还没有已结案件', 'No closed cases yet'), icon: 'archive', tone: 'muted' });
  }

  const focusItem = openCasesRaw[0] || cases.slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))[0];
  const focus = focusItem ? {
    title: text(focusItem.title, 48),
    meta: `${pick(CASE_CATEGORY[focusItem.category] || CASE_CATEGORY.other, locale)} · ${tx('严重度', 'Severity')} ${pick(CASE_SEVERITY[focusItem.severity] || CASE_SEVERITY.medium, locale)} · ${pick(CASE_STATUS[focusItem.status] || CASE_STATUS.open, locale)}`,
    claim: `${tx('被质疑说法：', 'Claim under review: ')}${text(focusItem.claim || tx('未填写', 'Not filled in'), 110)}`,
    facts: `${tx('事实核对：', 'Facts checked: ')}${text(focusItem.facts || tx('待补充', 'To be completed'), 120)}`,
    response: `${tx('建议口径：', 'Suggested wording: ')}${text(focusItem.response || tx('待补充', 'To be completed'), 120)}`,
  } : {
    title: tx('还没有反黑案件', 'No anti-smear cases yet'),
    meta: tx('只整理具体不实说法的公开证据', 'Only organise public evidence for specific false claims'),
    claim: tx('遇到具体不实说法时，在网页工作台建案。', 'Create a case in the web workbench when a specific false claim appears.'),
    facts: tx('事实核对：待补充', 'Facts checked: to be completed'),
    response: tx('建议口径：待补充', 'Suggested wording: to be completed'),
  };

  const evidenceRows = evidence.slice(0, MAX_EVIDENCE_ROWS).map((item) => {
    const purpose = pick(EVIDENCE_PURPOSE[item.purpose] || EVIDENCE_PURPOSE.context, locale);
    return {
      title: text(item.title || item.id, 34),
      subtitle: `${item.id}${item.createdAt ? ` · ${formatDay(item.createdAt)}` : ''}`,
      trailing: purpose,
      icon: 'image',
      tone: 'muted',
    };
  });
  if (!evidenceRows.length) {
    evidenceRows.push({ title: tx('还没有归档截图', 'No archived screenshots yet'), subtitle: tx('执行任务后，关键画面会进入证据库。', 'Key screenshots from tasks will be archived here.'), icon: 'image', tone: 'muted' });
  }

  const jobRows = jobs.slice(0, MAX_JOB_ROWS).map((job) => {
    const typeLabel = pick(JOB_TYPE[job.type] || [job.typeLabel || job.type || '任务', job.typeLabel || job.type || 'Task'], locale);
    const statusMeta = JOB_STATUS[job.status] || JOB_STATUS.queued;
    const counts = job.counts || {};
    return {
      title: `${typeLabel} · ${text(job.topicName || job.topicUrl || (job.accountId ? tx('账号任务', 'Account task') : '—'), 26)}`,
      subtitle: `${pick(statusMeta, locale)} · ${tx('截图', 'shots')} ${counts.evidence || 0} · ${tx('博文', 'posts')} ${counts.posts || 0} · ${tx('评论', 'comments')} ${counts.comments || 0}`,
      trailing: job.status === 'running' ? tx('进行中', 'Running') : '',
      icon: statusMeta.icon,
      tone: statusMeta.tone,
    };
  });
  if (!jobRows.length) {
    jobRows.push({ title: tx('还没有运行任务', 'No jobs yet'), subtitle: tx('单次浏览、穿透或互动任务会出现在这里。', 'Single browse, penetration and interaction jobs appear here.'), icon: 'todo', tone: 'muted' });
  }

  const summaryRows = [
    [tx('启用计划', 'Active plans'), String(s.activePlans)],
    [tx('未结案件', 'Open cases'), String(s.openCases)],
    [tx('就绪账号', 'Ready accounts'), stats.readyLabel],
    [tx('证据截图', 'Evidence screenshots'), String(s.evidence)],
  ];
  const fallbackRows = [
    ...alerts.map((item) => ({ title: item.title })),
    ...jobRows.slice(0, 4),
    ...openCases.filter((item) => item.action).slice(0, 4),
  ];
  return {
    updatedLabel: `${tx('数据更新于', 'Updated')} ${formatTime(now, locale)}`,
    stats,
    alerts,
    plans,
    openCases,
    closedCases,
    focus,
    evidence: evidenceRows,
    jobs: jobRows,
    summaryRows,
    fallbackRows,
  };
}

/** Plain-text brief for the user-initiated "copy brief" action (max 5000 chars). */
export function buildMobileBrief(state, locale = 'zh', now = new Date()) {
  const en = isEnglish(locale);
  const tx = (zh, english) => (en ? english : zh);
  const data = buildMobileDeskData(state, locale, now);
  const lines = [
    `【${tx('超话工作台 · 今日摘要', 'Weibo Desk · Today brief')}】${formatTime(now, locale)}`,
    tx(`造势计划：启用 ${data.stats.activePlans} 条`, `Plans: ${data.stats.activePlans} active`),
  ];
  const automations = (state && state.automations) || [];
  automations.slice(0, 6).forEach((automation) => {
    const meta = TYPE_META[automation.type] || { label: ['计划', 'Plan'] };
    const status = planStatus(automation, locale, now);
    lines.push(`- [${status.label}] ${pick(meta, locale)} · ${text(automation.topicName || automation.title || tx('未命名超话', 'Untitled'), 28)} · ${automation.time || '--:--'} · ${automation.startDate || ''} → ${automation.endDate || ''}`);
  });
  if (!automations.length) lines.push(tx('- 暂无造势计划', '- No promotion plans'));
  lines.push('');
  lines.push(tx(`反黑案件：未结 ${data.stats.openCases} 个`, `Anti-smear cases: ${data.stats.openCases} open`));
  const cases = (state && state.cases) || [];
  const openCases = cases
    .filter((item) => item.status !== 'closed')
    .slice()
    .sort((a, b) => (CASE_SEVERITY[a.severity] ? CASE_SEVERITY[a.severity].rank : 1) - (CASE_SEVERITY[b.severity] ? CASE_SEVERITY[b.severity].rank : 1) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  openCases.slice(0, 6).forEach((item) => {
    lines.push(`- [${pick(CASE_SEVERITY[item.severity] || CASE_SEVERITY.medium, locale)} · ${pick(CASE_STATUS[item.status] || CASE_STATUS.open, locale)}] ${text(item.title, 48)}`);
    lines.push(`  ${tx('被质疑说法：', 'Claim: ')}${text(item.claim || tx('未填写', 'Not filled in'), 160)}`);
    lines.push(`  ${tx('事实核对：', 'Facts: ')}${text(item.facts || tx('待补充', 'To be completed'), 180)}`);
    lines.push(`  ${tx('建议口径：', 'Suggested wording: ')}${text(item.response || tx('待补充', 'To be completed'), 180)}`);
    lines.push(`  ${tx('关联：', 'Linked: ')}${tx('证据', 'evidence')} ${(item.evidenceIds || []).length} · ${tx('记录', 'records')} ${(item.recordIds || []).length}`);
  });
  if (!openCases.length) lines.push(tx('- 暂无未结案件', '- No open cases'));
  lines.push('');
  lines.push(tx(`证据：截图 ${data.stats.evidence} 张 · 博文 ${data.stats.posts} 条 · 评论 ${data.stats.comments} 条`, `Evidence: ${data.stats.evidence} screenshots · ${data.stats.posts} posts · ${data.stats.comments} comments`));
  lines.push(tx('提示：摘要只包含本地手账记录；公开回应或举报前请人工核实。', 'Note: this brief only contains local desk records. Verify facts manually before any public response or report.'));
  const output = lines.join('\n');
  return output.length > 5000 ? `${output.slice(0, 4999)}…` : output;
}

/**
 * Native panel actions. They only accept the exact ids/args emitted by the
 * view above; every operation is local/scheduling-only and reversible.
 */
export function createMobileActions(store, manager) {
  const localeOf = (event) => (event && event.locale) || 'zh';
  const toast = (event, zh, english) => (isEnglish(localeOf(event)) ? english : zh);
  const findPlan = (planId) => {
    if (typeof planId !== 'string' || !planId) return null;
    try { return store.getAutomation(planId).automation; } catch { return null; }
  };
  const findCase = (caseId) => {
    if (typeof caseId !== 'string' || !caseId) return null;
    try { return store.getCase(caseId).case; } catch { return null; }
  };
  const fail = (message) => ({ toast: text(message, 38) });
  return {
    copyBrief(_scope, event) {
      try {
        return { copy: buildMobileBrief(store.viewState(), localeOf(event)), toast: toast(event, '摘要已复制', 'Brief copied') };
      } catch (error) {
        return fail(toast(event, '复制失败：', 'Copy failed: ') + (error && error.message ? error.message : ''));
      }
    },
    refresh() {
      return [{ type: 'refresh', id: 'desk' }];
    },
    closeCase(_scope, event) {
      const item = findCase(event && event.value && event.value.caseId);
      if (!item) return fail(toast(event, '找不到这条案件', 'Case not found'));
      if (item.status === 'closed') return fail(toast(event, '案件已经结案', 'Case is already closed'));
      try {
        store.updateCase({ id: item.id, status: 'closed' });
        return [{ type: 'toast', text: toast(event, '案件已标记为已处理', 'Case marked as handled') }, { type: 'refresh', id: 'desk' }];
      } catch (error) {
        return fail(toast(event, '结案失败：', 'Could not close: ') + (error && error.message ? error.message : ''));
      }
    },
    reopenCase(_scope, event) {
      const item = findCase(event && event.value && event.value.caseId);
      if (!item) return fail(toast(event, '找不到这条案件', 'Case not found'));
      if (item.status !== 'closed') return fail(toast(event, '案件仍在处理中', 'Case is already open'));
      try {
        store.updateCase({ id: item.id, status: 'open' });
        return [{ type: 'toast', text: toast(event, '案件已重新打开', 'Case reopened') }, { type: 'refresh', id: 'desk' }];
      } catch (error) {
        return fail(toast(event, '重开失败：', 'Could not reopen: ') + (error && error.message ? error.message : ''));
      }
    },
    togglePlan(_scope, event) {
      const plan = findPlan(event && event.value && event.value.planId);
      if (!plan) return fail(toast(event, '找不到这条造势计划', 'Plan not found'));
      if (!plan.scheduleId) return fail(toast(event, '这条计划还没有调度记录', 'Plan has no schedule yet'));
      const nextActive = !plan.active;
      return {
        pending: { label: toast(event, nextActive ? '正在启用计划' : '正在暂停计划', nextActive ? 'Resuming plan' : 'Pausing plan'), timeoutMs: 30000 },
        result: async (signal) => {
          if (signal && signal.aborted) return { toast: toast(event, '操作已取消', 'Cancelled') };
          try {
            if (!manager || typeof manager.setActive !== 'function') throw new Error(toast(event, '调度服务不可用', 'Scheduler unavailable'));
            await manager.setActive({ id: plan.id, active: nextActive });
            return { toast: toast(event, nextActive ? '已启用计划' : '已暂停计划', nextActive ? 'Plan resumed' : 'Plan paused') };
          } catch (error) {
            const message = (error && error.message) ? error.message : toast(event, '请稍后再试', 'Try again later');
            return fail(toast(event, '未能更新计划：', 'Could not update plan: ') + message);
          }
        },
      };
    },
  };
}

/** Canonical DSH Go composer strip data function (polls while watched). */
export function createStripData(store) {
  return function stripData(_scope, emit, caps) {
    let stopped = false;
    const push = () => {
      if (stopped) return;
      try { emit({ text: buildMobileStrip(store.viewState(), (caps && caps.locale) || 'zh') }); } catch { /* bridge closed */ }
    };
    push();
    const timer = setInterval(push, 2500);
    if (timer && typeof timer.unref === 'function') timer.unref();
    return () => { stopped = true; clearInterval(timer); };
  };
}

/** Canonical DSH Go panel data function (polls while watched). */
export function createDeskData(store) {
  return function deskData(_scope, emit, caps) {
    let stopped = false;
    const push = () => {
      if (stopped) return;
      try { emit(buildMobileDeskData(store.viewState(), (caps && caps.locale) || 'zh')); } catch { /* bridge closed */ }
    };
    push();
    const timer = setInterval(push, 2500);
    if (timer && typeof timer.unref === 'function') timer.unref();
    return () => { stopped = true; clearInterval(timer); };
  };
}

function fallbackView(tx, b) {
  return {
    type: 'stack',
    title: tx('超话工作台', 'Weibo Desk'),
    children: [
      { type: 'text', text: tx('当前 App 版本显示摘要；完整编辑请在网页工作台完成。', 'This app version shows a summary. Open the web workbench for editing.') },
      { type: 'keyValue', items: b('summaryRows') },
      { type: 'list', items: b('fallbackRows') },
    ],
  };
}

/**
 * Native JSON view (DSH Go view v2 when the App advertises the components,
 * v1 summary fallback otherwise).
 */
export function mobileDeskView(_scope, caps = {}) {
  const en = isEnglish(caps && caps.locale);
  const tx = (zh, english) => (en ? english : zh);
  const b = (path) => ({ $: `data.${path}` });
  const has = (name) => Array.isArray(caps && caps.components) && caps.components.includes(name);
  const v2 = has('tabs') && has('metric') && has('grid') && has('keyValue') && has('actions') && has('list');
  if (!v2) return fallbackView(tx, b);
  const textNode = (content, style) => ({ type: 'text', text: content, ...(style ? { style } : {}) });

  const todayTab = {
    label: tx('今日', 'Today'),
    children: [
      textNode(tx('最近运行的任务会在这里更新；单次任务和公开互动仍需在对话里确认。', 'Recent jobs update here. Single tasks and public interactions are still confirmed in chat.'), { size: 'caption', color: 'gray' }),
      { type: 'list', items: b('jobs') },
    ],
  };
  const promotionTab = {
    label: tx('造势', 'Plans'),
    children: [
      textNode(tx('点按一行右侧的「暂停 / 启用」即可调整周期计划；周期结束后不能直接启用，需到网页工作台延长周期。', 'Tap the trailing Pause or Resume to adjust a periodic plan. Ended plans must be extended in the web workbench.'), { size: 'caption', color: 'gray' }),
      { type: 'list', items: b('plans') },
    ],
  };
  const casesTab = {
    label: tx('反黑', 'Cases'),
    children: [
      { type: 'stack', style: { card: 'outlined', padding: 'M', gap: 'S' }, children: [
        textNode(tx('最近更新的案件', 'Most recently updated case'), { size: 'caption', color: 'gray' }),
        textNode(b('focus.meta'), { size: 'caption', color: 'accent' }),
        textNode(b('focus.title'), { size: 'subtitle', weight: 'semibold' }),
        textNode(b('focus.claim')),
        textNode(b('focus.facts')),
        textNode(b('focus.response')),
      ] },
      textNode(tx('未结案件', 'Open cases'), { size: 'caption', weight: 'semibold', color: 'gray' }),
      { type: 'list', items: b('openCases') },
      { type: 'collapsible', label: tx('已结案件（可点右侧重开）', 'Closed cases (tap Reopen)'), children: [
        { type: 'list', items: b('closedCases') },
      ] },
    ],
  };
  const evidenceTab = {
    label: tx('证据', 'Evidence'),
    children: [
      { type: 'keyValue', items: b('summaryRows') },
      textNode(tx('截图原图、查看大图与导出证据包在网页工作台「证据库 / 反黑工作台」完成。', 'View full screenshots and export evidence packs from the web workbench.'), { size: 'caption', color: 'gray' }),
      { type: 'list', items: b('evidence') },
    ],
  };
  return {
    v: 2,
    type: 'stack',
    accent: 'orange',
    title: tx('超话工作台', 'Weibo Desk'),
    style: { gap: 'M' },
    children: [
      textNode(tx('把喜欢变成有节奏的声量，把事实留在证据里。', 'A steady voice for what you love, and a record for what is true.'), { size: 'subtitle', weight: 'semibold' }),
      textNode(b('updatedLabel'), { size: 'caption', color: 'gray' }),
      { type: 'list', items: b('alerts') },
      { type: 'stack', style: { card: 'surface', padding: 'M', gap: 'M' }, children: [
        { type: 'grid', columns: 2, children: [
          { type: 'metric', label: tx('启用计划', 'Active plans'), value: b('stats.activePlans'), caption: tx('周期造势', 'Scheduled') },
          { type: 'metric', label: tx('未结案件', 'Open cases'), value: b('stats.openCases'), caption: tx('反黑待办', 'Anti-smear') },
          { type: 'metric', label: tx('就绪账号', 'Ready accounts'), value: b('stats.readyLabel'), caption: tx('可执行账号', 'Verified') },
          { type: 'metric', label: tx('证据截图', 'Evidence'), value: b('stats.evidence'), caption: tx('本地归档', 'Archived locally') },
        ] },
      ] },
      { type: 'actions', items: [
        { label: tx('复制今日摘要', 'Copy today brief'), action: 'copyBrief', icon: 'copy' },
        { label: tx('刷新数据', 'Refresh'), action: 'refresh', icon: 'refresh' },
      ] },
      { type: 'tabs', items: [todayTab, promotionTab, casesTab, evidenceTab] },
      { type: 'callout', tone: 'info', text: tx('这里适合在手机上快速查看：可暂停/启用计划、结案/重开和复制摘要。编辑案件、发布排期、账号校验与导出证据包，请到「全部功能 › 插件」或对话详情 ›「插件」打开网页版超话工作台。', 'This native panel is the quick mobile desk: pause/resume plans, close/reopen cases and copy a brief. For editing cases, planning posts, account checks and evidence-pack export, open the web workbench from All features › Plugins or the conversation’s Plugins tab.') },
    ],
  };
}

function warn(label, error) {
  try { console.warn(`[weibo-topic-desk] ${label}`, error); } catch { /* no console */ }
}

/**
 * Register the optional DSH Go surfaces without affecting ordinary DSH Web
 * hosts. `ctx.inject(['dshGo'])` only enters when the bridge is installed.
 */
export function registerDshGo(ctx, store, manager) {
  if (!ctx || typeof ctx.inject !== 'function') return;
  try {
    ctx.inject(['dshGo'], (dshCtx) => {
      const dshGo = dshCtx && dshCtx.dshGo;
      if (!dshGo || typeof dshGo.panel !== 'function') return;
      try {
        dshGo.panel('desk', {
          view: mobileDeskView,
          data: createDeskData(store),
          actions: createMobileActions(store, manager),
        });
      } catch (error) {
        warn('mobile panel registration failed', error);
      }
      if (typeof dshGo.strip === 'function') {
        try { dshGo.strip('brief', createStripData(store)); } catch (error) { warn('mobile strip registration failed', error); }
      }
    });
  } catch (error) {
    warn('dshGo injection failed', error);
  }
}
