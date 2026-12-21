/**
 * Agent-facing tools for the Weibo super-topic desk.
 *
 * The tools only shape inputs and persist verified observations. They never
 * browse or interact with Weibo themselves: the actual page work belongs to
 * DSH computer use (cua_run_code), and its results flow back through here.
 */
import {
  JOB_STATUSES,
  JOB_TYPES,
} from './store.js';

function parameters(properties, required = []) {
  return {
    type: 'object',
    properties,
    ...(required.length ? { required } : {}),
    additionalProperties: false,
  };
}

function jsonOutput() {
  return {
    schema: { type: 'string' },
    render(_args, value) {
      return [{ type: 'text', text: String(value) }];
    },
  };
}

function pretty(value) {
  return JSON.stringify(value, null, 2);
}

function jobIdProp(description = '工作台任务 ID，例如 WB-261221-4F7A。') {
  return { type: 'string', description };
}

export function createTools(store, manager) {
  return [
    {
      name: 'weibo_job_create',
      description: '在超话工作台创建一条微博超话任务，返回 jobId 和完整执行指令（此时只是入队，尚未操作页面）。用户明确要求浏览某个超话、按关键词在超话内找博文/评论、在指定超话发微博/给指定博文点赞/评论，或切换校验已登记账号时使用；创建后立即按返回的 job.prompt 执行（除非用户说只要先排期、稍后再做）。执行前先看 job.prompt 里的工具选择：当前有 DSH Go 手机操控工具（mcp__phone__apps/open/screen/tap/type/scroll/key/collect/handoff）时优先用手机流程操作手机上的微博 App 或手机浏览器；没有手机操控工具但有 cua_run_code 时用 computer-use 技能 + cua_run_code 操作桌面 Chrome/Edge。发微博、点赞、评论属于公开互动：只有用户已明确说出内容和目标并同意执行时才能传 confirmed=true，否则不要创建，先向用户确认。普通浏览请求可直接创建 browse 或 penetrate 任务；account_check 只切换核实账号，不互动。',
      parameters: parameters({
        type: { type: 'string', enum: JOB_TYPES, description: 'browse=浏览超话；penetrate=内容穿透（超话博文评论命中关键词或情感倾向 → 进入评论者主页 → 记录并截图主页里符合条件的关键词/情感发言）；publish=在超话发一条微博；like=给指定博文点赞；comment=给指定博文评论；account_check=只切换并校验已登记账号（需 accountId，不需要超话）。' },
        accountId: { type: 'string', description: '可选。指定执行账号的台账 id（先用 weibo_accounts 查看）；智能体会先切到该账号并核实昵称。account_check 时必填。' },
        topicName: { type: 'string', description: '超话名称，最长 80 字。与 topicUrl 至少填写一项。' },
        topicUrl: { type: 'string', description: '超话主页链接（weibo.com 或 weibo.cn）。最稳妥，优先填写；例如 https://weibo.com/p/100808.../super_index。' },
        keywords: { type: 'array', items: { type: 'string' }, description: '仅 penetrate 使用：0–8 个关键词（与 sentiments 至少填一项）；评论或后续主页发言正文包含任一关键词即算命中，英文不区分大小写。' },
        sentiments: { type: 'array', items: { type: 'string' }, description: '仅 penetrate 使用：0–8 个情感倾向标签（与 keywords 至少填一项），如 愤怒、失望、期待、支持；由智能体根据评论/发言自身文字判断，命中时须附 matchedSentiments 与 matchReason。' },
        maxPosts: { type: 'integer', minimum: 1, maximum: 30, description: '最多查看多少条超话博文，默认 12（browse / penetrate）。' },
        maxComments: { type: 'integer', minimum: 0, maximum: 20, description: '仅 penetrate 使用：每篇超话博文最多查看多少条评论，默认 6。' },
        maxProfiles: { type: 'integer', minimum: 1, maximum: 20, description: '仅 penetrate 使用：最多进入多少个命中评论者的主页，默认 5。' },
        maxProfilePosts: { type: 'integer', minimum: 1, maximum: 20, description: '仅 penetrate 使用：每个命中评论者主页最多查看多少条近期发言/博文，默认 8。' },
        content: { type: 'string', description: 'publish 时为微博正文（最多 2000 字）；comment 时为评论正文（最多 500 字）。会逐字使用，不改写。' },
        targetUrl: { type: 'string', description: 'like / comment 时必填：目标博文的微博链接。' },
        expectedSnippet: { type: 'string', description: 'like / comment 时可选：目标博文里的一段已知文字，用于执行前核对打开的是同一条博文。' },
        confirmed: { type: 'boolean', description: '仅 publish / like / comment 必填且必须为 true：表示用户已明确同意公开执行这条具体内容/对这个链接操作。不要替用户猜测同意。' },
      }, ['type']),
      output: jsonOutput(),
      execute: async (args) => pretty(store.createJob(args || {})),
    },
    {
      name: 'weibo_jobs',
      description: '查看超话工作台的任务与回写记录。执行任务前先传 jobId 读取该任务的完整执行指令、已记录博文/评论和已归档截图；不传 jobId 则列出最近任务概况（可按状态筛选）。',
      parameters: parameters({
        jobId: jobIdProp('只查看这一条任务的完整详情、执行指令、内容记录与归档。'),
        status: { type: 'string', enum: JOB_STATUSES, description: '不传 jobId 时只列该状态的任务。' },
        limit: { type: 'integer', minimum: 1, maximum: 200, description: '返回任务或记录的条数上限，默认 30（列表）或 100（详情）。' },
      }),
      output: jsonOutput(),
      execute: async (args) => {
        const input = args || {};
        if (input.jobId) return pretty(store.jobDetail(input.jobId, { limit: input.limit || 100 }));
        return pretty(store.listJobs({ status: input.status, limit: input.limit || 30 }));
      },
    },
    {
      name: 'weibo_job_update',
      description: '更新超话任务进度和结果。开始执行时把 queued 改为 running；完成后改为 done；done 时必须在本次调用传 verified=true（仅发微博/点赞/评论，表示已在页面核实成功），不能提前写 verified 或完成后再改。完成前工作台会检查截图及关联：发微博/评论需有 contentId 指向已核实记录的 result 截图；点赞需 result 截图；穿透每条命中需 purpose="hit" 且 contentId=记录 ID 的截图（零命中需 context 截图）。遇到登录、验证码、风控、目标不匹配等卡点，改为 blocked 并在 error 说明具体原因；技术故障可报 failed。任务进入 done/blocked/failed/cancelled 后完全锁定，不能修改或重开；需要继续请让用户新建任务。可用 topicUrl/topicName 回写执行中找到的真实超话信息。',
      parameters: parameters({
        jobId: jobIdProp(),
        status: { type: 'string', enum: JOB_STATUSES, description: 'queued→running→done；或 running→blocked/failed/cancelled。终态不可恢复。' },
        stage: { type: 'string', description: '当前阶段，最多 120 字，例如“正在打开超话”“正在核对点赞状态”。' },
        summary: { type: 'string', description: '完成时给用户看的结果摘要，最多 2000 字：实际看到什么、命中/记录多少、互动后页面状态、截断或限制。' },
        error: { type: 'string', description: 'blocked / failed 时必填：具体卡点及做到哪一步；不要写密码或验证码。' },
        verified: { type: 'boolean', description: '仅可在本次把任务标记为 done 时传入；发微博/点赞/评论必须在当次传 true（表示在页面核实了成功），浏览/穿透不强制。不能提前写入或单独修改。' },
        topicName: { type: 'string', description: '可选：回写核实后的超话名称。' },
        topicUrl: { type: 'string', description: '可选：回写最终进入的超话主页链接（必须是 weibo.com 或 weibo.cn）。' },
      }, ['jobId']),
      output: jsonOutput(),
      execute: async (args) => pretty(store.updateJob(args || {})),
    },
    {
      name: 'weibo_content_record',
      description: '把在页面真实看到的内容写入工作台（仅任务为 running 时可用），返回的 record.id 用作证据归档的 contentId。作者、正文、链接、时间、互动数字只填页面实际可见的内容，看不到就留空，不推测。browse 任务记录超话博文（post）；发帖任务记录刚发表的 post，评论任务记录 comment；penetrate 任务的路径是评论→评论者主页→主页发言：命中评论用 kind="comment" 并传 authorProfileUrl=评论者主页链接；进入其主页后命中的发言用 kind="profile_post" 并传 authorProfileUrl 与 sourceCommentId=触发评论的 record.id。穿透内容必须至少命中关键词或情感倾向：关键词自动核对正文；情感倾向只能从任务配置里选，命中时传 matchedSentiments 与 matchReason（仅关键词命中时不用传）。DSH Go 手机流程中传 phone:true（此时页面看不到 URL 可留空 url/parentPostUrl/authorProfileUrl，但 sourceCommentId 仍必填）。相同内容重复调用会去重并返回已有 record.id。',
      parameters: parameters({
        jobId: jobIdProp(),
        kind: { type: 'string', enum: ['post', 'comment', 'profile_post'], description: 'post=超话博文（browse/发帖目标等）；comment=评论（穿透起点或评论任务结果）；profile_post=内容穿透里评论者主页中的命中发言（仅 penetrate）。' },
        text: { type: 'string', description: '页面可见的正文原文（最多 5000 字）；穿透命中项要保留原文（关键词原句或体现情感倾向的句子），不要改写。' },
        author: { type: 'string', description: '作者昵称，最多 100 字；看不到可留空。' },
        url: { type: 'string', description: '可从页面获得的博文/评论链接（微博域名，可选）。' },
        parentPostUrl: { type: 'string', description: 'kind=comment 时：该评论所属博文的链接（微博域名，可选但建议填写）。' },
        authorProfileUrl: { type: 'string', description: '作者主页链接（微博域名）。桌面流程中 penetrate 的 kind=comment / kind=profile_post 时必填；手机流程传 phone:true 时可留空（手机页面看不到 URL 时直接点作者头像进入主页）；其他任务可选。' },
        phone: { type: 'boolean', description: '仅 DSH Go 手机流程传 true：表示用手机操控工具在微博 App/手机浏览器采集，页面看不到 URL 时 url、parentPostUrl、authorProfileUrl 可留空；仍须传真实作者/正文/命中依据，profile_post 仍须 sourceCommentId。桌面流程不要传。' },
        sourceCommentId: { type: 'string', description: '仅 penetrate 的 kind=profile_post 时必填：触发进入该主页的命中评论 record.id。' },
        publishedAt: { type: 'string', description: '页面显示的发布时间原文，例如“12-21”“今天 09:30”；看不到就留空。' },
        stats: { type: 'string', description: '页面显示的互动数字原文，例如“赞 23 · 评论 4 · 转发 1”；只填实际看到的。' },
        matchedKeywords: { type: 'array', items: { type: 'string' }, description: '仅非穿透任务可选；穿透任务的关键词命中由工作台按正文自动计算，不需要传。' },
        matchedSentiments: { type: 'array', items: { type: 'string' }, description: '命中时由智能体标注的情感倾向，只能从任务配置的 sentiments 里选；仅关键词命中时留空，用情感命中时必填。' },
        matchReason: { type: 'string', description: '情感倾向命中的原文依据（引用或概括体现该倾向的句子，最多 500 字）；只被关键词命中时可不填。' },
      }, ['jobId', 'kind', 'text']),
      output: jsonOutput(),
      execute: async (args) => pretty(store.recordContent(args || {})),
    },
    {
      name: 'weibo_evidence_archive',
      description: '记录任务证据（仅任务为 running 时可用），支持两种来源：① 桌面流程：把 DSH computer use 截下的窗口截图复制进归档库——在 cua_run_code 里用 win.getScreenshot() 取得 shot 后把 shot.path 作为 filePath 传入；图片必须是完整未截断的 PNG/JPEG/WebP，最大 25 MB；若反复返回 WINDOW_CHANGED 可按原规则重试或使用浏览器可见界面的截图功能；不得用页面脚本、CDP、HTTP 抓取或系统截屏替代。② DSH Go 手机流程：手机屏幕工具（screen，image:true）的截图本体保留在本次对话工具结果中，工作台读不到内部截图文件，因此传 phoneScreen=当前屏幕摘要/观察号，工作台把它保存为手机屏幕取证记录（本地没有截图原图，不伪造本地图片）；如果手机截图已保存为 DSH 可读的本地图片文件，也可照常用 filePath。purpose 说明证据用途：context=浏览/上下文/零命中页面；hit=穿透命中（命中评论或评论者主页命中发言，必须同时传 contentId=对应命中记录的 record.id）；result=发微博/点赞/评论的最终核实画面（发微博/评论必须传 contentId=已核实记录的 record.id；点赞可不传）；blocked=卡点页面。不传 purpose 时，互动任务默认 result，带 contentId 的穿透任务默认 hit，其它默认 context。filePath 与 phoneScreen 至少传一项；标题要写明证据（例如“命中评论：作者+关键词/情感依据”“作者主页命中发言：关键词或情感表达”“评论成功：正文”）。只在总结里写还不够，必须调用本工具留证。',
      parameters: parameters({
        jobId: jobIdProp(),
        filePath: { type: 'string', description: '桌面流程传 cua_run_code 返回的截图对象 shot.path（绝对路径）；不是页面 URL。DSH Go 手机流程若有 DSH 可读的本地图片文件也可传；与 phoneScreen 至少一项。' },
        phoneScreen: { type: 'string', description: 'DSH Go 手机流程用：手机屏幕工具请求 image:true 后返回的当前屏幕摘要/观察号（最多 1200 字）。保存为手机屏幕取证记录，截图本体保留在对话中；与 filePath 至少一项。' },
        title: { type: 'string', description: '归档标题/画面说明，最多 160 字。' },
        url: { type: 'string', description: '截图对应的微博页面链接（可选，weibo.com / weibo.cn）。' },
        excerpt: { type: 'string', description: '画面中可核对的关键文字或结果，最多 1200 字（可选）。' },
        note: { type: 'string', description: '补充备注，最多 500 字（可选）。' },
        purpose: { type: 'string', enum: ['context', 'hit', 'result', 'blocked'], description: '截图用途：context=浏览/上下文/零命中页面；hit=穿透命中（命中评论或评论者主页命中发言）；result=发帖/点赞/评论最终核实；blocked=卡点。' },
        contentId: { type: 'string', description: '关联的内容记录 ID（weibo_content_record 返回的 record.id）：hit 必填（命中评论/主页发言的 record.id）；发微博/评论的 result 必填；点赞的 result 可留空；不传时截图仅关联到当前任务。' },
      }, ['jobId']),
      output: jsonOutput(),
      execute: async (args) => pretty(store.archiveEvidence(args || {})),
    },
    {
      name: 'weibo_accounts',
      description: '只读查看超话工作台的浏览器账号登记：id、微博昵称、备注名、状态（pending 待校验 / ready 已就绪 / expired 登录失效）、上次校验时间与错误。执行指定账号任务前如果不确定 accountId，可先调用此工具。账号的添加、改名、删除由用户在页面完成。',
      parameters: parameters({}),
      output: jsonOutput(),
      execute: async () => pretty(store.listAccounts()),
    },
    {
      name: 'weibo_account_report',
      description: '在桌面浏览器或 DSH Go 手机上的微博 App/手机浏览器里切换并核实账号后，回写该账号的登录/切换状态（仅影响工作台账号台账，不改变真实登录）。切换后确认昵称完全一致：status="ready"；登录页/验证码导致无法切换：status="expired" 并写 error；切换账号列表没有该昵称、需用户自行登录添加：status="pending" 并写 error。绝不能通过此工具改昵称或添加账号。',
      parameters: parameters({
        accountId: { type: 'string', description: '账号台账 id，来自 weibo_accounts。' },
        status: { type: 'string', enum: ['pending', 'ready', 'expired'], description: 'ready=已在页面切换并核实昵称一致；pending=待用户登录/添加；expired=登录失效需重新登录。' },
        error: { type: 'string', description: '非 ready 时说明具体原因，最多 400 字；不要写密码或验证码。' },
      }, ['accountId', 'status']),
      output: jsonOutput(),
      execute: async (args) => pretty(store.reportAccount(args || {})),
    },
    {
      name: 'weibo_automations',
      description: '只读查看超话工作台保存的造势计划（自动化 ID、类型、账号、超话、内容/备选文案/目标、每天时间与时区、任务周期开始/结束日期、启停状态、DSH 调度下次运行时间与上次投递时间）。用户询问有哪些造势计划、任务周期或某任务下次何时运行时调用；创建/修改/暂停/删除由用户在页面「造势计划」完成，不要自行更改。',
      parameters: parameters({}),
      output: jsonOutput(),
      execute: async () => {
        if (manager && typeof manager.describe === 'function') {
          const described = await manager.describe();
          return pretty({ schedulerAvailable: described.schedulerAvailable, automations: described.automations });
        }
        return pretty(store.listAutomations());
      },
    },
    {
      name: 'weibo_automation_run',
      description: '按已保存的周期定时配置，为 DSH 本次调度创建一条待执行任务并返回 jobId 与完整 prompt。必须传入调度消息开头 [SCHEDULE REMINDER] 中的 occurrence_at 原样值作为 occurrenceAt；同一个自动化 + 同一个 occurrence 只创建一次，重复调用（即使之后暂停或账号失效、或已不在周期内）返回 outcome="duplicate" 且 prompt 为空，此时绝不要再操作页面或重复互动。只在收到【超话工作台 · 每日自动化】提示时调用；occurrence 按自动化时区落在任务周期（含首尾日期）内才会创建任务，周期外会报错且不创建。不要用调用时日期/时区伪造 occurrenceAt，不要用它改写配置。',
      parameters: parameters({
        automationId: { type: 'string', description: '自动化 ID，例如 AU-1A2B3C；来自定时提示或 weibo_automations。' },
        occurrenceAt: { type: 'string', description: '本次调度的固定 occurrence_at（ISO UTC 时间），从 [SCHEDULE REMINDER] 消息中原样复制；不能省略或用当前日期替代。' },
      }, ['automationId', 'occurrenceAt']),
      output: jsonOutput(),
      execute: async (args) => pretty(
        manager && typeof manager.runAutomation === 'function'
          ? await manager.runAutomation(args || {})
          : store.runAutomation(args || {}),
      ),
    },
  ];
}
