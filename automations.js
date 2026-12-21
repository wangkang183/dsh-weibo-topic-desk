/**
 * Bridges plugin-owned daily automation records with DSH's shared Schedule
 * service. DSH owns timing, persistence and delivery; this manager creates,
 * edits, pauses, removes and safely executes the matching schedule.
 */
import {
  automationPeriodState,
  buildAutomationSchedulePrompt,
  buildAutomationScheduleTitle,
  normalizeOccurrenceAt,
} from './store.js';

function clean(value) {
  return String(value === null || value === undefined ? '' : value).trim();
}

function errText(error) {
  return String((error && error.message) || error);
}

function localDateTimeToUtcMs(dateText, timeText, timeZone) {
  const [year, month, day] = dateText.split('-').map(Number);
  const [hour, minute, second = 0] = timeText.split(':').map(Number);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const target = Date.UTC(year, month - 1, day, hour, minute, second);
  let guess = target;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const parts = formatter.formatToParts(new Date(guess));
    const map = {};
    for (const part of parts) map[part.type] = part.value;
    const represented = Date.UTC(
      Number(map.year), Number(map.month) - 1, Number(map.day),
      Number(map.hour), Number(map.minute), Number(map.second),
    );
    const difference = target - represented;
    if (difference === 0) break;
    guess += difference;
  }
  return guess;
}

function compactUtcStamp(milliseconds) {
  return new Date(milliseconds).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function buildAutomationRecurrence(automation) {
  const startDate = String(automation.startDate || '');
  const endDate = String(automation.endDate || '');
  const time = String(automation.time || '');
  const timeZone = String(automation.timeZone || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    throw new Error('定时任务缺少任务周期日期（YYYY-MM-DD），无法生成调度');
  }
  if (!/^\d{2}:\d{2}$/.test(time)) throw new Error('定时任务时间格式无效，无法生成调度');
  if (!timeZone) throw new Error('定时任务缺少时区，无法生成调度');
  const startLocal = `${startDate.replace(/-/g, '')}T${time.replace(':', '')}00`;
  // UNTIL is inclusive; using 23:59:59 of the end date in the automation's
  // timezone keeps the whole last local day, and converts to UTC for iCalendar.
  const endOfLastDay = localDateTimeToUtcMs(endDate, '23:59:59', timeZone);
  return `DTSTART;TZID=${timeZone}:${startLocal}\nRRULE:FREQ=DAILY;UNTIL=${compactUtcStamp(endOfLastDay)}`;
}

export function createAutomationManager({ store, getSchedule, getWorkspace }) {
  function requireSchedule() {
    const schedule = typeof getSchedule === 'function' ? getSchedule() : null;
    if (!schedule || typeof schedule.create !== 'function' || typeof schedule.edit !== 'function') {
      throw new Error('DSH 的定时服务当前不可用，无法创建或修改每日定时任务');
    }
    return schedule;
  }

  function timingFor(automation) {
    // The task period is encoded in the recurrence itself (local DTSTART +
    // inclusive UNTIL), so DSH ends the schedule after the final day.
    return { kind: 'rrule', rrule: buildAutomationRecurrence(automation) };
  }

  function targetFor() {
    const target = { kind: 'new' };
    let cwd = '';
    try {
      cwd = typeof getWorkspace === 'function' ? getWorkspace() : '';
    } catch { cwd = ''; }
    if (typeof cwd === 'string' && cwd.trim()) target.create = { cwd: cwd.trim() };
    return target;
  }

  function createRequest(automation) {
    return {
      title: buildAutomationScheduleTitle(automation),
      prompt: buildAutomationSchedulePrompt(automation),
      timing: timingFor(automation),
      target: targetFor(),
    };
  }

  function ensureScheduleResult(result, verb) {
    if (!result) throw new Error(`${verb}定时调度失败：DSH 定时服务没有返回结果`);
    if (result.code === 'schedule_not_found') {
      throw new Error('DSH 中已找不到对应的定时任务；请删除此条后重新创建');
    }
    if (result.code === 'schedule_conflict') {
      throw new Error('DSH 定时任务刚刚被修改过，请刷新页面后重试');
    }
    if (result.code) throw new Error(`${verb}定时调度失败：${result.code}`);
    return result;
  }

  async function create(input = {}) {
    const schedule = requireSchedule();
    const { automation } = store.createAutomation(input);
    let entry = null;
    try {
      entry = await schedule.create(createRequest(automation));
      if (!entry || !entry.id) throw new Error('DSH 定时服务没有返回任务 ID');
      const saved = store.setAutomationScheduleId(automation.id, entry.id).automation;
      return { automation: saved, schedule: entry };
    } catch (error) {
      if (entry && entry.id) {
        try { await schedule.edit({ id: entry.id, action: 'delete' }); } catch { /* best-effort rollback */ }
      }
      try { store.removeAutomation(automation.id); } catch { /* best-effort rollback */ }
      throw new Error(`创建每日定时失败：${errText(error)}`);
    }
  }

  async function update(input = {}) {
    const schedule = requireSchedule();
    const before = store.getAutomation(input.id || input.automationId).automation;
    if (!before.scheduleId) throw new Error('该定时任务还没有 DSH 调度记录，请删除后重新创建');
    const preview = store.previewAutomationUpdate(input).automation;
    const result = await schedule.edit({
      id: before.scheduleId,
      action: 'update',
      patch: {
        title: buildAutomationScheduleTitle(preview),
        prompt: buildAutomationSchedulePrompt(preview),
        timing: timingFor(preview),
      },
    });
    ensureScheduleResult(result, '更新');
    let saved;
    try {
      saved = store.updateAutomation(input).automation;
    } catch (error) {
      try {
        await schedule.edit({
          id: before.scheduleId,
          action: 'update',
          patch: {
            title: buildAutomationScheduleTitle(before),
            prompt: buildAutomationSchedulePrompt(before),
            timing: timingFor(before),
          },
        });
      } catch { /* the local write failed; report the original problem */ }
      throw new Error(`保存本地定时配置失败，已尝试把 DSH 调度恢复为修改前的配置：${errText(error)}`);
    }
    return { automation: saved, schedule: result };
  }

  async function setActive(input = {}) {
    const schedule = requireSchedule();
    const existing = store.getAutomation(input.id || input.automationId).automation;
    if (!existing.scheduleId) throw new Error('该定时任务还没有 DSH 调度记录，请删除后重新创建');
    const active = typeof input.active === 'boolean' ? input.active : !existing.active;
    if (active && automationPeriodState(existing) === 'ended') {
      throw new Error(`任务周期已于 ${existing.endDate} 结束，不能直接启用；请编辑结束日期延长周期后保存`);
    }
    const result = await schedule.edit({
      id: existing.scheduleId,
      action: 'update',
      patch: { active },
    });
    ensureScheduleResult(result, active ? '启用' : '暂停');
    let saved;
    try {
      saved = store.setAutomationActive(existing.id, active).automation;
    } catch (error) {
      try { await schedule.edit({ id: existing.scheduleId, action: 'update', patch: { active: existing.active } }); } catch { /* best effort */ }
      throw new Error(`本地状态写入失败，已尝试恢复 DSH 调度的启停状态：${errText(error)}`);
    }
    return { automation: saved, schedule: result };
  }

  async function remove(input = {}) {
    const existing = store.getAutomation(input.id || input.automationId).automation;
    if (existing.scheduleId) {
      const schedule = requireSchedule();
      const result = await schedule.edit({ id: existing.scheduleId, action: 'delete' });
      if (result && result.code && result.code !== 'schedule_not_found') {
        throw new Error(`删除 DSH 定时任务失败：${result.code}`);
      }
    }
    try {
      store.removeAutomation(existing.id);
    } catch (error) {
      throw new Error(`DSH 定时任务已删除，但清理本地定时记录失败，请重试删除：${errText(error)}`);
    }
    return { deleted: true, id: existing.id };
  }

  async function runAutomation(input = {}) {
    const automationId = clean(input.automationId || input.id);
    const occurrenceAt = normalizeOccurrenceAt(input.occurrenceAt);
    // Duplicate check comes first: a repeated delivery must return duplicate
    // even if the user paused the automation or its account later expired.
    const existing = store.findAutomationJobForOccurrence(automationId, occurrenceAt);
    if (existing.job) return store.runAutomation({ automationId, occurrenceAt });

    const schedule = requireSchedule();
    const automation = store.getAutomation(automationId).automation;
    if (!automation.scheduleId) throw new Error('该定时任务还没有 DSH 调度记录，不能运行');
    if (typeof schedule.view !== 'function') throw new Error('DSH 定时服务不支持读取投递记录，无法校验 occurrence');
    const entry = await schedule.view({ id: automation.scheduleId });
    if (!entry || entry.code) throw new Error('找不到对应的 DSH 定时任务，无法执行这次调度');
    const last = entry.lastDelivery;
    if (!last || !last.scheduledAt) {
      throw new Error('DSH 没有记录最近一次投递；拒绝执行（应由定时调度触发，不要手动伪造 occurrenceAt）');
    }
    let deliveredOccurrence = '';
    try { deliveredOccurrence = normalizeOccurrenceAt(last.scheduledAt); } catch { deliveredOccurrence = ''; }
    if (deliveredOccurrence !== occurrenceAt) {
      throw new Error(`occurrenceAt 与 DSH 最近一次投递不一致（收到 ${occurrenceAt}，最近 ${deliveredOccurrence || '无效'}），拒绝执行；不会用其它日期或时区代替`);
    }
    return store.runAutomation({ automationId, occurrenceAt });
  }

  async function describe() {
    const state = store.viewState();
    const schedule = typeof getSchedule === 'function' ? getSchedule() : null;
    const canCatalog = Boolean(schedule && typeof schedule.catalog === 'function');
    const canList = Boolean(schedule && typeof schedule.list === 'function');
    const available = canCatalog || canList;
    let schedulerError = '';
    let items = [];
    if (available) {
      try {
        if (canCatalog) {
          const all = await schedule.catalog();
          items = Array.isArray(all) ? all : [];
        } else {
          const page = await schedule.list({ limit: 500 });
          items = Array.isArray(page && page.items) ? page.items : [];
        }
      } catch (error) {
        schedulerError = errText(error);
      }
    }
    // When only list() exists and is paginated, resolve any leftover schedule
    // ids individually instead of calling them missing just because they were
    // outside the first page.
    if (available && !schedulerError && !canCatalog && typeof schedule.view === 'function') {
      const seen = new Set(items.map((entry) => entry.id));
      for (const automation of state.automations || []) {
        if (!automation.scheduleId || seen.has(automation.scheduleId)) continue;
        try {
          const entry = await schedule.view({ id: automation.scheduleId });
          if (entry && !entry.code) {
            items.push(entry);
            seen.add(entry.id);
          }
        } catch (error) {
          schedulerError = errText(error);
          break;
        }
      }
    }
    const byId = new Map(items.map((entry) => [entry.id, entry]));
    const automations = (state.automations || []).map((automation) => {
      const entry = automation.scheduleId ? byId.get(automation.scheduleId) : null;
      const periodState = automationPeriodState(automation);
      let runtime;
      if (!available || schedulerError) runtime = { status: 'unavailable', scheduledAt: '', lastDeliveryAt: '', periodState };
      else if (!entry) runtime = { status: 'missing', scheduledAt: '', lastDeliveryAt: '', periodState };
      else {
        runtime = {
          status: entry.status || 'active',
          scheduledAt: entry.scheduledAt || '',
          lastDeliveryAt: (entry.lastDelivery && entry.lastDelivery.deliveredAt) || '',
          lastDeliveryScheduledAt: (entry.lastDelivery && entry.lastDelivery.scheduledAt) || '',
          periodState,
        };
      }
      return { ...automation, runtime };
    });
    return {
      schedulerAvailable: available && !schedulerError,
      ...(schedulerError ? { schedulerError } : {}),
      automations,
    };
  }

  return { create, update, setActive, remove, runAutomation, describe };
}
