/**
 * Durable store and task lifecycle for the Weibo super-topic desk.
 *
 * One JSON file plus an evidence directory under
 * $DSH_HOME/storages/weibo-topic-desk. The store never talks to Weibo: the
 * queue is executed by the agent through DSH computer use, and every visible
 * result is written back through the weibo_* tools.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';

export const JOB_TYPES = ['browse', 'penetrate', 'publish', 'like', 'comment', 'account_check'];
export const JOB_TYPE_LABEL = {
  browse: '浏览超话',
  penetrate: '内容穿透',
  publish: '发微博',
  like: '点赞',
  comment: '评论',
  account_check: '账号校验',
};
export const JOB_STATUSES = ['queued', 'running', 'done', 'blocked', 'failed', 'cancelled'];
export const JOB_STATUS_LABEL = {
  queued: '待执行',
  running: '执行中',
  done: '已完成',
  blocked: '已阻塞',
  failed: '失败',
  cancelled: '已取消',
};
export const EVIDENCE_PURPOSES = ['context', 'hit', 'result', 'blocked'];
export const EVIDENCE_PURPOSE_LABEL = {
  context: '页面上下文',
  hit: '穿透命中',
  result: '互动结果',
  blocked: '卡点画面',
};
export const PUBLIC_JOB_TYPES = ['publish', 'like', 'comment'];
export const TERMINAL_STATUSES = ['done', 'blocked', 'failed', 'cancelled'];
export const ACCOUNT_STATUSES = ['pending', 'ready', 'expired'];
export const ACCOUNT_STATUS_LABEL = {
  pending: '待校验',
  ready: '已就绪',
  expired: '登录失效',
};
export const CASE_STATUSES = ['open', 'verifying', 'ready', 'closed'];
export const CASE_STATUS_LABEL = {
  open: '待核实',
  verifying: '取证中',
  ready: '可回应',
  closed: '已处理',
};
export const CASE_RISK_TYPES = ['rumor', 'misleading', 'harassment', 'privacy', 'other'];
export const CASE_RISK_LABEL = {
  rumor: '谣言 / 不实信息',
  misleading: '误导性剪辑 / 断章取义',
  harassment: '人身攻击 / 骚扰',
  privacy: '隐私 / 人肉',
  other: '其他风险',
};
export const CASE_SEVERITIES = ['high', 'medium', 'low'];
export const CASE_SEVERITY_LABEL = { high: '高', medium: '中', low: '低' };

const DATA_VERSION = 2;
const MAX_POSTS = 30;
const MAX_COMMENTS = 20;
const MAX_KEYWORDS = 8;
const MAX_EVIDENCE_BYTES = 25 * 1024 * 1024;
const MAX_POSTS_PER_JOB = 50;
const MAX_COMMENTS_PER_JOB = 120;
const IMAGE_MIMES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
};

export function defaultDataDir() {
  const home = process.env.DSH_HOME || join(homedir(), '.dsh');
  return join(home, 'storages', 'weibo-topic-desk');
}

function asState(value) {
  const base = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const state = {
    version: DATA_VERSION,
    topics: Array.isArray(base.topics) ? base.topics : [],
    jobs: Array.isArray(base.jobs) ? base.jobs : [],
    posts: Array.isArray(base.posts) ? base.posts : [],
    comments: Array.isArray(base.comments) ? base.comments : [],
    evidence: Array.isArray(base.evidence) ? base.evidence : [],
    accounts: Array.isArray(base.accounts) ? base.accounts : [],
    automations: Array.isArray(base.automations) ? base.automations : [],
    cases: Array.isArray(base.cases) ? base.cases : [],
    activity: Array.isArray(base.activity) ? base.activity : [],
  };
  return state;
}

function emptyState() {
  return asState({});
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function nowIso() {
  return new Date().toISOString();
}

function clean(value) {
  return String(value === null || value === undefined ? '' : value).replace(/\u0000/g, '').trim();
}

function textField(value, label, { required = false, max = 200 } = {}) {
  const text = clean(value);
  if (required && !text) throw new Error(`${label}不能为空`);
  if (text.length > max) throw new Error(`${label}不能超过 ${max} 个字符`);
  return text;
}

function intField(value, fallback, min, max) {
  if (value === undefined || value === null || value === '') return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

export function normalizeHttpUrl(value, label = '链接') {
  let text = clean(value);
  if (!text) throw new Error(`${label}不能为空`);
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) {
    if (/^[\w.-]+\.[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i.test(text)) text = `https://${text}`;
    else throw new Error(`${label}不是有效的网址`);
  }
  let parsed;
  try {
    parsed = new URL(text);
  } catch {
    throw new Error(`${label}不是有效的网址`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`${label}只支持 http 或 https 地址`);
  }
  return parsed.toString();
}

export function isWeiboHost(value) {
  let host = '';
  try {
    host = new URL(value).hostname.toLowerCase();
  } catch {
    return false;
  }
  return host === 'weibo.com' || host.endsWith('.weibo.com') || host === 'weibo.cn' || host.endsWith('.weibo.cn');
}

function weiboUrlField(value, label, { required = false } = {}) {
  const text = clean(value);
  if (!text) {
    if (required) throw new Error(`${label}不能为空`);
    return '';
  }
  const url = normalizeHttpUrl(text, label);
  if (!isWeiboHost(url)) throw new Error(`${label}需为 weibo.com / weibo.cn 的微博链接`);
  return url;
}

function normalizeKeywordList(value) {
  const raw = Array.isArray(value) ? value : [value];
  const result = [];
  for (const entry of raw) {
    const text = clean(entry);
    if (!text) continue;
    if (text.length > 40) throw new Error('单个关键词不能超过 40 个字符');
    if (!result.some((item) => item.toLowerCase() === text.toLowerCase())) result.push(text);
  }
  if (result.length > MAX_KEYWORDS) throw new Error(`关键词最多 ${MAX_KEYWORDS} 个`);
  return result;
}

export function parseKeywords(value) {
  if (Array.isArray(value)) return normalizeKeywordList(value);
  const text = clean(value);
  if (!text) return [];
  return normalizeKeywordList(text.split(/[\n,，、;；]+/));
}

export function parseSentiments(value) {
  const raw = Array.isArray(value) ? value : [value];
  const result = [];
  for (const entry of raw) {
    for (const part of String(entry === null || entry === undefined ? '' : entry).split(/[\n,，、;；]+/)) {
      const text = clean(part);
      if (!text) continue;
      if (text.length > 20) throw new Error('单个情感倾向不能超过 20 个字符');
      if (!result.some((item) => item.toLowerCase() === text.toLowerCase())) result.push(text);
    }
  }
  if (result.length > 8) throw new Error('情感倾向最多 8 个');
  return result;
}

function normalizeVariants(value, maxLength, label) {
  const entries = Array.isArray(value) ? value : String(value === null || value === undefined ? '' : value).split(/\r?\n/);
  const result = [];
  for (const entry of entries) {
    const text = clean(entry);
    if (!text) continue;
    if (text.length > maxLength) throw new Error(`单条${label}不能超过 ${maxLength} 个字符`);
    if (!result.includes(text)) result.push(text);
  }
  if (result.length > 4) throw new Error(`${label}最多填写 4 条备选（加主文案共 5 条轮换）`);
  return result;
}

function matchesFor(text, keywords) {
  const haystack = String(text || '').toLowerCase();
  return (keywords || []).filter((keyword) => haystack.includes(String(keyword).toLowerCase()));
}

function dateStamp() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(date.getFullYear() % 100)}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

function newId(state, prefix, { dated = false, hex = 6 } = {}) {
  const taken = new Set([
    ...state.jobs.map((job) => job.id),
    ...state.topics.map((topic) => topic.id),
    ...state.posts.map((post) => post.id),
    ...state.comments.map((comment) => comment.id),
    ...state.evidence.map((item) => item.id),
    ...(state.accounts || []).map((account) => account.id),
    ...(state.automations || []).map((automation) => automation.id),
  ]);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const random = randomBytes(Math.ceil(hex / 2)).toString('hex').toUpperCase().slice(0, hex);
    const id = `${prefix}-${dated ? `${dateStamp()}-` : ''}${random}`;
    if (!taken.has(id)) return id;
  }
  throw new Error('无法生成唯一编号');
}

function logJob(job, text, at = nowIso()) {
  if (!Array.isArray(job.log)) job.log = [];
  job.log.push({ at, text: clean(text).slice(0, 500) });
  if (job.log.length > 32) job.log = job.log.slice(-32);
}

function pushActivity(state, entry) {
  state.activity.unshift({ at: nowIso(), ...entry });
  if (state.activity.length > 240) state.activity = state.activity.slice(0, 240);
}

function archiveUrlFor(id) {
  return `/weibo-desk/file?evidenceId=${encodeURIComponent(id)}`;
}

  function withArchiveUrl(evidence) {
    return evidence ? { ...evidence, archiveUrl: evidence.kind === 'phone-screen' ? '' : archiveUrlFor(evidence.id) } : evidence;
  }

function previewLine(text, max = 72) {
  const single = clean(text).replace(/\s+/g, ' ');
  return single.length > max ? `${single.slice(0, max)}…` : single;
}

function upsertTopic(state, job, patch = {}) {
  const name = clean(patch.topicName !== undefined ? patch.topicName : job.topicName);
  const url = clean(patch.topicUrl !== undefined ? patch.topicUrl : job.topicUrl);
  let topic = job.topicId ? state.topics.find((item) => item.id === job.topicId) : null;
  if (!topic && url) topic = state.topics.find((item) => item.url && item.url === url);
  if (!topic && name) topic = state.topics.find((item) => item.name && item.name === name);
  const at = nowIso();
  if (!topic) {
    topic = {
      id: newId(state, 'TP'),
      name: name || '未命名超话',
      url,
      lastJobId: job.id,
      createdAt: at,
      updatedAt: at,
    };
    state.topics.unshift(topic);
  } else {
    if (name) topic.name = name;
    if (url) topic.url = url;
    topic.lastJobId = job.id;
    topic.updatedAt = at;
  }
  job.topicId = topic.id;
  return topic;
}

function detectImageExtension(data) {
  if (!Buffer.isBuffer(data) || data.length < 12) return '';
  // PNG: signature + IHDR + ... + IEND. The trailing IEND chunk proves the file
  // was not cut off mid-stream; a bare signature/header must be rejected.
  if (data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) {
    if (data.length < 45) return '';
    if (data.subarray(12, 16).toString('ascii') !== 'IHDR') return '';
    const width = data.readUInt32BE(16);
    const height = data.readUInt32BE(20);
    if (!width || !height) return '';
    const tail = data.subarray(data.length - 12);
    if (tail.readUInt32BE(0) !== 0 || tail.subarray(4, 8).toString('ascii') !== 'IEND') return '';
    return 'png';
  }
  // JPEG: SOI marker at the start and EOI marker at the very end.
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    if (data.length < 16) return '';
    if (data[data.length - 2] !== 0xff || data[data.length - 1] !== 0xd9) return '';
    return 'jpg';
  }
  // WebP: RIFF container whose declared payload covers the whole file.
  if (data.subarray(0, 4).toString('ascii') === 'RIFF' && data.subarray(8, 12).toString('ascii') === 'WEBP') {
    if (data.length < 20) return '';
    const declared = data.readUInt32LE(4) + 8;
    if (declared < 20 || declared > data.length) return '';
    const fourcc = data.subarray(12, 16).toString('ascii');
    if (!['VP8 ', 'VP8L', 'VP8X'].includes(fourcc)) return '';
    return 'webp';
  }
  return '';
}

/* ------------------------------------------------------------------------- */
/* Execution brief                                                           */
/* ------------------------------------------------------------------------- */

function scopeTaskText(job) {
  const maxPosts = job.maxPosts || 12;
  const maxComments = job.maxComments === undefined ? 6 : job.maxComments;
  const keywords = job.keywords || [];
  const sentiments = job.sentiments || [];
  const maxProfiles = job.maxProfiles === undefined ? 5 : job.maxProfiles;
  const maxProfilePosts = job.maxProfilePosts === undefined ? 8 : job.maxProfilePosts;
  const lines = [];
  lines.push('【本任务的具体要求】');
  if (job.type === 'browse') {
    lines.push(`- 打开该超话主页，等待博文列表加载。按页面顺序查看并记录最多 ${maxPosts} 条当前可见的博文，不要为凑数翻很远或进入无关话题。`);
    lines.push('- 每条用 weibo_content_record({ kind: "post", ... }) 记录：作者、正文原文（长文可截取，但保留实质内容）、页面可见的发布时间/互动数字、能从页面取得的博文链接。');
    lines.push('- 至少把超话主页及当前博文列表归档一条证据（兼容桌面截图 filePath 或手机取证 phoneScreen；purpose 可留空或传 "context"）；只浏览，不要点赞、评论、转发或发帖。');
    lines.push('- 若页面只允许未登录查看少量内容，就记录实际可见部分并在 summary 写明限制；完全不可见或要求登录时按阻塞处理。');
  } else if (job.type === 'penetrate') {
    const keywordText = keywords.length ? keywords.map((word) => `「${word}」`).join('、') : '未设置';
    const sentimentText = sentiments.length ? sentiments.map((item) => `「${item}」`).join('、') : '未设置';
    lines.push(`- 筛选条件（满足任一即算命中）：关键词 ${keywordText}（正文包含即命中，英文不区分大小写）；情感倾向 ${sentimentText}（根据评论/博文自身文字明确表达的倾向判断）。`);
    lines.push('- 本任务的内容穿透路径是：超话博文下的评论 → 命中评论的作者主页 → 该作者主页里的进一步发言。不要停留在原超话博文上，也不要把原博文当成最终结果。');
    lines.push(`- 第一步：在超话内逐篇打开最多 ${maxPosts} 条博文，每篇查看最多 ${maxComments} 条当前可见评论（需要时展开评论区/加载更多）。只把评论正文本身符合任一条件（关键词或情感倾向）的评论算作命中；不要用昵称、头像、话题标签或主观猜测判定情感。`);
    lines.push('- 命中评论用 weibo_content_record({ kind: "comment", parentPostUrl: "所属博文链接", authorProfileUrl: "评论者主页链接", ... }) 记录（手机流程传 phone:true 时三个 URL 看不到可留空；仍须保留真实作者、正文与命中依据）；如果评论命中情感倾向，还需传 matchedSentiments: ["命中的情感倾向"] 与 matchReason: "引用或概括原文中体现该倾向的句子"；只被关键词命中时 matchedSentiments 可留空。记下返回的 record.id，再单独归档能看到评论正文、作者和命中依据的证据（桌面 filePath 或手机 phoneScreen）：weibo_evidence_archive 传 purpose: "hit"、contentId: record.id。');
    lines.push(`- 第二步：只对命中评论的作者进入其主页（点击评论者昵称/头像，或从页面可见入口进入；取不到真实主页链接或主页不可访问时在 summary 说明并跳过该评论者，不要编造链接或卡在同一人）。同一作者只进一次，最多进入 ${maxProfiles} 个主页；命中评论者超过上限时按评论区出现顺序取前 ${maxProfiles} 个，并在 summary 说明其余已跳过。`);
    lines.push(`- 第三步：在每个命中作者的主页按页面顺序查看最多 ${maxProfilePosts} 条近期发言/博文。只有当该主页发言本身符合任一筛选条件（关键词或情感倾向）时，才用 weibo_content_record({ kind: "profile_post", author: 评论者昵称, authorProfileUrl: 作者主页链接, url: "该发言链接（页面可见时填写）", sourceCommentId: "触发进入的命中评论 record.id", ... }) 记录（手机流程传 phone:true，看不到的 URL 可留空；sourceCommentId 仍必填）；命中情感时同样传 matchedSentiments 与 matchReason。记下返回的 record.id，并单独归档该发言的证据（桌面 filePath 或手机 phoneScreen）：weibo_evidence_archive 传 purpose: "hit"、contentId: 该 profile_post 的 record.id；画面要能看到作者主页/昵称和命中关键词或情感表达。不符合条件的发言不要记录。`);
    lines.push('- 情感倾向命中时必须传 matchedSentiments（只能从任务配置的倾向里选）和 matchReason；仅关键词命中时 matchedSentiments 可留空。工作台会核对关键词；情感判断由你根据页面文字作出，必须保守、有原文依据，不要为了凑命中而牵强归类。');
    lines.push('- 命中评论最多记录 60 条、主页命中发言最多记录 30 条；达到上限就停止继续扩大范围，并在 summary 说明已截断。没有命中评论时 summary 如实写 0 条命中评论、0 条主页命中，并说明查看了多少条博文/评论；仍需至少归档一条已查看页面证据（桌面截图或手机取证，purpose: "context"）。');
    lines.push('- 只读取内容，不要点赞、评论、转发、关注或发帖。若页面内搜索会跳到全站搜索，确认结果仍限定在目标超话；无法限定就逐条查看或报阻塞。进入作者主页时如遇登录/验证码/风控按阻塞规则停下；个别主页被删除/设为私密则在 summary 说明跳过。');
  } else if (job.type === 'publish') {
    lines.push('- 在本任务指定的超话内发布一条新博文。正文必须逐字使用下面给出的内容，不改写、不增删：');
    lines.push('----- 微博正文开始 -----');
    lines.push(job.content || '');
    lines.push('----- 微博正文结束 -----');
    lines.push('- 打开超话主页，点该超话内的发帖入口；进入编辑器后确认当前发帖位置/可见的超话标记确实是目标超话，而不是普通微博或别的话题。若编辑器自动带入超话标记，不要重复添加。');
    lines.push('- 若编辑框有字数限制或内容被截断、被禁用，或输入后与上面的正文不一致，停止并报阻塞，不要擅自删改文案。不要上传任务里没有提供的图片或文件。');
    lines.push('- 提交前可截图留档；点击「发布」只点一次。随后到该超话最新列表或当前账号主页，核实这条正文确实出现。先用 weibo_content_record({ kind: "post", text: "...", url: "...", ... }) 记录核实后的博文并记下返回的 record.id；再归档最终可见的博文截图（画面含正文或发布后的本人博文），调用 weibo_evidence_archive 时传 purpose: "result"、contentId: record.id。只有“发布成功”提示不算核实。');
    lines.push('- 如果出现验证码、安全验证、发帖频率限制或风控提示，立即停止并报阻塞；不要切换账号，不要重试提交。');
  } else if (job.type === 'like') {
    lines.push(`- 给指定的这一条博文点赞一次。目标链接：${job.targetUrl}`);
    lines.push(`- 预期内容片段（用于核对目标）：${job.expectedSnippet ? `「${job.expectedSnippet}」` : '未提供；请根据链接打开后的博文核对。'}`);
    lines.push('- 打开链接后先核对作者与正文是否与任务一致；若页面显示所属超话，也应与任务一致。明显不匹配或链接打不开就报阻塞，绝不改赞别的博文。');
    lines.push('- 先看点赞按钮当前状态：若已经显示已赞，不要再点或取消，直接归档一张能看到已赞状态的截图（purpose: "result"），并在 summary 如实写“原已点赞，未重复操作”；若未赞，只点击一次，等待并看到已赞状态/计数变化后，再归档 purpose: "result" 的截图。');
    lines.push('- 可调用 weibo_content_record({ kind: "post", ... }) 记录这条目标博文；不要取消点赞、转发、评论、关注或操作其它博文。');
  } else if (job.type === 'comment') {
    lines.push(`- 给指定的这一条博文发表一条评论。目标链接：${job.targetUrl}`);
    lines.push(`- 预期内容片段（用于核对目标）：${job.expectedSnippet ? `「${job.expectedSnippet}」` : '未提供；请根据链接打开后的博文核对。'}`);
    lines.push('- 评论正文必须逐字使用下面给出的内容，不改写、不增删：');
    lines.push('----- 评论正文开始 -----');
    lines.push(job.content || '');
    lines.push('----- 评论正文结束 -----');
    lines.push('- 打开链接并核对博文，滚动到评论区，在评论输入框输入正文并提交一次。等待并看到自己的评论出现在这条博文下（必要时用当前账号昵称辨认），先调用 weibo_content_record({ kind: "comment", text: 评论正文, parentPostUrl: 目标链接, ... }) 记录评论并记下返回的 record.id；再归档包含评论正文的截图，调用 weibo_evidence_archive 时传 purpose: "result"、contentId: record.id。');
    lines.push('- 若评论区需要登录/关注/绑定手机、输入框不可用、出现验证码或限制提示，停止并报阻塞；不要重复提交，不要点赞、转发或关注。');
  }
  return lines.join('\n');
}

export function buildPrompt(job) {
  const lines = [];
  lines.push('【超话工作台任务指令】');
  lines.push(`任务 ID：${job.id}`);
  lines.push(`任务类型：${JOB_TYPE_LABEL[job.type] || job.type}`);
  if (job.type === 'account_check') {
    const nickname = job.accountNickname || '目标账号';
    const accountId = job.accountId || '';
    lines.push(`目标账号：${nickname}（accountId=${accountId}）`);
    lines.push('');
    lines.push('【开始前】');
    lines.push(`1. 先确认当前可用的操作工具（见第 2 步）；调用 weibo_jobs({ jobId: "${job.id}" }) 读取任务。只有任务为 queued 时，才调用 weibo_job_update({ jobId: "${job.id}", status: "running", stage: "已接单，准备切换账号" }) 开始执行。若任务已经是 running（且不是你在本轮刚启动的）或处于任何终态，说明这是重复投递的旧指令：不要再次操作，简短说明当前状态后结束。`);
    lines.push('2. 先看当前可用工具：① 当前有 DSH Go 手机操控工具（通常是 mcp__phone__apps / open / screen / tap / type / scroll / key / collect / handoff，名称以当前工具列表为准）→ 走【手机流程】：按本文末尾【手机操控流程】只用手机操控工具操作手机上可见的微博 App 或手机浏览器；② 没有手机操控工具、但有 DSH 内置 computer use（cua_run_code）→ 走【桌面流程】：加载 computer-use 技能，只用 cua_run_code 操作桌面 Chrome/Edge 的可见页面，用自己新开的窗口/标签页，不操作用户原有窗口，需要授权时按技能规则等待用户处理；③ 两者都不可用 → 直接按阻塞规则停下并说明。无论哪种方式，都不要直接访问微博 API、用 HTTP 抓取、执行页面脚本或绕过界面。');
    lines.push('3. 这是账号校验任务：只切换/核对账号，不发文、不点赞、不评论、不关注。桌面流程打开微博首页（weibo.com）；手机流程打开微博 App 或手机浏览器并进入当前账号/「我」页面。如果登录失效、出现扫码/验证码或要求验证，立即调用 weibo_account_report({ accountId: "' + accountId + '", status: "expired", error: "需要重新登录微博" })，按第 5 步归档一张可安全截取的整体页面取证（不要截取密码、验证码输入框），然后按阻塞规则把任务置为 blocked。');
    lines.push(`4. 在当前账号头像/账号菜单中寻找「切换账号」入口（手机流程使用微博 App 的账号切换/设置入口或浏览器的账号选择入口，以页面实际可见入口为准）；点开后查看已登录账号列表，找到昵称与「${nickname}」完全一致的账号并点击切换，等待切换完成，再通过当前账号菜单或个人主页核实昵称完全一致。若当前已经是该账号也要核实昵称。若列表里没有这个昵称（或找不到切换入口）：调用 weibo_account_report({ accountId: "${accountId}", status: "pending", error: "微博切换账号列表中未找到昵称「${nickname}」，请先在浏览器或微博 App 中自行登录并添加该账号" })，按第 5 步归档当前账号菜单/页面的安全取证，然后标记任务 blocked。不要替用户登录、添加账号、输入密码或验证码，也不要切换到其他昵称。`);
    lines.push(`5. 确认目标账号就绪后，调用 weibo_account_report({ accountId: "${accountId}", status: "ready" })。桌面流程用 cua_run_code 截取当前账号已切换成功的安全画面（账号菜单/个人主页昵称区域），以 filePath: shot.path 调用 weibo_evidence_archive；手机流程先调用手机屏幕工具（请求 image:true 截图），再调用 weibo_evidence_archive({ jobId: "${job.id}", phoneScreen: "当前屏幕摘要/观察号", title: "账号校验：${nickname}", purpose: "context", excerpt: "当前账号：${nickname}", note: "DSH Go 手机屏幕截图保留在本次对话工具结果中，未复制到本地归档" })。不要截取手机号、密码等敏感信息。`);
    lines.push(`6. 完成后调用 weibo_job_update({ jobId: "${job.id}", status: "done", stage: "已完成", summary: "已切换到账号「${nickname}」并核实当前昵称；未改动昵称，未添加或登录账号" })。不要勾选或修改任何其他账号状态。`);
    lines.push('7. 回写完成后用简短中文汇报：是否切换并核实成功、归档数量、任何需要用户处理的卡点。');
    lines.push('');
    lines.push('【手机操控流程｜仅走手机流程时使用】');
    lines.push('1) 只使用当前工具列表里可见的手机操控工具（常见名 mcp__phone__apps / open / screen / tap / type / scroll / key / collect / run / handoff，具体以当前工具列表为准）；按 DSH Go 原生提示完成手机操控授权和当前 App 的首次确认，不绕过、不代答确认。');
    lines.push('2) 先打开微博 App 或手机浏览器，读取当前页面；需要留证时调用屏幕工具并请求 image:true；用页面可见的账号菜单/设置入口切换账号并核实昵称完全一致。');
    lines.push('3) 找不到目标昵称/入口或需要密码、验证码、短信验证时，按上面第 4 条和阻塞规则停下，不登录、不添加账号、不改用其他账号，也不输入密码或验证码。');
    lines.push('4) 手机模式没有本地截图文件时，必须用 weibo_evidence_archive 的 phoneScreen 参数记录手机取证；截图本体保留在本次对话工具结果中，不伪称已复制到本地归档。');
    return lines.join('\n');
  }
  if (job.automationId) lines.push(`来源：每日定时自动化 ${job.automationId}（occurrence_at ${job.occurrenceAt || '未知'}）；同一个 occurrence 只允许这一条任务，若任务已存在请按重复投递处理。`);
  lines.push(`超话名称：${job.topicName || '未填写（以链接为准）'}`);
  lines.push(`超话链接：${job.topicUrl || '未提供（请先在微博内搜索并进入名称一致的超话主页）'}`);
  lines.push(`执行账号：${job.accountNickname ? `${job.accountNickname}（accountId=${job.accountId}，需要切换并核实）` : '未指定（沿用当前登录账号，不切换）'}`);
  if (PUBLIC_JOB_TYPES.includes(job.type)) lines.push(`用户已明确确认本次公开操作：${job.confirmed ? '是（仅限本条指定内容和目标，只执行一次）' : '否'}`);
  lines.push('');
  lines.push('【开始前】');
  lines.push(`1. 先确认当前可用的操作工具（见第 2 步）；调用 weibo_jobs({ jobId: "${job.id}" }) 读取任务。只有任务为 queued 时，才调用 weibo_job_update({ jobId: "${job.id}", status: "running", stage: "已接单，准备执行" }) 开始执行。若任务已经是 running（且不是你在本轮刚启动的）或处于任何终态，说明这是重复投递的旧指令：不要再次操作页面或重复互动，简短说明当前状态后结束。执行中可用 stage 更新当前阶段。`);
  lines.push('2. 先看当前可用工具：① 当前有 DSH Go 手机操控工具（通常是 mcp__phone__apps / open / screen / tap / type / scroll / key / collect / handoff，名称以当前工具列表为准）→ 走【手机流程】：按本文末尾【手机操控流程】只用手机操控工具操作手机上可见的微博 App 或手机浏览器；② 没有手机操控工具、但有 DSH 内置 computer use（cua_run_code）→ 走【桌面流程】：加载 computer-use 技能，只用 cua_run_code 操作桌面 Chrome/Edge 的可见页面，用自己新开的窗口/标签页，不操作用户原有窗口，需要授权时按技能规则等待用户处理；③ 两者都不可用 → 直接按阻塞规则停下并说明。无论哪种方式，都不要直接访问微博 API、用 HTTP 抓取或提交、执行页面脚本或绕过界面。后文出现的 cua_run_code、computer-use 技能、桌面窗口/标签页、shot.path 只属于桌面流程；若走手机流程，全部按末尾手机流程执行。');
  if (job.accountId) {
    lines.push(`3. 执行账号：先处理账号切换。在微博页面通过当前账号头像/账号菜单里的「切换账号」入口，选择昵称与「${job.accountNickname}」完全一致的账号（accountId=${job.accountId}），等待切换后核对当前账号昵称确实一致；若当前已经是该账号也要核实。切换成功后调用 weibo_account_report({ accountId: "${job.accountId}", status: "ready" })。如果切换列表里没有该昵称、当前跳到登录页或出现验证/风控，调用 weibo_account_report({ accountId: "${job.accountId}", status: "pending" 或 "expired", error: "具体原因" }) 并按下方阻塞规则停下；不得输入或询问密码、验证码，不得改用其他账号。不要操作用户原有窗口。`);
  } else {
    lines.push('3. 本任务未指定执行账号：沿用浏览器或手机当前登录账号，不要切换账号；若当前未登录或跳到登录页，按下方阻塞规则处理。');
  }
  lines.push('4. 若提供了超话链接：桌面流程直接打开该链接；手机流程可在手机浏览器打开链接，或打开微博 App 后在站内搜索并进入名称一致的超话主页。若只有名称，在微博站内搜索并进入名称一致的超话主页。若页面能看到最终网址，用 weibo_job_update({ jobId, topicUrl: "..." }) 回写（手机页面看不到网址时可留空）。若链接是普通话题而非超话、名称对不上或找不到该超话，按下方阻塞规则处理。');
  lines.push('');
  lines.push(scopeTaskText(job));
  lines.push('');
  lines.push('【截图、记录与收尾｜每一步都要回写】');
  lines.push('5. 证据归档（仅任务 running 时可用）：桌面流程：在 cua_run_code 里用 `const shot = await win.getScreenshot(); inspect(shot);` 截图，然后调用 `weibo_evidence_archive({ jobId, filePath: shot.path, title: "画面说明（含作者/关键词/情感依据或互动结果）", url: "当前页面链接（可选）", excerpt: "画面里能核对的关键文字（可选）", purpose: "context | hit | result | blocked", contentId: "关联记录ID（按上文要求传）" })`。若 win.getScreenshot() 反复返回 WINDOW_CHANGED，先重新获取窗口再试；仍失败时可在 cua_run_code 中通过浏览器可见界面使用浏览器自带截图功能（例如 DevTools 的 Capture screenshot）生成真实 PNG 再传 filePath；不得用页面脚本、CDP、HTTP 抓取或系统级截屏替代。手机流程：在关键步骤调用手机屏幕工具请求 image:true，然后用 `weibo_evidence_archive({ jobId, phoneScreen: "当前屏幕摘要/观察号", title: "画面说明", excerpt: "画面关键文字（可选）", url: "页面可见链接（看不到可留空）", purpose, contentId, note: "DSH Go 手机屏幕截图保留在本次对话工具结果中，未复制到本地归档" })`；截图本体留在对话中，不伪称本地文件；只有拿到 DSH 可读的本地图片文件时才用 filePath。purpose 含义：context=浏览/上下文/零命中页面；hit=穿透命中（命中评论或评论者主页发言，必须传 contentId=对应命中记录的 record.id）；result=发帖/点赞/评论的最终核实画面（发微博/评论必须传 contentId=核实记录的 record.id；点赞无需 contentId）；blocked=卡点页面。仅把路径写在总结里不算归档；只归档本任务相关画面。');
  lines.push('6. 内容记录：用 `weibo_content_record` 写入；只记录当前屏幕真实可见的作者、正文、时间和数字，看不到就留空，不推测、不编造链接。手机流程记录时传 `phone: true`；此时 url、parentPostUrl、authorProfileUrl 在页面看不到时可留空，其余命中校验不变，profile_post 仍必须传 sourceCommentId=触发进入该主页的命中评论 record.id。写入后记下返回的 record.id，供证据归档的 contentId 关联。穿透任务要按上文区分命中评论（kind="comment"）和评论者主页命中发言（kind="profile_post"），保留原文以便核对关键词或情感依据。');
  lines.push('7. 遇到以下任一情况立刻停下：登录页/登录弹窗、扫码或验证码、滑块/安全验证、账号异常、访问频繁或风控、无权限、目标内容被删/找不到、页面长时间无法加载、无法确认账号/目标/超话。若当前页面可安全留证，先按第 5 步归档一张说明卡点的证据（purpose: "blocked"，不要截取密码等敏感输入框；手机流程用 phoneScreen），再调用 weibo_job_update({ jobId, status: "blocked", stage: "具体阶段", error: "具体卡点与已做到哪一步" })；不要输入或询问密码/验证码，不要绕过、不要换号、不要重复提交。已有记录和证据保留。');
  lines.push('8. 全部完成并核实后调用 `weibo_job_update({ jobId, status: "done", stage: "已完成", summary: "已验证的结果：记录了多少命中评论、进入了多少个作者主页、多少条主页发言命中/互动后的页面状态", verified: true（仅发微博/点赞/评论任务） })`。完成前工作台会检查：所有任务至少 1 条截图归档；发微博/点赞/评论必须有 purpose="result" 的截图且当次传 `verified: true`；发微博、评论还必须先用 weibo_content_record 记录核实结果，且 result 截图传 contentId=该记录 ID；穿透任务每条命中评论和每条主页命中发言都必须有 purpose="hit" 且 contentId=记录 ID 的截图，0 命中评论时至少一条 purpose="context" 的截图。检查不通过时按报错补齐，不要绕过。');
  lines.push('9. 回写完成后，用简短中文向用户汇报：是否完成、核实看到的结果、归档数量、任何阻塞或未验证之处。');
  lines.push('');
  lines.push('【手机操控流程｜DSH Go 手机本机引擎；仅当没有 cua_run_code 而当前工具有手机操控工具时使用】');
  lines.push('0) 本段替代桌面流程中的 cua_run_code / computer-use 技能 / 桌面窗口 / shot.path。只看当前工具列表里实际出现的手机操控工具（常见名 mcp__phone__apps / open / screen / tap / type / scroll / key / collect / run / tap_xy / handoff，名字以当前工具列表为准）；只用它们操作手机屏幕上可见的微博 App 或手机浏览器，不假装已用桌面工具操作。');
  lines.push('1) 授权与安全：开始前按 DSH Go 原生提示完成手机操控授权和当前 App 的首次确认；密码、验证码、支付、系统授权或需要用户接管时，使用 handoff 或停下按阻塞规则处理，不输入、不揣测、不绕过；结果不明的点按/输入/提交不要重试，先重新读屏确认状态。');
  lines.push('2) 账号：手机流程默认沿用手机上当前登录的微博账号；任务指定 accountId 时，先在微博 App「我」/账号切换入口或手机浏览器里切到昵称完全一致的账号并核实当前昵称。找不到昵称/需要重新登录时按上文规则回写 pending/expired 并标记 blocked；不得输入或询问密码、验证码，不得改用其他账号。');
  lines.push('3) 操作：先用 apps/open 打开微博 App 或手机浏览器，再用 screen 读取当前屏幕；需要证据时请求 image:true；用 tap/type/scroll/key/collect/tap_xy 等按屏幕实际元素操作。每次关键动作后重新读屏核实，只操作本任务相关页面，不进入通讯录、相册、支付等无关 App；不绕过 DSH Go 的原生确认、敏感按钮确认和用户接管。');
  lines.push('4) 记录：weibo_content_record 加 `phone: true`；屏幕看不到 URL 时 url、parentPostUrl、authorProfileUrl 可以留空，但作者、正文、发布时间、互动数字、命中关键词/情感与 matchReason 必须来自当前屏幕真实可见内容，不得编造。profile_post 仍必须传 sourceCommentId=触发进入该主页的命中评论 record.id。');
  lines.push('5) 证据：DSH Go 手机屏幕截图出现在本次对话的工具结果中，工作台读不到 App 内部截图文件。关键步骤先调用屏幕工具请求 image:true，再调用 `weibo_evidence_archive({ jobId, phoneScreen: "屏幕摘要/观察号", title, excerpt, purpose, contentId, note: "DSH Go 手机屏幕截图保留在本次对话工具结果中，未复制到本地归档" })` 记录手机取证；截图本体保留在对话中，不伪称本地归档；只有拿到 DSH 可读的本地图片文件时才用 filePath。');
  if (job.type === 'browse') {
    lines.push('6) 浏览手机流程：在微博 App 或手机浏览器搜索/进入名称一致的超话，按 screen/scroll/collect 阅读，最多查看 maxPosts 条可见博文并记录为 post（phone:true），只读不点赞、不评论、不关注、不转发；至少用一条 purpose="context" 的手机证据（请求 image:true）记录已查看页面，信息不足或加载失败按第 7 步 blocked。');
  } else if (job.type === 'penetrate') {
    lines.push('6) 穿透手机流程：进入目标博文评论区逐条读屏幕；只用评论正文判断关键词或任务配置的情感倾向，命中才记录 kind="comment"、phone:true（authorProfileUrl 可空），并保留命中原文与 matchReason。点该命中评论的作者头像/昵称进入主页（同一作者只进一次、最多 maxProfiles 个），只把主页中本身符合关键词或情感倾向的发言记录为 kind="profile_post"、phone:true 并传 sourceCommentId。每条命中评论和主页命中发言都要有 purpose="hit"、contentId=记录 ID 的 phoneScreen 证据；0 命中时至少一条 purpose="context" 证据。不要为了凑命中或补链接而猜测、跳进无关页面。');
  } else if (job.type === 'publish') {
    lines.push('6) 发微博手机流程：进入名称一致的超话，用发布入口逐字输入用户确认的正文（最多 2000 字，逐字不改写），提交一次；DSH Go 要求用户确认时由用户确认，不绕过。发布后在超话列表/个人主页看到该博文，才记录 kind="post"、phone:true，并用 purpose="result"、contentId=记录 ID 的 phoneScreen 证据归档成功画面，done 传 verified:true。未看到成功结果或提交结果不明时不要重复提交，先读屏核实。');
  } else if (job.type === 'like') {
    lines.push('6) 点赞手机流程：打开同一条目标博文（可按作者/预期内容片段核对，无法确认目标就 blocked），若已显示已赞则不要重复点击，直接读屏留证；否则只点一次赞，看到已赞状态后记录 result 手机证据（请求 image:true），done 传 verified:true。不要顺手关注、评论或转发。');
  } else if (job.type === 'comment') {
    lines.push('6) 评论手机流程：打开同一条目标博文，在评论输入框逐字输入用户确认的正文（最多 500 字，逐字不改写），提交一次；DSH Go 要求用户确认时由用户确认，不绕过。看到自己的评论出现在该博文评论区后，记录 kind="comment"、phone:true，并用 purpose="result"、contentId=记录 ID 的 phoneScreen 证据归档成功画面，done 传 verified:true。未看到成功或结果不明时不要重复提交。');
  }
  lines.push('7) 手机流程收尾同样执行完成门禁：所有任务至少一条证据（filePath 或 phoneScreen 均可）；发微博/评论的 result 证据要 contentId 指向核实记录；点赞要有 result 证据；穿透每条命中都要 hit+contentId，0 命中要 context；发微博/点赞/评论 done 时必须当次传 verified:true。手机屏幕无法确认结果时按阻塞/失败规则处理，不能因使用手机而放宽核实。');
  return lines.join('\n');
}

export function normalizeTimeOfDay(value) {
  const text = clean(value);
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(text);
  if (!match) throw new Error('每日时间必须是 HH:mm 格式，例如 09:30');
  return `${String(Number(match[1])).padStart(2, '0')}:${match[2]}`;
}

export function normalizeTimeZone(value) {
  const zone = clean(value) || 'Asia/Shanghai';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone }).format(new Date());
  } catch {
    throw new Error('时区不是有效的 IANA 时区，例如 Asia/Shanghai');
  }
  return zone;
}

export function localDateInZone(timeZone, date = new Date()) {
  const zone = normalizeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const map = {};
  for (const part of parts) map[part.type] = part.value;
  return `${map.year}-${map.month}-${map.day}`;
}

export function isCalendarDate(value) {
  const text = clean(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [year, month, day] = text.split('-').map(Number);
  if (year < 2000 || year > 2999) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function normalizeCalendarDate(value, label) {
  const text = clean(value);
  if (!text) throw new Error(`${label}不能为空（YYYY-MM-DD）`);
  if (!isCalendarDate(text)) throw new Error(`${label}必须是有效日期（YYYY-MM-DD）`);
  return text;
}

export function automationPeriodState(automation, now = new Date()) {
  if (!automation || !automation.startDate || !automation.endDate) return 'active';
  const today = localDateInZone(automation.timeZone || 'Asia/Shanghai', now);
  if (today > automation.endDate) return 'ended';
  if (today < automation.startDate) return 'upcoming';
  return 'active';
}

export function contentForAutomationOccurrence(automation, occurrenceAt) {
  const pool = [automation.content || '', ...(Array.isArray(automation.variants) ? automation.variants : [])]
    .map(clean).filter(Boolean);
  if (!pool.length) return clean(automation.content);
  if (!automation.startDate || !automation.timeZone) return pool[0];
  let occurrenceDay;
  try {
    occurrenceDay = localDateInZone(automation.timeZone, new Date(occurrenceAt));
  } catch {
    return pool[0];
  }
  const [startYear, startMonth, startDay] = automation.startDate.split('-').map(Number);
  const [year, month, day] = occurrenceDay.split('-').map(Number);
  const offset = Math.round((Date.UTC(year, month - 1, day) - Date.UTC(startYear, startMonth - 1, startDay)) / 86400000);
  return pool[((offset % pool.length) + pool.length) % pool.length];
}

export function normalizeOccurrenceAt(value) {
  const text = clean(value);
  if (!text) {
    throw new Error('缺少 occurrenceAt；请从 [SCHEDULE REMINDER] 消息中的 occurrence_at 原样传入，不要用调用时的日期代替');
  }
  const millis = Date.parse(text);
  if (!Number.isFinite(millis)) throw new Error('occurrenceAt 不是有效的 ISO 时间');
  return new Date(millis).toISOString();
}

export function buildAutomationScheduleTitle(automation) {
  const title = clean(automation.title) || `${JOB_TYPE_LABEL[automation.type] || automation.type} · 每日定时`;
  return `超话 · ${title} · ${automation.time}`.slice(0, 120);
}

export function buildAutomationSchedulePrompt(automation) {
  return [
    '【超话工作台 · 每日自动化】',
    `自动化任务 ID：${automation.id}`,
    `名称：${automation.title}`,
    `预定时间：每天 ${automation.time}（${automation.timeZone}）`,
    `任务周期：${automation.startDate} 至 ${automation.endDate}（含首尾两天，${automation.timeZone}）；只在这个周期内执行`,
    `任务类型：${JOB_TYPE_LABEL[automation.type] || automation.type}`,
    '',
    '消息开头的 [SCHEDULE REMINDER] 中带有本次投递的 occurrence_at（固定 UTC 时间）。',
    `请只调用一次 weibo_automation_run({ automationId: "${automation.id}", occurrenceAt: "<原样复制 occurrence_at 的值>" })，按它返回的结果处理：`,
    '- outcome="created" 且带 prompt：立即按该 prompt 完整执行这一次任务（先看当前可用工具：当前有手机操控工具时优先按手机流程；否则有 cua_run_code 时按桌面流程；按提示用 weibo_* 工具回写）。完成后向用户简要汇报实际结果、截图/手机取证归档或阻塞原因。',
    '- outcome="duplicate"：说明这次调度已经为该自动化创建过任务，不要再操作页面或重复互动，只简短汇报已有任务的状态，然后结束。',
    '- 如果工具报错（例如账号未就绪、自动化已暂停、这次投递不在任务周期内）：简短说明原因，不要修改自动化配置，也不要绕过 weibo_automation_run 直接发帖、点赞或评论。',
    '不要遗漏或改写 occurrenceAt，不要创建额外自动化，不要改写已保存的正文/评论内容，不要用其他账号执行。',
  ].join('\n');
}

/* ------------------------------------------------------------------------- */
/* Store factory                                                              */
/* ------------------------------------------------------------------------- */

export function createWeiboStore(options = {}) {
  const dataDir = options.dataDir || defaultDataDir();
  const dataFile = join(dataDir, 'state.json');
  const evidenceDir = join(dataDir, 'evidence');

  function ensureDirs() {
    mkdirSync(evidenceDir, { recursive: true });
  }

  function loadState() {
    if (!existsSync(dataFile)) return emptyState();
    let raw;
    try {
      raw = readFileSync(dataFile, 'utf8');
    } catch (error) {
      throw new Error(`无法读取超话工作台数据：${error.message}`);
    }
    if (!raw.trim()) return emptyState();
    try {
      return asState(JSON.parse(raw));
    } catch {
      throw new Error(`超话工作台数据文件不是有效 JSON：${dataFile}`);
    }
  }

  function saveState(state) {
    ensureDirs();
    const temp = `${dataFile}.${process.pid}.tmp`;
    writeFileSync(temp, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
    renameSync(temp, dataFile);
  }

  function requireJob(state, jobId) {
    const id = clean(jobId);
    if (!id) throw new Error('缺少 jobId');
    const job = state.jobs.find((item) => item.id === id);
    if (!job) throw new Error(`找不到任务：${id}`);
    return job;
  }

  function assertAccountSnapshot(state, job) {
    if (!job.accountId) return;
    const currentAccount = state.accounts.find((account) => account.id === job.accountId);
    if (!currentAccount) throw new Error('任务绑定的执行账号已不存在，不能继续；请新建任务');
    if (job.accountNickname && currentAccount.nickname !== job.accountNickname) {
      throw new Error('任务创建后账号昵称已变更，旧昵称快照的任务不能开始或完成；请新建任务');
    }
  }

  function countsFor(state, jobId) {
    return {
      posts: state.posts.filter((item) => item.jobId === jobId).length,
      comments: state.comments.filter((item) => item.jobId === jobId).length,
      evidence: state.evidence.filter((item) => item.jobId === jobId).length,
    };
  }

  function decorateJob(state, job) {
    return {
      ...clone(job),
      counts: countsFor(state, job.id),
      typeLabel: JOB_TYPE_LABEL[job.type] || job.type,
      statusLabel: JOB_STATUS_LABEL[job.status] || job.status,
    };
  }

  function viewState() {
    const state = loadState();
    const postCounts = new Map();
    const commentCounts = new Map();
    const evidenceCounts = new Map();
    for (const post of state.posts) postCounts.set(post.jobId, (postCounts.get(post.jobId) || 0) + 1);
    for (const comment of state.comments) commentCounts.set(comment.jobId, (commentCounts.get(comment.jobId) || 0) + 1);
    for (const item of state.evidence) evidenceCounts.set(item.jobId, (evidenceCounts.get(item.jobId) || 0) + 1);
    const jobs = state.jobs.map((job) => ({
      ...job,
      typeLabel: JOB_TYPE_LABEL[job.type] || job.type,
      statusLabel: JOB_STATUS_LABEL[job.status] || job.status,
      counts: {
        posts: postCounts.get(job.id) || 0,
        comments: commentCounts.get(job.id) || 0,
        evidence: evidenceCounts.get(job.id) || 0,
      },
    }));
    const stats = {
      topics: state.topics.length,
      jobs: jobs.length,
      active: jobs.filter((job) => job.status === 'queued' || job.status === 'running').length,
      queued: jobs.filter((job) => job.status === 'queued').length,
      running: jobs.filter((job) => job.status === 'running').length,
      done: jobs.filter((job) => job.status === 'done').length,
      blocked: jobs.filter((job) => job.status === 'blocked').length,
      failed: jobs.filter((job) => job.status === 'failed').length,
      posts: state.posts.length,
      comments: state.comments.length,
      hits: state.posts.filter((post) => (post.matchedKeywords || []).length > 0 || (post.matchedSentiments || []).length > 0).length
        + state.comments.filter((comment) => (comment.matchedKeywords || []).length > 0 || (comment.matchedSentiments || []).length > 0).length,
      evidence: state.evidence.length,
      accounts: state.accounts.length,
      accountsReady: state.accounts.filter((account) => account.status === 'ready').length,
      automations: state.automations.length,
      automationsActive: state.automations.filter((automation) => automation.active).length,
      cases: state.cases.length,
      casesOpen: state.cases.filter((item) => item.status !== 'closed').length,
    };
    return {
      ...state,
      version: DATA_VERSION,
      jobs,
      evidence: state.evidence.map(withArchiveUrl),
      stats,
      archiveDir: dataDir,
      dataFile,
      browserTool: 'cua_run_code / mcp__phone__*',
      updatedAt: nowIso(),
    };
  }

  function listJobs(filters = {}) {
    const state = loadState();
    const status = clean(filters.status);
    const limit = intField(filters.limit, 30, 1, 100);
    const jobs = state.jobs
      .filter((job) => !status || job.status === status)
      .slice(0, limit)
      .map((job) => {
        const decorated = decorateJob(state, job);
        const { prompt: _prompt, log: _log, ...compact } = decorated;
        return compact;
      });
    return {
      jobs,
      counts: {
        total: state.jobs.length,
        queued: state.jobs.filter((job) => job.status === 'queued').length,
        running: state.jobs.filter((job) => job.status === 'running').length,
        blocked: state.jobs.filter((job) => job.status === 'blocked').length,
      },
    };
  }

  function jobDetail(jobId, options = {}) {
    const state = loadState();
    const job = requireJob(state, jobId);
    const limit = intField(options.limit, 100, 1, 300);
    return {
      job: decorateJob(state, job),
      posts: clone(state.posts.filter((item) => item.jobId === job.id).slice(0, limit)),
      comments: clone(state.comments.filter((item) => item.jobId === job.id).slice(0, limit)),
      evidence: state.evidence.filter((item) => item.jobId === job.id).slice(0, limit).map((item) => clone(withArchiveUrl(item))),
    };
  }

  function createJob(input = {}) {
    return createJobWithOptions(input, {});
  }

  function createJobWithOptions(input = {}, options = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('任务参数必须是对象');
    const state = loadState();
    const type = clean(input.type);
    if (!JOB_TYPES.includes(type)) throw new Error(`不支持的任务类型：${type || '空'}；可选：${JOB_TYPES.join('、')}`);

    const requestedAccountId = clean(input.accountId);
    let account = null;
    if (type === 'account_check') {
      if (!requestedAccountId) throw new Error('账号校验任务需要指定 accountId');
      account = state.accounts.find((item) => item.id === requestedAccountId) || null;
      if (!account) throw new Error(`找不到要校验的账号：${requestedAccountId}`);
    } else if (requestedAccountId) {
      account = state.accounts.find((item) => item.id === requestedAccountId) || null;
      if (!account) throw new Error(`所选执行账号不存在：${requestedAccountId}`);
      if (account.status !== 'ready') {
        throw new Error(`账号「${account.nickname}」尚未就绪，请先在「账号」里点“校验并切换”并确认已就绪`);
      }
    }

    let topicName = '';
    let topicUrl = '';
    if (type !== 'account_check') {
      topicName = textField(input.topicName, '超话名称', { max: 80 });
      topicUrl = weiboUrlField(input.topicUrl, '超话链接');
      if (!topicName && !topicUrl) throw new Error('请填写超话名称或超话链接（至少一项）');
    }

    const id = newId(state, 'WB', { dated: true, hex: 4 });
    const at = nowIso();
    const job = {
      id,
      type,
      topicId: '',
      topicName,
      topicUrl,
      accountId: account ? account.id : '',
      accountNickname: account ? account.nickname : '',
      automationId: clean(options.automationId),
      occurrenceAt: clean(options.occurrenceAt),
      status: 'queued',
      stage: '等待智能体执行',
      summary: '',
      error: '',
      confirmed: false,
      createdAt: at,
      updatedAt: at,
      dispatchedAt: '',
      dispatchCount: 0,
      startedAt: '',
      finishedAt: '',
      log: [],
    };

    if (type === 'browse') {
      job.maxPosts = intField(input.maxPosts, 12, 1, MAX_POSTS);
    } else if (type === 'penetrate') {
      job.keywords = parseKeywords(input.keywords);
      job.sentiments = parseSentiments(input.sentiments);
      if (!job.keywords.length && !job.sentiments.length) {
        throw new Error('内容穿透至少需要 1 个关键词或 1 个情感倾向');
      }
      job.maxPosts = intField(input.maxPosts, 12, 1, MAX_POSTS);
      job.maxComments = intField(input.maxComments, 6, 0, MAX_COMMENTS);
      job.maxProfiles = intField(input.maxProfiles, 5, 1, 20);
      job.maxProfilePosts = intField(input.maxProfilePosts, 8, 1, 20);
    } else if (type !== 'account_check') {
      if (input.confirmed !== true) {
        throw new Error('发微博、点赞、评论属于公开互动，必须取得用户明确确认（confirmed=true）后才能创建任务');
      }
      job.confirmed = true;
      job.confirmedAt = at;
      if (type === 'publish') {
        job.content = textField(input.content, '微博正文', { required: true, max: 2000 });
      } else if (type === 'like') {
        job.targetUrl = weiboUrlField(input.targetUrl, '目标博文链接', { required: true });
        job.expectedSnippet = textField(input.expectedSnippet, '预期内容片段', { max: 200 });
      } else if (type === 'comment') {
        job.targetUrl = weiboUrlField(input.targetUrl, '目标博文链接', { required: true });
        job.expectedSnippet = textField(input.expectedSnippet, '预期内容片段', { max: 200 });
        job.content = textField(input.content, '评论正文', { required: true, max: 500 });
      }
    }

    if (type !== 'account_check') upsertTopic(state, job);
    job.prompt = buildPrompt(job);
    logJob(job, `任务已创建（${JOB_TYPE_LABEL[type]}${job.automationId ? ` · 定时自动化 ${job.automationId}` : ''}）`, at);
    state.jobs.unshift(job);
    pushActivity(state, { kind: 'created', jobId: job.id, text: `新建任务：${JOB_TYPE_LABEL[type]} · ${job.topicName || job.topicUrl || job.accountNickname || ''}` });
    saveState(state);
    return { job: decorateJob(state, job), totalJobs: state.jobs.length };
  }

  function updateJob(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('任务更新参数必须是对象');
    const state = loadState();
    const job = requireJob(state, input.jobId || input.id);
    if (TERMINAL_STATUSES.includes(job.status)) {
      throw new Error(`任务已处于终态（${JOB_STATUS_LABEL[job.status]}），不能再修改；需要继续请新建任务`);
    }
    const now = nowIso();
    let changed = false;
    const nextStatus = input.status === undefined ? job.status : clean(input.status);
    if (!JOB_STATUSES.includes(nextStatus)) throw new Error(`未知任务状态：${nextStatus}`);

    if (nextStatus !== job.status) {
      if (nextStatus === 'running' && job.status !== 'queued') throw new Error('只有待执行（queued）任务可以开始执行');
      if (nextStatus === 'done' && job.status !== 'running') throw new Error('标记完成前必须先把任务状态改为 running');
      if (nextStatus === 'queued') throw new Error('任务不能退回待执行状态');
      if (nextStatus === 'running') assertAccountSnapshot(state, job);
    }

    let verifiedInput;
    if (input.verified !== undefined) {
      if (typeof input.verified !== 'boolean') throw new Error('verified 必须是布尔值');
      if (nextStatus !== 'done') {
        throw new Error('verified 只能在本次把任务标记为 done 时传入；不要提前写入或单独修改');
      }
      verifiedInput = input.verified;
    }

    const topicName = input.topicName === undefined ? undefined : textField(input.topicName, '超话名称', { max: 80 });
    const topicUrl = input.topicUrl === undefined ? undefined : weiboUrlField(input.topicUrl, '超话链接');
    if (topicUrl !== undefined && !topicUrl && !job.topicUrl) throw new Error('超话链接不能设为空');
    if (topicName !== undefined) {
      job.topicName = topicName || job.topicName;
      changed = true;
    }
    if (topicUrl !== undefined) {
      job.topicUrl = topicUrl;
      changed = true;
    }
    if (topicName !== undefined || topicUrl !== undefined) {
      upsertTopic(state, job, { topicName: job.topicName, topicUrl: job.topicUrl });
    }

    if (input.stage !== undefined) {
      const stage = textField(input.stage, '阶段说明', { max: 120 });
      if (stage && stage !== job.stage) {
        job.stage = stage;
        changed = true;
      }
    }
    if (input.summary !== undefined) {
      const summary = textField(input.summary, '结果摘要', { max: 2000 });
      if (summary !== job.summary) {
        job.summary = summary;
        changed = true;
      }
    }
    if (input.error !== undefined) {
      const error = textField(input.error, '错误说明', { max: 1200 });
      if (error !== job.error) {
        job.error = error;
        changed = true;
      }
    }

    if (nextStatus !== job.status) {
      const previous = job.status;
      if (nextStatus === 'done') {
        const evidence = state.evidence.filter((item) => item.jobId === job.id);
        if (PUBLIC_JOB_TYPES.includes(job.type) && verifiedInput !== true) {
          throw new Error('发微博、点赞、评论任务只有在页面核实成功后才能完成：必须在本次 done 调用传 verified: true');
        }
        if (!evidence.length) {
          throw new Error('完成任务前至少需要用 weibo_evidence_archive 归档一张相关截图');
        }
        assertAccountSnapshot(state, job);
        if (job.type === 'account_check') {
          const targetAccount = state.accounts.find((account) => account.id === job.accountId);
          if (!targetAccount) throw new Error('账号校验任务的目标账号已不存在，无法标记完成');
          if (targetAccount.status !== 'ready') {
            throw new Error('账号校验任务完成前，必须先在页面切换并核实目标账号，然后调用 weibo_account_report({ accountId, status: "ready" })');
          }
        } else if (job.type === 'publish' || job.type === 'comment') {
          const kind = job.type === 'publish' ? 'post' : 'comment';
          const records = (kind === 'post' ? state.posts : state.comments).filter((item) => item.jobId === job.id);
          const recordIds = new Set(records.map((item) => item.id));
          if (!records.length) {
            throw new Error(job.type === 'publish'
              ? '发帖任务完成前，先用 weibo_content_record(kind="post") 记录已在页面核实的博文'
              : '评论任务完成前，先用 weibo_content_record(kind="comment") 记录已在页面核实的评论');
          }
          if (!evidence.some((item) => item.purpose === 'result' && item.contentId && recordIds.has(item.contentId))) {
            throw new Error(job.type === 'publish'
              ? '发帖任务需要一条 purpose="result" 且 contentId 指向已核实博文记录 ID 的截图；请重新归档成功画面并关联记录'
              : '评论任务需要一条 purpose="result" 且 contentId 指向已核实评论记录 ID 的截图；请重新归档成功画面并关联记录');
          }
        } else if (job.type === 'like') {
          if (!evidence.some((item) => item.purpose === 'result')) {
            throw new Error('点赞任务完成任务前，需要归档至少一张 purpose="result" 的点赞/已赞画面');
          }
        } else if (job.type === 'penetrate') {
          const hits = [
            ...state.posts.filter((item) => item.jobId === job.id),
            ...state.comments.filter((item) => item.jobId === job.id),
          ];
          const uncovered = hits.filter((record) => !evidence.some((item) => item.purpose === 'hit' && item.contentId === record.id));
          if (uncovered.length) {
            throw new Error(`以下命中记录缺少关联截图；请对每条命中传 purpose="hit" 与 contentId=记录 ID 再归档：${uncovered.map((record) => record.id).join('、')}`);
          }
          if (!hits.length && !evidence.some((item) => item.purpose === 'context')) {
            throw new Error('0 命中的穿透任务完成前，需要归档至少一张 purpose="context" 的已查看页面截图');
          }
        }
        job.status = nextStatus;
        job.finishedAt = now;
        changed = true;
        if (verifiedInput !== undefined) job.verified = verifiedInput;
        if (PUBLIC_JOB_TYPES.includes(job.type)) job.verified = true;
        if (!input.stage) job.stage = '已完成';
        if (!job.summary) job.summary = '任务已完成';
        job.error = '';
      } else {
        job.status = nextStatus;
        changed = true;
        if (nextStatus === 'running') {
          job.startedAt = job.startedAt || now;
          if (!input.stage) job.stage = '执行中';
          job.error = '';
        }
        if (TERMINAL_STATUSES.includes(nextStatus)) {
          job.finishedAt = now;
          if (!input.stage) job.stage = JOB_STATUS_LABEL[nextStatus];
        }
        if (nextStatus === 'blocked' || nextStatus === 'failed') {
          if (!job.error) throw new Error(`标记为${JOB_STATUS_LABEL[nextStatus]}时必须提供 error，说明具体卡点`);
        }
      }
      logJob(job, `状态：${JOB_STATUS_LABEL[previous]} → ${JOB_STATUS_LABEL[nextStatus]}${job.error ? `（${previewLine(job.error, 120)}）` : ''}`, now);
      pushActivity(state, {
        kind: 'status',
        jobId: job.id,
        text: `${JOB_TYPE_LABEL[job.type]} ${job.id}：${JOB_STATUS_LABEL[previous]} → ${JOB_STATUS_LABEL[nextStatus]}`,
      });
    }

    if (changed) {
      job.updatedAt = now;
      saveState(state);
    }
    return { job: decorateJob(state, job) };
  }

  function markDispatched(jobId) {
    const state = loadState();
    const job = requireJob(state, jobId);
    if (TERMINAL_STATUSES.includes(job.status)) throw new Error('已结束的任务不能再发送执行指令');
    const at = nowIso();
    job.dispatchedAt = job.dispatchedAt || at;
    job.lastDispatchedAt = at;
    job.dispatchCount = (Number(job.dispatchCount) || 0) + 1;
    job.updatedAt = at;
    logJob(job, `执行指令已发送给当前会话（第 ${job.dispatchCount} 次）`, at);
    pushActivity(state, { kind: 'dispatch', jobId: job.id, text: `发送执行指令：${job.id}` });
    saveState(state);
    return { job: decorateJob(state, job) };
  }

  function recordContent(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('内容记录参数必须是对象');
    const state = loadState();
    const job = requireJob(state, input.jobId);
    if (job.status !== 'running') throw new Error('只有在任务处于 running 时才能记录内容；请先调用 weibo_job_update 开始任务');
    if (job.type === 'account_check') throw new Error('账号校验任务不记录博文/评论，只需归档账号截图并回写账号状态');
    const kind = clean(input.kind);
    if (!['post', 'comment', 'profile_post'].includes(kind)) throw new Error('kind 只能是 post、comment 或 profile_post');
    if (job.type === 'browse' && kind !== 'post') throw new Error('浏览任务只记录博文（post）');
    if (kind === 'profile_post' && job.type !== 'penetrate') throw new Error('profile_post 只用于内容穿透任务（评论者主页里的发言）');
    if (job.type === 'penetrate' && kind === 'post') {
      throw new Error('内容穿透的起点是评论：命中评论请传 kind="comment"；进入评论者主页后命中的发言请传 kind="profile_post"；不要用 kind="post"');
    }

    const text = textField(input.text, '正文', { required: true, max: 5000 });
    const author = textField(input.author, '作者', { max: 100 }) || '未知作者';
    const phoneCapture = input.phone === true || input.captureMode === 'phone';
    const url = weiboUrlField(input.url, '内容链接');
    const publishedAt = textField(input.publishedAt, '发布时间', { max: 100 });
    const stats = textField(input.stats, '互动数据', { max: 200 });
    const parentPostUrl = weiboUrlField(input.parentPostUrl, '所属博文链接');
    const authorProfileUrl = weiboUrlField(input.authorProfileUrl, '作者主页链接');

    let matchedKeywords = [];
    let matchedSentiments = [];
    let matchReason = '';
    let sourceCommentId = '';
    if (job.type === 'penetrate') {
      if (!phoneCapture && kind === 'comment' && !authorProfileUrl) {
        throw new Error('命中评论必须传 authorProfileUrl=评论者主页链接，才能继续进入该作者主页');
      }
      matchedKeywords = matchesFor(text, job.keywords || []);
      const allowedSentiments = job.sentiments || [];
      const rawSentiments = Array.isArray(input.matchedSentiments)
        ? input.matchedSentiments
        : [input.matchedSentiments ?? input.sentiment ?? ''];
      for (const entry of rawSentiments) {
        for (const part of String(entry === null || entry === undefined ? '' : entry).split(/[\n,，、;；]+/)) {
          const value = clean(part);
          if (!value) continue;
          const configured = allowedSentiments.find((item) => item.toLowerCase() === value.toLowerCase());
          if (!configured) {
            throw new Error(`matchedSentiments 中的「${value}」不在任务配置的情感倾向（${allowedSentiments.join('、') || '未设置'}）内`);
          }
          if (!matchedSentiments.includes(configured)) matchedSentiments.push(configured);
        }
      }
      matchReason = textField(input.matchReason, '命中依据', { max: 500 });
      if (!matchedKeywords.length && !matchedSentiments.length) {
        throw new Error(`正文/评论既没有出现任务关键词（${(job.keywords || []).join('、') || '无'}），也没有标注任务配置的情感倾向（${allowedSentiments.join('、') || '无'}）。未命中的内容不要记录；若命中情感倾向，请传 matchedSentiments 与 matchReason。`);
      }
      if (matchedSentiments.length && !matchReason) {
        throw new Error('用情感倾向命中时必须传 matchReason，引用或概括原文中体现该倾向的句子');
      }
      if (kind === 'profile_post') {
        if (!phoneCapture && !authorProfileUrl) throw new Error('主页发言必须传 authorProfileUrl=评论者主页链接');
        sourceCommentId = clean(input.sourceCommentId);
        if (!sourceCommentId) throw new Error('主页发言必须传 sourceCommentId=触发进入该主页的命中评论 record.id');
        const sourceComment = state.comments.find((item) => item.id === sourceCommentId && item.jobId === job.id);
        if (!sourceComment) throw new Error('sourceCommentId 不存在或不是当前穿透任务里的命中评论记录');
      }
    } else {
      matchedKeywords = parseKeywords(input.matchedKeywords || []);
      matchedSentiments = parseSentiments(input.matchedSentiments || []);
      matchReason = textField(input.matchReason, '命中依据', { max: 500 });
    }

    const isPostBucket = kind !== 'comment';
    const existingList = isPostBucket ? state.posts : state.comments;
    const existing = existingList.find((item) => (
      item.jobId === job.id
      && item.kind === kind
      && item.author === author
      && item.text === text
      && (item.parentPostUrl || '') === (kind === 'comment' ? parentPostUrl : '')
      && (item.url || '') === url
    ));
    if (existing) return { kind, record: clone(existing), deduped: true };

    if (isPostBucket && state.posts.filter((item) => item.jobId === job.id).length >= MAX_POSTS_PER_JOB) {
      throw new Error(`该任务记录博文/主页发言已达上限（${MAX_POSTS_PER_JOB} 条）`);
    }
    if (kind === 'comment' && state.comments.filter((item) => item.jobId === job.id).length >= MAX_COMMENTS_PER_JOB) {
      throw new Error(`该任务记录评论已达上限（${MAX_COMMENTS_PER_JOB} 条）`);
    }

    const at = nowIso();
    const kindLabel = kind === 'comment' ? '评论' : kind === 'profile_post' ? '主页发言' : '博文';
    const record = {
      id: newId(state, kind === 'comment' ? 'C' : 'P'),
      kind,
      jobId: job.id,
      jobType: job.type,
      topicId: job.topicId,
      topicName: job.topicName,
      topicUrl: job.topicUrl,
      author,
      text,
      url,
      parentPostUrl: kind === 'comment' ? parentPostUrl : '',
      authorProfileUrl,
      sourceCommentId,
      publishedAt,
      stats,
      matchedKeywords,
      matchedSentiments,
      matchReason,
      evidenceIds: [],
      createdAt: at,
      ...(phoneCapture ? { phone: true } : {}),
    };
    if (isPostBucket) state.posts.unshift(record);
    else state.comments.unshift(record);
    job.updatedAt = at;
    logJob(job, `[${kindLabel}] ${previewLine(`${author}：${text}`, 100)}（本任务累计 ${isPostBucket ? countsFor(state, job.id).posts : countsFor(state, job.id).comments} 条）`, at);
    pushActivity(state, { kind: 'content', jobId: job.id, text: `新增${kindLabel}记录：${author} · ${previewLine(text, 56)}` });
    saveState(state);
    return { kind, record: clone(record), deduped: false };
  }

  function archiveEvidence(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('截图归档参数必须是对象');
    const state = loadState();
    const job = requireJob(state, input.jobId);
    if (job.status !== 'running') throw new Error('只有在任务处于 running 时才能归档截图；请先调用 weibo_job_update 开始任务');
    const filePath = clean(input.filePath || input.path);
    const phoneScreen = textField(input.phoneScreen || input.phoneObservation, '手机屏幕取证', { max: 1200 });
    const phoneEvidence = !filePath;
    if (!filePath && !phoneScreen) {
      throw new Error('缺少截图文件路径 filePath 或手机屏幕取证 phoneScreen（桌面传 cua_run_code 的 shot.path；DSH Go 手机模式传屏幕工具返回的摘要/观察号）');
    }
    let buffer = null;
    let ext = '';
    if (!phoneEvidence) {
      if (!isAbsolute(filePath)) throw new Error('filePath 必须是 cua_run_code 截图返回的绝对路径（shot.path）');
      if (!existsSync(filePath)) throw new Error(`截图文件不存在：${filePath}`);
      let info;
      try {
        info = statSync(filePath);
      } catch (error) {
        throw new Error(`无法读取截图文件：${error.message}`);
      }
      if (!info.isFile()) throw new Error('filePath 不是文件');
      if (info.size <= 0) throw new Error('截图文件为空');
      if (info.size > MAX_EVIDENCE_BYTES) throw new Error('截图文件超过 25 MB 上限');
      try {
        buffer = readFileSync(filePath);
      } catch (error) {
        throw new Error(`无法读取截图文件：${error.message}`);
      }
      const detected = detectImageExtension(buffer);
      if (!detected) throw new Error('截图必须是完整、未截断的 PNG、JPEG 或 WebP 图片');
      ext = detected;
    }

    const title = textField(input.title, '截图标题', { max: 160 }) || (phoneEvidence ? '手机屏幕取证' : '执行截图');
    const url = weiboUrlField(input.url, '页面链接');
    const excerpt = textField(input.excerpt, '画面摘录', { max: 1200 }) || (phoneEvidence ? phoneScreen : '');
    const note = textField(input.note, '备注', { max: 500 });

    const contentId = clean(input.contentId || input.recordId);
    let linked = null;
    if (contentId) {
      linked = [...state.posts, ...state.comments].find((item) => item.id === contentId) || null;
      if (!linked || linked.jobId !== job.id) throw new Error(`contentId 不存在或不属于当前任务：${contentId}`);
    }
    let purpose = clean(input.purpose);
    if (purpose && !EVIDENCE_PURPOSES.includes(purpose)) {
      throw new Error('purpose 只能是 context、hit、result 或 blocked');
    }
    if (!purpose) {
      if (job.type === 'penetrate' && linked) purpose = 'hit';
      else if (PUBLIC_JOB_TYPES.includes(job.type)) purpose = 'result';
      else purpose = 'context';
    }
    if (purpose === 'hit') {
      if (job.type !== 'penetrate') throw new Error('只有内容穿透任务可以使用 purpose="hit"');
      if (!linked) throw new Error('穿透命中截图必须传 contentId=对应命中记录的 record.id');
        if (!(linked.matchedKeywords || []).length && !(linked.matchedSentiments || []).length) {
          throw new Error('contentId 指向的记录不是命中记录，不能作为 hit 截图');
        }
    }
    if (purpose === 'result' && !PUBLIC_JOB_TYPES.includes(job.type)) {
      throw new Error('只有发微博、点赞或评论任务可以使用 purpose="result"');
    }
    if (purpose === 'result' && (job.type === 'publish' || job.type === 'comment')) {
      const expectedKind = job.type === 'publish' ? 'post' : 'comment';
      if (!linked) throw new Error('发微博/评论的结果截图必须传 contentId=已核实博文/评论记录的 record.id');
      if (linked.kind !== expectedKind) {
        throw new Error(`该任务的 result 截图需要关联 ${expectedKind} 记录，当前 contentId 是 ${linked.kind} 记录`);
      }
    }

    const id = newId(state, 'EV');
    const at = nowIso();
    let evidence;
    if (phoneEvidence) {
      evidence = {
        id,
        kind: 'phone-screen',
        jobId: job.id,
        jobType: job.type,
        topicId: job.topicId,
        topicName: job.topicName,
        title,
        url,
        excerpt,
        note,
        purpose,
        contentId: linked ? linked.id : '',
        contentKind: linked ? linked.kind : '',
        originalPath: '',
        storedPath: '',
        mime: 'text/plain',
        bytes: Buffer.byteLength(phoneScreen, 'utf8'),
        phoneScreen,
        capturedAt: at,
        createdAt: at,
      };
    } else {
      const destDir = join(evidenceDir, job.id);
      mkdirSync(destDir, { recursive: true });
      const storedPath = join(destDir, `${id}.${ext}`);
      writeFileSync(storedPath, buffer);
      evidence = {
        id,
        kind: 'screenshot',
        jobId: job.id,
        jobType: job.type,
        topicId: job.topicId,
        topicName: job.topicName,
        title,
        url,
        excerpt,
        note,
        purpose,
        contentId: linked ? linked.id : '',
        contentKind: linked ? linked.kind : '',
        originalPath: filePath,
        storedPath,
        mime: IMAGE_MIMES[ext],
        bytes: buffer.length,
        capturedAt: at,
        createdAt: at,
      };
    }
    state.evidence.unshift(evidence);
    if (linked) {
      if (!Array.isArray(linked.evidenceIds)) linked.evidenceIds = [];
      linked.evidenceIds.push(id);
    }
    job.updatedAt = at;
    const evidenceCount = countsFor(state, job.id).evidence;
    const countUnit = phoneEvidence ? '条' : '张';
    const label = phoneEvidence ? '手机取证' : '截图归档';
    logJob(job, `[${label}·${EVIDENCE_PURPOSE_LABEL[purpose]}] ${previewLine(title, 90)}（本任务累计 ${evidenceCount} ${countUnit}）`, at);
    pushActivity(state, { kind: 'evidence', jobId: job.id, text: `${phoneEvidence ? '记录手机取证' : '归档截图'}（${EVIDENCE_PURPOSE_LABEL[purpose]}）：${previewLine(title, 60)}` });
    saveState(state);
    return phoneEvidence
      ? {
          evidence: withArchiveUrl(evidence),
          archiveUrl: '',
          message: `已记录手机屏幕取证（${EVIDENCE_PURPOSE_LABEL[purpose]}）；截图本体保留在 DSH Go 对话中，本地保存屏幕摘要；请继续记录内容或完成任务。`,
        }
      : {
          evidence: withArchiveUrl(evidence),
          archiveUrl: archiveUrlFor(id),
          message: `截图已复制进工作台归档库（${EVIDENCE_PURPOSE_LABEL[purpose]}）；请继续记录内容或完成任务。`,
        };
  }

  /* ------------------------------------------------------------ accounts */

  function requireAccount(state, accountId) {
    const id = clean(accountId);
    if (!id) throw new Error('缺少账号 id');
    const account = state.accounts.find((item) => item.id === id);
    if (!account) throw new Error(`找不到账号：${id}`);
    return account;
  }

  function listAccounts() {
    return { accounts: clone(loadState().accounts) };
  }

  function addAccount(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('账号参数必须是对象');
    const state = loadState();
    const nickname = textField(input.nickname, '微博昵称', { required: true, max: 60 });
    const name = textField(input.name, '备注名', { max: 80 });
    const note = textField(input.note, '备注', { max: 300 });
    if (state.accounts.some((account) => account.nickname.toLowerCase() === nickname.toLowerCase())) {
      throw new Error(`微博昵称「${nickname}」已经登记过了`);
    }
    const at = nowIso();
    const account = {
      id: newId(state, 'AC'),
      nickname,
      name,
      note,
      status: 'pending',
      lastCheckedAt: '',
      lastError: '',
      createdAt: at,
      updatedAt: at,
    };
    state.accounts.unshift(account);
    pushActivity(state, { kind: 'account', text: `登记账号：${nickname}（待校验）` });
    saveState(state);
    return { account: clone(account) };
  }

  function updateAccount(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('账号参数必须是对象');
    const state = loadState();
    const account = requireAccount(state, input.id || input.accountId);
    const nickname = input.nickname === undefined ? account.nickname : textField(input.nickname, '微博昵称', { required: true, max: 60 });
    const name = input.name === undefined ? account.name : textField(input.name, '备注名', { max: 80 });
    const note = input.note === undefined ? account.note : textField(input.note, '备注', { max: 300 });
    if (state.accounts.some((item) => item.id !== account.id && item.nickname.toLowerCase() === nickname.toLowerCase())) {
      throw new Error(`微博昵称「${nickname}」已经登记过了`);
    }
    const at = nowIso();
    if (nickname !== account.nickname) {
      const activeJobs = state.jobs.filter((job) => job.accountId === account.id && (job.status === 'queued' || job.status === 'running'));
      if (activeJobs.length) {
        throw new Error(`账号「${account.nickname}」还有 ${activeJobs.length} 个待执行/执行中的任务；请等待任务结束或先取消任务后再修改微博昵称，避免旧任务切到错误账号`);
      }
      account.nickname = nickname;
      account.status = 'pending';
      account.lastCheckedAt = '';
      account.lastError = '';
      for (const automation of state.automations) {
        if (automation.accountId === account.id) {
          automation.accountNickname = nickname;
          automation.updatedAt = at;
        }
      }
    }
    account.name = name;
    account.note = note;
    account.updatedAt = at;
    saveState(state);
    return { account: clone(account) };
  }

  function deleteAccount(input = {}) {
    const state = loadState();
    const account = requireAccount(state, input.id || input.accountId);
    const activeJobs = state.jobs.filter((job) => job.accountId === account.id && (job.status === 'queued' || job.status === 'running'));
    if (activeJobs.length) {
      throw new Error(`有 ${activeJobs.length} 个待执行/执行中的任务正在使用账号「${account.nickname}」，请等待它们结束后再删除`);
    }
    const usedBy = state.automations.filter((automation) => automation.accountId === account.id);
    if (usedBy.length) {
      throw new Error(`有 ${usedBy.length} 个定时任务正在使用账号「${account.nickname}」，请先修改或删除相关定时任务`);
    }
    state.accounts = state.accounts.filter((item) => item.id !== account.id);
    pushActivity(state, { kind: 'account', text: `删除账号登记：${account.nickname}` });
    saveState(state);
    return { deleted: true, id: account.id };
  }

  function reportAccount(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('账号状态参数必须是对象');
    const state = loadState();
    const account = requireAccount(state, input.accountId || input.id);
    const status = clean(input.status);
    if (!ACCOUNT_STATUSES.includes(status)) throw new Error('账号状态只能是 pending、ready 或 expired');
    const error = textField(input.error || input.lastError, '账号状态说明', { max: 400 });
    const at = nowIso();
    account.status = status;
    account.lastCheckedAt = at;
    account.lastError = status === 'ready' ? '' : error;
    if (status === 'ready') account.lastReadyAt = at;
    account.updatedAt = at;
    pushActivity(state, { kind: 'account', text: `账号「${account.nickname}」：${ACCOUNT_STATUS_LABEL[status]}${status !== 'ready' && error ? `（${previewLine(error, 70)}）` : ''}` });
    saveState(state);
    return { account: clone(account) };
  }

  /* --------------------------------------------------------- automations */

  function normalizeAutomation(state, input = {}, existing = null) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('定时任务参数必须是对象');
    const type = clean(input.type);
    if (!PUBLIC_JOB_TYPES.includes(type)) throw new Error('定时任务的类型只能是 publish、like 或 comment');
    const account = requireAccount(state, input.accountId);
    if (account.status !== 'ready') {
      throw new Error(`账号「${account.nickname}」尚未就绪（${ACCOUNT_STATUS_LABEL[account.status] || account.status}），请先在「账号」里校验并切换成功`);
    }
    const topicName = textField(input.topicName, '超话名称', { max: 80 });
    const topicUrl = weiboUrlField(input.topicUrl, '超话链接');
    if (!topicName && !topicUrl) throw new Error('请填写超话名称或超话链接（至少一项）');
    if (input.confirmed !== true) {
      throw new Error('每日自动执行公开操作需要用户明确确认（勾选确认并传 confirmed=true）');
    }
    const titleInput = textField(input.title, '自动化名称', { max: 80 });
    const time = normalizeTimeOfDay(input.time);
    const timeZone = normalizeTimeZone(input.timeZone);
    const startDate = normalizeCalendarDate(input.startDate !== undefined ? input.startDate : (existing && existing.startDate), '开始日期');
    const endDate = normalizeCalendarDate(input.endDate !== undefined ? input.endDate : (existing && existing.endDate), '结束日期');
    if (startDate > endDate) throw new Error('结束日期不能早于开始日期');
    const at = nowIso();
    const record = {
      type,
      title: titleInput || `${JOB_TYPE_LABEL[type]} · ${account.nickname}`,
      accountId: account.id,
      accountNickname: account.nickname,
      topicName,
      topicUrl,
      time,
      timeZone,
      startDate,
      endDate,
      active: existing ? existing.active !== false : true,
      confirmed: true,
      content: '',
      variants: [],
      targetUrl: '',
      expectedSnippet: '',
      createdAt: existing ? existing.createdAt : at,
      updatedAt: at,
    };
    if (type === 'publish') {
      record.content = textField(input.content, '微博正文', { required: true, max: 2000 });
      record.variants = normalizeVariants(
        input.variants !== undefined ? input.variants : (existing && existing.variants),
        2000, '备选微博正文',
      );
    } else if (type === 'like') {
      record.targetUrl = weiboUrlField(input.targetUrl, '目标博文链接', { required: true });
      record.expectedSnippet = textField(input.expectedSnippet, '预期内容片段', { max: 200 });
    } else if (type === 'comment') {
      record.targetUrl = weiboUrlField(input.targetUrl, '目标博文链接', { required: true });
      record.expectedSnippet = textField(input.expectedSnippet, '预期内容片段', { max: 200 });
      record.content = textField(input.content, '评论正文', { required: true, max: 500 });
      record.variants = normalizeVariants(
        input.variants !== undefined ? input.variants : (existing && existing.variants),
        500, '备选评论正文',
      );
    }
    return record;
  }

  function listAutomations() {
    return { automations: clone(loadState().automations) };
  }

  function getAutomation(input) {
    const state = loadState();
    const id = clean(typeof input === 'string' ? input : (input && input.id));
    const automation = state.automations.find((item) => item.id === id);
    if (!automation) throw new Error(`找不到定时任务：${id}`);
    return { automation: clone(automation) };
  }

  function createAutomation(input = {}) {
    const state = loadState();
    const normalized = normalizeAutomation(state, input, null);
    const id = newId(state, 'AU');
    const automation = { id, ...normalized, scheduleId: '' };
    state.automations.unshift(automation);
    pushActivity(state, { kind: 'automation', text: `新建定时任务：${automation.title}（${automation.startDate} 至 ${automation.endDate} 每天 ${automation.time}，${automation.accountNickname}）` });
    saveState(state);
    return { automation: clone(automation) };
  }

  function previewAutomationUpdate(input = {}) {
    const state = loadState();
    const existing = state.automations.find((item) => item.id === clean(input.id));
    if (!existing) throw new Error(`找不到定时任务：${clean(input.id)}`);
    const normalized = normalizeAutomation(state, input, existing);
    return { automation: clone({ ...existing, ...normalized }) };
  }

  function updateAutomation(input = {}) {
    const state = loadState();
    const existing = state.automations.find((item) => item.id === clean(input.id));
    if (!existing) throw new Error(`找不到定时任务：${clean(input.id)}`);
    const normalized = normalizeAutomation(state, input, existing);
    Object.assign(existing, normalized);
    pushActivity(state, { kind: 'automation', text: `更新定时任务：${existing.title}（${existing.startDate} 至 ${existing.endDate} 每天 ${existing.time}，${existing.accountNickname}）` });
    saveState(state);
    return { automation: clone(existing) };
  }

  function setAutomationScheduleId(id, scheduleId) {
    const state = loadState();
    const automation = state.automations.find((item) => item.id === clean(id));
    if (!automation) throw new Error(`找不到定时任务：${clean(id)}`);
    automation.scheduleId = clean(scheduleId);
    automation.updatedAt = nowIso();
    saveState(state);
    return { automation: clone(automation) };
  }

  function setAutomationActive(id, active) {
    const state = loadState();
    const automation = state.automations.find((item) => item.id === clean(id));
    if (!automation) throw new Error(`找不到定时任务：${clean(id)}`);
    automation.active = Boolean(active);
    automation.updatedAt = nowIso();
    saveState(state);
    return { automation: clone(automation) };
  }

  function removeAutomation(id) {
    const state = loadState();
    const automation = state.automations.find((item) => item.id === clean(id));
    if (!automation) throw new Error(`找不到定时任务：${clean(id)}`);
    state.automations = state.automations.filter((item) => item.id !== automation.id);
    pushActivity(state, { kind: 'automation', text: `删除定时任务：${automation.title}` });
    saveState(state);
    return { deleted: true, id: automation.id };
  }

  function findAutomationJobForOccurrence(automationIdInput, occurrenceInput) {
    const automationId = clean(automationIdInput);
    let occurrenceAt = '';
    try {
      occurrenceAt = normalizeOccurrenceAt(occurrenceInput);
    } catch {
      return { automationId, occurrenceAt: '', job: null };
    }
    const state = loadState();
    const existing = state.jobs.find((job) => job.automationId === automationId && job.occurrenceAt === occurrenceAt);
    return existing
      ? { automationId, occurrenceAt, job: decorateJob(state, existing) }
      : { automationId, occurrenceAt, job: null };
  }

  function runAutomation(input = {}) {
    const state = loadState();
    const automationId = clean(input.automationId || input.id);
    const occurrenceAt = normalizeOccurrenceAt(input.occurrenceAt);
    const automation = state.automations.find((item) => item.id === automationId);
    if (!automation) throw new Error(`找不到定时任务：${automationId}`);
    const existing = state.jobs.find((job) => job.automationId === automation.id && job.occurrenceAt === occurrenceAt);
    if (existing) {
      return {
        outcome: 'duplicate',
        automationId: automation.id,
        occurrenceAt,
        job: decorateJob(state, existing),
        prompt: '',
        message: `这次调度（occurrence_at ${occurrenceAt}）已经为这个自动化创建过任务 ${existing.id}，当前状态：${JOB_STATUS_LABEL[existing.status] || existing.status}；不要重复执行。`,
      };
    }
    if (!automation.active) throw new Error(`定时任务「${automation.title}」已暂停，不能运行`);
    if (!automation.startDate || !automation.endDate) {
      throw new Error('该定时任务还没有设置任务周期，请到「周期计划」编辑并保存后再执行');
    }
    const occurrenceDay = localDateInZone(automation.timeZone, new Date(occurrenceAt));
    if (occurrenceDay < automation.startDate || occurrenceDay > automation.endDate) {
      throw new Error(`这次调度（${occurrenceDay}，${automation.timeZone}）不在任务周期 ${automation.startDate} 至 ${automation.endDate} 内，不创建任务`);
    }
    const account = requireAccount(state, automation.accountId);
    if (account.status !== 'ready') {
      throw new Error(`定时任务绑定的账号「${account.nickname}」当前为${ACCOUNT_STATUS_LABEL[account.status] || account.status}，请先在浏览器或手机微博 App 重新登录，并在「账号与设置」里校验就绪`);
    }
    const payload = {
      type: automation.type,
      topicName: automation.topicName,
      topicUrl: automation.topicUrl,
      accountId: automation.accountId,
      confirmed: true,
    };
    if (automation.type === 'publish') {
      payload.content = contentForAutomationOccurrence(automation, occurrenceAt);
    } else if (automation.type === 'like') {
      payload.targetUrl = automation.targetUrl;
      payload.expectedSnippet = automation.expectedSnippet;
    } else {
      payload.targetUrl = automation.targetUrl;
      payload.expectedSnippet = automation.expectedSnippet;
      payload.content = contentForAutomationOccurrence(automation, occurrenceAt);
    }
    const created = createJobWithOptions(payload, { automationId: automation.id, occurrenceAt });
    return {
      outcome: 'created',
      automationId: automation.id,
      occurrenceAt,
      job: created.job,
      prompt: created.job.prompt,
      message: '已按这次调度创建任务；请立即执行返回的 prompt。',
    };
  }

  /* ------------------------------------------------------------ risk cases */

  function normalizeCase(state, input = {}, existing = null) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('反黑案件参数必须是对象');
    const merged = existing ? { ...existing, ...input } : input;
    const title = textField(merged.title, '案件标题', { required: true, max: 120 });
    const category = clean(merged.category) || 'rumor';
    if (!CASE_RISK_TYPES.includes(category)) throw new Error('风险类型无效');
    const severity = clean(merged.severity) || 'medium';
    if (!CASE_SEVERITIES.includes(severity)) throw new Error('严重程度只能是 high、medium 或 low');
    const status = clean(merged.status) || 'open';
    if (!CASE_STATUSES.includes(status)) throw new Error('案件状态无效');
    const keywords = parseKeywords(merged.keywords || []);
    const claim = textField(merged.claim, '被质疑/攻击的具体说法', { max: 1200 });
    const facts = textField(merged.facts, '事实核对', { max: 4000 });
    const response = textField(merged.response, '澄清口径', { max: 2000 });
    const recordIds = [];
    for (const raw of Array.isArray(merged.recordIds) ? merged.recordIds : []) {
      const id = clean(raw);
      if (!id || recordIds.includes(id)) continue;
      const exists = state.posts.some((item) => item.id === id) || state.comments.some((item) => item.id === id);
      if (!exists) throw new Error(`关联内容记录不存在：${id}`);
      recordIds.push(id);
    }
    if (recordIds.length > 100) throw new Error('单个案件最多关联 100 条内容记录');
    const evidenceIds = [];
    for (const raw of Array.isArray(merged.evidenceIds) ? merged.evidenceIds : []) {
      const id = clean(raw);
      if (!id || evidenceIds.includes(id)) continue;
      if (!state.evidence.some((item) => item.id === id)) throw new Error(`关联截图不存在：${id}`);
      evidenceIds.push(id);
    }
    if (evidenceIds.length > 100) throw new Error('单个案件最多关联 100 张截图');
    const at = nowIso();
    return {
      title,
      category,
      severity,
      status,
      keywords,
      claim,
      facts,
      response,
      recordIds,
      evidenceIds,
      createdAt: existing ? existing.createdAt : at,
      updatedAt: at,
    };
  }

  function getCase(input) {
    const state = loadState();
    const id = clean(typeof input === 'string' ? input : (input && input.id));
    const caseItem = state.cases.find((item) => item.id === id);
    if (!caseItem) throw new Error(`找不到反黑案件：${id}`);
    return { case: clone(caseItem) };
  }

  function createCase(input = {}) {
    const state = loadState();
    const normalized = normalizeCase(state, input, null);
    const id = newId(state, 'CS');
    const caseItem = { id, ...normalized };
    state.cases.unshift(caseItem);
    pushActivity(state, { kind: 'case', text: `新建反黑案件：${caseItem.title}` });
    saveState(state);
    return { case: clone(caseItem) };
  }

  function updateCase(input = {}) {
    const state = loadState();
    const id = clean(input.id);
    const existing = state.cases.find((item) => item.id === id);
    if (!existing) throw new Error(`找不到反黑案件：${id}`);
    const normalized = normalizeCase(state, input, existing);
    Object.assign(existing, normalized);
    pushActivity(state, { kind: 'case', text: `更新反黑案件：${existing.title}（${CASE_STATUS_LABEL[existing.status] || existing.status}）` });
    saveState(state);
    return { case: clone(existing) };
  }

  function deleteCase(input = {}) {
    const state = loadState();
    const id = clean(typeof input === 'string' ? input : (input && input.id));
    const existing = state.cases.find((item) => item.id === id);
    if (!existing) throw new Error(`找不到反黑案件：${id}`);
    state.cases = state.cases.filter((item) => item.id !== existing.id);
    pushActivity(state, { kind: 'case', text: `删除反黑案件：${existing.title}` });
    saveState(state);
    return { deleted: true, id: existing.id };
  }

  function getEvidenceFile(evidenceId) {
    const id = clean(evidenceId);
    if (!id) return null;
    const state = loadState();
    const evidence = state.evidence.find((item) => item.id === id);
    if (!evidence || !evidence.storedPath) return null;
    if (!existsSync(evidence.storedPath)) return null;
    return {
      path: evidence.storedPath,
      mime: evidence.mime || 'application/octet-stream',
      evidence: withArchiveUrl(evidence),
    };
  }

  return {
    dataDir,
    dataFile,
    evidenceDir,
    viewState,
    listJobs,
    jobDetail,
    createJob,
    updateJob,
    markDispatched,
    recordContent,
    archiveEvidence,
    listAccounts,
    addAccount,
    updateAccount,
    deleteAccount,
    reportAccount,
    listAutomations,
    getAutomation,
    createAutomation,
    previewAutomationUpdate,
    updateAutomation,
    setAutomationScheduleId,
    setAutomationActive,
    removeAutomation,
    findAutomationJobForOccurrence,
    runAutomation,
    getCase,
    createCase,
    updateCase,
    deleteCase,
    getEvidenceFile,
  };
}
