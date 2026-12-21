/**
 * Host half of the Weibo super-topic desk.
 *
 * Exposes one JSON state route, one job-creation route and one evidence-file
 * route for the client page, plus weibo_* tools for the agent executing jobs
 * with DSH computer use. No credentials, cookies or direct Weibo API calls
 * live here.
 */
import { readFileSync } from 'node:fs';
import { createWeiboStore } from './store.js';
import { createTools } from './tools.js';
import { createAutomationManager } from './automations.js';
import { registerDshGo } from './mobile.js';

const ROUTE = '/weibo-desk';
const STATE_PATH = `${ROUTE}/state`;
const JOBS_PATH = `${ROUTE}/jobs`;
const DISPATCH_PATH = `${ROUTE}/dispatched`;
const ACCOUNTS_PATH = `${ROUTE}/accounts`;
const AUTOMATIONS_PATH = `${ROUTE}/automations`;
const CASES_PATH = `${ROUTE}/cases`;
const FILE_PATH = `${ROUTE}/file`;
const BODY_LIMIT = 128 * 1024;

const PROMPT = [
  '左侧导航「超话工作台」是一整页目标驱动的微博超话工作台（今日行动台 / 造势计划 / 反黑工作台 / 证据库 / 账号与设置）。核心目标是在合规边界内帮助用户为喜欢的明星造势、对具体不实内容做证据整理与回应准备：在「造势计划」里配置带任务周期的发文 / 评论 / 点赞，发文和评论可按日期轮换主文案与备选文案；在「反黑工作台」里把具体不实说法整理为案件，记录关键词、事实核对、澄清建议并关联公开记录与截图，由用户导出 Markdown 证据包；只整理公开证据与建议，绝不自动批量举报、人肉、围攻、伪造证据或骚扰个人。单次浏览 / 内容穿透 / 发帖互动从今日行动台的「发起单次任务」进入。页面创建的任务会把带 jobId 的执行指令发到当前对话；用户要浏览某个超话、做内容穿透（超话博文下的评论命中关键词或情感倾向 → 进入评论者主页 → 看其进一步发言并截图其中符合关键词或情感倾向的博文）、或在超话发微博/给指定博文点赞/评论并截图时，优先在超话工作台创建任务，或调用 weibo_job_create 创建任务。',
  '执行任何超话任务先看当前可用工具：① 当前有 DSH Go 手机操控工具（通常是 mcp__phone__apps / open / screen / tap / type / scroll / key / collect / run / handoff，名称以当前工具列表为准）→ 优先走手机流程，只用这些工具操作手机屏幕上可见的微博 App 或手机浏览器；② 没有手机操控工具、但有 DSH 内置 computer use（cua_run_code）→ 走桌面流程：加载 computer-use 技能，只用 cua_run_code 操作桌面 Chrome/Edge 的可见页面（用自己新开的窗口/标签页，不操作用户原有窗口）；③ 两者都没有就如实报 blocked，不假装执行。无论哪种方式都不要直接调用微博 API、用 HTTP 抓取/提交或脚本绕过页面。',
  '收到【超话工作台任务指令】时：先 weibo_jobs({jobId}) 读取任务；只有任务为 queued 才调用 weibo_job_update({jobId,status:"running"}) 开始；所有真实看到的内容用 weibo_content_record 回写；证据用 weibo_evidence_archive 归档：桌面流程把 cua_run_code 返回的 shot.path 作为 filePath 复制归档；手机流程先调用屏幕工具请求 image:true，再用 phoneScreen=屏幕摘要/观察号 记录手机取证（截图本体保留在对话工具结果中，不伪称本地文件；有 DSH 可读的本地图片时才用 filePath）。结束时 weibo_job_update({jobId,status:"done",...})，发微博/点赞/评论必须在当次 done 调用传 verified:true 且屏幕确实核实成功。',
  '同一 jobId 的指令可能被重复投递：每次执行前先 weibo_jobs 核对状态，若任务已经是 running（且不是你在本轮刚启动的）或已处于终态，不要重复操作页面或重复互动。证据归档要按任务传 purpose（context / hit / result / blocked），命中证据传 contentId=对应记录 ID，发微博/评论的结果证据传 contentId=已核实记录 ID，工作台在完成时会核对这些关联。',
  '公开互动只针对用户已明确确认的那一条内容和目标，每个任务只操作一次；用户只是询问或要求做插件时，不要擅自发帖、点赞或评论。遇到登录页、验证码、滑块/安全验证、风控、目标不匹配或页面无法识别时，立即 weibo_job_update({jobId,status:"blocked",error:"具体卡点"}) 并如实告诉用户，不输入或询问密码/验证码，不绕过、不换号、不重复提交。',
  '只记录屏幕实际可见的信息，数字/时间/链接看不到就留空，不编造。手机流程中 weibo_content_record 传 phone:true，页面看不到 URL 时 url、parentPostUrl、authorProfileUrl 可留空，但作者/正文/命中依据必须真实，profile_post 仍必须传 sourceCommentId。工作台数据与截图保存在 $DSH_HOME/storages/weibo-topic-desk；不要另存密码、Cookie 或令牌。',
  '内容穿透的执行规范：只从超话博文的评论开始判断命中；桌面流程命中评论必须记录 authorProfileUrl（评论者主页链接），手机流程传 phone:true 时 authorProfileUrl 可空、直接点作者头像进入主页并记录作者昵称。只进入命中评论者的主页（同一作者一次、不超过任务上限），再检查其近期发言，把本身符合关键词或情感倾向的发言记为 kind="profile_post"（传 authorProfileUrl（手机可空）与 sourceCommentId=触发评论的 record.id）。关键词命中由工作台按正文核对；情感倾向只能从任务配置的 sentiments 里选，必须保守、有原文依据，命中时传 matchedSentiments 与 matchReason（引用或概括体现倾向的原文），不得凭昵称/头像/话题猜测。每条命中评论和主页命中发言都要用 purpose="hit"、contentId=对应 record.id 的证据（桌面截图 filePath 或手机 phoneScreen）；不符合条件的内容不要记录；0 命中要如实说明并归档一条 context 证据。',
  '账号：桌面浏览器或手机微博 App 的登录由用户自行完成（可利用微博自身多账号）。收到指定了 accountId/账号昵称的任务时，先通过页面账号头像菜单或手机 App「我」/账号切换入口切到昵称完全一致的账号并核实当前昵称，成功后调用 weibo_account_report({accountId,status:"ready"})；找不到账号、需重新登录或出现验证码时调用 weibo_account_report 标记 pending/expired 并报 blocked，绝不输入/询问密码或验证码、不添加账号、不擅自改用其他账号。收到「账号校验」任务时只切换核实、不互动。',
  '造势计划：左侧「超话工作台 → 造势计划」把用户确认的、带任务周期的每日自动发微博/点赞/评论写入 DSH 定时服务。任务周期由开始日期与结束日期（按所设时区，含首尾两天）定义，只在周期内每天到点执行；周期结束后 DSH 不再投递，weibo_automation_run 也会拒绝周期外的 occurrence。到点会收到带 [SCHEDULE REMINDER] 的「超话工作台 · 每日自动化」消息，其中 occurrence_at 是本次调度的固定键：只调用一次 weibo_automation_run({automationId, occurrenceAt: occurrence_at的原样值})；outcome="created" 时立即完整执行返回的 prompt（prompt 里已按日期选好当天主文案或备选文案），outcome="duplicate" 时说明这次调度已有任务并停止，绝不重复操作页面或公开互动。不要遗漏/改写 occurrenceAt，不要自行改动已保存的正文/评论/目标/账号配置，也不要绕过 weibo_automation_run 直接执行。',
  '创建、修改、暂停、删除账号登记或造势计划由用户在「账号与设置」「造势计划」页面操作；反黑案件由用户在「反黑工作台」维护并手动导出证据包，智能体不要自动提交举报、发送私信或发布澄清回应。用户只是询问时，可用 weibo_accounts / weibo_automations 只读查看并解释，不要擅自改动。',
  '在 DSH Go 手机端，本插件还提供原生「超话工作台」面板和输入框状态条：可快速查看今日摘要、暂停/启用造势计划、结案/重开反黑案件、复制摘要。原生面板不编辑案件正文、不新建或修改排期、不导出证据包、不执行公开互动或举报；这些操作由用户在网页版超话工作台（DSH Go 的「全部功能 › 插件」或对话详情 ›「插件」网页岛）完成。',
  'DSH Go 手机本机引擎可以用手机操控工具直接操作手机上的微博 App 或手机浏览器（和 computer use 一样先读屏、再点按/输入、每一步重新核实）；前提是当前会话确实有这些手机工具并且用户已在 DSH Go 中完成手机操控授权和首次 App 授权。按手机操控工具的提示走，密码、验证码、支付和需要用户接管的步骤一律交还用户，不绕过；没有手机工具时才按阻塞规则停下，不假装执行。',
].join('');

function getService(ctx, name) {
  try {
    return typeof ctx.get === 'function' ? ctx.get(name) : undefined;
  } catch {
    return undefined;
  }
}

function sendJson(res, status, value) {
  try {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(JSON.stringify(value));
  } catch {
    try { res.destroy(); } catch { /* already closed */ }
  }
}

function fail(res, status, message, code = 'error') {
  sendJson(res, status, { ok: false, error: message, code });
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('请求内容过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJson(req) {
  let raw;
  try {
    raw = await readBody(req, BODY_LIMIT);
  } catch (error) {
    const failure = new Error(error.message || '请求读取失败');
    failure.code = 'bad-request';
    throw failure;
  }
  if (!raw.trim()) return {};
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const failure = new Error('请求不是有效的 JSON');
    failure.code = 'bad-json';
    throw failure;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const failure = new Error('请求必须是 JSON 对象');
    failure.code = 'bad-json';
    throw failure;
  }
  return parsed;
}

function registerRoute(ctx, server, path, handler) {
  try {
    ctx.effect(() => server.register({
      kind: 'exact',
      path,
      auth: 'required',
      handler: (req, res) => {
        Promise.resolve(handler(req, res)).catch((error) => {
          fail(res, 500, String((error && error.message) || error), 'internal');
        });
      },
    }));
  } catch (error) {
    try { console.warn('[weibo-topic-desk] route registration failed', path, error); } catch { /* no console */ }
  }
}

async function buildState(store, manager) {
  const state = store.viewState();
  state.schedulerAvailable = false;
  if (!manager) return state;
  try {
    const described = await manager.describe();
    state.schedulerAvailable = described.schedulerAvailable;
    if (described.schedulerError) state.schedulerError = described.schedulerError;
    state.automations = described.automations;
  } catch (error) {
    state.schedulerAvailable = false;
    state.schedulerError = String((error && error.message) || error);
  }
  return state;
}

function registerRoutes(ctx, store, manager) {
  ctx.inject(['webServer'], (webCtx) => {
    const server = webCtx.webServer;
    if (!server || typeof server.register !== 'function') return;

    registerRoute(webCtx, server, STATE_PATH, async (req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        fail(res, 405, '只支持 GET 或 HEAD', 'method');
        return;
      }
      sendJson(res, 200, { ok: true, state: await buildState(store, manager) });
    });

    registerRoute(webCtx, server, JOBS_PATH, async (req, res) => {
      if (req.method !== 'POST') {
        fail(res, 405, '只支持 POST', 'method');
        return;
      }
      try {
        const payload = await readJson(req);
        const created = store.createJob(payload);
        sendJson(res, 200, { ok: true, job: created.job, state: await buildState(store, manager), totalJobs: created.totalJobs });
      } catch (error) {
        fail(res, 400, String((error && error.message) || error), 'create-failed');
      }
    });

    registerRoute(webCtx, server, DISPATCH_PATH, async (req, res) => {
      if (req.method !== 'POST') {
        fail(res, 405, '只支持 POST', 'method');
        return;
      }
      try {
        const payload = await readJson(req);
        const result = store.markDispatched(payload.jobId || payload.id);
        sendJson(res, 200, { ok: true, job: result.job, state: await buildState(store, manager) });
      } catch (error) {
        fail(res, 400, String((error && error.message) || error), 'dispatch-failed');
      }
    });

    registerRoute(webCtx, server, ACCOUNTS_PATH, async (req, res) => {
      if (req.method !== 'POST') {
        fail(res, 405, '只支持 POST', 'method');
        return;
      }
      try {
        const payload = await readJson(req);
        const action = String(payload.action || '').trim();
        let result;
        if (action === 'add') result = store.addAccount(payload);
        else if (action === 'update') result = store.updateAccount(payload);
        else if (action === 'delete') result = store.deleteAccount(payload);
        else throw new Error('未知的账号操作');
        sendJson(res, 200, { ok: true, ...result, state: await buildState(store, manager) });
      } catch (error) {
        fail(res, 400, String((error && error.message) || error), 'account-failed');
      }
    });

    registerRoute(webCtx, server, AUTOMATIONS_PATH, async (req, res) => {
      if (req.method !== 'POST') {
        fail(res, 405, '只支持 POST', 'method');
        return;
      }
      try {
        const payload = await readJson(req);
        const action = String(payload.action || '').trim();
        let result;
        if (action === 'create') result = await manager.create(payload);
        else if (action === 'update') result = await manager.update(payload);
        else if (action === 'toggle') result = await manager.setActive(payload);
        else if (action === 'delete') result = await manager.remove(payload);
        else throw new Error('未知的定时任务操作');
        sendJson(res, 200, { ok: true, ...result, state: await buildState(store, manager) });
      } catch (error) {
        fail(res, 400, String((error && error.message) || error), 'automation-failed');
      }
    });

    registerRoute(webCtx, server, CASES_PATH, async (req, res) => {
      if (req.method !== 'POST') {
        fail(res, 405, '只支持 POST', 'method');
        return;
      }
      try {
        const payload = await readJson(req);
        const action = String(payload.action || '').trim();
        let result;
        if (action === 'create') result = store.createCase(payload);
        else if (action === 'update') result = store.updateCase(payload);
        else if (action === 'delete') result = store.deleteCase(payload);
        else throw new Error('未知的反黑案件操作');
        sendJson(res, 200, { ok: true, ...result, state: await buildState(store, manager) });
      } catch (error) {
        fail(res, 400, String((error && error.message) || error), 'case-failed');
      }
    });

    registerRoute(webCtx, server, FILE_PATH, async (req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        fail(res, 405, '只支持 GET 或 HEAD', 'method');
        return;
      }
      let url;
      try {
        url = new URL(req.url || '/', 'http://localhost');
      } catch {
        fail(res, 400, '请求地址无效', 'bad-url');
        return;
      }
      const info = store.getEvidenceFile(url.searchParams.get('evidenceId') || '');
      if (!info) {
        fail(res, 404, '归档截图不存在', 'evidence-not-found');
        return;
      }
      let data;
      try {
        data = readFileSync(info.path);
      } catch {
        fail(res, 404, '归档截图读取失败', 'evidence-read-failed');
        return;
      }
      try {
        res.writeHead(200, {
          'Content-Type': info.mime,
          'Content-Length': String(data.length),
          'Cache-Control': 'private, max-age=60',
          'Content-Disposition': 'inline',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(req.method === 'HEAD' ? undefined : data);
      } catch {
        try { res.destroy(); } catch { /* already closed */ }
      }
    });
  });
}

function registerTools(ctx, store, manager) {
  const tools = getService(ctx, 'tools');
  if (!tools || typeof tools.register !== 'function') return;
  let definitions = [];
  try {
    definitions = createTools(store, manager);
  } catch (error) {
    try { console.warn('[weibo-topic-desk] tool definitions failed', error); } catch { /* no console */ }
    return;
  }
  for (const definition of definitions) {
    try {
      ctx.effect(() => tools.register(definition));
    } catch (error) {
      try { console.warn('[weibo-topic-desk] tool registration failed', definition && definition.name, error); } catch { /* no console */ }
    }
  }
}

function registerPrompt(ctx) {
  const systemPrompt = getService(ctx, 'systemPrompt');
  if (!systemPrompt || typeof systemPrompt.section !== 'function') return;
  try {
    ctx.effect(() => systemPrompt.section({
      name: 'weibo-topic-desk',
      order: 182,
      text: PROMPT,
    }));
  } catch (error) {
    try { console.warn('[weibo-topic-desk] prompt section failed', error); } catch { /* no console */ }
  }
}

export function apply(ctx) {
  const store = createWeiboStore();
  const manager = createAutomationManager({
    store,
    getSchedule: () => getService(ctx, 'schedule'),
    getWorkspace: () => {
      const workingDirectory = getService(ctx, 'workingDirectory');
      return workingDirectory && typeof workingDirectory.defaultDirectory === 'string'
        ? workingDirectory.defaultDirectory
        : undefined;
    },
  });
  registerRoutes(ctx, store, manager);
  registerTools(ctx, store, manager);
  registerPrompt(ctx);
  registerDshGo(ctx, store, manager);
}
