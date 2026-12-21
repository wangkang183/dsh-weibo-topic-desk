/* Weibo super-topic desk — client half.
 *
 * One full page in the main column, opened from the left sidebar. Forms
 * create durable jobs in the Host; the execution brief is then sent to the
 * current conversation, where the agent performs the visible browser work via
 * DSH computer use (cua_run_code) and writes evidence back with weibo_* tools.
 */
window.__ModuleLoader__.load({
  id: '@local/weibo-topic-desk',
  factory(require) {
    'use strict';

    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useRef, useCallback } = React;

    const PANEL_ID = 'weibo-topic-desk';
    const LOCALE_NS = 'weibo-topic-desk';
    const BASE = '/weibo-desk';

    /* --------------------------------------------------------------- copy */

    const T = {
      sidebar_label: '超话工作台',
      title: '超话工作台',
      subtitle: '发起任务 · 周期计划 · 证据库，一个入口走完整个流程',
      engine: 'DSH 内置 Computer Use',
      sync_ok: '已同步',
      sync_wait: '同步中…',
      sync_error: '同步中断',
      refresh_title: '刷新工作台数据',
      loading: '正在读取工作台…',
      load_failed: '读取工作台失败',
      retry: '重试',
      footer_storage: '归档位置',
      footer_privacy: '仅保存任务、账号登记、定时配置、可见内容与截图；不保存密码、Cookie 或令牌。',
      copy_path: '复制路径',

      tab_today: '今日行动台',
      tab_launch: '发起单次任务',
      tab_browse: '浏览超话',
      tab_penetrate: '内容穿透',
      tab_interact: '发帖互动',
      tab_promotion: '造势计划',
      tab_cases: '反黑工作台',
      tab_archive: '证据库',
      tab_settings: '账号与设置',

      type_browse: '浏览超话',
      type_penetrate: '内容穿透',
      type_publish: '发微博',
      type_like: '点赞',
      type_comment: '评论',

      status_queued: '待执行',
      status_running: '执行中',
      status_done: '已完成',
      status_blocked: '已阻塞',
      status_failed: '失败',
      status_cancelled: '已取消',

      toast_copied: '已复制到剪贴板',
      toast_copy_failed: '复制失败，请手动选择文本复制',
      toast_dispatch_sent: '任务已交给智能体；需要授权时请在浏览器授权卡或 DSH Go 原生授权提示中确认。',
      toast_dispatch_manual: '任务已创建，但未找到当前会话。请点任务上的「交给智能体执行」，或复制指令到对话中发送。',
      toast_path_copied: '归档路径已复制',
      toast_refresh_failed: '刷新失败',

      btn_copy_brief: '复制指令',
      btn_show_brief: '查看指令',
      btn_hide_brief: '收起指令',
      btn_dispatch: '交给智能体执行',
      btn_dispatching: '发送中…',
      btn_sent: '已发送',
      btn_resend: '重新发送…',
      btn_resend_confirm: '确认重发',
      btn_resend_cancel: '取消',
      job_dispatched: '已发送给智能体，等待接单',
      job_times: '次',
      resend_confirm_text: '任务仍在等待接单。重新发送会让智能体再次收到同一任务指令；系统会按 jobId 去重，不会重复操作页面或重复互动。确认重发？',
      btn_view_archive: '查看归档',
      hero_cta_launch: '发起单次任务',
      hero_cta_plan: '管理造势计划',
      hero_cta_cases: '打开反黑工作台',

      kicker: '微博超话 · 为喜欢的明星造势与反黑',
      hero_title_a: '造势有节奏，',
      hero_title_b: '反黑有证据。',
      hero_desc: '为喜欢的明星积累正向声量：用「造势计划」排好内容与互动；遇到不实信息，用「反黑工作台」整理公开证据、事实核对与澄清口径。所有公开动作仍需你确认，不做批量水军、人肉或恶意举报。',
      flow_title: '合规边界内的工作流',
      flow_1_title: '发现与计划',
      flow_1_desc: '今日行动台看提醒；排好造势内容或建立反黑案件',
      flow_2_title: '确认与执行',
      flow_2_desc: '公开动作逐条确认；智能体只在可见页面操作',
      flow_3_title: '证据与复盘',
      flow_3_desc: '记录、截图与澄清依据进入证据库或案件',
      flow_note: '只处理公开内容与具体不实说法；不批量举报、不围攻、不伪造证据',

      feature_1_kicker: '主线 A · 为自己喜欢的明星造势',
      feature_1_title: '造势计划',
      feature_1_desc: '把正向内容排进日历：设置任务周期和每天时间，发布/评论时按日期在主文案与备选文案之间轮换，周期结束自动停止；也可以安排点赞与正常评论维护声量。',
      feature_1_b1: '主文案 + 最多 4 条备选，按日期轮换',
      feature_1_b2: '指定已就绪账号，周期内每天执行并留档',
      feature_1_cta: '管理造势计划',
      feature_2_kicker: '主线 B · 基于事实的反黑',
      feature_2_title: '反黑工作台',
      feature_2_desc: '把不实说法整理成案件：记录对方原话、关键词、事实核对和澄清口径，关联公开截图与内容记录，导出证据包。只整理证据与建议，不自动举报或围攻。',
      feature_2_b1: '公开内容取证 → 事实核对 → 澄清建议',
      feature_2_b2: '每案可关联记录与截图，一键导出 Markdown 证据包',
      feature_2_cta: '打开反黑工作台',
      feature_3_kicker: '运行前提',
      feature_3_title: '账号与设置',
      feature_3_desc: '在浏览器或 DSH Go 手机上的微博 App 里自行登录，工作台只登记并校验昵称。账号就绪后，造势计划和发帖互动才能安全地指定账号执行。',
      feature_3_b1: '登记昵称 → 校验并切换 → 标记就绪',
      feature_3_b2: '查看 DSH 定时服务状态与档案概况，都在设置里',
      feature_3_cta: '打开账号与设置',
      overview_accounts_ready: '就绪账号',
      overview_plans_active: '个计划启用中',
      overview_cases_open: '个案件待处理',
      overview_scheduler_down: 'DSH 定时服务不可用',
      overview_alert_title: '开始前需要处理',
      overview_alert_no_accounts: '还没有已就绪的账号。浏览、穿透与证据整理仍可使用；发帖互动或创建造势计划前，请先到「账号与设置」登记并校验账号。',
      overview_alert_scheduler_down: 'DSH 定时服务当前不可用，造势计划暂时不能创建、修改或启用；单次任务不受影响。',
      overview_alert_blocked: '个任务已阻塞或失败，请在运行队列查看原因并重新发起。',
      launch_title: '临时做一件事？从这里发起单次任务',
      launch_desc: '咨询、监测或一次互动：选择浏览超话、内容穿透或发帖互动，只填当前需要的信息。周期性的造势请用「造势计划」，长期取证请建「反黑案件」并在这里收集公开内容。',
      launch_mode_hint: '任务类型',
      launch_back: '返回今日行动台',
      today_quick_label: '快速发起单次任务',
      today_cases_title: '反黑待办',
      today_cases_empty: '当前没有待处理的反黑案件。',

      stat_evidence: '已归档截图',
      stat_evidence_sub: '复制进本地归档库',
      stat_hits: '命中记录',
      stat_hits_sub: '命中评论 + 主页发言',
      stat_active: '进行中任务',
      stat_active_sub: '待执行与执行中',
      stat_done: '已完成任务',
      stat_done_sub: '已核实并回写',

      recent_title: '运行队列',
      recent_desc: '你发起的单次任务和周期计划生成的任务都在这里：待执行 → 执行中 → 已完成 / 需处理；证据统一进入证据库。',
      recent_empty_title: '还没有任务',
      recent_empty_body: '选一种场景开始，工作台会把执行指令送到当前对话。',
      recent_browse_title: '最近浏览',
      recent_browse_empty: '还没有浏览任务。',
      recent_penetrate_title: '最近穿透',
      recent_penetrate_empty: '还没有内容穿透任务。',
      recent_interact_title: '最近互动',
      recent_interact_empty: '还没有发帖、点赞或评论任务。',

      topic_url_label: '超话链接',
      topic_url_ph: 'https://weibo.com/p/100808…/super_index',
      topic_name_label: '超话名称',
      topic_name_ph: '例如：摄影',
      topic_hint: '优先填超话主页链接，最稳妥；只填名称时，智能体会先在微博站内找到并进入名称一致的超话。',
      field_optional: '可选',
      field_one_of: '链接与名称至少填一项',
      count_posts: '博文',
      count_comments: '评论',
      count_evidence: '截图',
      job_confirmed: '已确认公开操作',
      job_updated: '更新于',
      job_target: '目标博文',
      job_content: '已确认的内容',
      job_counts_label: '本任务记录',
      job_prompt_label: '执行指令',
      job_sentiments_label: '情感',
      job_blocked_hint: '该任务已锁定，不能重复执行。处理完卡点后，请新建一条任务。',
      job_failed_hint: '该任务已锁定。排除问题后，请新建一条任务重试。',

      browse_eyebrow: '01 · 浏览',
      browse_title: '看看这个超话里有什么',
      browse_desc: '只读查看当前超话的博文列表。智能体会按页面顺序记录内容，并至少留一张超话页面截图。',
      browse_max_label: '最多查看博文',
      browse_max_suffix: '条',
      browse_submit: '生成浏览任务并交给智能体',
      browse_submitting: '正在创建任务…',
      browse_guide_title: '这次会发生什么',
      browse_guide_1: '打开超话主页，确认进入的是目标超话。',
      browse_guide_2: '按页面顺序查看并记录可见博文。',
      browse_guide_3: '归档页面截图，回写结果摘要。',
      browse_note: '只读任务：不会点赞、评论、转发或发帖。',

      penetrate_eyebrow: '02 · 穿透',
      penetrate_title: '从评论区，走进这个人的主页',
      penetrate_desc: '先在超话博文的评论区找符合关键词或情感倾向的评论，再进入评论者主页，进一步查看并截图该人发言中同样符合关键词或情感倾向的博文。',
      penetrate_keywords_label: '关键词',
      penetrate_keywords_ph: '例如：露营, 装备, 避坑',
      penetrate_keywords_hint: '多个关键词用逗号或换行分隔，最多 8 个；与情感倾向至少填一项。正文包含任一关键词即算关键词命中，英文不区分大小写。',
      penetrate_sentiments_label: '情感倾向',
      penetrate_sentiments_ph: '例如：愤怒, 失望, 期待, 支持',
      penetrate_sentiments_hint: '多个倾向用逗号或换行分隔，最多 8 个；与关键词至少填一项。只有文字明确表达该倾向才命中，情感判断由智能体根据页面原文给出依据。',
      penetrate_sentiment_suggestions_label: '常用倾向（点击添加/移除）',
      penetrate_max_posts_label: '最多查看博文',
      penetrate_max_comments_label: '每篇最多看评论',
      penetrate_max_profiles_label: '最多进入主页',
      penetrate_max_profile_posts_label: '每主页最多看发言',
      penetrate_submit: '开始内容穿透',
      penetrate_submitting: '正在创建穿透任务…',
      penetrate_guide_title: '穿透路径',
      penetrate_guide_1: '评论：正文含关键词，或明确表达所设情感倾向。',
      penetrate_guide_2: '命中评论后，只进入这条评论的作者主页。',
      penetrate_guide_3: '主页发言本身也符合关键词或情感倾向，才记录并截图。',
      penetrate_guide_4: '情感命中必须给出原文依据；不符合就不记。0 命中如实报告。',
      penetrate_note: '只读查看；不点赞、评论、转发、关注或发帖。',

      interact_eyebrow: '03 · 互动',
      interact_title: '发一条微博，或只对指定博文互动',
      interact_desc: '公开操作会以你当前登录的微博账号留下痕迹。请先核对超话、目标链接与内容；每个任务只执行一次。',
      interact_mode_label: '选择互动方式',
      interact_post_label: '微博正文',
      interact_post_ph: '写下要发到这个超话里的正文……',
      interact_comment_label: '评论正文',
      interact_comment_ph: '写下要发在这条博文下的评论……',
      interact_target_label: '目标博文链接',
      interact_target_ph: 'https://weibo.com/… 或 https://m.weibo.cn/detail/…',
      interact_snippet_label: '预期内容片段',
      interact_snippet_ph: '可选：贴上目标博文里的一段原文，执行前用来核对没有开错帖子',
      interact_post_confirm: '我确认以当前登录的微博账号，把上面的正文公开发布到这个超话一次。',
      interact_like_confirm: '我确认让当前登录账号给上面这条博文点赞一次（不取消、不转发、不评论）。',
      interact_comment_confirm: '我确认以当前登录账号在上面这条博文下发表这条评论一次。',
      interact_submit_publish: '生成发帖任务并交给智能体',
      interact_submit_like: '生成点赞任务并交给智能体',
      interact_submit_comment: '生成评论任务并交给智能体',
      interact_submitting: '正在创建互动任务…',
      interact_aside_title: '公开操作，先确认再执行',
      interact_aside_1: '只操作你在表单里指定的这一个目标。',
      interact_aside_2: '发帖、评论逐字使用你给的文案，不擅自改写。',
      interact_aside_3: '点赞前先看是否已赞，已赞不会重复点击。',
      interact_aside_4: '登录失效、验证码、安全验证或风控出现时立即停下报「已阻塞」。',
      interact_aside_note: '不会换账号、不会绕过验证，也不会批量操作其它博文。',
      interact_posted_hint: '提交后，智能体需要回到页面核实结果，截图归档后才能完成任务。',
      interact_char_count: '字',

      err_need_topic: '请填写超话链接或超话名称（至少一项）。',
      err_bad_topic_url: '超话链接需要是有效的 weibo.com 或 weibo.cn 地址。',
      err_bad_target_url: '目标博文链接需要是有效的 weibo.com 或 weibo.cn 地址。',
      err_need_keywords: '至少填写 1 个关键词或 1 个情感倾向。',
      err_too_many_keywords: '关键词最多 8 个。',
      err_keyword_too_long: '单个关键词不能超过 40 个字符。',
      err_too_many_sentiments: '情感倾向最多 8 个。',
      err_sentiment_too_long: '单个情感倾向不能超过 20 个字符。',
      err_need_content: '请先填写微博正文。',
      err_need_comment: '请先填写评论正文。',
      err_need_target: '请填写目标博文链接。',
      err_need_confirm: '公开互动前，请先勾选确认。',
      err_content_too_long: '正文超过字数上限，请精简后再提交。',

      archive_eyebrow: '证据库',
      archive_title: '截图与内容归档',
      archive_desc: '桌面截图会复制进本地归档库；DSH Go 手机取证保存屏幕摘要，截图本体保留在对话工具结果中；任务结束后仍可回看。',
      archive_sub_evidence: '截图',
      archive_sub_posts: '博文',
      archive_sub_comments: '评论',
      archive_filter_label: '按任务筛选',
      archive_filter_all: '全部任务',
      archive_case_filter_label: '按案件筛选',
      archive_case_all: '全部案件',
      archive_case_none: '未关联案件',
      archive_empty_evidence_title: '还没有归档截图',
      archive_empty_evidence_body: '执行任意浏览、穿透或互动任务后，关键画面会出现在这里。',
      archive_empty_posts_title: '还没有博文记录',
      archive_empty_posts_body: '浏览超话或内容穿透后，真实可见的博文会按任务汇总在这里。',
      archive_empty_comments_title: '还没有评论记录',
      archive_empty_comments_body: '穿透评论区或发表评论后，记录的评论会出现在这里。',
      archive_empty_filtered: '这个任务还没有这类归档。',
      archive_open_hint: '点击查看大图',
      archive_open_phone_hint: '查看手机取证摘要',
      archive_phone_meta: '手机取证',
      archive_phone_capture_tip: '手机屏幕取证：截图本体保留在 DSH Go 对话中，这里保存屏幕摘要。',
      archive_phone_storage_note: '手机截图本体保留在 DSH Go 对话的工具结果中，未保存到本机证据库。',
      archive_close: '关闭',
      archive_preview_title: '截图详情',
      archive_url_label: '页面链接',
      archive_path_label: '归档文件',
      archive_excerpt_label: '画面核对',
      archive_note_label: '备注',
      archive_no_excerpt: '未填写画面摘录',
      archive_captured: '归档于',
      archive_source_job: '来源任务',
      archive_topic: '超话',
      archive_matched: '命中关键词',
      archive_parent: '所属博文',
      archive_open_link: '打开微博链接',
      archive_unknown_author: '未知作者',
      record_kind_profile_post: '主页发言',
      record_author_profile: '作者主页',
      record_source_comment: '来自命中评论',
      archive_purpose: '证据用途',
      purpose_context: '页面上下文',
      purpose_hit: '穿透命中',
      purpose_result: '互动结果',
      purpose_blocked: '卡点画面',

      type_account_check: '账号校验',
      account_status_pending: '待校验',
      account_status_ready: '已就绪',
      account_status_expired: '登录失效',
      job_account_label: '账号',

      accounts_eyebrow: '微博账号',
      settings_eyebrow: '账号与设置',
      settings_title: '设置一次，所有任务共用',
      settings_desc: '账号登记与校验、DSH 定时服务状态、证据库概况都集中在这里。发起任务和周期计划不再各自管理一套配置。',
      settings_fact_accounts: '已就绪账号',
      settings_fact_scheduler: 'DSH 定时服务',
      settings_fact_evidence: '已归档截图',
      settings_scheduler_ok: '可用',
      settings_scheduler_down: '不可用',
      accounts_title: '让工作台知道该用哪个微博账号',
      accounts_desc: '你在浏览器或 DSH Go 手机上的微博 App 里自行登录微博，可使用微博自带的多账号。工作台只登记昵称和校验状态，不保存密码、验证码或 Cookie；任务指定账号时，智能体会先在页面里切换到昵称完全一致的账号，再执行操作。',
      account_nickname_label: '微博昵称',
      account_nickname_ph: '必须与微博页面/切换列表里显示的昵称完全一致',
      account_name_label: '备注名',
      account_name_ph: '例如：主号 / 摄影号',
      account_note_label: '备注',
      account_note_ph: '可选：例如在浏览器还是手机微博 App 登录、这个账号的用途',
      account_add_submit: '添加账号',
      account_add_submitting: '正在添加…',
      account_created_toast: '账号已登记，当前为「待校验」。',
      account_updated_toast: '账号信息已保存。',
      account_deleted_toast: '账号登记已删除。',
      account_need_nickname: '请填写微博昵称。',
      account_list_title: '已登记账号',
      account_list_count: '个',
      account_empty_title: '还没有登记账号',
      account_empty_body: '先在浏览器或手机微博 App 登录微博账号，再把昵称登记到这里。',
      account_check_btn: '校验并切换',
      account_checking_btn: '正在创建校验任务…',
      account_edit_btn: '编辑',
      account_save_btn: '保存',
      account_cancel_btn: '取消',
      account_delete_btn: '删除',
      account_delete_confirm: '确认删除',
      account_delete_cancel: '取消',
      account_last_checked: '上次校验',
      account_never_checked: '尚未校验',
      account_err_prefix: '最近卡点：',
      account_check_task_failed: '创建账号校验任务失败',
      account_guide_title: '多账号如何工作',
      account_guide_1: '在浏览器或 DSH Go 手机上的微博 App 里自行登录需要的微博账号（微博账号菜单可添加/切换账号）。',
      account_guide_2: '在这里登记每个账号的微博昵称；昵称必须与切换列表/页面显示完全一致。',
      account_guide_3: '点「校验并切换」，智能体会在页面里切到该账号并核实昵称，成功后标为「已就绪」。',
      account_guide_4: '在「发帖互动」或「定时」选择已就绪账号，执行时会自动切换；找不到或登录失效就停下报阻塞。',
      account_guide_note: '密码、验证码、扫码始终由你本人在浏览器或微博 App 里完成；工作台和智能体不会代填、不会绕过。',
      recent_account_jobs_title: '最近校验任务',
      recent_account_jobs_empty: '还没有账号校验任务。',

      interact_account_label: '执行账号',
      interact_account_current: '当前登录账号（不自动切换）',
      interact_account_hint: '选择已登记的就绪账号后，智能体会先通过微博的「切换账号」切到该账号并核对昵称；不选则沿用当前浏览器或手机微博账号。',

      automations_eyebrow: '造势计划',
      automations_desc: '把正向内容与互动排进日历：设定任务周期、每天时间与文案，周期内 DSH 每天到点打开新会话，由智能体在可见页面完成发文 / 评论 / 点赞并核实留档。发文与评论可配置备选文案按日期轮换；周期结束自动停止。只做正向表达与正常互动，不批量刷量或围攻。',
      auto_form_new_title: '新建造势计划',
      auto_form_edit_title: '编辑造势计划',
      auto_name_label: '任务名称',
      auto_name_ph: '例如：摄影号早安分享 / 每天给晨光博文点赞',
      auto_account_label: '执行账号',
      auto_account_ph: '请选择已就绪账号',
      auto_account_ready_only: '只能选择「已就绪」的账号；每次执行前智能体会在微博页面切到该昵称并核对。',
      auto_account_none: '还没有已就绪账号。请先到「账号与设置」登记昵称，点「校验并切换」成功后再回来创建造势计划。',
      auto_go_accounts: '去账号与设置',
      auto_account_not_ready: '当前选择的账号不是已就绪状态，请重新选择。',
      auto_type_label: '每天做什么',
      auto_time_label: '每天时间',
      auto_timezone_label: '时区',
      auto_timezone_hint: 'IANA 时区，例如 Asia/Shanghai（默认跟随当前设备）',
      auto_start_date_label: '周期开始',
      auto_end_date_label: '周期结束',
      auto_period_hint: '按所选时区计算，首尾两天都包含；周期结束后 DSH 不再触发，工作台也会拒绝周期外的投递。',
      auto_period_label: '任务周期',
      auto_confirm: '我确认授权该账号在任务周期内按以上账号、超话、正文 / 备选文案、目标与排期，每天自动执行一次公开操作；周期结束、暂停或删除后停止。我确认内容仅用于正向表达和基于事实的沟通，不用于骚扰、围攻或批量恶意举报。',
      auto_variants_label: '文案轮换（可选）',
      auto_variants_hint: '每行一条备选文案，最多 4 条；按周期中的日期顺序与主文案轮换（主文案为第 1 条）。不填就每次都使用主文案。',
      auto_variants_ph: '每行一条备选文案，不要放链接或联系方式',
      auto_err_variant_too_long: '单条备选文案超过当前类型的字数上限。',
      auto_err_too_many_variants: '备选文案最多填写 4 条。',
      auto_submit_create: '创建造势计划',
      auto_submit_edit: '保存修改',
      auto_submitting: '正在保存…',
      auto_cancel_edit: '取消编辑',
      auto_err_need_account: '请选择一个已就绪的执行账号。',
      auto_err_need_time: '请填写每天的执行时间（HH:mm）。',
      auto_err_bad_timezone: '请填写有效的 IANA 时区，例如 Asia/Shanghai。',
      auto_err_need_period: '请填写任务周期的开始日期和结束日期。',
      auto_err_bad_date: '请填写有效日期（YYYY-MM-DD）。',
      auto_err_date_order: '结束日期不能早于开始日期。',
      auto_err_period_past: '结束日期不能早于今天（按所选时区）；请设置更晚的结束日期。',
      auto_created_toast: '造势计划已创建，DSH 会在周期内按设定时间触发。',
      auto_updated_toast: '造势计划已保存。',
      auto_toggled_on_toast: '已启用定时任务。',
      auto_toggled_off_toast: '已暂停定时任务。',
      auto_deleted_toast: '定时任务已删除。',
      auto_edit_loaded: '已载入该定时任务，可修改后保存；保存前请重新勾选确认。',
      auto_empty_title: '还没有造势计划',
      auto_empty_body: '在左侧设定任务周期、账号、超话、内容 / 备选文案、目标与每天时间，周期内到点由 DSH 调度并执行。',
      auto_list_title: '已保存的造势计划',
      auto_badge_active: '运行中',
      auto_badge_paused: '已暂停',
      auto_badge_upcoming: '待开始',
      auto_badge_ended: '周期已结束',
      auto_badge_missing: '调度丢失',
      auto_badge_unavailable: '定时服务不可用',
      auto_next_run: '下次运行',
      auto_no_next: '暂无计划',
      auto_last_delivery: '上次投递',
      auto_never_delivered: '尚未投递',
      auto_daily_at: '每天',
      auto_btn_edit: '编辑',
      auto_btn_pause: '暂停',
      auto_btn_resume: '启用',
      auto_btn_unavailable: '调度不可用',
      auto_btn_ended: '周期已结束',
      auto_btn_delete: '删除',
      auto_btn_delete_confirm: '确认删除',
      auto_btn_delete_cancel: '取消',
      auto_scheduler_missing: 'DSH 定时服务当前不可用，暂时不能创建或修改定时任务；其他功能不受影响。',
      auto_runtime_missing_hint: 'DSH 中的调度记录已不存在，请删除后重新创建。',
      auto_ended_hint: '任务周期已结束；如需继续，请编辑并延长结束日期后保存，或删除后重新创建。',
      auto_form_note: '调度由 DSH 内置定时服务保存：只在任务周期内每天投递，周期结束自动停止；DSH Host 需要保持运行才会到点投递，如果停机错过多次，恢复后只补最近一次。公开动作必须由你明确确认；只做正向表达与基于事实的沟通。',
      auto_edit_not_ready_account: '原账号目前不是已就绪状态，请先到「账号与设置」校验，或改选其他已就绪账号后再保存。',

      cases_eyebrow: '反黑工作台',
      cases_title: '把不实说法整理成可核对的案件',
      cases_desc: '只针对具体不实说法收集公开证据：记录原话与关键词，核对事实，写下澄清口径，并关联已有截图与内容记录。工作台只整理证据与建议，不会自动举报、私信或发布回应；公开动作仍需你确认。',
      cases_go_launch: '去发起取证任务',
      case_form_new_title: '新建反黑案件',
      case_form_edit_title: '编辑反黑案件',
      case_title_label: '案件标题',
      case_title_ph: '例如：某某不实传言核查',
      case_category_label: '风险类型',
      case_severity_label: '严重程度',
      case_status_label: '处理状态',
      case_keywords_label: '监测关键词',
      case_keywords_ph: '例如：许飞, 造谣, 不实',
      case_keywords_hint: '可选，最多 8 个；用于记录本案要关注的说法，不会自动执行任何操作。',
      case_claim_label: '被质疑 / 攻击的具体说法',
      case_claim_ph: '只摘录公开内容中的具体说法，注明来源链接或记录',
      case_facts_label: '事实核对',
      case_facts_ph: '哪些能确认、哪些不能确认；引用可靠来源，未核实前不要写成结论',
      case_response_label: '澄清口径（建议稿）',
      case_response_ph: '只写基于事实、就事论事的澄清口径；发布前请人工核实',
      case_records_label: '关联内容记录',
      case_evidence_label: '关联截图证据',
      case_records_hint: '展开查看最近记录，可勾选多条',
      case_evidence_hint: '展开查看最近截图，可勾选多张',
      case_links_empty: '还没有可关联的内容记录或截图。先到「发起单次任务」做一次取证或浏览任务。',
      case_form_submit_create: '保存案件',
      case_form_submit_edit: '保存修改',
      case_form_submitting: '正在保存…',
      case_form_cancel: '取消编辑',
      case_err_need_title: '请填写案件标题。',
      case_created_toast: '反黑案件已保存。',
      case_updated_toast: '反黑案件已更新。',
      case_deleted_toast: '反黑案件已删除。',
      case_empty_title: '还没有反黑案件',
      case_empty_body: '在左侧记录一个需要核实的具体说法，保存后关联公开记录与截图，或导出证据包。',
      case_status_open: '待核实',
      case_status_verifying: '取证中',
      case_status_ready: '可回应',
      case_status_closed: '已处理',
      case_category_rumor: '谣言 / 不实信息',
      case_category_misleading: '误导性剪辑 / 断章取义',
      case_category_harassment: '人身攻击 / 骚扰',
      case_category_privacy: '隐私 / 人肉',
      case_category_other: '其他风险',
      case_severity_high: '高',
      case_severity_medium: '中',
      case_severity_low: '低',
      case_claim_title: '具体说法',
      case_facts_title: '事实核对',
      case_response_title: '建议澄清口径',
      case_evidence_count: '截图',
      case_record_count: '记录',
      case_btn_edit: '编辑',
      case_btn_export: '导出证据包',
      case_btn_delete: '删除',
      case_btn_delete_confirm: '确认删除',
      case_btn_delete_cancel: '取消',
      case_export_toast: '证据包已开始下载（Markdown 索引，截图原图请从证据库另存）。',
      case_export_failed: '导出证据包失败，请重试。',
      case_export_title: '证据包已生成',
      case_export_hint: '点「下载 Markdown」保存文件；若手机网页不支持下载，可点「复制 Markdown」后粘贴到备忘录或文件应用。',
      case_export_download: '下载 Markdown',
      case_export_copy: '复制 Markdown',
      case_export_copied: '证据包 Markdown 已复制，可粘贴保存。',
      case_no_links: '未关联记录或截图',
      settings_fact_cases: '反黑案件',
    };

    const TYPE_META = {
      browse: { icon: 'eye', labelKey: 'type_browse' },
      penetrate: { icon: 'scan', labelKey: 'type_penetrate' },
      publish: { icon: 'pen', labelKey: 'type_publish' },
      like: { icon: 'heart', labelKey: 'type_like' },
      comment: { icon: 'comment', labelKey: 'type_comment' },
      account_check: { icon: 'user', labelKey: 'type_account_check' },
    };
    const STATUS_META = {
      queued: { labelKey: 'status_queued' },
      running: { labelKey: 'status_running' },
      done: { labelKey: 'status_done' },
      blocked: { labelKey: 'status_blocked' },
      failed: { labelKey: 'status_failed' },
      cancelled: { labelKey: 'status_cancelled' },
    };
    const INTERACT_TYPES = ['publish', 'like', 'comment'];
    const CASE_CATEGORIES = [
      { id: 'rumor', labelKey: 'case_category_rumor' },
      { id: 'misleading', labelKey: 'case_category_misleading' },
      { id: 'harassment', labelKey: 'case_category_harassment' },
      { id: 'privacy', labelKey: 'case_category_privacy' },
      { id: 'other', labelKey: 'case_category_other' },
    ];
    const CASE_SEVERITIES = [
      { id: 'high', labelKey: 'case_severity_high' },
      { id: 'medium', labelKey: 'case_severity_medium' },
      { id: 'low', labelKey: 'case_severity_low' },
    ];
    const CASE_STATUSES = [
      { id: 'open', labelKey: 'case_status_open' },
      { id: 'verifying', labelKey: 'case_status_verifying' },
      { id: 'ready', labelKey: 'case_status_ready' },
      { id: 'closed', labelKey: 'case_status_closed' },
    ];
    const TABS = [
      { id: 'today', labelKey: 'tab_today', icon: 'spark' },
      { id: 'promotion', labelKey: 'tab_promotion', icon: 'calendar' },
      { id: 'cases', labelKey: 'tab_cases', icon: 'shield' },
      { id: 'archive', labelKey: 'tab_archive', icon: 'archive' },
      { id: 'settings', labelKey: 'tab_settings', icon: 'user' },
    ];

    /* -------------------------------------------------------------- icons */

    const ICONS = {
      eye: [
        'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z',
        'M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z',
      ],
      scan: [
        'M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8', 'M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8',
        'M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16', 'M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16',
        'M7.5 12h9', 'M12 7.5v9',
      ],
      pen: ['M4 20l4.2-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z', 'M13.8 7.4l2.8 2.8'],
      heart: ['M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z'],
      comment: ['M4 5.5h16v11H9l-5 3v-14Z', 'M8 9.8h8', 'M8 13h5'],
      archive: ['M4 7h16v12H4z', 'M3 4h18v3H3z', 'M9 12h6'],
      refresh: ['M19 8a7.5 7.5 0 1 0 1 6', 'M19 3v5h-5'],
      copy: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'],
      download: ['M12 4v11', 'M8 11l4 4 4-4', 'M5 20h14'],
      note: ['M6 4h12v16H6z', 'M9 9h6', 'M9 13h6', 'M9 17h4'],
      arrow: ['M5 12h14', 'M14 7l5 5-5 5'],
      check: ['M5 12.5l4.3 4.3L19 7'],
      alert: ['M12 4l8.5 15h-17L12 4Z', 'M12 9v4.5', 'M12 16.5h.01'],
      external: ['M10 5H5v14h14v-5', 'M14 5h5v5', 'M19 5l-8 8'],
      info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 10.5v5', 'M12 7.5h.01'],
      close: ['M6 6l12 12', 'M18 6L6 18'],
      chevron: ['M8 10l4 4 4-4'],
      hash: ['M9 4L7.5 20', 'M16.5 4L15 20', 'M4.5 9h15', 'M4 15h15'],
      inbox: ['M4 5h16v14H4z', 'M4 14h5l1.5 2h3L15 14h5'],
      spark: ['M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z'],
      shield: ['M12 3l8 3v6c0 5-3.8 8.2-8 9-4.2-.8-8-4-8-9V6l8-3Z', 'M9 12l2 2 4-4'],
      clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7.5V12l3 1.8'],
      image: ['M4 5h16v14H4z', 'M4 16l5-5 4 4 3-3 4 4', 'M16.5 8.5h.01'],
      grid: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
      lock: ['M7 11V8a5 5 0 0 1 10 0v3', 'M5 11h14v9H5z'],
      user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M4.5 21a7.5 7.5 0 0 1 15 0'],
      calendar: ['M4 6h16v15H4z', 'M8 3v5', 'M16 3v5', 'M4 11h16'],
    };

    function Icon(props) {
      const size = props.size || 16;
      const paths = ICONS[props.name] || ICONS.info;
      return h('svg', {
        className: props.className || undefined,
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: props.strokeWidth || 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      }, paths.map((d, index) => h('path', { key: index, d })));
    }

    function GuideIcon(props) {
      const size = props && Number.isFinite(props.size) ? props.size : 18;
      const weight = props && props.active ? 2 : 1.7;
      return h('svg', {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: weight,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      },
        h('path', { d: 'M5 15.5a7.8 7.8 0 1 1 14 0' }),
        h('path', { d: 'M8.2 13.9a4.4 4.4 0 1 1 7.6 0' }),
        h('path', { d: 'M12 6.8l1.2 3.1 3.1 1.2-3.1 1.2L12 15.4l-1.2-3.1L7.7 11.1l3.1-1.2L12 6.8Z', fill: 'currentColor', stroke: 'none' }),
        h('circle', { cx: 12, cy: 17.8, r: 1.2, fill: 'currentColor', stroke: 'none' }),
      );
    }

    function BrandMark() {
      return h('span', { className: 'wbd-brandmark', 'aria-hidden': true },
        h('svg', { viewBox: '0 0 36 36', width: 28, height: 28, fill: 'none' },
          h('path', { d: 'M9.1 25.2a11.4 11.4 0 1 1 17.8 0', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round' }),
          h('path', { d: 'M12.7 22.9a6.5 6.5 0 1 1 10.6 0', stroke: 'currentColor', strokeWidth: 2.1, strokeLinecap: 'round', opacity: 0.6 }),
          h('path', { d: 'M18 12.7l1.95 5.15 5.15 1.95-5.15 1.95L18 26.9l-1.95-5.15L10.9 19.8l5.15-1.95z', fill: 'currentColor' }),
          h('circle', { cx: 18, cy: 28.4, r: 1.7, fill: 'currentColor', opacity: 0.6 }),
        ),
      );
    }

    /* ------------------------------------------------------------ helpers */

    function normalizeUrlInput(raw) {
      let s = String(raw || '').trim();
      if (!s) return '';
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
        if (/^[\w.-]+\.[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i.test(s)) s = `https://${s}`;
        else return '';
      }
      try {
        const u = new URL(s);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
        return u.toString();
      } catch {
        return '';
      }
    }

    function isWeiboUrl(url) {
      try {
        const host = new URL(url).hostname.toLowerCase();
        return host === 'weibo.com' || host.endsWith('.weibo.com') || host === 'weibo.cn' || host.endsWith('.weibo.cn');
      } catch {
        return false;
      }
    }

    function pad2(value) {
      return String(value).padStart(2, '0');
    }

    function fmtTime(value, withYear = false) {
      if (!value) return '';
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return String(value).slice(0, 16);
      const now = new Date();
      const time = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
      if (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()) return `今天 ${time}`;
      if (!withYear && date.getFullYear() === now.getFullYear()) return `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${time}`;
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${time}`;
    }

    function fmtBytes(bytes) {
      const n = Number(bytes) || 0;
      if (n < 1024) return `${n} B`;
      if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
      return `${(n / 1024 / 1024).toFixed(2)} MB`;
    }

    function initialOf(name) {
      const first = Array.from(String(name || '').trim())[0];
      return first || '?';
    }

    async function safeJson(response) {
      try { return await response.json(); } catch { return null; }
    }

    async function readPayload(response) {
      const payload = await safeJson(response);
      if (!response.ok || !payload || payload.ok !== true) {
        const error = new Error((payload && (payload.error || payload.message)) || `请求失败（HTTP ${response.status}）`);
        error.code = payload && payload.code;
        throw error;
      }
      return payload;
    }

    async function getState() {
      return readPayload(await fetch(`${BASE}/state`, { headers: { accept: 'application/json' }, cache: 'no-store' }));
    }

    async function createJobRequest(payload) {
      return readPayload(await fetch(`${BASE}/jobs`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
      }));
    }

    async function markDispatchedRequest(jobId) {
      return readPayload(await fetch(`${BASE}/dispatched`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ jobId }),
      }));
    }

    async function accountRequest(payload) {
      return readPayload(await fetch(`${BASE}/accounts`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
      }));
    }

    async function automationRequest(payload) {
      return readPayload(await fetch(`${BASE}/automations`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
      }));
    }

    async function caseRequest(payload) {
      return readPayload(await fetch(`${BASE}/cases`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
      }));
    }

    async function copyText(text) {
      const value = String(text || '');
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(value);
          return true;
        }
      } catch { /* fall through to the selection-based fallback */ }
      try {
        const area = document.createElement('textarea');
        area.value = value;
        area.setAttribute('readonly', 'readonly');
        area.style.position = 'fixed';
        area.style.left = '-9999px';
        area.style.top = '0';
        document.body.appendChild(area);
        area.focus();
        area.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(area);
        return copied;
      } catch {
        return false;
      }
    }

    function validateTopic(topicUrl, topicName, t) {
      const rawUrl = String(topicUrl || '').trim();
      const name = String(topicName || '').trim();
      if (!rawUrl && !name) return { error: t('err_need_topic') };
      let url = '';
      if (rawUrl) {
        url = normalizeUrlInput(rawUrl);
        if (!url || !isWeiboUrl(url)) return { error: t('err_bad_topic_url') };
      }
      return { topicUrl: url, topicName: name };
    }

    function validateTarget(rawUrl, t) {
      const raw = String(rawUrl || '').trim();
      if (!raw) return { error: t('err_need_target') };
      const url = normalizeUrlInput(raw);
      if (!url || !isWeiboUrl(url)) return { error: t('err_bad_target_url') };
      return { targetUrl: url };
    }

    function handleTabListKey(event, ids, currentId, activate, idPrefix) {
      let next = -1;
      const index = Math.max(0, ids.indexOf(currentId));
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % ids.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + ids.length) % ids.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = ids.length - 1;
      else return;
      event.preventDefault();
      const targetId = ids[next];
      activate(targetId);
      try {
        requestAnimationFrame(() => {
          const element = document.getElementById(`${idPrefix}${targetId}`);
          if (element && typeof element.focus === 'function') element.focus();
        });
      } catch { /* focus is optional */ }
    }

    function browserTimeZone() {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
      } catch {
        return 'Asia/Shanghai';
      }
    }

    function dateInTimeZone(timeZone, offsetDays = 0) {
      try {
        const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
        const map = {};
        for (const part of parts) map[part.type] = part.value;
        const base = Date.UTC(Number(map.year), Number(map.month) - 1, Number(map.day));
        return new Date(base + offsetDays * 86400000).toISOString().slice(0, 10);
      } catch {
        return new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
      }
    }

    function addDaysToDate(dateText, days) {
      const [year, month, day] = String(dateText || '').split('-').map(Number);
      if (!year || !month || !day) return '';
      return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
    }

    function isCalendarDate(value) {
      const text = String(value || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
      const [year, month, day] = text.split('-').map(Number);
      if (year < 2000 || year > 2999) return false;
      const date = new Date(Date.UTC(year, month - 1, day));
      return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
    }

    function isValidTimeZone(value) {
      const zone = String(value || '').trim();
      if (!zone) return false;
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: zone }).format(new Date());
        return true;
      } catch {
        return false;
      }
    }

    function emptyAutomationForm() {
      const timeZone = browserTimeZone();
      const startDate = dateInTimeZone(timeZone, 0);
      return {
        title: '',
        accountId: '',
        mode: 'publish',
        topicUrl: '',
        topicName: '',
        time: '09:00',
        timeZone,
        startDate,
        endDate: addDaysToDate(startDate, 6),
        postText: '',
        postVariants: '',
        likeUrl: '',
        likeSnippet: '',
        commentUrl: '',
        commentSnippet: '',
        commentText: '',
        commentVariants: '',
        confirmed: false,
      };
    }

    function automationFormFrom(auto) {
      const timeZone = auto.timeZone || browserTimeZone();
      const startDate = auto.startDate || dateInTimeZone(timeZone, 0);
      return {
        title: auto.title || '',
        accountId: auto.accountId || '',
        mode: auto.type || 'publish',
        topicUrl: auto.topicUrl || '',
        topicName: auto.topicName || '',
        time: auto.time || '09:00',
        timeZone,
        startDate,
        endDate: auto.endDate || addDaysToDate(startDate, 6),
        postText: auto.type === 'publish' ? (auto.content || '') : '',
        postVariants: auto.type === 'publish' ? (Array.isArray(auto.variants) ? auto.variants.join('\n') : '') : '',
        likeUrl: auto.type === 'like' ? (auto.targetUrl || '') : '',
        likeSnippet: auto.type === 'like' ? (auto.expectedSnippet || '') : '',
        commentUrl: auto.type === 'comment' ? (auto.targetUrl || '') : '',
        commentSnippet: auto.type === 'comment' ? (auto.expectedSnippet || '') : '',
        commentText: auto.type === 'comment' ? (auto.content || '') : '',
        commentVariants: auto.type === 'comment' ? (Array.isArray(auto.variants) ? auto.variants.join('\n') : '') : '',
        confirmed: false,
      };
    }

    function parseVariantLines(text) {
      const result = [];
      for (const line of String(text || '').split(/\r?\n/)) {
        const value = line.trim();
        if (!value) continue;
        if (!result.includes(value)) result.push(value);
      }
      return result;
    }

    function emptyCaseForm() {
      return {
        title: '', category: 'rumor', severity: 'medium', status: 'open', keywords: '',
        claim: '', facts: '', response: '', recordIds: [], evidenceIds: [],
      };
    }

    function caseFormFrom(item) {
      return {
        title: item.title || '', category: item.category || 'rumor', severity: item.severity || 'medium',
        status: item.status || 'open', keywords: Array.isArray(item.keywords) ? item.keywords.join(', ') : '',
        claim: item.claim || '', facts: item.facts || '', response: item.response || '',
        recordIds: Array.isArray(item.recordIds) ? item.recordIds.slice() : [],
        evidenceIds: Array.isArray(item.evidenceIds) ? item.evidenceIds.slice() : [],
      };
    }

    /* -------------------------------------------------------- small pieces */

    function Field(props) {
      return h('label', { className: `wbd-field${props.className ? ` ${props.className}` : ''}` },
        h('span', { className: 'wbd-label' },
          h('span', null, props.label),
          props.optional ? h('span', { className: 'wbd-optional' }, ` · ${props.optional}`) : null,
        ),
        props.children,
        props.hint ? h('span', { className: 'wbd-hint' }, props.hint) : null,
      );
    }

    function EmptyState(props) {
      return h('div', { className: `wbd-empty${props.compact ? ' is-compact' : ''}` },
        h('span', { className: 'wbd-empty-icon' }, h(Icon, { name: props.icon || 'inbox', size: props.compact ? 18 : 22 })),
        h('div', { className: 'wbd-empty-copy' },
          h('strong', null, props.title),
          props.body ? h('p', null, props.body) : null,
        ),
        props.action || null,
      );
    }

    function StatusPill(props) {
      const t = props.t;
      const meta = STATUS_META[props.status] || STATUS_META.queued;
      return h('span', { className: 'wbd-status', 'data-s': props.status },
        h('span', { className: 'wbd-status-dot', 'aria-hidden': true }),
        t(meta.labelKey),
      );
    }

    function TypeChip(props) {
      const t = props.t;
      const meta = TYPE_META[props.type] || { icon: 'info', labelKey: 'type_browse' };
      return h('span', { className: 'wbd-typechip' },
        h(Icon, { name: meta.icon, size: 13 }),
        t(meta.labelKey),
      );
    }

    /* --------------------------------------------------------------- job UI */

    function JobCard(props) {
      const { job, t } = props;
      const [expanded, setExpanded] = useState(false);
      const [sending, setSending] = useState(false);
      const [sent, setSent] = useState(false);
      const [confirmResend, setConfirmResend] = useState(false);
      const dispatched = Boolean(job.dispatchedAt);
      const counts = job.counts || { posts: 0, comments: 0, evidence: 0 };
      const meta = TYPE_META[job.type] || { icon: 'info', labelKey: 'type_browse' };
      const hasCounts = counts.posts > 0 || counts.comments > 0 || counts.evidence > 0;

      const handleSend = async () => {
        if (sending) return;
        if (dispatched && !confirmResend) return;
        if (!dispatched && sent) return;
        setSending(true);
        let ok = false;
        try { ok = await props.onDispatch(job); } catch { ok = false; }
        setSending(false);
        if (ok) {
          setSent(true);
          setConfirmResend(false);
        }
      };

      return h('article', { className: `wbd-job${props.compact ? ' is-compact' : ''}`, 'data-status': job.status },
        h('div', { className: 'wbd-job-main' },
          h('div', { className: 'wbd-job-head' },
            h('div', { className: 'wbd-job-headline' },
              h(TypeChip, { type: job.type, t }),
              h('h4', { className: 'wbd-job-title' }, job.type === 'account_check' ? (job.accountNickname || t('type_account_check')) : (job.topicName || job.topicUrl || t('archive_topic'))),
            ),
            h(StatusPill, { status: job.status, t }),
          ),
          h('div', { className: 'wbd-job-meta' },
            h('span', { className: 'wbd-job-id' }, job.id),
            h('span', null, `${t('job_updated')} ${fmtTime(job.updatedAt)}`),
            job.accountNickname ? h('span', { className: 'wbd-account-chip' }, h(Icon, { name: 'user', size: 12 }), `${t('job_account_label')} ${job.accountNickname}`) : null,
            job.confirmed ? h('span', { className: 'wbd-confirm-chip' }, h(Icon, { name: 'lock', size: 12 }), t('job_confirmed')) : null,
          ),
          job.topicUrl ? h('div', { className: 'wbd-job-url', title: job.topicUrl }, h(Icon, { name: 'hash', size: 12 }), h('span', null, job.topicUrl)) : null,
          job.keywords && job.keywords.length
            ? h('div', { className: 'wbd-kw-row' }, job.keywords.map((keyword) => h('span', { className: 'wbd-kw', key: keyword }, `#${keyword}`)))
            : null,
          job.sentiments && job.sentiments.length
            ? h('div', { className: 'wbd-kw-row' },
                h('span', { className: 'wbd-kw-label' }, t('job_sentiments_label')),
                job.sentiments.map((item) => h('span', { className: 'wbd-kw is-sentiment', key: item }, item)),
              )
            : null,
          job.targetUrl
            ? h('div', { className: 'wbd-job-target' },
                h('span', { className: 'wbd-job-target-label' }, t('job_target')),
                h('span', { className: 'wbd-mono-line', title: job.targetUrl }, job.targetUrl),
              )
            : null,
          job.content && (job.type === 'publish' || job.type === 'comment')
            ? h('div', { className: 'wbd-job-content' },
                h('span', { className: 'wbd-job-target-label' }, t('job_content')),
                h('p', null, job.content),
              )
            : null,
          h('div', { className: 'wbd-job-stage' },
            job.status === 'running' ? h('span', { className: 'wbd-pulse-dot', 'aria-hidden': true }) : null,
            h('span', null, job.stage || job.statusLabel || t((STATUS_META[job.status] || STATUS_META.queued).labelKey)),
          ),
          job.summary ? h('p', { className: 'wbd-job-summary' }, job.summary) : null,
          job.error ? h('div', { className: 'wbd-job-error' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, job.error)) : null,
          job.status === 'blocked' || job.status === 'failed'
            ? h('div', { className: 'wbd-job-hint' }, h(Icon, { name: 'info', size: 13 }), h('span', null, job.status === 'blocked' ? t('job_blocked_hint') : t('job_failed_hint')))
            : null,
          hasCounts
            ? h('div', { className: 'wbd-job-counts', 'aria-label': t('job_counts_label') },
                counts.posts > 0 ? h('span', null, `${counts.posts} ${t('count_posts')}`) : null,
                counts.comments > 0 ? h('span', null, `${counts.comments} ${t('count_comments')}`) : null,
                counts.evidence > 0 ? h('span', null, `${counts.evidence} ${t('count_evidence')}`) : null,
              )
            : null,
        ),
        h('div', { className: 'wbd-job-actions' },
          job.status === 'queued'
            ? (dispatched
                ? h(React.Fragment, null,
                    h('span', { className: 'wbd-dispatched-chip' },
                      h(Icon, { name: 'check', size: 12 }),
                      t('job_dispatched'),
                      (Number(job.dispatchCount) || 1) > 1 ? ` · ${Number(job.dispatchCount) || 1} ${t('job_times')}` : '',
                    ),
                    h('button', {
                      type: 'button', className: 'wbd-btn is-sm is-quiet', 'aria-expanded': confirmResend,
                      onClick: () => setConfirmResend((value) => !value),
                    }, h(Icon, { name: 'refresh', size: 12 }), t('btn_resend')),
                  )
                : h('button', {
                    type: 'button',
                    className: 'wbd-btn is-primary is-sm',
                    disabled: sending || sent,
                    onClick: handleSend,
                  }, h(Icon, { name: sent ? 'check' : 'spark', size: 13 }), sent ? t('btn_sent') : sending ? t('btn_dispatching') : t('btn_dispatch')))
            : null,
          h('button', {
            type: 'button',
            className: 'wbd-btn is-sm is-quiet',
            onClick: () => props.onCopy(job),
          }, h(Icon, { name: 'copy', size: 13 }), t('btn_copy_brief')),
          h('button', {
            type: 'button',
            className: 'wbd-btn is-sm is-quiet',
            'aria-expanded': expanded,
            onClick: () => setExpanded((value) => !value),
          }, h('span', { className: 'wbd-chevron', 'data-open': expanded }, h(Icon, { name: 'chevron', size: 13 })), expanded ? t('btn_hide_brief') : t('btn_show_brief')),
        ),
        job.status === 'queued' && dispatched && confirmResend
          ? h('div', { className: 'wbd-resend-box', role: 'group' },
              h('p', null, t('resend_confirm_text')),
              h('div', { className: 'wbd-resend-actions' },
                h('button', {
                  type: 'button', className: 'wbd-btn is-sm is-primary', disabled: sending, onClick: handleSend,
                }, h(Icon, { name: 'refresh', size: 13 }), sending ? t('btn_dispatching') : t('btn_resend_confirm')),
                h('button', {
                  type: 'button', className: 'wbd-btn is-sm is-quiet', disabled: sending, onClick: () => setConfirmResend(false),
                }, t('btn_resend_cancel')),
              ),
            )
          : null,
        expanded
          ? h('div', { className: 'wbd-prompt-wrap' },
              h('div', { className: 'wbd-prompt-head' }, h(Icon, { name: 'info', size: 13 }), t('job_prompt_label')),
              h('pre', { className: 'wbd-prompt' }, job.prompt || ''),
            )
          : null,
      );
    }

    function JobList(props) {
      const { jobs, t } = props;
      if (!jobs || !jobs.length) {
        return h(EmptyState, {
          compact: props.compact,
          icon: props.emptyIcon || 'inbox',
          title: props.emptyTitle || t('recent_empty_title'),
          body: props.emptyBody || t('recent_empty_body'),
        });
      }
      return h('div', { className: `wbd-job-list${props.compact ? ' is-compact' : ''}` },
        jobs.map((job) => h(JobCard, {
          key: job.id,
          job,
          t,
          compact: props.compact,
          onDispatch: props.onDispatch,
          onCopy: props.onCopy,
        })),
      );
    }

    /* ------------------------------------------------------------- overview */

    function TodayTab(props) {
      const { state, t, go } = props;
      const stats = state.stats || {};
      const jobs = state.jobs || [];
      const recent = jobs.slice(0, 4);
      const accounts = state.accounts || [];
      const readyAccounts = accounts.filter((account) => account.status === 'ready').length;
      const automations = state.automations || [];
      const activePlans = automations.filter((automation) => automation.active && (!automation.runtime || automation.runtime.status === 'active')).length;
      const cases = state.cases || [];
      const openCases = cases.filter((item) => item.status !== 'closed');
      const severityOrder = { high: 0, medium: 1, low: 2 };
      const sortedOpenCases = openCases.slice().sort((a, b) => (severityOrder[a.severity] ?? 1) - (severityOrder[b.severity] ?? 1));
      const blockedJobs = jobs.filter((job) => job.status === 'blocked' || job.status === 'failed').length;
      const features = [
        {
          id: 'promotion', num: 'A', icon: 'calendar', kicker: t('feature_1_kicker'), title: t('feature_1_title'),
          desc: t('feature_1_desc'), b1: t('feature_1_b1'), b2: t('feature_1_b2'), cta: t('feature_1_cta'),
          action: () => go('promotion'),
          status: state.schedulerAvailable ? `${activePlans} ${t('overview_plans_active')}` : t('overview_scheduler_down'),
          ok: Boolean(state.schedulerAvailable),
        },
        {
          id: 'cases', num: 'B', icon: 'shield', kicker: t('feature_2_kicker'), title: t('feature_2_title'),
          desc: t('feature_2_desc'), b1: t('feature_2_b1'), b2: t('feature_2_b2'), cta: t('feature_2_cta'),
          action: () => go('cases'), status: `${openCases.length} ${t('overview_cases_open')}`, ok: openCases.length === 0,
        },
        {
          id: 'settings', num: 'C', icon: 'user', kicker: t('feature_3_kicker'), title: t('feature_3_title'),
          desc: t('feature_3_desc'), b1: t('feature_3_b1'), b2: t('feature_3_b2'), cta: t('feature_3_cta'),
          action: () => go('settings'), status: `${readyAccounts} / ${accounts.length} ${t('overview_accounts_ready')}`,
          ok: readyAccounts > 0,
        },
      ];
      const quickLaunch = [
        { id: 'browse', icon: 'eye', labelKey: 'tab_browse' },
        { id: 'penetrate', icon: 'scan', labelKey: 'tab_penetrate' },
        { id: 'interact', icon: 'pen', labelKey: 'tab_interact' },
      ];
      const statCards = [
        { key: 'evidence', icon: 'archive', label: t('stat_evidence'), value: stats.evidence || 0, sub: t('stat_evidence_sub') },
        { key: 'hits', icon: 'scan', label: t('stat_hits'), value: stats.hits || 0, sub: t('stat_hits_sub') },
        { key: 'active', icon: 'clock', label: t('stat_active'), value: stats.active || 0, sub: t('stat_active_sub') },
        { key: 'done', icon: 'check', label: t('stat_done'), value: stats.done || 0, sub: t('stat_done_sub') },
      ];
      const flow = [
        { num: '01', title: t('flow_1_title'), desc: t('flow_1_desc') },
        { num: '02', title: t('flow_2_title'), desc: t('flow_2_desc') },
        { num: '03', title: t('flow_3_title'), desc: t('flow_3_desc') },
      ];
      const alerts = [];
      if (!readyAccounts) {
        alerts.push({
          key: 'accounts', text: t('overview_alert_no_accounts'),
          actionLabel: t('feature_3_cta'), action: () => go('settings'),
        });
      }
      if (!state.schedulerAvailable) alerts.push({ key: 'scheduler', text: t('overview_alert_scheduler_down') });
      if (blockedJobs) alerts.push({ key: 'blocked', text: `${blockedJobs} ${t('overview_alert_blocked')}` });
      return h(React.Fragment, null,
        h('section', { className: 'wbd-hero' },
          h('div', { className: 'wbd-hero-copy' },
            h('span', { className: 'wbd-kicker' }, h('span', { className: 'wbd-kicker-line', 'aria-hidden': true }), t('kicker')),
            h('h2', { className: 'wbd-hero-title' }, t('hero_title_a'), h('br'), h('span', { className: 'wbd-hero-em' }, t('hero_title_b'))),
            h('p', { className: 'wbd-hero-desc' }, t('hero_desc')),
            h('div', { className: 'wbd-hero-actions' },
              h('button', { type: 'button', className: 'wbd-btn is-primary is-lg', onClick: () => go('launch') },
                h(Icon, { name: 'pen', size: 15 }), t('hero_cta_launch'), h(Icon, { name: 'arrow', size: 15 })),
              h('button', { type: 'button', className: 'wbd-btn is-lg', onClick: () => go('promotion') },
                h(Icon, { name: 'calendar', size: 15 }), t('hero_cta_plan')),
              h('button', { type: 'button', className: 'wbd-btn is-lg', onClick: () => go('cases') },
                h(Icon, { name: 'shield', size: 15 }), t('hero_cta_cases')),
            ),
          ),
          h('div', { className: 'wbd-hero-flow' },
            h('div', { className: 'wbd-flow-head' },
              h('span', { className: 'wbd-flow-title' }, t('flow_title')),
              h('code', { className: 'wbd-flow-engine' }, 'cua_run_code'),
            ),
            h('ol', { className: 'wbd-flow-list' },
              flow.map((step) => h('li', { className: 'wbd-flow-step', key: step.num },
                h('span', { className: 'wbd-flow-num' }, step.num),
                h('span', { className: 'wbd-flow-copy' }, h('strong', null, step.title), h('span', null, step.desc)),
              )),
            ),
            h('div', { className: 'wbd-flow-note' }, h(Icon, { name: 'lock', size: 13 }), t('flow_note')),
          ),
        ),
        h('div', { className: 'wbd-quick-launch' },
          h('span', { className: 'wbd-quick-label' }, h(Icon, { name: 'grid', size: 13 }), t('today_quick_label')),
          quickLaunch.map((item) => h('button', {
            key: item.id, type: 'button', className: 'wbd-quick-btn', onClick: () => go(item.id),
          }, h(Icon, { name: item.icon, size: 14 }), t(item.labelKey))),
        ),
        h('div', { className: 'wbd-feature-grid' },
          features.map((feature) => h('article', { className: `wbd-feature${feature.id === 'promotion' ? ' is-primary' : ''}`, key: feature.id },
            h('div', { className: 'wbd-feature-top' },
              h('span', { className: 'wbd-feature-icon' }, h(Icon, { name: feature.icon, size: 19 })),
              h('span', { className: 'wbd-feature-num' }, feature.num),
            ),
            h('span', { className: 'wbd-feature-kicker' }, feature.kicker),
            h('h3', null, feature.title),
            h('p', { className: 'wbd-feature-desc' }, feature.desc),
            feature.status ? h('span', { className: 'wbd-feature-status', 'data-ok': feature.ok ? 'true' : 'false' },
              h('span', { className: 'wbd-status-dot', 'aria-hidden': true }), feature.status) : null,
            h('ul', { className: 'wbd-feature-list' },
              h('li', null, h(Icon, { name: 'check', size: 13 }), feature.b1),
              h('li', null, h(Icon, { name: 'check', size: 13 }), feature.b2),
            ),
            h('button', { type: 'button', className: 'wbd-feature-link', onClick: feature.action },
              feature.cta, h(Icon, { name: 'arrow', size: 14 })),
          )),
        ),
        alerts.length
          ? h('section', { className: 'wbd-alert-band', role: 'status', 'aria-label': t('overview_alert_title') },
              h('div', { className: 'wbd-alert-title' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, t('overview_alert_title'))),
              h('div', { className: 'wbd-alert-items' },
                alerts.map((alert) => h('div', { className: 'wbd-alert-item', key: alert.key },
                  h('span', null, alert.text),
                  alert.actionLabel ? h('button', { type: 'button', className: 'wbd-btn is-sm', onClick: alert.action }, alert.actionLabel) : null,
                )),
              ),
            )
          : null,
        h('section', { className: 'wbd-section wbd-today-cases' },
          h('div', { className: 'wbd-section-head' },
            h('div', null, h('h3', null, t('today_cases_title')), h('p', null, `${openCases.length} ${t('overview_cases_open')}`)),
            h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', onClick: () => go('cases') },
              h(Icon, { name: 'shield', size: 13 }), t('feature_2_cta')),
          ),
          sortedOpenCases.length
            ? h('div', { className: 'wbd-case-mini-list' },
                sortedOpenCases.slice(0, 3).map((item) => {
                  const category = CASE_CATEGORIES.find((entry) => entry.id === item.category) || CASE_CATEGORIES[0];
                  const severity = CASE_SEVERITIES.find((entry) => entry.id === item.severity) || CASE_SEVERITIES[1];
                  const status = CASE_STATUSES.find((entry) => entry.id === item.status) || CASE_STATUSES[0];
                  return h('button', {
                    key: item.id, type: 'button', className: 'wbd-case-mini', 'data-severity': item.severity || 'medium',
                    onClick: () => go('cases'),
                  },
                    h('span', { className: 'wbd-case-mini-top' },
                      h('span', { className: 'wbd-case-mini-title' }, item.title),
                      h('span', { className: 'wbd-case-mini-badge' }, `${t('case_severity_label')} ${t(severity.labelKey)}`),
                    ),
                    h('span', { className: 'wbd-case-mini-meta' }, `${t(category.labelKey)} · ${t(status.labelKey)} · ${t('case_evidence_count')} ${(item.evidenceIds || []).length} · ${t('case_record_count')} ${(item.recordIds || []).length}`),
                    item.claim ? h('span', { className: 'wbd-case-mini-claim' }, item.claim) : null,
                  );
                }),
              )
            : h('div', { className: 'wbd-case-mini-empty' }, h(Icon, { name: 'check', size: 14 }), h('span', null, t('today_cases_empty'))),
        ),
        h('div', { className: 'wbd-stat-grid' },
          statCards.map((card) => h('div', { className: 'wbd-stat', key: card.key },
            h('div', { className: 'wbd-stat-head' }, h(Icon, { name: card.icon, size: 14 }), h('span', null, card.label)),
            h('strong', { className: 'wbd-stat-value' }, Number(card.value).toLocaleString('zh-CN')),
            h('span', { className: 'wbd-stat-sub' }, card.sub),
          )),
        ),
        h('section', { className: 'wbd-section' },
          h('div', { className: 'wbd-section-head' },
            h('div', null, h('h3', null, t('recent_title')), h('p', null, t('recent_desc'))),
            h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', onClick: () => go('archive') },
              h(Icon, { name: 'archive', size: 13 }), t('btn_view_archive')),
          ),
          h(JobList, {
            jobs: recent,
            t,
            onDispatch: props.onDispatch,
            onCopy: props.onCopy,
            emptyTitle: t('recent_empty_title'),
            emptyBody: t('recent_empty_body'),
          }),
        ),
      );
    }

    /* ------------------------------------------------------- launch & settings */

    function LaunchTab(props) {
      const { t, launchMode, onLaunchMode } = props;
      const modes = [
        { id: 'browse', labelKey: 'tab_browse', icon: 'eye' },
        { id: 'penetrate', labelKey: 'tab_penetrate', icon: 'scan' },
        { id: 'interact', labelKey: 'tab_interact', icon: 'pen' },
      ];
      return h('div', { className: 'wbd-launch' },
        h('button', { type: 'button', className: 'wbd-back-btn', onClick: props.onBack },
          h(Icon, { name: 'arrow', size: 13 }), t('launch_back')),
        h('section', { className: 'wbd-launch-head' },
          h('div', { className: 'wbd-launch-copy' },
            h('span', { className: 'wbd-eyebrow' }, t('tab_launch')),
            h('h2', null, t('launch_title')),
            h('p', null, t('launch_desc')),
          ),
          h('div', { className: 'wbd-launch-modes', role: 'group', 'aria-label': t('launch_mode_hint') },
            modes.map((mode) => h('button', {
              key: mode.id, type: 'button', className: 'wbd-launch-mode', 'data-active': launchMode === mode.id,
              'aria-pressed': launchMode === mode.id, onClick: () => onLaunchMode(mode.id),
            },
              h(Icon, { name: mode.icon, size: 15 }),
              h('span', null, t(mode.labelKey)),
            )),
          ),
        ),
        launchMode === 'browse'
          ? h(BrowseTab, props)
          : launchMode === 'penetrate'
            ? h(PenetrateTab, props)
            : h(InteractTab, props),
      );
    }

    function SettingsTab(props) {
      const { state, t } = props;
      const accounts = state.accounts || [];
      const readyAccounts = accounts.filter((account) => account.status === 'ready').length;
      const facts = [
        { key: 'accounts', label: t('settings_fact_accounts'), value: `${readyAccounts} / ${accounts.length}`, ok: readyAccounts > 0 },
        {
          key: 'scheduler', label: t('settings_fact_scheduler'),
          value: state.schedulerAvailable ? t('settings_scheduler_ok') : t('settings_scheduler_down'),
          ok: Boolean(state.schedulerAvailable),
        },
        { key: 'evidence', label: t('settings_fact_evidence'), value: String((state.stats && state.stats.evidence) || 0), ok: null },
        { key: 'cases', label: t('settings_fact_cases'), value: String((state.stats && state.stats.cases) || 0), ok: null },
      ];
      return h('div', { className: 'wbd-settings' },
        h('section', { className: 'wbd-settings-band' },
          h('div', { className: 'wbd-settings-copy' },
            h('span', { className: 'wbd-eyebrow' }, t('settings_eyebrow')),
            h('h2', null, t('settings_title')),
            h('p', null, t('settings_desc')),
          ),
          h('div', { className: 'wbd-settings-facts' },
            facts.map((fact) => h('div', { className: 'wbd-settings-fact', key: fact.key, 'data-ok': fact.ok === null ? undefined : String(fact.ok) },
              h('span', null, fact.label),
              h('strong', null, fact.value),
            )),
          ),
        ),
        h(AccountsTab, props),
      );
    }

    /* ---------------------------------------------------------- browse tab */

    function GuideCard(props) {
      return h('aside', { className: 'wbd-card wbd-side-card' },
        h('h3', null, props.title),
        h('ol', { className: 'wbd-step-list' },
          props.steps.map((step, index) => h('li', { key: index },
            h('span', { className: 'wbd-step-num' }, String(index + 1)),
            h('span', null, step),
          )),
        ),
        props.note ? h('div', { className: 'wbd-note' }, h(Icon, { name: 'info', size: 13 }), h('span', null, props.note)) : null,
      );
    }

    function RecentJobsSide(props) {
      return h('section', { className: 'wbd-side-jobs' },
        h('div', { className: 'wbd-side-head' },
          h('h3', null, props.title),
          h('span', { className: 'wbd-count-pill' }, String(props.jobs.length)),
        ),
        h(JobList, {
          jobs: props.jobs,
          t: props.t,
          compact: true,
          onDispatch: props.onDispatch,
          onCopy: props.onCopy,
          emptyTitle: props.empty,
          emptyBody: '',
        }),
      );
    }

    function BrowseTab(props) {
      const { state, t } = props;
      const [topicUrl, setTopicUrl] = useState('');
      const [topicName, setTopicName] = useState('');
      const [maxPosts, setMaxPosts] = useState('12');
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState('');
      const recent = (state.jobs || []).filter((job) => job.type === 'browse').slice(0, 3);

      const submit = async (event) => {
        if (event && event.preventDefault) event.preventDefault();
        if (busy) return;
        const topic = validateTopic(topicUrl, topicName, t);
        if (topic.error) { setError(topic.error); return; }
        setBusy(true);
        setError('');
        try {
          const data = await createJobRequest({
            type: 'browse',
            topicUrl: topic.topicUrl,
            topicName: topic.topicName,
            maxPosts: Number(maxPosts),
          });
          await props.onCreated(data);
        } catch (err) {
          setError((err && err.message) || '创建任务失败');
        } finally {
          setBusy(false);
        }
      };

      return h('div', { className: 'wbd-two' },
        h('form', { className: 'wbd-card wbd-form-card', onSubmit: submit, noValidate: true },
          h('div', { className: 'wbd-form-head' },
            h('span', { className: 'wbd-eyebrow' }, t('browse_eyebrow')),
            h('h2', null, t('browse_title')),
            h('p', null, t('browse_desc')),
          ),
          h('div', { className: 'wbd-form-body' },
            h(Field, { label: t('topic_url_label'), optional: t('field_one_of') },
              h('input', { className: 'wbd-input', type: 'text', inputMode: 'url', autoComplete: 'off', spellCheck: false, value: topicUrl, onChange: (event) => setTopicUrl(event.target.value), placeholder: t('topic_url_ph') }),
            ),
            h(Field, { label: t('topic_name_label'), optional: t('field_one_of'), hint: t('topic_hint') },
              h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', value: topicName, onChange: (event) => setTopicName(event.target.value), placeholder: t('topic_name_ph') }),
            ),
            h(Field, { label: t('browse_max_label') },
              h('div', { className: 'wbd-inline-select' },
                h('select', { className: 'wbd-select', value: maxPosts, onChange: (event) => setMaxPosts(event.target.value) },
                  ['6', '12', '20', '30'].map((value) => h('option', { key: value, value }, `${value} ${t('browse_max_suffix')}`)),
                ),
              ),
            ),
            error ? h('div', { className: 'wbd-form-error', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, error)) : null,
          ),
          h('div', { className: 'wbd-form-foot' },
            h('button', { type: 'submit', className: 'wbd-btn is-primary is-lg', disabled: busy },
              h(Icon, { name: busy ? 'clock' : 'spark', size: 15 }),
              busy ? t('browse_submitting') : t('browse_submit'),
            ),
            h('span', { className: 'wbd-form-foot-hint' }, h(Icon, { name: 'lock', size: 12 }), t('browse_note')),
          ),
        ),
        h('aside', { className: 'wbd-side-stack' },
          h(GuideCard, {
            title: t('browse_guide_title'),
            steps: [t('browse_guide_1'), t('browse_guide_2'), t('browse_guide_3')],
            note: t('browse_note'),
          }),
          h(RecentJobsSide, {
            title: t('recent_browse_title'),
            empty: t('recent_browse_empty'),
            jobs: recent,
            t,
            onDispatch: props.onDispatch,
            onCopy: props.onCopy,
          }),
        ),
      );
    }

    /* ------------------------------------------------------- penetrate tab */

    function parseKeywordInput(text) {
      const result = [];
      for (const part of String(text || '').split(/[\n,，、;；]+/)) {
        const word = part.trim();
        if (!word) continue;
        if (!result.some((item) => item.toLowerCase() === word.toLowerCase())) result.push(word);
      }
      return result;
    }

    const SENTIMENT_SUGGESTIONS = ['愤怒', '失望', '期待', '支持', '喜爱', '焦虑', '中性/客观'];

    function PenetrateTab(props) {
      const { state, t } = props;
      const [topicUrl, setTopicUrl] = useState('');
      const [topicName, setTopicName] = useState('');
      const [keywords, setKeywords] = useState('');
      const [sentiments, setSentiments] = useState('');
      const [maxPosts, setMaxPosts] = useState('12');
      const [maxComments, setMaxComments] = useState('6');
      const [maxProfiles, setMaxProfiles] = useState('5');
      const [maxProfilePosts, setMaxProfilePosts] = useState('8');
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState('');
      const recent = (state.jobs || []).filter((job) => job.type === 'penetrate').slice(0, 3);
      const selectedSentiments = parseKeywordInput(sentiments);

      const toggleSentiment = (label) => {
        const list = parseKeywordInput(sentiments);
        const index = list.findIndex((item) => item.toLowerCase() === label.toLowerCase());
        if (index >= 0) list.splice(index, 1);
        else if (list.length < 8) list.push(label);
        setSentiments(list.join(', '));
        setError('');
      };

      const submit = async (event) => {
        if (event && event.preventDefault) event.preventDefault();
        if (busy) return;
        const topic = validateTopic(topicUrl, topicName, t);
        if (topic.error) { setError(topic.error); return; }
        const parsedKeywords = parseKeywordInput(keywords);
        const parsedSentiments = parseKeywordInput(sentiments);
        if (!parsedKeywords.length && !parsedSentiments.length) { setError(t('err_need_keywords')); return; }
        if (parsedKeywords.length > 8) { setError(t('err_too_many_keywords')); return; }
        if (parsedKeywords.some((word) => word.length > 40)) { setError(t('err_keyword_too_long')); return; }
        if (parsedSentiments.length > 8) { setError(t('err_too_many_sentiments')); return; }
        if (parsedSentiments.some((word) => word.length > 20)) { setError(t('err_sentiment_too_long')); return; }
        setBusy(true);
        setError('');
        try {
          const data = await createJobRequest({
            type: 'penetrate',
            topicUrl: topic.topicUrl,
            topicName: topic.topicName,
            keywords: parsedKeywords,
            sentiments: parsedSentiments,
            maxPosts: Number(maxPosts),
            maxComments: Number(maxComments),
            maxProfiles: Number(maxProfiles),
            maxProfilePosts: Number(maxProfilePosts),
          });
          await props.onCreated(data);
        } catch (err) {
          setError((err && err.message) || '创建任务失败');
        } finally {
          setBusy(false);
        }
      };

      return h('div', { className: 'wbd-two' },
        h('form', { className: 'wbd-card wbd-form-card', onSubmit: submit, noValidate: true },
          h('div', { className: 'wbd-form-head' },
            h('span', { className: 'wbd-eyebrow' }, t('penetrate_eyebrow')),
            h('h2', null, t('penetrate_title')),
            h('p', null, t('penetrate_desc')),
          ),
          h('div', { className: 'wbd-form-body' },
            h(Field, { label: t('topic_url_label'), optional: t('field_one_of') },
              h('input', { className: 'wbd-input', type: 'text', inputMode: 'url', autoComplete: 'off', spellCheck: false, value: topicUrl, onChange: (event) => setTopicUrl(event.target.value), placeholder: t('topic_url_ph') }),
            ),
            h(Field, { label: t('topic_name_label'), optional: t('field_one_of'), hint: t('topic_hint') },
              h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', value: topicName, onChange: (event) => setTopicName(event.target.value), placeholder: t('topic_name_ph') }),
            ),
            h(Field, { label: t('penetrate_keywords_label'), optional: t('field_optional'), hint: t('penetrate_keywords_hint') },
              h('div', { className: 'wbd-input-accent' },
                h(Icon, { name: 'scan', size: 15 }),
                h('input', { className: 'wbd-input is-bare', type: 'text', autoComplete: 'off', value: keywords, onChange: (event) => setKeywords(event.target.value), placeholder: t('penetrate_keywords_ph') }),
              ),
            ),
            h('div', { className: 'wbd-field' },
              h('span', { className: 'wbd-label' },
                h('span', null, t('penetrate_sentiments_label')),
                h('span', { className: 'wbd-optional' }, ` · ${t('field_optional')}`),
              ),
              h('div', { className: 'wbd-input-accent' },
                h(Icon, { name: 'heart', size: 15 }),
                h('input', { className: 'wbd-input is-bare', type: 'text', autoComplete: 'off', value: sentiments, onChange: (event) => setSentiments(event.target.value), placeholder: t('penetrate_sentiments_ph') }),
              ),
              h('div', { className: 'wbd-suggest-row' },
                h('span', { className: 'wbd-suggest-label' }, t('penetrate_sentiment_suggestions_label')),
                SENTIMENT_SUGGESTIONS.map((label) => h('button', {
                  key: label, type: 'button', className: 'wbd-suggest-chip', 'data-active': selectedSentiments.some((item) => item.toLowerCase() === label.toLowerCase()),
                  'aria-pressed': selectedSentiments.some((item) => item.toLowerCase() === label.toLowerCase()), onClick: () => toggleSentiment(label),
                }, label)),
              ),
              h('span', { className: 'wbd-hint' }, t('penetrate_sentiments_hint')),
            ),
            h('div', { className: 'wbd-form-grid' },
              h(Field, { label: t('penetrate_max_posts_label') },
                h('select', { className: 'wbd-select', value: maxPosts, onChange: (event) => setMaxPosts(event.target.value) },
                  ['6', '12', '20', '30'].map((value) => h('option', { key: value, value }, `${value} ${t('browse_max_suffix')}`)),
                ),
              ),
              h(Field, { label: t('penetrate_max_comments_label') },
                h('select', { className: 'wbd-select', value: maxComments, onChange: (event) => setMaxComments(event.target.value) },
                  [['4', '4 条'], ['6', '6 条'], ['10', '10 条'], ['15', '15 条']].map(([value, label]) => h('option', { key: value, value }, label)),
                ),
              ),
              h(Field, { label: t('penetrate_max_profiles_label') },
                h('select', { className: 'wbd-select', value: maxProfiles, onChange: (event) => setMaxProfiles(event.target.value) },
                  ['3', '5', '8', '12'].map((value) => h('option', { key: value, value }, `${value} ${t('browse_max_suffix')}`)),
                ),
              ),
              h(Field, { label: t('penetrate_max_profile_posts_label') },
                h('select', { className: 'wbd-select', value: maxProfilePosts, onChange: (event) => setMaxProfilePosts(event.target.value) },
                  ['5', '8', '12', '20'].map((value) => h('option', { key: value, value }, `${value} ${t('browse_max_suffix')}`)),
                ),
              ),
            ),
            error ? h('div', { className: 'wbd-form-error', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, error)) : null,
          ),
          h('div', { className: 'wbd-form-foot' },
            h('button', { type: 'submit', className: 'wbd-btn is-primary is-lg', disabled: busy },
              h(Icon, { name: busy ? 'clock' : 'scan', size: 15 }),
              busy ? t('penetrate_submitting') : t('penetrate_submit'),
            ),
            h('span', { className: 'wbd-form-foot-hint' }, h(Icon, { name: 'lock', size: 12 }), t('penetrate_note')),
          ),
        ),
        h('aside', { className: 'wbd-side-stack' },
          h(GuideCard, {
            title: t('penetrate_guide_title'),
            steps: [t('penetrate_guide_1'), t('penetrate_guide_2'), t('penetrate_guide_3'), t('penetrate_guide_4')],
            note: t('penetrate_note'),
          }),
          h(RecentJobsSide, {
            title: t('recent_penetrate_title'),
            empty: t('recent_penetrate_empty'),
            jobs: recent,
            t,
            onDispatch: props.onDispatch,
            onCopy: props.onCopy,
          }),
        ),
      );
    }

    /* --------------------------------------------------------- interact tab */

    function InteractTab(props) {
      const { state, t } = props;
      const [mode, setMode] = useState('publish');
      const [topicUrl, setTopicUrl] = useState('');
      const [topicName, setTopicName] = useState('');
      const [accountId, setAccountId] = useState('');
      const [postText, setPostText] = useState('');
      const [postConfirm, setPostConfirm] = useState(false);
      const [likeUrl, setLikeUrl] = useState('');
      const [likeSnippet, setLikeSnippet] = useState('');
      const [likeConfirm, setLikeConfirm] = useState(false);
      const [commentUrl, setCommentUrl] = useState('');
      const [commentSnippet, setCommentSnippet] = useState('');
      const [commentText, setCommentText] = useState('');
      const [commentConfirm, setCommentConfirm] = useState(false);
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState('');
      const accounts = state.accounts || [];
      const recent = (state.jobs || []).filter((job) => INTERACT_TYPES.includes(job.type)).slice(0, 3);

      const modes = [
        { id: 'publish', icon: 'pen', labelKey: 'type_publish', submitKey: 'interact_submit_publish' },
        { id: 'like', icon: 'heart', labelKey: 'type_like', submitKey: 'interact_submit_like' },
        { id: 'comment', icon: 'comment', labelKey: 'type_comment', submitKey: 'interact_submit_comment' },
      ];
      const activeMode = modes.find((item) => item.id === mode) || modes[0];

      const resetConfirm = () => {
        setPostConfirm(false);
        setLikeConfirm(false);
        setCommentConfirm(false);
      };
      const editField = (setter) => (event) => {
        setter(event.target.value);
        resetConfirm();
        setError('');
      };

      const switchMode = (next) => {
        if (busy || next === mode) return;
        setMode(next);
        resetConfirm();
        setError('');
      };

      const submit = async (event) => {
        if (event && event.preventDefault) event.preventDefault();
        if (busy) return;
        const snapshot = {
          mode, topicUrl, topicName, accountId,
          postText, postConfirm,
          likeUrl, likeSnippet, likeConfirm,
          commentUrl, commentSnippet, commentText, commentConfirm,
        };
        const topic = validateTopic(snapshot.topicUrl, snapshot.topicName, t);
        if (topic.error) { setError(topic.error); return; }
        const payload = {
          type: snapshot.mode,
          topicUrl: topic.topicUrl,
          topicName: topic.topicName,
          accountId: snapshot.accountId,
          confirmed: true,
        };
        if (snapshot.mode === 'publish') {
          const content = snapshot.postText.trim();
          if (!content) { setError(t('err_need_content')); return; }
          if (content.length > 2000) { setError(t('err_content_too_long')); return; }
          if (!snapshot.postConfirm) { setError(t('err_need_confirm')); return; }
          payload.content = content;
        } else if (snapshot.mode === 'like') {
          const target = validateTarget(snapshot.likeUrl, t);
          if (target.error) { setError(target.error); return; }
          if (!snapshot.likeConfirm) { setError(t('err_need_confirm')); return; }
          payload.targetUrl = target.targetUrl;
          payload.expectedSnippet = snapshot.likeSnippet.trim();
        } else {
          const target = validateTarget(snapshot.commentUrl, t);
          if (target.error) { setError(target.error); return; }
          const content = snapshot.commentText.trim();
          if (!content) { setError(t('err_need_comment')); return; }
          if (content.length > 500) { setError(t('err_content_too_long')); return; }
          if (!snapshot.commentConfirm) { setError(t('err_need_confirm')); return; }
          payload.targetUrl = target.targetUrl;
          payload.expectedSnippet = snapshot.commentSnippet.trim();
          payload.content = content;
        }
        setBusy(true);
        setError('');
        try {
          const data = await createJobRequest(payload);
          if (snapshot.mode === 'publish') {
            setPostText('');
          } else if (snapshot.mode === 'like') {
            setLikeUrl('');
            setLikeSnippet('');
          } else {
            setCommentUrl('');
            setCommentSnippet('');
            setCommentText('');
          }
          resetConfirm();
          await props.onCreated(data);
        } catch (err) {
          setError((err && err.message) || '创建任务失败');
        } finally {
          setBusy(false);
        }
      };

      const confirmBox = (checked, onChange, label) => h('label', { className: 'wbd-confirm' },
        h('input', { type: 'checkbox', checked, disabled: busy, onChange: (event) => onChange(event.target.checked) }),
        h('span', { className: 'wbd-confirm-box', 'aria-hidden': true }, h(Icon, { name: 'check', size: 12 })),
        h('span', { className: 'wbd-confirm-text' }, label),
      );

      return h('div', { className: 'wbd-two' },
        h('form', { className: 'wbd-card wbd-form-card', onSubmit: submit, noValidate: true },
          h('div', { className: 'wbd-form-head' },
            h('span', { className: 'wbd-eyebrow' }, t('interact_eyebrow')),
            h('h2', null, t('interact_title')),
            h('p', null, t('interact_desc')),
          ),
          h('div', { className: 'wbd-form-body' },
            h(Field, { label: t('topic_url_label'), optional: t('field_one_of') },
              h('input', { className: 'wbd-input', type: 'text', inputMode: 'url', autoComplete: 'off', spellCheck: false, value: topicUrl, onChange: editField(setTopicUrl), placeholder: t('topic_url_ph') }),
            ),
            h(Field, { label: t('topic_name_label'), optional: t('field_one_of'), hint: t('topic_hint') },
              h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', value: topicName, onChange: editField(setTopicName), placeholder: t('topic_name_ph') }),
            ),
            h(Field, { label: t('interact_account_label'), optional: t('field_optional'), hint: t('interact_account_hint') },
              h('select', { className: 'wbd-select', value: accountId, onChange: editField(setAccountId), disabled: busy },
                h('option', { value: '' }, t('interact_account_current')),
                accounts.map((account) => h('option', { key: account.id, value: account.id, disabled: account.status !== 'ready' },
                  `${account.nickname}${account.name ? ` · ${account.name}` : ''}${t(`account_status_${account.status}`)}`,
                )),
              ),
            ),
            h('div', { className: 'wbd-field' },
              h('span', { className: 'wbd-label' }, t('interact_mode_label')),
              h('div', { className: 'wbd-segment is-mode', role: 'group', 'aria-label': t('interact_mode_label') },
                modes.map((item) => h('button', {
                  key: item.id, type: 'button', className: 'wbd-segment-btn', 'data-active': mode === item.id, 'aria-pressed': mode === item.id,
                  disabled: busy, onClick: () => switchMode(item.id),
                }, h(Icon, { name: item.icon, size: 14 }), t(item.labelKey))),
              ),
            ),
            mode === 'publish'
              ? h(React.Fragment, null,
                  h(Field, { label: t('interact_post_label') },
                    h('textarea', { className: 'wbd-textarea', rows: 6, maxLength: 2000, value: postText, onChange: editField(setPostText), placeholder: t('interact_post_ph') }),
                    h('div', { className: 'wbd-textmeta' },
                      h('span', null, t('interact_posted_hint')),
                      h('span', { className: 'wbd-charcount' }, `${postText.length} / 2000 ${t('interact_char_count')}`),
                    ),
                  ),
                  confirmBox(postConfirm, setPostConfirm, t('interact_post_confirm')),
                )
              : null,
            mode === 'like'
              ? h(React.Fragment, null,
                  h(Field, { label: t('interact_target_label') },
                    h('input', { className: 'wbd-input', type: 'text', inputMode: 'url', autoComplete: 'off', spellCheck: false, value: likeUrl, onChange: editField(setLikeUrl), placeholder: t('interact_target_ph') }),
                  ),
                  h(Field, { label: t('interact_snippet_label'), optional: t('field_optional') },
                    h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', maxLength: 200, value: likeSnippet, onChange: editField(setLikeSnippet), placeholder: t('interact_snippet_ph') }),
                  ),
                  confirmBox(likeConfirm, setLikeConfirm, t('interact_like_confirm')),
                )
              : null,
            mode === 'comment'
              ? h(React.Fragment, null,
                  h(Field, { label: t('interact_target_label') },
                    h('input', { className: 'wbd-input', type: 'text', inputMode: 'url', autoComplete: 'off', spellCheck: false, value: commentUrl, onChange: editField(setCommentUrl), placeholder: t('interact_target_ph') }),
                  ),
                  h(Field, { label: t('interact_snippet_label'), optional: t('field_optional') },
                    h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', maxLength: 200, value: commentSnippet, onChange: editField(setCommentSnippet), placeholder: t('interact_snippet_ph') }),
                  ),
                  h(Field, { label: t('interact_comment_label') },
                    h('textarea', { className: 'wbd-textarea', rows: 4, maxLength: 500, value: commentText, onChange: editField(setCommentText), placeholder: t('interact_comment_ph') }),
                    h('div', { className: 'wbd-textmeta' },
                      h('span', null, t('interact_posted_hint')),
                      h('span', { className: 'wbd-charcount' }, `${commentText.length} / 500 ${t('interact_char_count')}`),
                    ),
                  ),
                  confirmBox(commentConfirm, setCommentConfirm, t('interact_comment_confirm')),
                )
              : null,
            error ? h('div', { className: 'wbd-form-error', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, error)) : null,
          ),
          h('div', { className: 'wbd-form-foot' },
            h('button', { type: 'submit', className: 'wbd-btn is-public is-lg', disabled: busy },
              h(Icon, { name: busy ? 'clock' : activeMode.icon, size: 15 }),
              busy ? t('interact_submitting') : t(activeMode.submitKey),
            ),
            h('span', { className: 'wbd-form-foot-hint' }, h(Icon, { name: 'alert', size: 12 }), t('interact_posted_hint')),
          ),
        ),
        h('aside', { className: 'wbd-side-stack' },
          h('aside', { className: 'wbd-card wbd-side-card is-public' },
            h('span', { className: 'wbd-side-flag' }, h(Icon, { name: 'alert', size: 13 }), t('interact_eyebrow')),
            h('h3', null, t('interact_aside_title')),
            h('ul', { className: 'wbd-check-list' },
              [t('interact_aside_1'), t('interact_aside_2'), t('interact_aside_3'), t('interact_aside_4')].map((line, index) => h('li', { key: index }, h(Icon, { name: 'check', size: 13 }), h('span', null, line))),
            ),
            h('div', { className: 'wbd-note is-publicnote' }, h(Icon, { name: 'lock', size: 13 }), h('span', null, t('interact_aside_note'))),
          ),
          h(RecentJobsSide, {
            title: t('recent_interact_title'),
            empty: t('recent_interact_empty'),
            jobs: recent,
            t,
            onDispatch: props.onDispatch,
            onCopy: props.onCopy,
          }),
        ),
      );
    }

    /* ---------------------------------------------------------- accounts tab */

    function AccountsTab(props) {
      const { state, t } = props;
      const accounts = state.accounts || [];
      const recentJobs = (state.jobs || []).filter((job) => job.type === 'account_check').slice(0, 3);
      const [nickname, setNickname] = useState('');
      const [name, setName] = useState('');
      const [note, setNote] = useState('');
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState('');
      const [checkingId, setCheckingId] = useState('');
      const [editId, setEditId] = useState('');
      const [editNickname, setEditNickname] = useState('');
      const [editName, setEditName] = useState('');
      const [editNote, setEditNote] = useState('');
      const [editBusy, setEditBusy] = useState(false);
      const [editError, setEditError] = useState('');
      const [deleteId, setDeleteId] = useState('');

      const addAccount = async (event) => {
        if (event && event.preventDefault) event.preventDefault();
        if (busy) return;
        if (!nickname.trim()) { setError(t('account_need_nickname')); return; }
        setBusy(true);
        setError('');
        try {
          const data = await accountRequest({ action: 'add', nickname: nickname.trim(), name: name.trim(), note: note.trim() });
          if (data.state) props.applyState(data.state);
          setNickname('');
          setName('');
          setNote('');
          props.notify(t('account_created_toast'), 'success');
        } catch (err) {
          setError((err && err.message) || '添加账号失败');
        } finally {
          setBusy(false);
        }
      };

      const startEdit = (account) => {
        setDeleteId('');
        setEditError('');
        setEditId(account.id);
        setEditNickname(account.nickname);
        setEditName(account.name || '');
        setEditNote(account.note || '');
      };

      const saveEdit = async (id) => {
        if (editBusy) return;
        if (!editNickname.trim()) { setEditError(t('account_need_nickname')); return; }
        setEditBusy(true);
        setEditError('');
        try {
          const data = await accountRequest({
            action: 'update', id, nickname: editNickname.trim(), name: editName.trim(), note: editNote.trim(),
          });
          if (data.state) props.applyState(data.state);
          props.notify(t('account_updated_toast'), 'success');
          setEditId('');
        } catch (err) {
          setEditError((err && err.message) || '保存账号失败');
        } finally {
          setEditBusy(false);
        }
      };

      const removeAccount = async (id) => {
        try {
          const data = await accountRequest({ action: 'delete', id });
          if (data.state) props.applyState(data.state);
          props.notify(t('account_deleted_toast'), 'success');
          setDeleteId('');
          if (editId === id) setEditId('');
        } catch (err) {
          setDeleteId('');
          props.notify((err && err.message) || '删除账号失败', 'error');
        }
      };

      const checkAccount = async (account) => {
        if (checkingId) return;
        setCheckingId(account.id);
        setError('');
        try {
          const data = await createJobRequest({ type: 'account_check', accountId: account.id });
          await props.onCreated(data);
        } catch (err) {
          props.notify((err && err.message) || t('account_check_task_failed'), 'error');
        } finally {
          setCheckingId('');
        }
      };

      const renderAccount = (account) => {
        const editing = editId === account.id;
        return h('article', { className: 'wbd-account', key: account.id, 'data-status': account.status },
          h('div', { className: 'wbd-account-head' },
            h('div', { className: 'wbd-account-who' },
              h('span', { className: 'wbd-avatar', 'aria-hidden': true }, initialOf(account.nickname)),
              h('div', { className: 'wbd-account-names' },
                h('strong', null, account.nickname),
                account.name ? h('span', { className: 'wbd-account-alias' }, account.name) : null,
              ),
            ),
            h('span', { className: 'wbd-account-status', 'data-s': account.status },
              h('span', { className: 'wbd-status-dot', 'aria-hidden': true }),
              t(`account_status_${account.status}`),
            ),
          ),
          editing
            ? h('div', { className: 'wbd-account-edit' },
                h(Field, { label: t('account_nickname_label') },
                  h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', value: editNickname, onChange: (event) => setEditNickname(event.target.value) }),
                ),
                h(Field, { label: t('account_name_label'), optional: t('field_optional') },
                  h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', value: editName, onChange: (event) => setEditName(event.target.value), placeholder: t('account_name_ph') }),
                ),
                h(Field, { label: t('account_note_label'), optional: t('field_optional') },
                  h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', value: editNote, onChange: (event) => setEditNote(event.target.value), placeholder: t('account_note_ph') }),
                ),
                editError ? h('div', { className: 'wbd-form-error', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, editError)) : null,
                h('div', { className: 'wbd-account-actions' },
                  h('button', { type: 'button', className: 'wbd-btn is-primary is-sm', disabled: editBusy, onClick: () => saveEdit(account.id) }, editBusy ? t('account_add_submitting') : t('account_save_btn')),
                  h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', disabled: editBusy, onClick: () => setEditId('') }, t('account_cancel_btn')),
                ),
              )
            : h(React.Fragment, null,
                account.note ? h('p', { className: 'wbd-account-note' }, account.note) : null,
                h('div', { className: 'wbd-account-meta' },
                  h('span', null, `${t('account_last_checked')} ${account.lastCheckedAt ? fmtTime(account.lastCheckedAt) : t('account_never_checked')}`),
                  account.lastError ? h('span', { className: 'wbd-account-err' }, h(Icon, { name: 'alert', size: 12 }), `${t('account_err_prefix')}${account.lastError}`) : null,
                ),
                h('div', { className: 'wbd-account-actions' },
                  h('button', { type: 'button', className: 'wbd-btn is-primary is-sm', disabled: Boolean(checkingId), onClick: () => checkAccount(account) },
                    h(Icon, { name: 'user', size: 13 }),
                    checkingId === account.id ? t('account_checking_btn') : t('account_check_btn'),
                  ),
                  h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', disabled: Boolean(checkingId), onClick: () => startEdit(account) }, t('account_edit_btn')),
                  deleteId === account.id
                    ? h(React.Fragment, null,
                        h('button', { type: 'button', className: 'wbd-btn is-sm is-danger', onClick: () => removeAccount(account.id) }, t('account_delete_confirm')),
                        h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', onClick: () => setDeleteId('') }, t('account_delete_cancel')),
                      )
                    : h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', onClick: () => { setDeleteId(account.id); setEditId(''); } }, t('account_delete_btn')),
                ),
              ),
        );
      };

      return h('div', { className: 'wbd-two' },
        h('div', { className: 'wbd-side-stack' },
          h('form', { className: 'wbd-card wbd-form-card', onSubmit: addAccount, noValidate: true },
            h('div', { className: 'wbd-form-head' },
              h('span', { className: 'wbd-eyebrow' }, t('accounts_eyebrow')),
              h('h2', null, t('accounts_title')),
              h('p', null, t('accounts_desc')),
            ),
            h('div', { className: 'wbd-form-body' },
              h(Field, { label: t('account_nickname_label') },
                h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', value: nickname, onChange: (event) => { setNickname(event.target.value); setError(''); }, placeholder: t('account_nickname_ph') }),
              ),
              h('div', { className: 'wbd-form-grid' },
                h(Field, { label: t('account_name_label'), optional: t('field_optional') },
                  h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', value: name, onChange: (event) => setName(event.target.value), placeholder: t('account_name_ph') }),
                ),
                h(Field, { label: t('account_note_label'), optional: t('field_optional') },
                  h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', value: note, onChange: (event) => setNote(event.target.value), placeholder: t('account_note_ph') }),
                ),
              ),
              error ? h('div', { className: 'wbd-form-error', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, error)) : null,
            ),
            h('div', { className: 'wbd-form-foot' },
              h('button', { type: 'submit', className: 'wbd-btn is-primary is-lg', disabled: busy },
                h(Icon, { name: busy ? 'clock' : 'user', size: 15 }),
                busy ? t('account_add_submitting') : t('account_add_submit'),
              ),
            ),
          ),
          h('section', { className: 'wbd-card wbd-accounts-card' },
            h('div', { className: 'wbd-list-head' },
              h('h3', null, t('account_list_title')),
              h('span', { className: 'wbd-count-pill' }, `${accounts.length} ${t('account_list_count')}`),
            ),
            accounts.length
              ? h('div', { className: 'wbd-account-list' }, accounts.map(renderAccount))
              : h(EmptyState, { icon: 'user', title: t('account_empty_title'), body: t('account_empty_body') }),
          ),
        ),
        h('aside', { className: 'wbd-side-stack' },
          h(GuideCard, {
            title: t('account_guide_title'),
            steps: [t('account_guide_1'), t('account_guide_2'), t('account_guide_3'), t('account_guide_4')],
            note: t('account_guide_note'),
          }),
          h(RecentJobsSide, {
            title: t('recent_account_jobs_title'),
            empty: t('recent_account_jobs_empty'),
            jobs: recentJobs,
            t,
            onDispatch: props.onDispatch,
            onCopy: props.onCopy,
          }),
        ),
      );
    }

    /* ---------------------------------------------------------- cases tab */

    function caseLabel(list, id, t) {
      const entry = list.find((item) => item.id === id) || list[0];
      return t(entry.labelKey);
    }

    function recordKindLabel(kind, t) {
      if (kind === 'profile_post') return t('record_kind_profile_post');
      if (kind === 'comment') return t('count_comments');
      return t('count_posts');
    }

    function buildCaseEvidencePack(item, evidenceList, postsList, commentsList, t) {
      const evidenceById = new Map((evidenceList || []).map((entry) => [entry.id, entry]));
      const recordById = new Map([...(postsList || []), ...(commentsList || [])].map((entry) => [entry.id, entry]));
      const linkedEvidence = (item.evidenceIds || []).map((id) => evidenceById.get(id)).filter(Boolean);
      const linkedRecords = (item.recordIds || []).map((id) => recordById.get(id)).filter(Boolean);
      const lines = [];
      lines.push(`# 反黑证据包 · ${item.title}`);
      lines.push('');
      lines.push(`- 案件 ID：${item.id}`);
      lines.push(`- 生成时间：${new Date().toLocaleString('zh-CN', { hour12: false })}`);
      lines.push(`- 风险类型：${caseLabel(CASE_CATEGORIES, item.category, t)}`);
      lines.push(`- 严重程度：${t('case_severity_label')} ${caseLabel(CASE_SEVERITIES, item.severity, t)}`);
      lines.push(`- 处理状态：${caseLabel(CASE_STATUSES, item.status, t)}`);
      lines.push(`- 关键词：${(item.keywords || []).join('、') || '未填写'}`);
      lines.push('');
      lines.push('> 本文件只整理公开页面可见内容与用户填写的核对意见，不构成事实结论或法律意见；公开回应、举报或发布前请人工复核，附上原始截图与来源链接。');
      lines.push('');
      lines.push('## 被质疑 / 攻击的具体说法');
      lines.push('');
      lines.push(item.claim || '（未填写）');
      lines.push('');
      lines.push('## 事实核对');
      lines.push('');
      lines.push(item.facts || '（未填写）');
      lines.push('');
      lines.push('## 建议澄清口径（需人工核实后使用，不自动发布）');
      lines.push('');
      lines.push(item.response || '（未填写）');
      lines.push('');
      lines.push(`## 关联内容记录（${linkedRecords.length}）`);
      lines.push('');
      if (!linkedRecords.length) lines.push('（未关联）');
      for (const record of linkedRecords) {
        const source = record.url || record.parentPostUrl || record.authorProfileUrl || '';
        lines.push(`### [${recordKindLabel(record.kind, t)}] ${record.id} · ${record.author || '未知作者'}`);
        lines.push('');
        if (record.publishedAt) lines.push(`- 发布时间：${record.publishedAt}`);
        if (record.stats) lines.push(`- 页面互动：${record.stats}`);
        if (source) lines.push(`- 来源链接：${source}`);
        if ((record.matchedKeywords || []).length) lines.push(`- 命中关键词：${record.matchedKeywords.join('、')}`);
        if ((record.matchedSentiments || []).length) lines.push(`- 标注情感倾向：${record.matchedSentiments.join('、')}`);
        lines.push('');
        lines.push('> ' + String(record.text || '').replace(/\n/g, '\n> '));
        lines.push('');
      }
      lines.push(`## 关联证据（${linkedEvidence.length}）`);
      lines.push('');
      if (!linkedEvidence.length) lines.push('（未关联）');
      for (const evidence of linkedEvidence) {
        lines.push(`- **${evidence.title || evidence.id}**（${evidence.id}）`);
        if (evidence.excerpt) lines.push(`  - 画面摘录：${evidence.excerpt}`);
        if (evidence.url) lines.push(`  - 来源页面：${evidence.url}`);
        if (evidence.kind === 'phone-screen') {
          lines.push('  - 手机屏幕截图：本体保留在 DSH Go 对话的工具结果中；本地未保存原图。');
          if (evidence.phoneScreen) lines.push(`  - 屏幕取证摘要：${String(evidence.phoneScreen).replace(/\s+/g, ' ')}`);
        } else {
          lines.push('  - 截图原图：请从工作台「证据库」按证据 ID 另存，并作为附件随本文件人工提交。');
        }
      }
      lines.push('');
      lines.push('---');
      lines.push('导出方式：工作台本地 Markdown 索引；未自动提交给任何平台，也未自动发布。');
      return lines.join('\n');
    }

    function downloadTextFile(filename, content) {
      const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 500);
    }

    function CasesTab(props) {
      const { state, t } = props;
      const cases = state.cases || [];
      const evidence = state.evidence || [];
      const records = [...(state.posts || []), ...(state.comments || [])]
        .slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      const recordMap = new Map(records.map((entry) => [entry.id, entry]));
      const evidenceMap = new Map(evidence.map((entry) => [entry.id, entry]));
      const [form, setForm] = useState(() => emptyCaseForm());
      const [editingId, setEditingId] = useState('');
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState('');
      const [notice, setNotice] = useState('');
      const [rowBusy, setRowBusy] = useState('');
      const [rowError, setRowError] = useState({ id: '', message: '' });
      const [deleteId, setDeleteId] = useState('');
      const [exportPreview, setExportPreview] = useState(null);
      const [imagePreview, setImagePreview] = useState(null);

      const setField = (key, value) => {
        setForm((prev) => ({ ...prev, [key]: value }));
        setError('');
        setNotice('');
      };
      const fieldHandler = (key) => (event) => setField(key, event.target.value);
      const toggleLink = (key, id) => {
        setForm((prev) => ({
          ...prev,
          [key]: prev[key].includes(id) ? prev[key].filter((item) => item !== id) : [...prev[key], id],
        }));
        setError('');
        setNotice('');
      };
      const resetForm = () => {
        setEditingId('');
        setForm(emptyCaseForm());
        setError('');
        setNotice('');
      };
      const startEdit = (item) => {
        if (busy) return;
        setEditingId(item.id);
        setForm(caseFormFrom(item));
        setError('');
        setNotice('');
        setRowError({ id: '', message: '' });
        setDeleteId('');
      };
      const submit = async (event) => {
        if (event && event.preventDefault) event.preventDefault();
        if (busy) return;
        const snapshot = { ...form, recordIds: form.recordIds.slice(), evidenceIds: form.evidenceIds.slice() };
        if (!String(snapshot.title || '').trim()) { setError(t('case_err_need_title')); return; }
        const payload = {
          action: editingId ? 'update' : 'create',
          ...(editingId ? { id: editingId } : {}),
          title: snapshot.title.trim(),
          category: snapshot.category,
          severity: snapshot.severity,
          status: snapshot.status,
          keywords: snapshot.keywords,
          claim: snapshot.claim,
          facts: snapshot.facts,
          response: snapshot.response,
          recordIds: snapshot.recordIds,
          evidenceIds: snapshot.evidenceIds,
        };
        setBusy(true);
        setError('');
        try {
          const data = await caseRequest(payload);
          if (data.state) props.applyState(data.state);
          props.notify(editingId ? t('case_updated_toast') : t('case_created_toast'), 'success');
          resetForm();
        } catch (err) {
          setError((err && err.message) || '保存反黑案件失败');
        } finally {
          setBusy(false);
        }
      };
      const removeCase = async (item) => {
        if (rowBusy) return;
        setRowBusy(item.id);
        setRowError({ id: '', message: '' });
        try {
          const data = await caseRequest({ action: 'delete', id: item.id });
          if (data.state) props.applyState(data.state);
          props.notify(t('case_deleted_toast'), 'success');
          setDeleteId('');
          if (editingId === item.id) resetForm();
        } catch (err) {
          setRowError({ id: item.id, message: (err && err.message) || '删除反黑案件失败' });
        } finally {
          setRowBusy('');
        }
      };
      const exportCase = (item) => {
        try {
          const markdown = buildCaseEvidencePack(item, evidence, state.posts || [], state.comments || [], t);
          setExportPreview({ filename: `weibo-evidence-${item.id}.md`, markdown, title: item.title });
        } catch (err) {
          props.notify(`${t('case_export_failed')}：${(err && err.message) || ''}`, 'error');
        }
      };
      const downloadExport = () => {
        if (!exportPreview) return;
        try {
          downloadTextFile(exportPreview.filename, exportPreview.markdown);
          props.notify(t('case_export_toast'), 'success');
        } catch (err) {
          props.notify(`${t('case_export_failed')}：${(err && err.message) || ''}`, 'error');
        }
      };
      const copyExport = async () => {
        if (!exportPreview) return;
        const ok = await copyText(exportPreview.markdown);
        props.notify(ok ? t('case_export_copied') : t('toast_copy_failed'), ok ? 'success' : 'error');
      };

      const categoryOptions = CASE_CATEGORIES.map((entry) => h('option', { key: entry.id, value: entry.id }, t(entry.labelKey)));
      const severityOptions = CASE_SEVERITIES.map((entry) => h('option', { key: entry.id, value: entry.id }, `${t('case_severity_label')} · ${t(entry.labelKey)}`));
      const statusOptions = CASE_STATUSES.map((entry) => h('option', { key: entry.id, value: entry.id }, t(entry.labelKey)));

      const renderCase = (item) => {
        const category = CASE_CATEGORIES.find((entry) => entry.id === item.category) || CASE_CATEGORIES[0];
        const severity = CASE_SEVERITIES.find((entry) => entry.id === item.severity) || CASE_SEVERITIES[1];
        const status = CASE_STATUSES.find((entry) => entry.id === item.status) || CASE_STATUSES[0];
        const linkedEvidence = (item.evidenceIds || []).map((id) => evidenceMap.get(id)).filter(Boolean);
        const linkedShots = linkedEvidence.filter((entry) => entry.archiveUrl);
        const linkedRecords = (item.recordIds || []).map((id) => recordMap.get(id)).filter(Boolean);
        const busyRow = rowBusy === item.id;
        return h('article', { className: 'wbd-case-card', key: item.id, 'data-status': item.status, 'data-severity': item.severity },
          h('div', { className: 'wbd-case-head' },
            h('div', { className: 'wbd-case-badges' },
              h('span', { className: 'wbd-case-badge', 'data-kind': 'severity', 'data-value': item.severity }, `${t('case_severity_label')} ${t(severity.labelKey)}`),
              h('span', { className: 'wbd-case-badge', 'data-kind': 'category' }, t(category.labelKey)),
              h('span', { className: 'wbd-case-badge', 'data-kind': 'status', 'data-value': item.status }, t(status.labelKey)),
            ),
            h('span', { className: 'wbd-case-id' }, item.id),
          ),
          h('h4', { className: 'wbd-case-title' }, item.title),
          item.keywords && item.keywords.length
            ? h('div', { className: 'wbd-kw-row' }, item.keywords.map((word) => h('span', { className: 'wbd-kw', key: word }, `#${word}`)))
            : null,
          item.claim ? h('div', { className: 'wbd-case-block' }, h('span', { className: 'wbd-case-block-label' }, t('case_claim_title')), h('p', null, item.claim)) : null,
          item.facts ? h('div', { className: 'wbd-case-block' }, h('span', { className: 'wbd-case-block-label' }, t('case_facts_title')), h('p', null, item.facts)) : null,
          item.response ? h('div', { className: 'wbd-case-block is-response' }, h('span', { className: 'wbd-case-block-label' }, t('case_response_title')), h('p', null, item.response)) : null,
          (linkedEvidence.length || linkedRecords.length)
            ? h('div', { className: 'wbd-case-links' },
                linkedShots.length ? h('div', { className: 'wbd-case-evidence' },
                  linkedShots.slice(0, 6).map((entry) => h('button', {
                    key: entry.id, type: 'button', className: 'wbd-case-evidence-thumb', title: `${entry.title || entry.id} · ${t('archive_open_hint')}`,
                    onClick: () => setImagePreview(entry),
                  }, h('img', { src: entry.archiveUrl, alt: entry.title || entry.id, loading: 'lazy' }))),
                ) : null,
                linkedRecords.length ? h('div', { className: 'wbd-case-record-list' },
                  linkedRecords.slice(0, 6).map((record) => {
                    const source = record.url || record.parentPostUrl || record.authorProfileUrl || '';
                    return h('div', { className: 'wbd-case-record', key: record.id },
                      h('span', { className: 'wbd-case-record-head' }, `${recordKindLabel(record.kind, t)} · ${record.author || '未知作者'}${record.publishedAt ? ` · ${record.publishedAt}` : ''}`),
                      h('span', { className: 'wbd-case-record-text' }, String(record.text || '').slice(0, 110)),
                      source ? h('a', { className: 'wbd-textlink', href: source, target: '_blank', rel: 'noopener noreferrer' }, t('archive_open_link'), h(Icon, { name: 'external', size: 11 })) : null,
                    );
                  }),
                ) : null,
                linkedEvidence.some((entry) => entry.kind === 'phone-screen')
                  ? h('div', { className: 'wbd-case-empty-links' }, t('archive_phone_capture_tip'))
                  : null,
              )
            : h('div', { className: 'wbd-case-empty-links' }, t('case_no_links')),
          rowError.id === item.id ? h('div', { className: 'wbd-form-error', role: 'alert' }, h(Icon, { name: 'alert', size: 13 }), h('span', null, rowError.message)) : null,
          h('div', { className: 'wbd-case-actions' },
            h('span', { className: 'wbd-case-counts' }, `${t('case_evidence_count')} ${linkedEvidence.length} · ${t('case_record_count')} ${linkedRecords.length}`),
            h('span', { className: 'wbd-record-spacer' }),
            h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', onClick: () => exportCase(item) },
              h(Icon, { name: 'archive', size: 13 }), t('case_btn_export')),
            h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', disabled: busyRow || busy, onClick: () => startEdit(item) }, t('case_btn_edit')),
            deleteId === item.id
              ? h(React.Fragment, null,
                  h('button', { type: 'button', className: 'wbd-btn is-sm is-danger', disabled: busyRow, onClick: () => removeCase(item) }, t('case_btn_delete_confirm')),
                  h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', disabled: busyRow, onClick: () => setDeleteId('') }, t('case_btn_delete_cancel')),
                )
              : h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', disabled: busyRow, onClick: () => { setDeleteId(item.id); setRowError({ id: '', message: '' }); } }, t('case_btn_delete')),
          ),
        );
      };

      return h(React.Fragment, null,
        h('div', { className: 'wbd-two' },
        h('form', { className: 'wbd-card wbd-form-card', onSubmit: submit, noValidate: true },
          h('div', { className: 'wbd-form-head' },
            h('span', { className: 'wbd-eyebrow' }, t('cases_eyebrow')),
            h('h2', null, editingId ? t('case_form_edit_title') : t('case_form_new_title')),
            h('p', null, t('cases_desc')),
            h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', onClick: () => props.go('penetrate') },
              h(Icon, { name: 'scan', size: 13 }), t('cases_go_launch')),
          ),
          h('div', { className: 'wbd-form-body' },
            notice ? h('div', { className: 'wbd-form-notice' }, h(Icon, { name: 'info', size: 14 }), h('span', null, notice)) : null,
            h(Field, { label: t('case_title_label') },
              h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', maxLength: 120, value: form.title, onChange: fieldHandler('title'), placeholder: t('case_title_ph') }),
            ),
            h('div', { className: 'wbd-form-grid is-three' },
              h(Field, { label: t('case_category_label') },
                h('select', { className: 'wbd-select', value: form.category, disabled: busy, onChange: fieldHandler('category') }, categoryOptions),
              ),
              h(Field, { label: t('case_severity_label') },
                h('select', { className: 'wbd-select', value: form.severity, disabled: busy, onChange: fieldHandler('severity') }, severityOptions),
              ),
              h(Field, { label: t('case_status_label') },
                h('select', { className: 'wbd-select', value: form.status, disabled: busy, onChange: fieldHandler('status') }, statusOptions),
              ),
            ),
            h(Field, { label: t('case_keywords_label'), optional: t('field_optional'), hint: t('case_keywords_hint') },
              h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', value: form.keywords, onChange: fieldHandler('keywords'), placeholder: t('case_keywords_ph') }),
            ),
            h(Field, { label: t('case_claim_label') },
              h('textarea', { className: 'wbd-textarea', rows: 3, maxLength: 1200, value: form.claim, onChange: fieldHandler('claim'), placeholder: t('case_claim_ph') }),
            ),
            h(Field, { label: t('case_facts_label') },
              h('textarea', { className: 'wbd-textarea', rows: 4, maxLength: 4000, value: form.facts, onChange: fieldHandler('facts'), placeholder: t('case_facts_ph') }),
            ),
            h(Field, { label: t('case_response_label') },
              h('textarea', { className: 'wbd-textarea', rows: 3, maxLength: 2000, value: form.response, onChange: fieldHandler('response'), placeholder: t('case_response_ph') }),
            ),
            (!records.length && !evidence.length)
              ? h('div', { className: 'wbd-form-notice is-warn' }, h(Icon, { name: 'info', size: 14 }), h('span', null, t('case_links_empty')))
              : h(React.Fragment, null,
                  records.length ? h('div', { className: 'wbd-field' },
                    h('span', { className: 'wbd-label' }, h('span', null, t('case_records_label')), h('span', { className: 'wbd-optional' }, ` · ${t('case_records_hint')}`)),
                    h('div', { className: 'wbd-link-picker' },
                      records.slice(0, 40).map((record) => h('label', { className: 'wbd-link-option', key: record.id },
                        h('input', { type: 'checkbox', checked: form.recordIds.includes(record.id), onChange: () => toggleLink('recordIds', record.id) }),
                        h('span', null, `${recordKindLabel(record.kind, t)} · ${record.author || '未知作者'} · ${String(record.text || '').slice(0, 70)}`),
                      )),
                    ),
                  ) : null,
                  evidence.length ? h('div', { className: 'wbd-field' },
                    h('span', { className: 'wbd-label' }, h('span', null, t('case_evidence_label')), h('span', { className: 'wbd-optional' }, ` · ${t('case_evidence_hint')}`)),
                    h('div', { className: 'wbd-link-picker' },
                      evidence.slice(0, 40).map((item) => h('label', { className: 'wbd-link-option', key: item.id },
                        h('input', { type: 'checkbox', checked: form.evidenceIds.includes(item.id), onChange: () => toggleLink('evidenceIds', item.id) }),
                        h('span', null, `${item.id} · ${item.title || '截图'}`),
                      )),
                    ),
                  ) : null,
                ),
            error ? h('div', { className: 'wbd-form-error', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, error)) : null,
          ),
          h('div', { className: 'wbd-form-foot' },
            h('button', { type: 'submit', className: 'wbd-btn is-primary is-lg', disabled: busy },
              h(Icon, { name: busy ? 'clock' : 'shield', size: 15 }),
              busy ? t('case_form_submitting') : editingId ? t('case_form_submit_edit') : t('case_form_submit_create'),
            ),
            editingId ? h('button', { type: 'button', className: 'wbd-btn is-lg', disabled: busy, onClick: resetForm }, t('case_form_cancel')) : null,
            h('span', { className: 'wbd-form-foot-hint' }, h(Icon, { name: 'lock', size: 12 }), t('cases_desc')),
          ),
        ),
        h('aside', { className: 'wbd-side-stack' },
          h('section', { className: 'wbd-side-jobs' },
            h('div', { className: 'wbd-side-head' },
              h('h3', null, t('cases_title')),
              h('span', { className: 'wbd-count-pill' }, String(cases.length)),
            ),
            cases.length
              ? h('div', { className: 'wbd-case-list' }, cases.map(renderCase))
              : h(EmptyState, { compact: true, icon: 'shield', title: t('case_empty_title'), body: t('case_empty_body') }),
          ),
        ),
        ),
        exportPreview
          ? h('div', {
              className: 'wbd-modal-backdrop',
              onMouseDown: (event) => { if (event.target === event.currentTarget) setExportPreview(null); },
            },
            h('div', { className: 'wbd-modal wbd-export-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('case_export_title') },
              h('div', { className: 'wbd-modal-head' },
                h('div', { className: 'wbd-modal-titles' },
                  h('span', { className: 'wbd-eyebrow' }, t('tab_cases')),
                  h('h3', null, t('case_export_title')),
                ),
                h('button', { type: 'button', className: 'wbd-iconbtn', onClick: () => setExportPreview(null), 'aria-label': t('archive_close') },
                  h(Icon, { name: 'close', size: 18 })),
              ),
              h('p', { className: 'wbd-export-hint' }, `${exportPreview.title} · ${exportPreview.filename}`),
              h('p', { className: 'wbd-export-hint' }, t('case_export_hint')),
              h('textarea', {
                className: 'wbd-textarea wbd-export-text', readOnly: true, rows: 14, value: exportPreview.markdown,
                'aria-label': t('case_export_title'), onFocus: (event) => { try { event.target.select(); } catch { /* selection optional */ } },
              }),
              h('div', { className: 'wbd-export-actions' },
                h('button', { type: 'button', className: 'wbd-btn is-primary is-lg', onClick: downloadExport },
                  h(Icon, { name: 'download', size: 15 }), t('case_export_download')),
                h('button', { type: 'button', className: 'wbd-btn is-lg', onClick: copyExport },
                  h(Icon, { name: 'copy', size: 15 }), t('case_export_copy')),
                h('button', { type: 'button', className: 'wbd-btn is-lg is-quiet', onClick: () => setExportPreview(null) }, t('archive_close')),
              ),
            ),
          )
          : null,
        imagePreview
          ? h('div', {
              className: 'wbd-modal-backdrop',
              onMouseDown: (event) => { if (event.target === event.currentTarget) setImagePreview(null); },
            },
            h('div', { className: 'wbd-modal wbd-image-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('archive_preview_title') },
              h('div', { className: 'wbd-modal-head' },
                h('div', { className: 'wbd-modal-titles' },
                  h('span', { className: 'wbd-eyebrow' }, t('tab_cases')),
                  h('h3', null, imagePreview.title || imagePreview.id),
                ),
                h('button', { type: 'button', className: 'wbd-iconbtn', onClick: () => setImagePreview(null), 'aria-label': t('archive_close') },
                  h(Icon, { name: 'close', size: 18 })),
              ),
              h('div', { className: 'wbd-export-image-wrap' },
                h('img', { className: 'wbd-export-image', src: imagePreview.archiveUrl, alt: imagePreview.title || imagePreview.id }),
              ),
              imagePreview.excerpt ? h('p', { className: 'wbd-export-hint' }, imagePreview.excerpt) : null,
            ),
          )
          : null,
      );
    }

    /* -------------------------------------------------------- automations tab */

    function AutomationsTab(props) {
      const { state, t } = props;
      const accounts = state.accounts || [];
      const automations = state.automations || [];
      const readyAccounts = accounts.filter((account) => account.status === 'ready');
      const [editingId, setEditingId] = useState('');
      const [form, setForm] = useState(() => emptyAutomationForm());
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState('');
      const [notice, setNotice] = useState('');
      const [rowBusy, setRowBusy] = useState('');
      const [rowError, setRowError] = useState({ id: '', message: '' });
      const [deleteId, setDeleteId] = useState('');
      const modes = ['publish', 'like', 'comment'];

      const setField = (key, value) => {
        setForm((prev) => ({ ...prev, [key]: value, confirmed: key === 'confirmed' ? Boolean(value) : false }));
        setError('');
        setNotice('');
      };
      const fieldHandler = (key) => (event) => setField(key, event.target.value);
      const resetForm = () => {
        setEditingId('');
        setForm(emptyAutomationForm());
        setError('');
        setNotice('');
      };

      const startEdit = (automation) => {
        if (busy) return;
        setEditingId(automation.id);
        setForm(automationFormFrom(automation));
        setError('');
        setNotice(t('auto_edit_loaded'));
        setRowError({ id: '', message: '' });
        setDeleteId('');
      };

      const submit = async (event) => {
        if (event && event.preventDefault) event.preventDefault();
        if (busy) return;
        const snapshot = { ...form };
        const account = accounts.find((item) => item.id === snapshot.accountId);
        if (!account) { setError(t('auto_err_need_account')); return; }
        if (account.status !== 'ready') { setError(t('auto_account_not_ready')); return; }
        const topic = validateTopic(snapshot.topicUrl, snapshot.topicName, t);
        if (topic.error) { setError(topic.error); return; }
        const time = String(snapshot.time || '').trim();
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) { setError(t('auto_err_need_time')); return; }
        const timeZone = String(snapshot.timeZone || '').trim();
        if (!isValidTimeZone(timeZone)) { setError(t('auto_err_bad_timezone')); return; }
        const startDate = String(snapshot.startDate || '').trim();
        const endDate = String(snapshot.endDate || '').trim();
        if (!startDate || !endDate) { setError(t('auto_err_need_period')); return; }
        if (!isCalendarDate(startDate) || !isCalendarDate(endDate)) { setError(t('auto_err_bad_date')); return; }
        if (startDate > endDate) { setError(t('auto_err_date_order')); return; }
        if (endDate < dateInTimeZone(timeZone, 0)) { setError(t('auto_err_period_past')); return; }
        const payload = {
          action: editingId ? 'update' : 'create',
          ...(editingId ? { id: editingId } : {}),
          title: snapshot.title.trim(),
          accountId: account.id,
          type: snapshot.mode,
          topicUrl: topic.topicUrl,
          topicName: topic.topicName,
          time,
          timeZone,
          startDate,
          endDate,
          confirmed: true,
        };
        if (snapshot.mode === 'publish') {
          const content = snapshot.postText.trim();
          if (!content) { setError(t('err_need_content')); return; }
          const variants = parseVariantLines(snapshot.postVariants);
          if (variants.length > 4) { setError(t('auto_err_too_many_variants')); return; }
          if (variants.some((item) => item.length > 2000)) { setError(t('auto_err_variant_too_long')); return; }
          if (!snapshot.confirmed) { setError(t('err_need_confirm')); return; }
          payload.content = content;
          payload.variants = variants;
        } else if (snapshot.mode === 'like') {
          const target = validateTarget(snapshot.likeUrl, t);
          if (target.error) { setError(target.error); return; }
          if (!snapshot.confirmed) { setError(t('err_need_confirm')); return; }
          payload.targetUrl = target.targetUrl;
          payload.expectedSnippet = snapshot.likeSnippet.trim();
        } else {
          const target = validateTarget(snapshot.commentUrl, t);
          if (target.error) { setError(target.error); return; }
          const content = snapshot.commentText.trim();
          if (!content) { setError(t('err_need_comment')); return; }
          const variants = parseVariantLines(snapshot.commentVariants);
          if (variants.length > 4) { setError(t('auto_err_too_many_variants')); return; }
          if (variants.some((item) => item.length > 500)) { setError(t('auto_err_variant_too_long')); return; }
          if (!snapshot.confirmed) { setError(t('err_need_confirm')); return; }
          payload.targetUrl = target.targetUrl;
          payload.expectedSnippet = snapshot.commentSnippet.trim();
          payload.content = content;
          payload.variants = variants;
        }
        setBusy(true);
        setError('');
        try {
          const data = await automationRequest(payload);
          if (data.state) props.applyState(data.state);
          props.notify(editingId ? t('auto_updated_toast') : t('auto_created_toast'), 'success');
          resetForm();
        } catch (err) {
          setError((err && err.message) || '保存定时任务失败');
        } finally {
          setBusy(false);
        }
      };

      const toggleAutomation = async (automation) => {
        if (rowBusy) return;
        const activeNow = automation.runtime && automation.runtime.status === 'active';
        const active = !activeNow;
        setRowBusy(automation.id);
        setRowError({ id: '', message: '' });
        try {
          const data = await automationRequest({ action: 'toggle', id: automation.id, active });
          if (data.state) props.applyState(data.state);
          props.notify(active ? t('auto_toggled_on_toast') : t('auto_toggled_off_toast'), 'success');
        } catch (err) {
          setRowError({ id: automation.id, message: (err && err.message) || '操作定时任务失败' });
        } finally {
          setRowBusy('');
        }
      };

      const removeAutomation = async (automation) => {
        if (rowBusy) return;
        setRowBusy(automation.id);
        setRowError({ id: '', message: '' });
        try {
          const data = await automationRequest({ action: 'delete', id: automation.id });
          if (data.state) props.applyState(data.state);
          props.notify(t('auto_deleted_toast'), 'success');
          setDeleteId('');
          if (editingId === automation.id) resetForm();
        } catch (err) {
          setRowError({ id: automation.id, message: (err && err.message) || '删除定时任务失败' });
        } finally {
          setRowBusy('');
        }
      };

      const runtimeMeta = (automation) => {
        const status = automation.runtime ? automation.runtime.status : (automation.active ? 'active' : 'paused');
        const phase = automation.runtime ? automation.runtime.periodState : '';
        if (status === 'unavailable') return { labelKey: 'auto_badge_unavailable', data: 'unavailable' };
        if (status === 'missing') return { labelKey: 'auto_badge_missing', data: 'missing' };
        if (status === 'ended' || phase === 'ended') return { labelKey: 'auto_badge_ended', data: 'ended' };
        if (status === 'paused') return { labelKey: 'auto_badge_paused', data: 'paused' };
        if (phase === 'upcoming') return { labelKey: 'auto_badge_upcoming', data: 'upcoming' };
        if (status === 'active') return { labelKey: 'auto_badge_active', data: 'active' };
        const map = {
          active: { labelKey: 'auto_badge_active', data: 'active' },
          paused: { labelKey: 'auto_badge_paused', data: 'paused' },
          missing: { labelKey: 'auto_badge_missing', data: 'missing' },
          unavailable: { labelKey: 'auto_badge_unavailable', data: 'unavailable' },
        };
        return map[status] || map.missing;
      };

      const confirmAutomation = h('label', { className: 'wbd-confirm' },
        h('input', { type: 'checkbox', checked: form.confirmed, disabled: busy, onChange: (event) => setField('confirmed', event.target.checked) }),
        h('span', { className: 'wbd-confirm-box', 'aria-hidden': true }, h(Icon, { name: 'check', size: 12 })),
        h('span', { className: 'wbd-confirm-text' }, t('auto_confirm')),
      );

      const renderAutomation = (automation) => {
        const runtime = runtimeMeta(automation);
        const busyRow = rowBusy === automation.id;
        const activeNow = automation.runtime && automation.runtime.status === 'active';
        const unavailable = runtime.data === 'missing' || runtime.data === 'unavailable';
        const ended = runtime.data === 'ended';
        const preview = automation.type === 'publish'
          ? automation.content
          : automation.type === 'comment'
            ? `“${automation.content}”`
            : automation.targetUrl;
        return h('article', { className: 'wbd-auto-card', key: automation.id, 'data-runtime': runtime.data },
          h('div', { className: 'wbd-auto-head' },
            h(TypeChip, { type: automation.type, t }),
            h('span', { className: 'wbd-auto-badge', 'data-runtime': runtime.data }, t(runtime.labelKey)),
          ),
          h('h4', { className: 'wbd-auto-title' }, automation.title),
          h('div', { className: 'wbd-auto-meta' },
            h('span', null, h(Icon, { name: 'user', size: 12 }), automation.accountNickname),
            h('span', null, h(Icon, { name: 'clock', size: 12 }), `${t('auto_daily_at')} ${automation.time} · ${automation.timeZone}`),
            h('span', null, h(Icon, { name: 'calendar', size: 12 }), `${t('auto_period_label')}：${automation.startDate || '—'} 至 ${automation.endDate || '—'}`),
          ),
          h('div', { className: 'wbd-auto-topic' }, h(Icon, { name: 'hash', size: 12 }), h('span', null, automation.topicName || automation.topicUrl)),
          h('p', { className: 'wbd-auto-preview' }, preview),
          h('div', { className: 'wbd-auto-runtime' },
            h('span', null, `${t('auto_next_run')}：${(runtime.data === 'active' || runtime.data === 'upcoming') && automation.runtime && automation.runtime.scheduledAt ? fmtTime(automation.runtime.scheduledAt) : t('auto_no_next')}`),
            h('span', null, `${t('auto_last_delivery')}：${automation.runtime && automation.runtime.lastDeliveryAt ? fmtTime(automation.runtime.lastDeliveryAt) : t('auto_never_delivered')}`),
          ),
          runtime.data === 'missing' ? h('div', { className: 'wbd-job-hint' }, h(Icon, { name: 'alert', size: 13 }), h('span', null, t('auto_runtime_missing_hint'))) : null,
          ended ? h('div', { className: 'wbd-job-hint' }, h(Icon, { name: 'alert', size: 13 }), h('span', null, t('auto_ended_hint'))) : null,
          rowError.id === automation.id ? h('div', { className: 'wbd-form-error', role: 'alert' }, h(Icon, { name: 'alert', size: 13 }), h('span', null, rowError.message)) : null,
          h('div', { className: 'wbd-auto-actions' },
            h('button', {
              type: 'button', className: `wbd-btn is-sm ${activeNow || unavailable || ended ? 'is-quiet' : 'is-primary'}`,
              disabled: Boolean(rowBusy) || unavailable || ended, title: unavailable ? t('auto_runtime_missing_hint') : ended ? t('auto_ended_hint') : undefined,
              onClick: () => toggleAutomation(automation),
            },
              h(Icon, { name: unavailable || ended ? 'alert' : activeNow ? 'clock' : 'check', size: 13 }),
              unavailable ? t('auto_btn_unavailable') : ended ? t('auto_btn_ended') : activeNow ? t('auto_btn_pause') : t('auto_btn_resume')),
            h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', disabled: Boolean(rowBusy) || busy, onClick: () => startEdit(automation) }, t('auto_btn_edit')),
            deleteId === automation.id
              ? h(React.Fragment, null,
                  h('button', { type: 'button', className: 'wbd-btn is-sm is-danger', disabled: busyRow, onClick: () => removeAutomation(automation) }, t('auto_btn_delete_confirm')),
                  h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', disabled: busyRow, onClick: () => setDeleteId('') }, t('auto_btn_delete_cancel')),
                )
              : h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', disabled: Boolean(rowBusy), onClick: () => { setDeleteId(automation.id); setRowError({ id: '', message: '' }); } }, t('auto_btn_delete')),
          ),
        );
      };

      return h('div', { className: 'wbd-two' },
        h('form', { className: 'wbd-card wbd-form-card', onSubmit: submit, noValidate: true },
          h('div', { className: 'wbd-form-head' },
            h('span', { className: 'wbd-eyebrow' }, t('automations_eyebrow')),
            h('h2', null, editingId ? t('auto_form_edit_title') : t('auto_form_new_title')),
            h('p', null, t('automations_desc')),
          ),
          h('div', { className: 'wbd-form-body' },
            !state.schedulerAvailable
              ? h('div', { className: 'wbd-form-error', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, `${t('auto_scheduler_missing')}${state.schedulerError ? `（${state.schedulerError}）` : ''}`))
              : null,
            notice ? h('div', { className: 'wbd-form-notice' }, h(Icon, { name: 'info', size: 14 }), h('span', null, notice)) : null,
            h(Field, { label: t('auto_name_label'), optional: t('field_optional') },
              h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', maxLength: 80, value: form.title, onChange: fieldHandler('title'), placeholder: t('auto_name_ph') }),
            ),
            h(Field, { label: t('auto_account_label'), hint: t('auto_account_ready_only') },
              h('select', { className: 'wbd-select', value: form.accountId, disabled: busy, onChange: fieldHandler('accountId') },
                h('option', { value: '' }, t('auto_account_ph')),
                accounts.map((account) => h('option', { key: account.id, value: account.id, disabled: account.status !== 'ready' },
                  `${account.nickname}${account.name ? ` · ${account.name}` : ''}${t(`account_status_${account.status}`)}`,
                )),
              ),
            ),
            readyAccounts.length === 0
              ? h('div', { className: 'wbd-warning-box' },
                  h(Icon, { name: 'alert', size: 14 }),
                  h('span', null, t('auto_account_none')),
                  h('button', { type: 'button', className: 'wbd-btn is-sm', onClick: () => props.go('settings') }, t('auto_go_accounts')),
                )
              : null,
            editingId && form.accountId && !readyAccounts.some((account) => account.id === form.accountId)
              ? h('div', { className: 'wbd-form-notice is-warn' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, t('auto_edit_not_ready_account')))
              : null,
            h('div', { className: 'wbd-field' },
              h('span', { className: 'wbd-label' }, t('auto_type_label')),
              h('div', { className: 'wbd-segment is-mode', role: 'group', 'aria-label': t('auto_type_label') },
                modes.map((modeId) => {
                  const meta = TYPE_META[modeId];
                  return h('button', {
                    key: modeId, type: 'button', className: 'wbd-segment-btn', 'data-active': form.mode === modeId, 'aria-pressed': form.mode === modeId,
                    disabled: busy, onClick: () => setField('mode', modeId),
                  }, h(Icon, { name: meta.icon, size: 14 }), t(meta.labelKey));
                }),
              ),
            ),
            h(Field, { label: t('topic_url_label'), optional: t('field_one_of') },
              h('input', { className: 'wbd-input', type: 'text', inputMode: 'url', autoComplete: 'off', spellCheck: false, value: form.topicUrl, onChange: fieldHandler('topicUrl'), placeholder: t('topic_url_ph') }),
            ),
            h(Field, { label: t('topic_name_label'), optional: t('field_one_of'), hint: t('topic_hint') },
              h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', value: form.topicName, onChange: fieldHandler('topicName'), placeholder: t('topic_name_ph') }),
            ),
            h('div', { className: 'wbd-form-grid' },
              h(Field, { label: t('auto_start_date_label') },
                h('input', { className: 'wbd-input', type: 'date', value: form.startDate, disabled: busy, onChange: fieldHandler('startDate') }),
              ),
              h(Field, { label: t('auto_end_date_label'), hint: t('auto_period_hint') },
                h('input', { className: 'wbd-input', type: 'date', value: form.endDate, min: form.startDate || undefined, disabled: busy, onChange: fieldHandler('endDate') }),
              ),
            ),
            h('div', { className: 'wbd-form-grid' },
              h(Field, { label: t('auto_time_label') },
                h('input', { className: 'wbd-input', type: 'time', value: form.time, onChange: fieldHandler('time') }),
              ),
              h(Field, { label: t('auto_timezone_label'), hint: t('auto_timezone_hint') },
                h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', spellCheck: false, value: form.timeZone, onChange: fieldHandler('timeZone'), placeholder: 'Asia/Shanghai' }),
              ),
            ),
            form.mode === 'publish'
              ? h(React.Fragment, null,
                  h(Field, { label: t('interact_post_label') },
                  h('textarea', { className: 'wbd-textarea', rows: 5, maxLength: 2000, value: form.postText, onChange: fieldHandler('postText'), placeholder: t('interact_post_ph') }),
                  h('div', { className: 'wbd-textmeta' },
                    h('span', null, t('interact_posted_hint')),
                    h('span', { className: 'wbd-charcount' }, `${form.postText.length} / 2000 ${t('interact_char_count')}`),
                  ),
                ),
                  h(Field, { label: t('auto_variants_label'), optional: t('field_optional'), hint: t('auto_variants_hint') },
                    h('textarea', { className: 'wbd-textarea', rows: 3, value: form.postVariants, onChange: fieldHandler('postVariants'), placeholder: t('auto_variants_ph') }),
                  ),
                )
              : null,
            form.mode === 'like'
              ? h(React.Fragment, null,
                  h(Field, { label: t('interact_target_label') },
                    h('input', { className: 'wbd-input', type: 'text', inputMode: 'url', autoComplete: 'off', spellCheck: false, value: form.likeUrl, onChange: fieldHandler('likeUrl'), placeholder: t('interact_target_ph') }),
                  ),
                  h(Field, { label: t('interact_snippet_label'), optional: t('field_optional') },
                    h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', maxLength: 200, value: form.likeSnippet, onChange: fieldHandler('likeSnippet'), placeholder: t('interact_snippet_ph') }),
                  ),
                )
              : null,
            form.mode === 'comment'
              ? h(React.Fragment, null,
                  h(Field, { label: t('interact_target_label') },
                    h('input', { className: 'wbd-input', type: 'text', inputMode: 'url', autoComplete: 'off', spellCheck: false, value: form.commentUrl, onChange: fieldHandler('commentUrl'), placeholder: t('interact_target_ph') }),
                  ),
                  h(Field, { label: t('interact_snippet_label'), optional: t('field_optional') },
                    h('input', { className: 'wbd-input', type: 'text', autoComplete: 'off', maxLength: 200, value: form.commentSnippet, onChange: fieldHandler('commentSnippet'), placeholder: t('interact_snippet_ph') }),
                  ),
                  h(Field, { label: t('interact_comment_label') },
                    h('textarea', { className: 'wbd-textarea', rows: 4, maxLength: 500, value: form.commentText, onChange: fieldHandler('commentText'), placeholder: t('interact_comment_ph') }),
                    h('div', { className: 'wbd-textmeta' },
                      h('span', null, t('interact_posted_hint')),
                      h('span', { className: 'wbd-charcount' }, `${form.commentText.length} / 500 ${t('interact_char_count')}`),
                    ),
                  ),
                  h(Field, { label: t('auto_variants_label'), optional: t('field_optional'), hint: t('auto_variants_hint') },
                    h('textarea', { className: 'wbd-textarea', rows: 3, value: form.commentVariants, onChange: fieldHandler('commentVariants'), placeholder: t('auto_variants_ph') }),
                  ),
                )
              : null,
            confirmAutomation,
            error ? h('div', { className: 'wbd-form-error', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, error)) : null,
          ),
          h('div', { className: 'wbd-form-foot' },
            h('button', { type: 'submit', className: 'wbd-btn is-public is-lg', disabled: busy || !state.schedulerAvailable },
              h(Icon, { name: busy ? 'clock' : 'calendar', size: 15 }),
              busy ? t('auto_submitting') : editingId ? t('auto_submit_edit') : t('auto_submit_create'),
            ),
            editingId ? h('button', { type: 'button', className: 'wbd-btn is-lg', disabled: busy, onClick: resetForm }, t('auto_cancel_edit')) : null,
            h('span', { className: 'wbd-form-foot-hint' }, h(Icon, { name: 'info', size: 12 }), t('auto_form_note')),
          ),
        ),
        h('aside', { className: 'wbd-side-stack' },
          h('section', { className: 'wbd-side-jobs' },
            h('div', { className: 'wbd-side-head' },
              h('h3', null, t('auto_list_title')),
              h('span', { className: 'wbd-count-pill' }, String(automations.length)),
            ),
            automations.length
              ? h('div', { className: 'wbd-auto-list' }, automations.map(renderAutomation))
              : h(EmptyState, { compact: true, icon: 'calendar', title: t('auto_empty_title'), body: t('auto_empty_body') }),
          ),
        ),
      );
    }

    /* ---------------------------------------------------------- archive tab */

    function ContentCard(props) {
      const { item, kind, t } = props;
      const author = item.author || t('archive_unknown_author');
      const metaLine = [item.publishedAt, item.stats].filter(Boolean).join(' · ');
      return h('article', { className: 'wbd-record' },
        h('div', { className: 'wbd-record-head' },
          h('div', { className: 'wbd-record-author' },
            h('span', { className: 'wbd-avatar', 'aria-hidden': true }, initialOf(author)),
            h('div', { className: 'wbd-record-who' },
              h('strong', null, author),
              h('span', { className: 'wbd-record-sub' }, metaLine || fmtTime(item.createdAt)),
            ),
          ),
          h('div', { className: 'wbd-record-tags' },
            kind === 'profile_post' ? h('span', { className: 'wbd-purpose', 'data-purpose': 'hit' }, t('record_kind_profile_post')) : null,
            h(TypeChip, { type: item.jobType || 'browse', t }),
            h('span', { className: 'wbd-record-job' }, item.jobId),
            kind === 'profile_post' && item.sourceCommentId
              ? h('span', { className: 'wbd-record-job' }, `${t('record_source_comment')} ${item.sourceCommentId}`)
              : null,
          ),
        ),
        h('p', { className: 'wbd-record-text' }, item.text),
        (item.matchedKeywords && item.matchedKeywords.length) || (item.matchedSentiments && item.matchedSentiments.length)
          ? h('div', { className: 'wbd-kw-row' },
              h('span', { className: 'wbd-kw-label' }, t('archive_matched')),
              (item.matchedKeywords || []).map((keyword) => h('span', { className: 'wbd-kw is-hit', key: `kw:${keyword}` }, `#${keyword}`)),
              (item.matchedSentiments || []).map((sentiment) => h('span', { className: 'wbd-kw is-sentiment', key: `st:${sentiment}` }, sentiment)),
            )
          : null,
        item.matchReason
          ? h('p', { className: 'wbd-record-reason' }, h(Icon, { name: 'heart', size: 12 }), h('span', null, item.matchReason))
          : null,
        h('div', { className: 'wbd-record-foot' },
          h('span', { className: 'wbd-record-topic' }, h(Icon, { name: 'hash', size: 12 }), item.topicName || item.topicUrl || t('archive_topic')),
          h('span', { className: 'wbd-record-spacer' }),
          item.authorProfileUrl
            ? h('a', { className: 'wbd-textlink', href: item.authorProfileUrl, target: '_blank', rel: 'noopener noreferrer' }, t('record_author_profile'), h(Icon, { name: 'external', size: 12 }))
            : null,
          kind === 'comment' && item.parentPostUrl
            ? h('a', { className: 'wbd-textlink', href: item.parentPostUrl, target: '_blank', rel: 'noopener noreferrer' }, t('archive_parent'), h(Icon, { name: 'external', size: 12 }))
            : null,
          item.url
            ? h('a', { className: 'wbd-textlink', href: item.url, target: '_blank', rel: 'noopener noreferrer' }, t('archive_open_link'), h(Icon, { name: 'external', size: 12 }))
            : null,
          h('span', { className: 'wbd-record-time' }, fmtTime(item.createdAt)),
        ),
      );
    }

    function MetaRow(props) {
      return h('div', { className: 'wbd-meta-row' },
        h('span', { className: 'wbd-meta-label' }, props.label),
        h('div', { className: 'wbd-meta-value' }, props.children),
      );
    }

    function ArchiveTab(props) {
      const { state, t, notify } = props;
      const [sub, setSub] = useState('evidence');
      const [filter, setFilter] = useState('all');
      const [caseFilter, setCaseFilter] = useState('all');
      const [preview, setPreview] = useState(null);
      const modalRef = useRef(null);
      const closeBtnRef = useRef(null);

      useEffect(() => {
        if (!preview) return undefined;
        const previous = document.activeElement;
        try {
          if (closeBtnRef.current && typeof closeBtnRef.current.focus === 'function') closeBtnRef.current.focus();
        } catch { /* focus is optional */ }
        const onKey = (event) => {
          if (event.key === 'Escape') {
            setPreview(null);
            return;
          }
          if (event.key !== 'Tab') return;
          const modal = modalRef.current;
          if (!modal) return;
          const nodes = Array.from(modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
            .filter((node) => !node.disabled && node.offsetParent !== null);
          if (!nodes.length) {
            event.preventDefault();
            return;
          }
          const first = nodes[0];
          const last = nodes[nodes.length - 1];
          const active = document.activeElement;
          if (event.shiftKey && (active === first || !modal.contains(active))) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && (active === last || !modal.contains(active))) {
            event.preventDefault();
            first.focus();
          }
        };
        window.addEventListener('keydown', onKey);
        return () => {
          window.removeEventListener('keydown', onKey);
          try {
            if (previous && typeof previous.focus === 'function') previous.focus();
          } catch { /* focus is optional */ }
        };
      }, [preview]);

      const jobs = state.jobs || [];
      const cases = state.cases || [];
      const selectedCase = cases.find((item) => item.id === caseFilter) || null;
      const matchesCase = (item, key) => {
        if (caseFilter === 'all') return true;
        if (caseFilter === 'none') return !cases.some((caseItem) => (caseItem[key] || []).includes(item.id));
        return Boolean(selectedCase && (selectedCase[key] || []).includes(item.id));
      };
      const evidence = (state.evidence || [])
        .filter((item) => filter === 'all' || item.jobId === filter)
        .filter((item) => matchesCase(item, 'evidenceIds'));
      const posts = (state.posts || [])
        .filter((item) => filter === 'all' || item.jobId === filter)
        .filter((item) => matchesCase(item, 'recordIds'));
      const comments = (state.comments || [])
        .filter((item) => filter === 'all' || item.jobId === filter)
        .filter((item) => matchesCase(item, 'recordIds'));
      const subtabs = [
        { id: 'evidence', label: t('archive_sub_evidence'), count: evidence.length, icon: 'image' },
        { id: 'posts', label: t('archive_sub_posts'), count: posts.length, icon: 'eye' },
        { id: 'comments', label: t('archive_sub_comments'), count: comments.length, icon: 'comment' },
      ];
      const filterJob = jobs.find((job) => job.id === filter);
      const filtersActive = filter !== 'all' || caseFilter !== 'all';

      const copyStoredPath = async () => {
        if (!preview) return;
        const ok = await copyText(preview.storedPath);
        notify(ok ? t('toast_path_copied') : t('toast_copy_failed'), ok ? 'success' : 'error');
      };

      let body = null;
      if (sub === 'evidence') {
        if (!evidence.length) {
          body = h(EmptyState, {
            icon: 'archive',
            title: filtersActive ? t('archive_empty_filtered') : t('archive_empty_evidence_title'),
            body: filtersActive ? '' : t('archive_empty_evidence_body'),
          });
        } else {
          body = h('div', { className: 'wbd-ev-grid' },
            evidence.map((item) => h('button', {
              key: item.id, type: 'button', className: 'wbd-ev-card', title: t(item.kind === 'phone-screen' ? 'archive_open_phone_hint' : 'archive_open_hint'),
              onClick: () => setPreview(item),
            },
              item.kind === 'phone-screen'
                ? h('span', { className: 'wbd-ev-thumb is-note' },
                    h(Icon, { name: 'note', size: 27 }),
                    h('span', { className: 'wbd-ev-note' }, t('archive_phone_meta')),
                  )
                : h('span', { className: 'wbd-ev-thumb' },
                    h('img', { src: item.archiveUrl, alt: item.title || t('archive_sub_evidence'), loading: 'lazy' }),
                    h('span', { className: 'wbd-ev-zoom' }, h(Icon, { name: 'scan', size: 13 }), t('archive_open_hint')),
                  ),
              h('span', { className: 'wbd-ev-body' },
                h('span', { className: 'wbd-ev-top' },
                  h('span', { className: 'wbd-ev-badges' },
                    h(TypeChip, { type: item.jobType || 'browse', t }),
                    h('span', { className: 'wbd-purpose', 'data-purpose': item.purpose || 'context' }, t(`purpose_${item.purpose || 'context'}`)),
                  ),
                  h('span', { className: 'wbd-ev-id' }, item.id),
                ),
                h('strong', { className: 'wbd-ev-title' }, item.title || t('archive_sub_evidence')),
                item.excerpt ? h('span', { className: 'wbd-ev-excerpt' }, item.excerpt) : null,
                h('span', { className: 'wbd-ev-meta' },
                  h('span', null, item.topicName || t('archive_topic')),
                  h('span', null, fmtTime(item.createdAt)),
                  h('span', { className: 'wbd-mono' }, item.kind === 'phone-screen' ? t('archive_phone_meta') : fmtBytes(item.bytes)),
                ),
              ),
            )),
          );
        }
      } else if (sub === 'posts') {
        body = posts.length
          ? h('div', { className: 'wbd-record-list' }, posts.map((item) => h(ContentCard, { key: item.id, item, kind: item.kind || 'post', t })))
          : h(EmptyState, {
              icon: 'eye',
              title: filtersActive ? t('archive_empty_filtered') : t('archive_empty_posts_title'),
              body: filtersActive ? '' : t('archive_empty_posts_body'),
            });
      } else {
        body = comments.length
          ? h('div', { className: 'wbd-record-list' }, comments.map((item) => h(ContentCard, { key: item.id, item, kind: 'comment', t })))
          : h(EmptyState, {
              icon: 'comment',
              title: filtersActive ? t('archive_empty_filtered') : t('archive_empty_comments_title'),
              body: filtersActive ? '' : t('archive_empty_comments_body'),
            });
      }

      return h('div', { className: 'wbd-archive' },
        h('div', { className: 'wbd-archive-head' },
          h('div', null,
            h('span', { className: 'wbd-eyebrow' }, t('archive_eyebrow')),
            h('h2', null, t('archive_title')),
            h('p', null, t('archive_desc')),
          ),
          (jobs.length || cases.length)
            ? h('div', { className: 'wbd-filter-row' },
                jobs.length
                  ? h('label', { className: 'wbd-filter' },
                      h('span', { className: 'wbd-filter-label' }, t('archive_filter_label')),
                      h('select', { className: 'wbd-select', value: filter, onChange: (event) => setFilter(event.target.value) },
                        h('option', { value: 'all' }, t('archive_filter_all')),
                        jobs.map((job) => {
                          const meta = TYPE_META[job.type] || TYPE_META.browse;
                          return h('option', { key: job.id, value: job.id }, `${t(meta.labelKey)} · ${job.topicName || job.topicUrl || ''} · ${job.id}`);
                        }),
                      ),
                    )
                  : null,
                cases.length
                  ? h('label', { className: 'wbd-filter' },
                      h('span', { className: 'wbd-filter-label' }, t('archive_case_filter_label')),
                      h('select', { className: 'wbd-select', value: caseFilter, onChange: (event) => setCaseFilter(event.target.value) },
                        h('option', { value: 'all' }, t('archive_case_all')),
                        h('option', { value: 'none' }, t('archive_case_none')),
                        cases.map((item) => h('option', { key: item.id, value: item.id }, `${item.id} · ${item.title}`)),
                      ),
                    )
                  : null,
              )
            : null,
        ),
        h('div', { className: 'wbd-subtabs', role: 'tablist', 'aria-label': t('archive_title'),
          onKeyDown: (event) => handleTabListKey(event, subtabs.map((entry) => entry.id), sub, setSub, 'wbd-subtab-'),
        },
          subtabs.map((entry) => h('button', {
            key: entry.id, id: `wbd-subtab-${entry.id}`, type: 'button', role: 'tab', className: 'wbd-subtab', 'data-active': sub === entry.id,
            'aria-selected': sub === entry.id, onClick: () => setSub(entry.id),
          }, h(Icon, { name: entry.icon, size: 14 }), h('span', null, entry.label), h('span', { className: 'wbd-subtab-count' }, String(entry.count)))),
        ),
        filterJob ? h('div', { className: 'wbd-filter-note' },
          h(StatusPill, { status: filterJob.status, t }),
          h('span', null, `${t(metaKeyFor(filterJob.type))} · ${filterJob.topicName || filterJob.topicUrl || ''}`),
        ) : null,
        body,
        preview
          ? h('div', {
              className: 'wbd-modal-backdrop',
              onMouseDown: (event) => { if (event.target === event.currentTarget) setPreview(null); },
            },
            h('div', { className: 'wbd-modal', ref: modalRef, role: 'dialog', 'aria-modal': 'true', 'aria-label': t(preview.kind === 'phone-screen' ? 'archive_phone_meta' : 'archive_preview_title') },
              h('div', { className: 'wbd-modal-head' },
                h('div', { className: 'wbd-modal-titles' },
                  h('span', { className: 'wbd-eyebrow' }, t(preview.kind === 'phone-screen' ? 'archive_phone_meta' : 'archive_preview_title')),
                  h('h3', null, preview.title || t('archive_sub_evidence')),
                ),
                h('button', { type: 'button', className: 'wbd-iconbtn', ref: closeBtnRef, onClick: () => setPreview(null), 'aria-label': t('archive_close') }, h(Icon, { name: 'close', size: 18 })),
              ),
              preview.kind === 'phone-screen'
                ? h('div', { className: 'wbd-modal-note' },
                    h(Icon, { name: 'note', size: 24 }),
                    h('p', null, t('archive_phone_storage_note')),
                    preview.phoneScreen || preview.excerpt ? h('p', { className: 'wbd-modal-note-excerpt' }, preview.phoneScreen || preview.excerpt) : null,
                  )
                : h('div', { className: 'wbd-modal-imagewrap' },
                    h('img', { src: preview.archiveUrl, alt: preview.title || t('archive_sub_evidence') }),
                  ),
              h('div', { className: 'wbd-modal-meta' },
                h(MetaRow, { label: t('archive_source_job') },
                  h(TypeChip, { type: preview.jobType || 'browse', t }),
                  h('span', { className: 'wbd-mono' }, preview.jobId),
                ),
                h(MetaRow, { label: t('archive_purpose') },
                  h('span', { className: 'wbd-purpose', 'data-purpose': preview.purpose || 'context' }, t(`purpose_${preview.purpose || 'context'}`)),
                  preview.contentId ? h('span', { className: 'wbd-mono' }, `↳ ${preview.contentId}`) : null,
                ),
                h(MetaRow, { label: t('archive_topic') }, h('span', null, preview.topicName || t('archive_topic'))),
                h(MetaRow, { label: t('archive_captured') }, h('span', null, preview.kind === 'phone-screen' ? `${fmtTime(preview.createdAt, true)} · ${t('archive_phone_meta')}` : `${fmtTime(preview.createdAt, true)} · ${fmtBytes(preview.bytes)}`)),
                preview.url ? h(MetaRow, { label: t('archive_url_label') }, h('a', { className: 'wbd-textlink', href: preview.url, target: '_blank', rel: 'noopener noreferrer' }, preview.url, h(Icon, { name: 'external', size: 12 }))) : null,
                h(MetaRow, { label: t('archive_excerpt_label') }, h('span', null, preview.excerpt || t('archive_no_excerpt'))),
                preview.note ? h(MetaRow, { label: t('archive_note_label') }, h('span', null, preview.note)) : null,
                h(MetaRow, { label: t('archive_path_label') },
                  preview.kind === 'phone-screen'
                    ? h('span', null, t('archive_phone_storage_note'))
                    : h('div', { className: 'wbd-path-row' },
                        h('code', { className: 'wbd-path-code' }, preview.storedPath),
                        h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', onClick: copyStoredPath }, h(Icon, { name: 'copy', size: 13 }), t('copy_path')),
                      ),
                ),
              ),
            ),
          )
          : null,
      );
    }

    function metaKeyFor(type) {
      return (TYPE_META[type] || TYPE_META.browse).labelKey;
    }

    /* ------------------------------------------------------------------ app */

    function App(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => T[key] || key;
      const [state, setState] = useState(null);
      const [loadError, setLoadError] = useState('');
      const [syncError, setSyncError] = useState('');
      const [syncedAt, setSyncedAt] = useState(null);
      const [reloadKey, setReloadKey] = useState(0);
      const [tab, setTab] = useState('today');
      const [todayView, setTodayView] = useState('dashboard');
      const [launchMode, setLaunchMode] = useState('browse');
      const [toast, setToast] = useState(null);
      const toastTimer = useRef(null);
      const rootRef = useRef(null);

      const notify = useCallback((message, tone = 'info') => {
        setToast({ message, tone });
        if (toastTimer.current) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 5200);
      }, []);

      useEffect(() => () => {
        if (toastTimer.current) clearTimeout(toastTimer.current);
      }, []);

      useEffect(() => {
        let alive = true;
        let timer = null;
        const tick = async () => {
          try {
            const data = await getState();
            if (!alive) return;
            if (data.state) setState(data.state);
            setLoadError('');
            setSyncError('');
            setSyncedAt(new Date());
          } catch (err) {
            if (!alive) return;
            const message = (err && err.message) || '读取失败';
            setSyncError(message);
            setLoadError((current) => current || message);
          } finally {
            if (alive) timer = setTimeout(tick, 2600);
          }
        };
        tick();
        return () => {
          alive = false;
          if (timer) clearTimeout(timer);
        };
      }, [reloadKey]);

      const refreshNow = useCallback(async () => {
        try {
          const data = await getState();
          if (data.state) setState(data.state);
          setSyncError('');
          setSyncedAt(new Date());
        } catch (err) {
          notify(`${t('toast_refresh_failed')}：${(err && err.message) || ''}`, 'error');
        }
      }, [notify, t]);

      const markDispatchedSafely = useCallback(async (jobId) => {
        if (!jobId) return;
        try {
          const data = await markDispatchedRequest(jobId);
          if (data && data.state) setState(data.state);
        } catch {
          // The instruction was already delivered; keep the button from
          // inviting an immediate duplicate even if the bookkeeping write failed.
          setState((prev) => {
            if (!prev) return prev;
            const at = new Date().toISOString();
            return {
              ...prev,
              jobs: (prev.jobs || []).map((item) => item.id === jobId ? {
                ...item,
                dispatchedAt: item.dispatchedAt || at,
                lastDispatchedAt: at,
                dispatchCount: (Number(item.dispatchCount) || 0) + 1,
              } : item),
            };
          });
        }
      }, []);

      const handleCreated = useCallback(async (data) => {
        if (data && data.state) setState(data.state);
        let sent = false;
        try {
          if (data && data.job && typeof props.dispatchToConversation === 'function') {
            sent = await props.dispatchToConversation(data.job.prompt);
          }
        } catch {
          sent = false;
        }
        if (sent && data && data.job) await markDispatchedSafely(data.job.id);
        notify(sent ? t('toast_dispatch_sent') : t('toast_dispatch_manual'), sent ? 'success' : 'warn');
        return sent;
      }, [markDispatchedSafely, notify, props.dispatchToConversation, t]);

      const handleDispatchJob = useCallback(async (job) => {
        let sent = false;
        try {
          if (job && typeof props.dispatchToConversation === 'function') sent = await props.dispatchToConversation(job.prompt);
        } catch {
          sent = false;
        }
        if (sent && job) await markDispatchedSafely(job.id);
        notify(sent ? t('toast_dispatch_sent') : t('toast_dispatch_manual'), sent ? 'success' : 'warn');
        return sent;
      }, [markDispatchedSafely, notify, props.dispatchToConversation, t]);

      const handleCopyJob = useCallback(async (job) => {
        const ok = await copyText(job && job.prompt ? job.prompt : '');
        notify(ok ? t('toast_copied') : t('toast_copy_failed'), ok ? 'success' : 'error');
      }, [notify, t]);

      const copyArchivePath = useCallback(async () => {
        if (!state || !state.archiveDir) return;
        const ok = await copyText(state.archiveDir);
        notify(ok ? t('toast_path_copied') : t('toast_copy_failed'), ok ? 'success' : 'error');
      }, [notify, state, t]);

      const go = useCallback((nextTab) => {
        let target = nextTab;
        if (nextTab === 'browse' || nextTab === 'penetrate' || nextTab === 'interact') {
          setLaunchMode(nextTab);
          setTodayView('launch');
          target = 'today';
        } else if (nextTab === 'launch') {
          setTodayView('launch');
          target = 'today';
        } else if (nextTab === 'overview' || nextTab === 'today') {
          setTodayView('dashboard');
          target = 'today';
        } else if (nextTab === 'automations') {
          target = 'promotion';
        } else if (nextTab === 'accounts') {
          target = 'settings';
        }
        setTab(target);
        try {
          if (rootRef.current && typeof rootRef.current.scrollTo === 'function') rootRef.current.scrollTo({ top: 0, behavior: 'smooth' });
        } catch { /* scroll is optional */ }
      }, []);

      const handleLaunchCreated = useCallback(async (data) => {
        const sent = await handleCreated(data);
        setTimeout(() => go('today'), 0);
        return sent;
      }, [handleCreated, go]);

      if (!state) {
        return h('div', { className: 'wbd-root', ref: rootRef },
          h('style', null, CSS),
          h('div', { className: 'wbd-boot' },
            h('div', { className: 'wbd-boot-mark' }, h(BrandMark)),
            h('h1', null, t('title')),
            loadError
              ? h('div', { className: 'wbd-boot-error', role: 'alert' },
                  h(Icon, { name: 'alert', size: 18 }),
                  h('strong', null, t('load_failed')),
                  h('p', null, loadError),
                  h('button', { type: 'button', className: 'wbd-btn is-primary', onClick: () => { setLoadError(''); setReloadKey((value) => value + 1); } }, t('retry')),
                )
              : h('div', { className: 'wbd-boot-loading', role: 'status' },
                  h('span', { className: 'wbd-spinner', 'aria-hidden': true }),
                  h('span', null, t('loading')),
                ),
          ),
        );
      }

      const jobs = state.jobs || [];
      const tabProps = { state, t };
      return h('div', { className: 'wbd-root', ref: rootRef },
        h('style', null, CSS),
        h('div', { className: 'wbd-shell' },
          h('header', { className: 'wbd-top' },
            h('div', { className: 'wbd-top-main' },
              h(BrandMark),
              h('div', { className: 'wbd-top-copy' },
                h('h1', null, t('title')),
                h('p', null, t('subtitle')),
              ),
            ),
            h('div', { className: 'wbd-top-tools' },
              h('span', { className: 'wbd-engine' }, h('span', { className: 'wbd-engine-dot', 'aria-hidden': true }), h('span', null, t('engine'))),
              h('span', { className: 'wbd-sync', 'data-error': syncError ? 'true' : 'false' },
                h(Icon, { name: syncError ? 'alert' : 'check', size: 13 }),
                h('span', null, syncError ? t('sync_error') : syncedAt ? `${t('sync_ok')} ${pad2(syncedAt.getHours())}:${pad2(syncedAt.getMinutes())}` : t('sync_wait')),
              ),
              h('button', { type: 'button', className: 'wbd-iconbtn', onClick: refreshNow, title: t('refresh_title'), 'aria-label': t('refresh_title') }, h(Icon, { name: 'refresh', size: 16 })),
            ),
          ),
          h('nav', { className: 'wbd-tabs', role: 'tablist', 'aria-label': t('title'),
            onKeyDown: (event) => handleTabListKey(event, TABS.map((entry) => entry.id), tab, go, 'wbd-tab-'),
          },
            TABS.map((entry) => h('button', {
              key: entry.id, type: 'button', role: 'tab', id: `wbd-tab-${entry.id}`, 'aria-controls': `wbd-panel-${entry.id}`,
              'aria-selected': tab === entry.id, className: 'wbd-tab', 'data-active': tab === entry.id, onClick: () => go(entry.id),
            },
              h(Icon, { name: entry.icon, size: 15 }),
              h('span', null, t(entry.labelKey)),
              entry.id === 'archive' && state.stats.evidence > 0 ? h('span', { className: 'wbd-tab-badge' }, String(state.stats.evidence)) : null,
            )),
          ),
          h('main', { className: 'wbd-main' },
            h('div', { className: 'wbd-tabpanel', id: 'wbd-panel-today', role: 'tabpanel', 'aria-labelledby': 'wbd-tab-today', hidden: tab !== 'today' },
              todayView === 'launch'
                ? h(LaunchTab, {
                    ...tabProps, launchMode, onLaunchMode: setLaunchMode, onCreated: handleLaunchCreated,
                    onDispatch: handleDispatchJob, onCopy: handleCopyJob, onBack: () => go('today'),
                  })
                : h(TodayTab, { ...tabProps, go, onDispatch: handleDispatchJob, onCopy: handleCopyJob }),
            ),
            h('div', { className: 'wbd-tabpanel', id: 'wbd-panel-promotion', role: 'tabpanel', 'aria-labelledby': 'wbd-tab-promotion', hidden: tab !== 'promotion' },
              h(AutomationsTab, { ...tabProps, applyState: setState, notify, go }),
            ),
            h('div', { className: 'wbd-tabpanel', id: 'wbd-panel-cases', role: 'tabpanel', 'aria-labelledby': 'wbd-tab-cases', hidden: tab !== 'cases' },
              h(CasesTab, { ...tabProps, applyState: setState, notify, go }),
            ),
            h('div', { className: 'wbd-tabpanel', id: 'wbd-panel-archive', role: 'tabpanel', 'aria-labelledby': 'wbd-tab-archive', hidden: tab !== 'archive' },
              h(ArchiveTab, { ...tabProps, notify, onCopy: handleCopyJob }),
            ),
            h('div', { className: 'wbd-tabpanel', id: 'wbd-panel-settings', role: 'tabpanel', 'aria-labelledby': 'wbd-tab-settings', hidden: tab !== 'settings' },
              h(SettingsTab, { ...tabProps, applyState: setState, notify, go, onCreated: handleCreated, onDispatch: handleDispatchJob, onCopy: handleCopyJob }),
            ),
          ),
          h('footer', { className: 'wbd-footer' },
            h('div', { className: 'wbd-footer-path' },
              h(Icon, { name: 'archive', size: 14 }),
              h('span', { className: 'wbd-footer-label' }, t('footer_storage')),
              h('code', { title: state.archiveDir }, state.archiveDir || '—'),
              h('button', { type: 'button', className: 'wbd-btn is-sm is-quiet', onClick: copyArchivePath },
                h(Icon, { name: 'copy', size: 12 }), t('copy_path')),
            ),
            h('span', { className: 'wbd-footer-privacy' }, t('footer_privacy')),
          ),
        ),
        toast
          ? h('div', { className: 'wbd-toast', 'data-tone': toast.tone, role: 'status', 'aria-live': 'polite' },
              h(Icon, { name: toast.tone === 'success' ? 'check' : toast.tone === 'error' ? 'alert' : 'info', size: 15 }),
              h('span', null, toast.message),
            )
          : null,
      );
    }

    /* ------------------------------------------------------------------ css */

    const CSS = `
.wbd-root {
  position: relative;
  height: 100%;
  min-height: 0;
  overflow: auto;
  color: var(--dsw-alias-label-primary);
  background-color: var(--dsw-alias-bg-base);
  background-image: radial-gradient(1100px 360px at 95% -140px, color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent), transparent 72%);
  font-family: inherit;
  font-size: 14px;
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
}
.wbd-root *, .wbd-root *::before, .wbd-root *::after { box-sizing: border-box; }
.wbd-root button, .wbd-root input, .wbd-root select, .wbd-root textarea { font: inherit; color: inherit; }
.wbd-root h1, .wbd-root h2, .wbd-root h3, .wbd-root h4, .wbd-root p, .wbd-root ul, .wbd-root ol, .wbd-root pre { margin: 0; }
.wbd-root a { color: inherit; }
.wbd-root ::selection { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent); }

.wbd-shell {
  width: 100%;
  max-width: 1200px;
  min-height: 100%;
  margin: 0 auto;
  padding: 26px 32px 26px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

/* top bar */
.wbd-top { display: flex; align-items: center; justify-content: space-between; gap: 14px 20px; flex-wrap: wrap; }
.wbd-top-main { display: flex; align-items: center; gap: 12px; min-width: 0; }
.wbd-brandmark {
  width: 42px; height: 42px; flex: 0 0 42px; border-radius: 13px;
  display: inline-grid; place-items: center;
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, var(--dsw-alias-bg-layer-1));
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, var(--dsw-alias-border-l1));
}
.wbd-top-copy { min-width: 0; }
.wbd-top-copy h1 { font-size: 22px; line-height: 1.2; font-weight: 680; letter-spacing: -0.025em; }
.wbd-top-copy p { margin-top: 3px; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.5; }
.wbd-top-tools { display: flex; align-items: center; justify-content: flex-end; gap: 8px 10px; flex-wrap: wrap; }
.wbd-engine {
  display: inline-flex; align-items: center; gap: 7px; white-space: nowrap;
  height: 32px; padding: 0 11px; border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 560;
}
.wbd-engine-dot {
  width: 7px; height: 7px; border-radius: 50%; flex: 0 0 7px;
  background: var(--dsw-alias-state-success-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-success-primary) 16%, transparent);
}
.wbd-sync { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.wbd-sync[data-error="true"] { color: var(--dsw-alias-state-error-primary); }
.wbd-iconbtn {
  width: 32px; height: 32px; flex: 0 0 32px; padding: 0; border-radius: 9px;
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l1); cursor: pointer;
  transition: background .15s ease, color .15s ease, border-color .15s ease;
}
.wbd-iconbtn:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l2); }
.wbd-iconbtn:focus-visible, .wbd-btn:focus-visible, .wbd-tab:focus-visible, .wbd-subtab:focus-visible,
.wbd-feature-link:focus-visible, .wbd-segment-btn:focus-visible, .wbd-ev-card:focus-visible, .wbd-textlink:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px;
}

/* tabs */
.wbd-tabs { display: flex; align-items: center; gap: 2px; overflow-x: auto; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.wbd-tab {
  display: inline-flex; align-items: center; gap: 7px; white-space: nowrap;
  padding: 10px 13px 11px; margin-bottom: -1px;
  border: 0; border-bottom: 2px solid transparent; border-radius: 8px 8px 0 0;
  color: var(--dsw-alias-label-secondary); background: transparent;
  font-size: 13.5px; font-weight: 560; line-height: 1.3; cursor: pointer;
  transition: color .15s ease, background .15s ease, border-color .15s ease;
}
.wbd-tab:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 70%, transparent); }
.wbd-tab[data-active="true"] { color: var(--dsw-alias-brand-primary); border-bottom-color: var(--dsw-alias-brand-primary); font-weight: 650; }
.wbd-tab-badge {
  min-width: 19px; height: 19px; padding: 0 6px; border-radius: 999px;
  display: inline-grid; place-items: center;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-brand-primary); font-size: 11px; font-weight: 680;
  font-variant-numeric: tabular-nums;
}
.wbd-main { flex: 1 0 auto; min-width: 0; }
.wbd-tabpanel[hidden] { display: none !important; }

/* generic controls */
.wbd-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  height: 36px; padding: 0 14px; border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 560; line-height: 1.2;
  white-space: nowrap; cursor: pointer;
  transition: background .15s ease, border-color .15s ease, color .15s ease, opacity .15s ease;
}
.wbd-btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l2); }
.wbd-btn:disabled { opacity: .56; cursor: default; }
.wbd-btn svg { flex: 0 0 auto; }
.wbd-btn.is-primary {
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-layer-1));
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, var(--dsw-alias-border-l1));
  font-weight: 650;
}
.wbd-btn.is-primary:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 19%, var(--dsw-alias-bg-layer-1));
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 56%, var(--dsw-alias-border-l1));
}
.wbd-btn.is-public {
  color: var(--dsw-alias-state-warn-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, var(--dsw-alias-bg-layer-1));
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 44%, var(--dsw-alias-border-l1));
  font-weight: 650;
}
.wbd-btn.is-public:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 19%, var(--dsw-alias-bg-layer-1));
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 60%, var(--dsw-alias-border-l1));
}
.wbd-btn.is-lg { height: 40px; padding: 0 18px; border-radius: 11px; font-size: 13.5px; }
.wbd-btn.is-sm { height: 30px; padding: 0 10px; border-radius: 8px; gap: 5px; font-size: 12px; }
.wbd-btn.is-quiet { background: transparent; border-color: transparent; color: var(--dsw-alias-label-secondary); }
.wbd-btn.is-quiet:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l1); color: var(--dsw-alias-label-primary); }

/* overview hero */
.wbd-hero {
  display: grid; grid-template-columns: minmax(0, 1.32fr) minmax(300px, 0.84fr); gap: 28px; align-items: stretch;
  padding: 30px 32px; border-radius: 22px; border: 1px solid var(--dsw-alias-border-l1);
  background:
    linear-gradient(138deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, var(--dsw-alias-bg-layer-1)) 0%, var(--dsw-alias-bg-layer-1) 50%, var(--dsw-alias-bg-layer-2) 100%);
}
.wbd-hero-copy { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; }
.wbd-kicker { display: inline-flex; align-items: center; gap: 9px; color: var(--dsw-alias-brand-primary); font-size: 12px; font-weight: 650; letter-spacing: .08em; }
.wbd-kicker-line { width: 24px; height: 1px; background: currentColor; }
.wbd-hero-title { margin-top: 16px; font-size: clamp(30px, 4vw, 44px); line-height: 1.2; font-weight: 720; letter-spacing: -0.035em; }
.wbd-hero-em { color: var(--dsw-alias-brand-primary); }
.wbd-hero-desc { margin-top: 15px; max-width: 580px; color: var(--dsw-alias-label-secondary); font-size: 14.5px; line-height: 1.82; }
.wbd-hero-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 22px; }
.wbd-hero-flow {
  align-self: stretch; min-width: 0; padding: 18px 18px 16px; border-radius: 16px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 58%, transparent);
}
.wbd-flow-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.wbd-flow-title { color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 620; letter-spacing: .06em; }
.wbd-flow-engine {
  padding: 2px 8px; border-radius: 6px; border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-brand-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;
}
.wbd-flow-list { list-style: none; padding: 0; margin: 13px 0 0; display: flex; flex-direction: column; }
.wbd-flow-step { display: grid; grid-template-columns: 32px minmax(0, 1fr); gap: 11px; align-items: start; padding: 10px 0; }
.wbd-flow-step + .wbd-flow-step { border-top: 1px dashed color-mix(in srgb, var(--dsw-alias-border-l1) 86%, transparent); }
.wbd-flow-num {
  width: 30px; height: 30px; border-radius: 10px; display: grid; place-items: center;
  background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-brand-primary); font-size: 11px; font-weight: 720; letter-spacing: .02em;
  font-variant-numeric: tabular-nums;
}
.wbd-flow-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.wbd-flow-copy strong { font-size: 13.5px; font-weight: 640; line-height: 1.5; }
.wbd-flow-copy span { color: var(--dsw-alias-label-secondary); font-size: 12.3px; line-height: 1.55; }
.wbd-flow-note {
  display: flex; align-items: flex-start; gap: 7px; margin-top: 9px; padding-top: 12px;
  border-top: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.55;
}
.wbd-flow-note svg { flex: 0 0 auto; margin-top: 2px; color: var(--dsw-alias-brand-primary); }

.wbd-feature-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin-top: 16px; }
.wbd-feature {
  display: flex; flex-direction: column; min-height: 238px; padding: 19px 20px 17px;
  border-radius: 17px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1);
  transition: border-color .18s ease, transform .18s ease;
}
.wbd-feature:hover { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 38%, var(--dsw-alias-border-l1)); transform: translateY(-1px); }
.wbd-feature.is-primary { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 32%, var(--dsw-alias-border-l1)); }
.wbd-feature-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.wbd-feature-icon {
  width: 38px; height: 38px; border-radius: 11px; display: grid; place-items: center;
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-1));
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, var(--dsw-alias-border-l1));
}
.wbd-feature-num { color: var(--dsw-alias-label-secondary); opacity: .72; font-size: 11.5px; font-weight: 650; letter-spacing: .08em; font-variant-numeric: tabular-nums; }
.wbd-feature-kicker { margin-top: 13px; color: var(--dsw-alias-brand-primary); font-size: 11.4px; font-weight: 650; letter-spacing: .045em; line-height: 1.45; }
.wbd-feature .wbd-feature-kicker + h3 { margin-top: 5px; }
.wbd-feature h3 { margin-top: 14px; font-size: 17px; font-weight: 660; letter-spacing: -0.015em; line-height: 1.35; }
.wbd-feature-desc { margin-top: 7px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.7; flex: 1; }
.wbd-feature-status {
  display: inline-flex; align-items: center; align-self: flex-start; gap: 6px; margin-top: 10px; padding: 3px 9px;
  border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary); font-size: 11.3px; line-height: 1.55;
}
.wbd-feature-status[data-ok="true"] {
  color: var(--dsw-alias-state-success-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 28%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 7%, var(--dsw-alias-bg-layer-2));
}
.wbd-feature-status[data-ok="false"] {
  color: var(--dsw-alias-state-warn-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 7%, var(--dsw-alias-bg-layer-2));
}
.wbd-feature-status .wbd-status-dot { width: 5px; height: 5px; flex-basis: 5px; background: currentColor; }
.wbd-feature-list { list-style: none; padding: 0; margin: 12px 0 0; display: flex; flex-direction: column; gap: 6px; }
.wbd-feature-list li { display: flex; align-items: flex-start; gap: 7px; color: var(--dsw-alias-label-secondary); font-size: 12.2px; line-height: 1.5; }
.wbd-feature-list svg { flex: 0 0 auto; margin-top: 2px; color: var(--dsw-alias-state-success-primary); }
.wbd-feature-link {
  align-self: flex-start; display: inline-flex; align-items: center; gap: 5px; margin-top: 14px; padding: 0;
  border: 0; background: transparent; color: var(--dsw-alias-brand-primary); font-size: 12.8px; font-weight: 640; cursor: pointer;
  transition: gap .15s ease;
}
.wbd-feature-link:hover { gap: 8px; }

.wbd-alert-band {
  display: flex; flex-direction: column; gap: 9px; margin-top: 16px; padding: 13px 15px;
  border-radius: 14px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 4%, var(--dsw-alias-bg-layer-1));
}
.wbd-alert-title { display: flex; align-items: center; gap: 7px; color: var(--dsw-alias-state-warn-primary); font-size: 12px; font-weight: 650; letter-spacing: .02em; }
.wbd-alert-items { display: flex; flex-direction: column; gap: 8px; }
.wbd-alert-item { display: flex; align-items: center; justify-content: space-between; gap: 8px 14px; flex-wrap: wrap; }
.wbd-alert-item > span { flex: 1 1 360px; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.65; }

.wbd-launch-head, .wbd-settings-band {
  display: flex; align-items: flex-end; justify-content: space-between; gap: 14px 24px; flex-wrap: wrap;
  margin-bottom: 16px; padding: 18px 20px; border-radius: 16px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: linear-gradient(135deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, var(--dsw-alias-bg-layer-1)) 0%, var(--dsw-alias-bg-layer-1) 62%);
}
.wbd-launch-copy, .wbd-settings-copy { min-width: 0; max-width: 720px; }
.wbd-launch-copy h2, .wbd-settings-copy h2 { margin-top: 5px; font-size: 20px; line-height: 1.35; font-weight: 660; letter-spacing: -0.02em; }
.wbd-launch-copy p, .wbd-settings-copy p { margin-top: 6px; color: var(--dsw-alias-label-secondary); font-size: 12.8px; line-height: 1.68; }
.wbd-launch-modes { display: flex; flex-wrap: wrap; gap: 8px; }
.wbd-launch-mode {
  display: inline-flex; align-items: center; gap: 7px; min-height: 36px; padding: 0 12px; border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary); font-size: 12.6px; font-weight: 600; line-height: 1; cursor: pointer;
  transition: color .15s ease, border-color .15s ease, background .15s ease;
}
.wbd-launch-mode:hover { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-border-l2); }
.wbd-launch-mode[data-active="true"] {
  color: var(--dsw-alias-brand-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 38%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-1));
}
.wbd-launch-mode:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }

.wbd-settings-facts { display: flex; flex-wrap: wrap; gap: 8px; }
.wbd-settings-fact {
  display: flex; flex-direction: column; gap: 2px; min-width: 112px; padding: 9px 11px;
  border-radius: 11px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1);
}
.wbd-settings-fact span { color: var(--dsw-alias-label-secondary); font-size: 11.3px; line-height: 1.4; }
.wbd-settings-fact strong { font-size: 14px; font-weight: 660; letter-spacing: -0.01em; }
.wbd-settings-fact[data-ok="true"] strong { color: var(--dsw-alias-state-success-primary); }
.wbd-settings-fact[data-ok="false"] strong { color: var(--dsw-alias-state-warn-primary); }

.wbd-back-btn {
  display: inline-flex; align-items: center; gap: 6px; align-self: flex-start; margin-bottom: 10px; padding: 4px 6px;
  border: 0; border-radius: 7px; background: transparent; color: var(--dsw-alias-label-secondary);
  font-size: 12.2px; font-weight: 600; cursor: pointer;
}
.wbd-back-btn:hover { color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-bg-layer-2); }
.wbd-back-btn svg { transform: rotate(180deg); }
.wbd-back-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.wbd-quick-launch {
  display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 14px; padding: 11px 14px;
  border-radius: 14px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1);
}
.wbd-quick-label { display: inline-flex; align-items: center; gap: 6px; margin-right: 4px; color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 620; }
.wbd-quick-label svg { color: var(--dsw-alias-brand-primary); }
.wbd-quick-btn {
  display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 10px; border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary); font-size: 11.9px; font-weight: 560; cursor: pointer;
  transition: color .15s ease, border-color .15s ease, background .15s ease;
}
.wbd-quick-btn:hover { color: var(--dsw-alias-brand-primary); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 32%, var(--dsw-alias-border-l1)); background: var(--dsw-alias-bg-layer-1); }
.wbd-quick-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.wbd-case-mini-list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.wbd-case-mini {
  display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: 13px 14px; border-radius: 14px;
  border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1);
  color: inherit; text-align: left; cursor: pointer; transition: border-color .15s ease, background .15s ease;
}
.wbd-case-mini:hover { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, var(--dsw-alias-border-l1)); background: var(--dsw-alias-bg-layer-2); }
.wbd-case-mini:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.wbd-case-mini-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.wbd-case-mini-title { min-width: 0; color: var(--dsw-alias-label-primary); font-size: 13.2px; font-weight: 650; line-height: 1.5; overflow-wrap: anywhere; }
.wbd-case-mini-badge { flex: 0 0 auto; padding: 2px 7px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 10.8px; line-height: 1.55; }
.wbd-case-mini[data-severity="high"] .wbd-case-mini-badge { color: var(--dsw-alias-state-error-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 28%, var(--dsw-alias-border-l1)); }
.wbd-case-mini-meta { color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.55; }
.wbd-case-mini-claim { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.6; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.wbd-case-mini-empty { display: flex; align-items: center; gap: 8px; padding: 14px 16px; border-radius: 14px; border: 1px dashed var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.6; }
.wbd-case-mini-empty svg { flex: 0 0 auto; color: var(--dsw-alias-state-success-primary); }
.wbd-form-grid.is-three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.wbd-link-picker { display: flex; flex-direction: column; gap: 4px; max-height: 190px; overflow: auto; padding: 8px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-2); }
.wbd-link-option { display: flex; align-items: flex-start; gap: 8px; padding: 4px 5px; border-radius: 7px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.55; cursor: pointer; }
.wbd-link-option:hover { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); }
.wbd-link-option input { margin-top: 3px; accent-color: var(--dsw-alias-brand-primary); flex: 0 0 auto; }
.wbd-link-option span { min-width: 0; overflow-wrap: anywhere; }
.wbd-case-list { display: flex; flex-direction: column; gap: 12px; }
.wbd-case-card { display: flex; flex-direction: column; min-width: 0; padding: 16px; border-radius: 16px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); }
.wbd-case-head { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.wbd-case-badges { display: flex; flex-wrap: wrap; gap: 6px; }
.wbd-case-badge { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.6; }
.wbd-case-badge[data-kind="severity"][data-value="high"],
.wbd-case-badge[data-kind="status"][data-value="open"] { color: var(--dsw-alias-state-warn-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 6%, var(--dsw-alias-bg-layer-2)); }
.wbd-case-badge[data-kind="status"][data-value="ready"] { color: var(--dsw-alias-brand-primary); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, var(--dsw-alias-bg-layer-2)); }
.wbd-case-badge[data-kind="status"][data-value="closed"] { color: var(--dsw-alias-state-success-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 28%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 7%, var(--dsw-alias-bg-layer-2)); }
.wbd-case-id { color: var(--dsw-alias-label-secondary); opacity: .76; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
.wbd-case-title { margin-top: 10px; font-size: 15.5px; font-weight: 650; line-height: 1.45; letter-spacing: -.01em; overflow-wrap: anywhere; }
.wbd-case-block { margin-top: 11px; padding: 10px 11px; border-radius: 10px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); }
.wbd-case-block.is-response { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 5%, var(--dsw-alias-bg-layer-2)); }
.wbd-case-block-label { display: block; margin-bottom: 4px; color: var(--dsw-alias-label-secondary); font-size: 11.2px; font-weight: 620; letter-spacing: .02em; }
.wbd-case-block p { color: var(--dsw-alias-label-primary); font-size: 12.6px; line-height: 1.72; white-space: pre-wrap; overflow-wrap: anywhere; }
.wbd-case-links { display: flex; flex-direction: column; gap: 9px; margin-top: 11px; }
.wbd-case-evidence { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
.wbd-case-evidence-thumb { display: block; width: 100%; padding: 0; margin: 0; appearance: none; cursor: pointer; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); }
.wbd-case-evidence-thumb:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.wbd-case-evidence-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }
.wbd-case-record-list { display: flex; flex-direction: column; gap: 7px; }
.wbd-case-record { display: flex; flex-direction: column; gap: 3px; padding: 8px 9px; border-radius: 9px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); font-size: 11.8px; line-height: 1.55; }
.wbd-case-record-head { color: var(--dsw-alias-label-secondary); font-size: 11.2px; }
.wbd-case-record-text { color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.wbd-case-empty-links { margin-top: 11px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.6; }
.wbd-case-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
.wbd-case-counts { color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.wbd-case-actions .wbd-record-spacer { flex: 1 1 auto; }
.wbd-export-modal, .wbd-image-modal { width: min(700px, 100%); }
.wbd-export-hint { margin-top: 9px; color: var(--dsw-alias-label-secondary); font-size: 12.3px; line-height: 1.68; }
.wbd-export-text { width: 100%; min-height: 270px; max-height: 46vh; margin-top: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; line-height: 1.62; white-space: pre; resize: vertical; }
.wbd-export-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 14px; }
.wbd-export-image-wrap { display: grid; place-items: center; margin-top: 13px; overflow: hidden; border: 1px solid var(--wbd-rule, var(--dsw-alias-border-l1)); border-radius: 10px; background: var(--dsw-alias-bg-layer-2); }
.wbd-export-image { display: block; max-width: 100%; max-height: 62vh; object-fit: contain; }

.wbd-stat-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
.wbd-stat { display: flex; flex-direction: column; padding: 14px 16px 14px; border-radius: 15px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); min-width: 0; }
.wbd-stat-head { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 560; }
.wbd-stat-head svg { color: var(--dsw-alias-brand-primary); }
.wbd-stat-value { margin-top: 6px; font-size: 25px; line-height: 1.15; font-weight: 690; letter-spacing: -0.025em; font-variant-numeric: tabular-nums; }
.wbd-stat-sub { margin-top: 4px; color: var(--dsw-alias-label-secondary); opacity: .86; font-size: 11.5px; line-height: 1.45; }

.wbd-section { margin-top: 24px; }
.wbd-section-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px 16px; flex-wrap: wrap; margin-bottom: 12px; }
.wbd-section-head h3 { font-size: 16px; font-weight: 650; letter-spacing: -0.01em; }
.wbd-section-head p { margin-top: 4px; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.6; }

/* cards, forms */
.wbd-card { border: 1px solid var(--dsw-alias-border-l1); border-radius: 18px; background: var(--dsw-alias-bg-layer-1); }
.wbd-two { display: grid; grid-template-columns: minmax(0, 1.52fr) minmax(290px, 0.86fr); gap: 18px; align-items: start; }
.wbd-form-card { padding: 24px 26px 21px; min-width: 0; }
.wbd-eyebrow { display: inline-flex; align-items: center; gap: 6px; color: var(--dsw-alias-brand-primary); font-size: 11.5px; font-weight: 650; letter-spacing: .07em; line-height: 1.4; }
.wbd-form-head h2, .wbd-archive-head h2 { margin-top: 7px; font-size: 24px; line-height: 1.28; font-weight: 690; letter-spacing: -0.025em; }
.wbd-form-head p, .wbd-archive-head p { margin-top: 8px; max-width: 680px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.72; }
.wbd-form-body { margin-top: 20px; display: flex; flex-direction: column; gap: 15px; }
.wbd-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.wbd-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.wbd-label { display: flex; align-items: baseline; gap: 4px; color: var(--dsw-alias-label-primary); font-size: 12.5px; font-weight: 620; line-height: 1.5; }
.wbd-optional { color: var(--dsw-alias-label-secondary); font-weight: 420; font-size: 11.5px; }
.wbd-hint { color: var(--dsw-alias-label-secondary); font-size: 11.8px; line-height: 1.58; }
.wbd-input, .wbd-select, .wbd-textarea {
  width: 100%; min-width: 0; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px;
  background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
  font-size: 13px; outline: none;
  transition: border-color .15s ease, box-shadow .15s ease, background .15s ease;
}
.wbd-input, .wbd-select { height: 38px; padding: 0 12px; }
.wbd-input::placeholder, .wbd-textarea::placeholder { color: var(--dsw-alias-label-secondary); opacity: .72; }
.wbd-input:hover, .wbd-select:hover, .wbd-textarea:hover { border-color: var(--dsw-alias-border-l2); }
.wbd-input:focus, .wbd-select:focus, .wbd-textarea:focus { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, transparent); }
.wbd-select { cursor: pointer; }
.wbd-select:disabled { opacity: .52; cursor: default; }
.wbd-suggest-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
.wbd-suggest-label { flex: 0 0 auto; color: var(--dsw-alias-label-secondary); font-size: 11.3px; }
.wbd-suggest-chip {
  display: inline-flex; align-items: center; height: 25px; padding: 0 9px; border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1; cursor: pointer;
  transition: color .15s ease, background .15s ease, border-color .15s ease;
}
.wbd-suggest-chip:hover { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); }
.wbd-suggest-chip[data-active="true"] {
  color: var(--dsw-alias-brand-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 36%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-1));
  font-weight: 600;
}
.wbd-suggest-chip:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.wbd-textarea { min-height: 118px; padding: 10px 12px; line-height: 1.7; resize: vertical; display: block; }
.wbd-input-accent {
  display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 12px;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-base);
  transition: border-color .15s ease, box-shadow .15s ease;
}
.wbd-input-accent svg { flex: 0 0 auto; color: var(--dsw-alias-brand-primary); }
.wbd-input-accent:focus-within { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, transparent); }
.wbd-input.is-bare { height: 100%; padding: 0; border: 0; background: transparent; box-shadow: none; flex: 1; }
.wbd-input.is-bare:focus { box-shadow: none; }
.wbd-inline-select .wbd-select { width: auto; min-width: 138px; }
.wbd-segment { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px; border-radius: 11px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); }
.wbd-segment-btn {
  flex: 1 1 auto; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid transparent;
  background: transparent; color: var(--dsw-alias-label-secondary);
  font-size: 12.5px; font-weight: 560; white-space: nowrap; cursor: pointer;
  transition: color .15s ease, background .15s ease, border-color .15s ease;
}
.wbd-segment-btn:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }
.wbd-segment-btn[data-active="true"] {
  color: var(--dsw-alias-brand-primary); font-weight: 650;
  background: var(--dsw-alias-bg-layer-1);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 36%, var(--dsw-alias-border-l1));
}
.wbd-segment-btn:disabled { opacity: .56; cursor: default; }
.wbd-segment.is-mode .wbd-segment-btn { min-height: 36px; }
.wbd-textmeta { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 6px 12px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.55; }
.wbd-charcount { white-space: nowrap; flex: 0 0 auto; font-variant-numeric: tabular-nums; }
.wbd-confirm {
  position: relative; display: flex; align-items: flex-start; gap: 9px; padding: 11px 12px; cursor: pointer;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 30%, var(--dsw-alias-border-l1));
  border-radius: 11px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 7%, var(--dsw-alias-bg-layer-1));
}
.wbd-confirm input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.wbd-confirm-box {
  width: 18px; height: 18px; flex: 0 0 18px; margin-top: 1px; display: grid; place-items: center;
  border-radius: 5px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-base);
  color: transparent; transition: background .15s ease, border-color .15s ease, color .15s ease;
}
.wbd-confirm input:checked + .wbd-confirm-box {
  color: var(--dsw-alias-state-warn-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 18%, var(--dsw-alias-bg-base));
  border-color: var(--dsw-alias-state-warn-primary);
}
.wbd-confirm input:focus-visible + .wbd-confirm-box { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.wbd-confirm-text { color: var(--dsw-alias-label-primary); font-size: 12.5px; line-height: 1.62; }
.wbd-form-error {
  display: flex; align-items: flex-start; gap: 7px; padding: 9px 11px; border-radius: 9px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-state-error-primary); font-size: 12.5px; line-height: 1.58; overflow-wrap: anywhere;
}
.wbd-form-error svg { flex: 0 0 auto; margin-top: 2px; }
.wbd-form-foot { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px 16px; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--dsw-alias-border-l1); }
.wbd-form-foot-hint { display: inline-flex; align-items: flex-start; gap: 6px; max-width: 430px; color: var(--dsw-alias-label-secondary); font-size: 11.8px; line-height: 1.56; }
.wbd-form-foot-hint svg { flex: 0 0 auto; margin-top: 2px; color: var(--dsw-alias-brand-primary); }
.wbd-side-stack { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.wbd-side-card { padding: 18px 19px 17px; }
.wbd-side-card h3 { font-size: 14.5px; font-weight: 650; line-height: 1.45; letter-spacing: -0.01em; }
.wbd-step-list { list-style: none; padding: 0; margin: 13px 0 0; display: flex; flex-direction: column; gap: 11px; }
.wbd-step-list li { display: flex; align-items: flex-start; gap: 10px; color: var(--dsw-alias-label-secondary); font-size: 12.6px; line-height: 1.62; }
.wbd-step-num { width: 22px; height: 22px; flex: 0 0 22px; display: grid; place-items: center; border-radius: 7px; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-brand-primary); font-size: 10.5px; font-weight: 700; font-variant-numeric: tabular-nums; }
.wbd-note { display: flex; align-items: flex-start; gap: 7px; margin-top: 14px; padding: 10px 11px; border-radius: 10px; border: 1px solid var(--dsw-alias-border-l1); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 5%, var(--dsw-alias-bg-layer-2)); color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.58; }
.wbd-note svg { flex: 0 0 auto; margin-top: 2px; color: var(--dsw-alias-brand-primary); }
.wbd-side-card.is-public { border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 46%, var(--dsw-alias-border-l1)); background: linear-gradient(155deg, color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, var(--dsw-alias-bg-layer-1)) 0%, var(--dsw-alias-bg-layer-1) 56%); }
.wbd-side-flag { display: inline-flex; align-items: center; gap: 5px; margin-bottom: 8px; color: var(--dsw-alias-state-warn-primary); font-size: 11.5px; font-weight: 650; letter-spacing: .06em; }
.wbd-check-list { list-style: none; padding: 0; margin: 13px 0 0; display: flex; flex-direction: column; gap: 10px; }
.wbd-check-list li { display: flex; align-items: flex-start; gap: 8px; color: var(--dsw-alias-label-primary); font-size: 12.5px; line-height: 1.58; }
.wbd-check-list svg { flex: 0 0 auto; margin-top: 2px; color: var(--dsw-alias-state-warn-primary); }
.wbd-note.is-publicnote { border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, var(--dsw-alias-border-l1)); }
.wbd-note.is-publicnote svg { color: var(--dsw-alias-state-warn-primary); }
.wbd-side-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.wbd-side-head h3 { font-size: 13.5px; font-weight: 650; letter-spacing: -0.01em; }
.wbd-count-pill { min-width: 21px; height: 19px; padding: 0 7px; border-radius: 999px; display: inline-grid; place-items: center; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); font-size: 11px; font-variant-numeric: tabular-nums; }

/* jobs */
.wbd-job-list { display: flex; flex-direction: column; gap: 10px; }
.wbd-job { position: relative; overflow: hidden; padding-left: 3px; border-radius: 15px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); }
.wbd-job::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: var(--dsw-alias-state-idle-primary); opacity: .8; }
.wbd-job[data-status="running"]::before { background: var(--dsw-alias-brand-primary); }
.wbd-job[data-status="done"]::before { background: var(--dsw-alias-state-success-primary); }
.wbd-job[data-status="blocked"]::before { background: var(--dsw-alias-state-warn-primary); }
.wbd-job[data-status="failed"]::before { background: var(--dsw-alias-state-error-primary); }
.wbd-job-main { padding: 15px 17px 12px 19px; }
.wbd-job.is-compact .wbd-job-main { padding: 12px 13px 10px 15px; }
.wbd-job-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.wbd-job-headline { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; min-width: 0; }
.wbd-typechip { display: inline-flex; align-items: center; gap: 4px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; font-weight: 560; white-space: nowrap; }
.wbd-typechip svg { color: var(--dsw-alias-brand-primary); }
.wbd-job-title { font-size: 15px; font-weight: 650; line-height: 1.5; letter-spacing: -0.012em; overflow-wrap: anywhere; }
.wbd-job.is-compact .wbd-job-title { font-size: 13.8px; }
.wbd-status { display: inline-flex; align-items: center; gap: 5px; flex: 0 0 auto; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 11.2px; font-weight: 620; white-space: nowrap; line-height: 1.55; }
.wbd-status-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: 0 0 6px; }
.wbd-status[data-s="running"] { color: var(--dsw-alias-brand-primary); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, var(--dsw-alias-bg-layer-1)); }
.wbd-status[data-s="done"] { color: var(--dsw-alias-state-success-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 30%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 9%, var(--dsw-alias-bg-layer-1)); }
.wbd-status[data-s="blocked"] { color: var(--dsw-alias-state-warn-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 34%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, var(--dsw-alias-bg-layer-1)); }
.wbd-status[data-s="failed"] { color: var(--dsw-alias-state-error-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, var(--dsw-alias-bg-layer-1)); }
.wbd-job-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 5px 11px; margin-top: 6px; color: var(--dsw-alias-label-secondary); font-size: 11.8px; line-height: 1.5; }
.wbd-job-id, .wbd-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
.wbd-job-id { padding: 1px 6px; border-radius: 5px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); }
.wbd-confirm-chip { display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, transparent); color: var(--dsw-alias-state-warn-primary); font-size: 11px; font-weight: 600; }
.wbd-job-url { display: flex; align-items: center; gap: 5px; margin-top: 7px; color: var(--dsw-alias-label-secondary); font-size: 11.8px; min-width: 0; }
.wbd-job-url svg { flex: 0 0 auto; }
.wbd-job-url span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wbd-kw-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
.wbd-kw { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-bg-layer-2)); color: var(--dsw-alias-brand-primary); font-size: 11.5px; font-weight: 580; line-height: 1.5; }
.wbd-kw.is-hit { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 38%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, var(--dsw-alias-bg-layer-2)); }
.wbd-kw.is-sentiment { color: var(--dsw-alias-label-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, var(--dsw-alias-bg-layer-2)); }
.wbd-kw-label { color: var(--dsw-alias-label-secondary); font-size: 11.5px; margin-right: 1px; }
.wbd-job-target { display: flex; flex-wrap: wrap; align-items: baseline; gap: 5px 8px; margin-top: 8px; font-size: 12px; line-height: 1.55; }
.wbd-job-target-label { flex: 0 0 auto; color: var(--dsw-alias-label-secondary); font-size: 11.5px; font-weight: 600; }
.wbd-mono-line { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.3px; color: var(--dsw-alias-label-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.wbd-job-content { display: flex; flex-direction: column; gap: 4px; margin-top: 9px; padding-left: 10px; border-left: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 36%, var(--dsw-alias-border-l1)); }
.wbd-job-content p { max-height: 112px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; font-size: 12.5px; line-height: 1.68; color: var(--dsw-alias-label-primary); }
.wbd-job-stage { display: flex; align-items: center; gap: 7px; margin-top: 9px; color: var(--dsw-alias-label-secondary); font-size: 12.3px; line-height: 1.55; }
.wbd-pulse-dot { width: 7px; height: 7px; flex: 0 0 7px; border-radius: 50%; background: var(--dsw-alias-brand-primary); animation: wbd-pulse 1.4s ease-in-out infinite; }
.wbd-job-summary { margin-top: 8px; padding: 8px 10px; border-radius: 9px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); font-size: 12.7px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.wbd-job.is-compact .wbd-job-summary { font-size: 12.2px; }
.wbd-job-error { display: flex; align-items: flex-start; gap: 7px; margin-top: 9px; padding: 8px 10px; border-radius: 9px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 32%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-state-warn-primary); font-size: 12.3px; line-height: 1.58; overflow-wrap: anywhere; }
.wbd-job-error svg { flex: 0 0 auto; margin-top: 2px; }
.wbd-job-hint { display: flex; align-items: flex-start; gap: 6px; margin-top: 8px; color: var(--dsw-alias-label-secondary); font-size: 11.8px; line-height: 1.58; }
.wbd-job-hint svg { flex: 0 0 auto; margin-top: 2px; color: var(--dsw-alias-brand-primary); }
.wbd-job-counts { display: flex; flex-wrap: wrap; gap: 6px 7px; margin-top: 10px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.wbd-job-counts span { padding: 2px 8px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); }
.wbd-job-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; padding: 10px 15px 11px 19px; border-top: 1px solid color-mix(in srgb, var(--dsw-alias-border-l1) 76%, transparent); background: color-mix(in srgb, var(--dsw-alias-bg-base) 28%, transparent); }
.wbd-job.is-compact .wbd-job-actions { padding: 9px 11px 10px 15px; gap: 5px 6px; }
.wbd-dispatched-chip { display: inline-flex; align-items: center; gap: 5px; color: var(--dsw-alias-state-success-primary); font-size: 11.8px; font-weight: 580; line-height: 1.5; }
.wbd-dispatched-chip svg { flex: 0 0 auto; }
.wbd-resend-box { padding: 11px 17px 13px 19px; border-top: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 7%, var(--dsw-alias-bg-layer-1)); }
.wbd-resend-box p { color: var(--dsw-alias-label-primary); font-size: 12.2px; line-height: 1.65; }
.wbd-resend-actions { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 9px; }
.wbd-chevron { display: inline-flex; transition: transform .16s ease; }
.wbd-chevron[data-open="true"] { transform: rotate(180deg); }
.wbd-prompt-wrap { padding: 12px 17px 14px 19px; border-top: 1px solid var(--dsw-alias-border-l1); background: color-mix(in srgb, var(--dsw-alias-bg-base) 55%, transparent); }
.wbd-prompt-head { display: flex; align-items: center; gap: 6px; margin-bottom: 7px; color: var(--dsw-alias-label-secondary); font-size: 11.8px; font-weight: 620; }
.wbd-prompt { max-height: 310px; overflow: auto; margin: 0; padding: 12px; border-radius: 10px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; line-height: 1.66; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; }

/* empty states */
.wbd-empty { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 23px 20px; border-radius: 16px; border: 1px dashed var(--dsw-alias-border-l2); background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 72%, transparent); color: var(--dsw-alias-label-secondary); }
.wbd-empty.is-compact { padding: 14px 13px; gap: 9px; border-radius: 13px; }
.wbd-empty-icon { width: 42px; height: 42px; flex: 0 0 42px; display: grid; place-items: center; border-radius: 12px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-brand-primary); }
.wbd-empty.is-compact .wbd-empty-icon { width: 31px; height: 31px; flex-basis: 31px; border-radius: 9px; }
.wbd-empty-copy { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 150px; }
.wbd-empty-copy strong { color: var(--dsw-alias-label-primary); font-size: 13.5px; font-weight: 620; line-height: 1.5; }
.wbd-empty.is-compact .wbd-empty-copy strong { font-size: 12.5px; font-weight: 580; }
.wbd-empty-copy p { color: var(--dsw-alias-label-secondary); font-size: 12.3px; line-height: 1.6; }

/* archive */
.wbd-archive-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px 18px; flex-wrap: wrap; }
.wbd-archive-head > div { min-width: 0; }
.wbd-filter { display: flex; flex-direction: column; gap: 5px; min-width: 230px; max-width: 100%; }
.wbd-filter-row { display: flex; align-items: flex-end; justify-content: flex-end; flex-wrap: wrap; gap: 10px; }
.wbd-filter-row .wbd-filter { min-width: 190px; }
.wbd-filter-label { color: var(--dsw-alias-label-secondary); font-size: 11.5px; font-weight: 600; }
.wbd-subtabs { display: flex; gap: 3px; overflow-x: auto; margin-top: 18px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.wbd-subtab { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; padding: 9px 12px 10px; margin-bottom: -1px; border: 0; border-bottom: 2px solid transparent; border-radius: 8px 8px 0 0; background: transparent; color: var(--dsw-alias-label-secondary); font-size: 13px; font-weight: 560; cursor: pointer; }
.wbd-subtab:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 65%, transparent); }
.wbd-subtab[data-active="true"] { color: var(--dsw-alias-brand-primary); border-bottom-color: var(--dsw-alias-brand-primary); font-weight: 650; }
.wbd-subtab-count { min-width: 19px; padding: 0 6px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 10.8px; line-height: 18px; text-align: center; font-variant-numeric: tabular-nums; }
.wbd-subtab[data-active="true"] .wbd-subtab-count { color: var(--dsw-alias-brand-primary); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, var(--dsw-alias-bg-layer-2)); }
.wbd-filter-note { display: flex; align-items: center; flex-wrap: wrap; gap: 7px 9px; margin-top: 12px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; }
.wbd-ev-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(228px, 1fr)); gap: 14px; margin-top: 16px; }
.wbd-ev-card { display: flex; flex-direction: column; padding: 0; overflow: hidden; text-align: left; color: inherit; border: 1px solid var(--dsw-alias-border-l1); border-radius: 15px; background: var(--dsw-alias-bg-layer-1); cursor: pointer; transition: border-color .16s ease, transform .16s ease; }
.wbd-ev-card:hover { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, var(--dsw-alias-border-l1)); transform: translateY(-1px); }
.wbd-ev-thumb { position: relative; display: block; width: 100%; aspect-ratio: 16 / 10; overflow: hidden; background: var(--dsw-alias-bg-layer-2); border-bottom: 1px solid var(--dsw-alias-border-l1); }
.wbd-ev-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top center; transition: transform .25s ease; }
.wbd-ev-thumb.is-note { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-2); }
.wbd-ev-thumb.is-note svg { color: var(--dsw-alias-brand-primary); }
.wbd-ev-note { font-size: 11.5px; font-weight: 600; letter-spacing: .04em; }
.wbd-ev-card:hover .wbd-ev-thumb img { transform: scale(1.025); }
.wbd-ev-zoom { position: absolute; right: 8px; bottom: 8px; display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 88%, transparent); color: var(--dsw-alias-label-primary); font-size: 11px; opacity: 0; transform: translateY(3px); transition: opacity .16s ease, transform .16s ease; backdrop-filter: blur(6px); }
.wbd-ev-card:hover .wbd-ev-zoom, .wbd-ev-card:focus-visible .wbd-ev-zoom { opacity: 1; transform: none; }
.wbd-ev-body { display: flex; flex-direction: column; gap: 6px; width: 100%; min-width: 0; padding: 11px 12px 12px; }
.wbd-ev-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.wbd-ev-badges { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 5px 6px; min-width: 0; }
.wbd-purpose { display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 10.8px; font-weight: 600; line-height: 1.65; white-space: nowrap; }
.wbd-purpose[data-purpose="hit"] { color: var(--dsw-alias-brand-primary); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, var(--dsw-alias-bg-layer-2)); }
.wbd-purpose[data-purpose="result"] { color: var(--dsw-alias-state-success-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 30%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 9%, var(--dsw-alias-bg-layer-2)); }
.wbd-purpose[data-purpose="blocked"] { color: var(--dsw-alias-state-warn-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 32%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, var(--dsw-alias-bg-layer-2)); }
.wbd-ev-id { color: var(--dsw-alias-label-secondary); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10.5px; }
.wbd-ev-title { color: var(--dsw-alias-label-primary); font-size: 13.2px; font-weight: 640; line-height: 1.55; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.wbd-ev-excerpt { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.55; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.wbd-ev-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 3px 9px; margin-top: 1px; color: var(--dsw-alias-label-secondary); font-size: 11.3px; line-height: 1.5; }
.wbd-ev-meta span:first-child { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wbd-record-list { display: flex; flex-direction: column; gap: 11px; margin-top: 16px; }
.wbd-record { padding: 15px 17px 14px; border-radius: 15px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); min-width: 0; }
.wbd-record-head { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 9px 12px; }
.wbd-record-author { display: flex; align-items: center; gap: 9px; min-width: 0; }
.wbd-avatar { width: 34px; height: 34px; flex: 0 0 34px; display: grid; place-items: center; border-radius: 50%; border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, var(--dsw-alias-bg-layer-2)); color: var(--dsw-alias-brand-primary); font-size: 13px; font-weight: 680; }
.wbd-record-who { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.wbd-record-who strong { font-size: 13.5px; font-weight: 640; line-height: 1.5; overflow-wrap: anywhere; }
.wbd-record-sub { color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.5; overflow-wrap: anywhere; }
.wbd-record-tags { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; }
.wbd-record-job { color: var(--dsw-alias-label-secondary); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10.8px; padding: 1px 6px; border-radius: 5px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); }
.wbd-record-text { margin-top: 11px; color: var(--dsw-alias-label-primary); font-size: 13.5px; line-height: 1.78; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; }
.wbd-record-reason { display: flex; align-items: flex-start; gap: 6px; margin-top: 9px; padding: 8px 10px; border-radius: 9px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 24%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 6%, var(--dsw-alias-bg-layer-2)); color: var(--dsw-alias-label-secondary); font-size: 12.2px; line-height: 1.65; }
.wbd-record-reason svg { flex: 0 0 auto; margin-top: 2px; color: var(--dsw-alias-state-warn-primary); }
.wbd-record-reason span { min-width: 0; overflow-wrap: anywhere; }
.wbd-record-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 7px 12px; margin-top: 12px; color: var(--dsw-alias-label-secondary); font-size: 11.8px; line-height: 1.55; }
.wbd-record-topic { display: inline-flex; align-items: center; gap: 4px; min-width: 0; max-width: 100%; overflow-wrap: anywhere; }
.wbd-record-spacer { flex: 1 1 12px; }
.wbd-record-time { white-space: nowrap; }
.wbd-textlink { display: inline-flex; align-items: center; gap: 3px; color: var(--dsw-alias-brand-primary); font-size: 12px; font-weight: 560; text-decoration: none; overflow-wrap: anywhere; word-break: break-all; }
.wbd-textlink:hover { text-decoration: underline; }

/* modal */
.wbd-modal-backdrop {
  position: fixed; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; padding: 24px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 44%, transparent); backdrop-filter: blur(4px);
}
.wbd-modal {
  width: min(940px, 100%); max-height: calc(100vh - 48px); overflow: auto; padding: 18px 20px 20px;
  background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); border-radius: 19px;
  box-shadow: 0 24px 80px color-mix(in srgb, var(--dsw-alias-label-primary) 22%, transparent);
}
.wbd-modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.wbd-modal-titles { min-width: 0; }
.wbd-modal-titles h3 { margin-top: 4px; font-size: 16px; font-weight: 660; line-height: 1.5; letter-spacing: -0.01em; overflow-wrap: anywhere; }
.wbd-modal-imagewrap { margin-top: 14px; overflow: hidden; border-radius: 12px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); }
.wbd-modal-imagewrap img { display: block; width: 100%; max-height: 64vh; margin: 0 auto; object-fit: contain; }
.wbd-modal-note { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin-top: 14px; padding: 18px 16px; border-radius: 12px; border: 1px dashed var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.7; }
.wbd-modal-note svg { color: var(--dsw-alias-brand-primary); }
.wbd-modal-note-excerpt { color: var(--dsw-alias-label-primary); white-space: pre-wrap; overflow-wrap: anywhere; }
.wbd-modal-meta { margin-top: 13px; display: flex; flex-direction: column; border-top: 1px solid var(--dsw-alias-border-l1); }
.wbd-meta-row { display: grid; grid-template-columns: 98px minmax(0, 1fr); gap: 12px; align-items: start; padding: 9px 0; border-bottom: 1px solid color-mix(in srgb, var(--dsw-alias-border-l1) 72%, transparent); }
.wbd-meta-row:last-child { border-bottom: 0; }
.wbd-meta-label { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.65; }
.wbd-meta-value { display: flex; flex-wrap: wrap; align-items: center; gap: 7px 9px; min-width: 0; color: var(--dsw-alias-label-primary); font-size: 12.5px; line-height: 1.65; overflow-wrap: anywhere; word-break: break-word; }
.wbd-meta-value .wbd-mono { color: var(--dsw-alias-label-secondary); }
.wbd-path-row { display: flex; flex-direction: column; align-items: flex-start; gap: 7px; width: 100%; min-width: 0; }
.wbd-path-code { display: block; max-width: 100%; padding: 5px 8px; border-radius: 7px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.3px; line-height: 1.6; overflow-wrap: anywhere; word-break: break-all; }

/* footer, toast, boot */
.wbd-footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px 22px; padding-top: 15px; border-top: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.55; }
.wbd-footer-path { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; min-width: 0; }
.wbd-footer-label { font-weight: 600; }
.wbd-footer-path code { max-width: min(480px, 64vw); padding: 3px 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border-radius: 6px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.3px; }
.wbd-footer-privacy { font-size: 11.5px; opacity: .9; }
.wbd-toast {
  position: fixed; right: 24px; bottom: 24px; z-index: 80; display: flex; align-items: flex-start; gap: 9px;
  max-width: min(450px, calc(100vw - 32px)); padding: 11px 14px; border-radius: 12px;
  border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary);
  box-shadow: 0 14px 44px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);
  font-size: 12.8px; line-height: 1.62;
}
.wbd-toast svg { flex: 0 0 auto; margin-top: 2px; color: var(--dsw-alias-brand-primary); }
.wbd-toast[data-tone="success"] svg { color: var(--dsw-alias-state-success-primary); }
.wbd-toast[data-tone="warn"] svg { color: var(--dsw-alias-state-warn-primary); }
.wbd-toast[data-tone="error"] svg { color: var(--dsw-alias-state-error-primary); }
.wbd-boot { min-height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 40px 24px; text-align: center; }
.wbd-boot-mark { width: 50px; height: 50px; display: grid; place-items: center; border-radius: 15px; border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-1)); }
.wbd-boot h1 { font-size: 20px; font-weight: 680; letter-spacing: -0.02em; }
.wbd-boot-loading { display: inline-flex; align-items: center; gap: 9px; color: var(--dsw-alias-label-secondary); font-size: 13px; }
.wbd-spinner { width: 18px; height: 18px; border-radius: 50%; border: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent); border-top-color: var(--dsw-alias-brand-primary); animation: wbd-spin .8s linear infinite; }
.wbd-boot-error { display: flex; flex-direction: column; align-items: center; gap: 8px; max-width: 480px; padding: 18px 20px; border-radius: 15px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-state-error-primary); font-size: 13px; line-height: 1.6; }
.wbd-boot-error p { color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }

/* accounts and daily automations */
.wbd-btn.is-danger {
  color: var(--dsw-alias-state-error-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 38%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, var(--dsw-alias-bg-layer-1));
}
.wbd-btn.is-danger:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 15%, var(--dsw-alias-bg-layer-1));
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 52%, var(--dsw-alias-border-l1));
}
.wbd-account-chip {
  display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent);
  color: var(--dsw-alias-brand-primary); font-size: 11px; font-weight: 600; line-height: 1.55;
}
.wbd-form-notice {
  display: flex; align-items: flex-start; gap: 7px; padding: 9px 11px; border-radius: 9px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-label-secondary); font-size: 12.4px; line-height: 1.6;
}
.wbd-form-notice svg { flex: 0 0 auto; margin-top: 2px; color: var(--dsw-alias-brand-primary); }
.wbd-form-notice.is-warn { border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 32%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, var(--dsw-alias-bg-layer-1)); }
.wbd-form-notice.is-warn svg { color: var(--dsw-alias-state-warn-primary); }
.wbd-warning-box {
  display: flex; align-items: flex-start; flex-wrap: wrap; gap: 8px 10px; padding: 10px 11px; border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 32%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-label-primary); font-size: 12.4px; line-height: 1.6;
}
.wbd-warning-box > svg { flex: 0 0 auto; margin-top: 2px; color: var(--dsw-alias-state-warn-primary); }
.wbd-warning-box > span { flex: 1 1 190px; min-width: 0; }
.wbd-list-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
.wbd-list-head h3 { font-size: 15px; font-weight: 650; letter-spacing: -0.01em; line-height: 1.45; }
.wbd-accounts-card { padding: 18px 19px 18px; }
.wbd-account-list { display: flex; flex-direction: column; gap: 10px; }
.wbd-account {
  padding: 14px 14px 12px; border-radius: 14px; border: 1px solid var(--dsw-alias-border-l1);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 56%, var(--dsw-alias-bg-layer-1));
}
.wbd-account[data-status="ready"] { border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 26%, var(--dsw-alias-border-l1)); }
.wbd-account-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.wbd-account-who { display: flex; align-items: center; gap: 9px; min-width: 0; }
.wbd-account-names { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.wbd-account-names strong { font-size: 14px; font-weight: 650; line-height: 1.5; overflow-wrap: anywhere; }
.wbd-account-alias { color: var(--dsw-alias-label-secondary); font-size: 11.8px; line-height: 1.45; overflow-wrap: anywhere; }
.wbd-account-status { display: inline-flex; align-items: center; gap: 5px; flex: 0 0 auto; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); font-size: 11.2px; font-weight: 620; line-height: 1.55; }
.wbd-account-status[data-s="ready"] { color: var(--dsw-alias-state-success-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 30%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 9%, var(--dsw-alias-bg-layer-1)); }
.wbd-account-status[data-s="expired"] { color: var(--dsw-alias-state-error-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, var(--dsw-alias-bg-layer-1)); }
.wbd-account-note { margin-top: 9px; color: var(--dsw-alias-label-secondary); font-size: 12.3px; line-height: 1.6; overflow-wrap: anywhere; }
.wbd-account-meta { display: flex; flex-direction: column; gap: 4px; margin-top: 9px; color: var(--dsw-alias-label-secondary); font-size: 11.8px; line-height: 1.55; }
.wbd-account-err { display: inline-flex; align-items: flex-start; gap: 5px; color: var(--dsw-alias-state-warn-primary); overflow-wrap: anywhere; }
.wbd-account-err svg { flex: 0 0 auto; margin-top: 2px; }
.wbd-account-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 11px; }
.wbd-account-edit { display: flex; flex-direction: column; gap: 11px; margin-top: 12px; }
.wbd-account-edit .wbd-account-actions { margin-top: 0; }
.wbd-auto-list { display: flex; flex-direction: column; gap: 10px; }
.wbd-auto-card {
  padding: 14px 14px 12px; border-radius: 14px; border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1); min-width: 0;
}
.wbd-auto-card[data-runtime="active"] { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, var(--dsw-alias-border-l1)); }
.wbd-auto-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.wbd-auto-badge { display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 620; line-height: 1.6; white-space: nowrap; }
.wbd-auto-badge[data-runtime="active"] { color: var(--dsw-alias-brand-primary); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-bg-layer-2)); }
.wbd-auto-badge[data-runtime="missing"] { color: var(--dsw-alias-state-warn-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 30%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, var(--dsw-alias-bg-layer-2)); }
.wbd-auto-title { margin-top: 8px; font-size: 14px; font-weight: 650; line-height: 1.5; letter-spacing: -0.01em; overflow-wrap: anywhere; }
.wbd-auto-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 11px; margin-top: 7px; color: var(--dsw-alias-label-secondary); font-size: 11.8px; line-height: 1.5; }
.wbd-auto-meta span { display: inline-flex; align-items: center; gap: 4px; min-width: 0; overflow-wrap: anywhere; }
.wbd-auto-meta svg { flex: 0 0 auto; }
.wbd-auto-topic { display: flex; align-items: flex-start; gap: 5px; margin-top: 7px; color: var(--dsw-alias-label-secondary); font-size: 11.8px; line-height: 1.55; min-width: 0; overflow-wrap: anywhere; }
.wbd-auto-topic svg { flex: 0 0 auto; margin-top: 2px; }
.wbd-auto-preview {
  margin-top: 8px; padding: 8px 10px; border-radius: 9px; border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary);
  font-size: 12.3px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere;
  max-height: 118px; overflow: auto;
}
.wbd-auto-runtime { display: flex; flex-direction: column; gap: 3px; margin-top: 9px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.55; }
.wbd-auto-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 11px; }
.wbd-auto-card .wbd-form-error { margin-top: 9px; }

@keyframes wbd-spin { to { transform: rotate(360deg); } }
@keyframes wbd-pulse {
  0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--dsw-alias-brand-primary) 34%, transparent); opacity: 1; }
  50% { box-shadow: 0 0 0 4px color-mix(in srgb, var(--dsw-alias-brand-primary) 0%, transparent); opacity: .78; }
}

@media (max-width: 980px) {
  .wbd-shell { padding: 22px 22px 24px; }
  .wbd-hero { grid-template-columns: minmax(0, 1fr); gap: 20px; padding: 26px 24px; }
  .wbd-hero-flow { max-width: 620px; }
  .wbd-feature-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wbd-feature:last-child { grid-column: 1 / -1; min-height: 0; }
  .wbd-case-mini-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wbd-stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wbd-two { grid-template-columns: minmax(0, 1fr); }
  .wbd-side-stack { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; }
}
@media (hover: none) {
  .wbd-ev-zoom { opacity: .95; transform: none; }
}
@media (max-width: 700px) {
  .wbd-shell { padding: 18px 15px 22px; gap: 15px; }
  .wbd-top { align-items: flex-start; }
  .wbd-top-copy h1 { font-size: 20px; }
  .wbd-top-tools { justify-content: flex-start; }
  .wbd-hero { padding: 22px 18px; border-radius: 19px; }
  .wbd-hero-title { font-size: 30px; }
  .wbd-hero-desc { font-size: 13.5px; }
  .wbd-feature-grid { grid-template-columns: minmax(0, 1fr); }
  .wbd-feature:last-child { grid-column: auto; }
  .wbd-feature { min-height: 0; }
  .wbd-form-card { padding: 18px 16px 17px; border-radius: 16px; }
  .wbd-form-head h2, .wbd-archive-head h2 { font-size: 21px; }
  .wbd-form-grid { grid-template-columns: minmax(0, 1fr); }
  .wbd-form-grid.is-three { grid-template-columns: minmax(0, 1fr); }
  .wbd-case-mini-list { grid-template-columns: minmax(0, 1fr); }
  .wbd-case-evidence { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wbd-side-stack { display: flex; }
  .wbd-side-card { padding: 16px 15px; }
  .wbd-tab { padding: 9px 9px 10px; font-size: 12.8px; }
  .wbd-tab svg { display: none; }
  .wbd-segment-btn { padding: 0 9px; font-size: 12px; }
  .wbd-form-foot .wbd-btn.is-lg { width: 100%; }
  .wbd-form-foot-hint { max-width: none; }
  .wbd-job-main { padding: 13px 13px 11px 16px; }
  .wbd-job-actions { padding: 9px 11px 10px 16px; }
  .wbd-ev-grid { grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 11px; }
  .wbd-record { padding: 13px 14px 12px; }
  .wbd-modal-backdrop { padding: 12px; }
  .wbd-modal { padding: 15px 14px 16px; max-height: calc(100vh - 24px); border-radius: 16px; }
  .wbd-meta-row { grid-template-columns: minmax(0, 1fr); gap: 3px; }
  .wbd-toast { right: 12px; bottom: 12px; }
}
@media (max-width: 430px) {
  .wbd-stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
  .wbd-stat { padding: 12px 12px; }
  .wbd-stat-value { font-size: 22px; }
  .wbd-engine { height: 30px; padding: 0 9px; font-size: 11.5px; }
  .wbd-tabs { gap: 0; }
  .wbd-tab { padding-left: 8px; padding-right: 8px; }
  .wbd-ev-grid { grid-template-columns: minmax(0, 1fr); }
  .wbd-footer-path code { max-width: 88vw; }
  .wbd-segment.is-mode .wbd-segment-btn { flex: 1 1 100%; }
}
/* visual identity: campaign field journal */
.wbd-root {
  --wbd-serif: Georgia, "Noto Serif SC", "Source Han Serif SC", "Songti SC", "SimSun", serif;
  --wbd-sans: "Avenir Next", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  --wbd-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --wbd-card: var(--dsw-alias-bg-layer-1);
  --wbd-card-2: var(--dsw-alias-bg-layer-2);
  --wbd-rule: color-mix(in srgb, var(--dsw-alias-border-l1) 84%, transparent);
  --wbd-signal: var(--dsw-alias-brand-primary);
  --wbd-signal-soft: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-bg-layer-1));
  --wbd-signal-line: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, var(--dsw-alias-border-l1));
  font-family: var(--wbd-sans);
  background-color: var(--dsw-alias-bg-base);
  background-image:
    radial-gradient(980px 320px at 100% -90px, color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent), transparent 72%),
    radial-gradient(760px 420px at -10% 22%, color-mix(in srgb, var(--dsw-alias-brand-primary) 4%, transparent), transparent 70%),
    linear-gradient(to right, color-mix(in srgb, var(--dsw-alias-border-l1) 17%, transparent) 1px, transparent 1px),
    linear-gradient(to bottom, color-mix(in srgb, var(--dsw-alias-border-l1) 13%, transparent) 1px, transparent 1px);
  background-size: auto, auto, 54px 54px, 54px 54px;
  background-position: 0 0, 0 0, -1px -1px, -1px -1px;
}
.wbd-shell { max-width: 1220px; padding: 24px 34px 28px; gap: 16px; }

.wbd-top { align-items: flex-end; padding-bottom: 15px; border-bottom: 1px solid var(--wbd-rule); }
.wbd-top-main { gap: 14px; }
.wbd-brandmark {
  width: 46px; height: 46px; flex-basis: 46px; border-radius: 13px 13px 13px 4px;
  background: linear-gradient(145deg, color-mix(in srgb, var(--wbd-signal) 18%, var(--wbd-card)) 0%, var(--wbd-card) 72%);
  border: 1px solid var(--wbd-signal-line);
  box-shadow: 0 2px 0 color-mix(in srgb, var(--wbd-signal) 16%, transparent);
}
.wbd-top-copy h1 { font-family: var(--wbd-serif); font-size: 28px; font-weight: 700; letter-spacing: .015em; line-height: 1.12; }
.wbd-top-copy p { margin-top: 5px; color: var(--dsw-alias-label-secondary); font-size: 12.5px; letter-spacing: .025em; }
.wbd-engine { height: 30px; border-radius: 8px; background: var(--wbd-card); border-color: var(--wbd-rule); }
.wbd-iconbtn { border-radius: 9px; background: var(--wbd-card); border-color: var(--wbd-rule); }

.wbd-tabs {
  position: sticky; top: 0; z-index: 7; gap: 3px; padding: 5px 6px; margin-top: -2px;
  border: 1px solid var(--wbd-rule); border-radius: 13px;
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 88%, transparent);
  backdrop-filter: blur(12px);
  box-shadow: 0 10px 24px -22px color-mix(in srgb, var(--dsw-alias-label-primary) 60%, transparent);
}
.wbd-tab {
  min-height: 36px; padding: 8px 13px 9px; margin-bottom: 0; border: 0; border-radius: 8px;
  font-size: 13px; font-weight: 560; letter-spacing: .01em; scroll-margin-top: 16px;
}
.wbd-tab:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--wbd-card-2) 78%, transparent); }
.wbd-tab[data-active="true"] {
  color: var(--wbd-signal); background: var(--wbd-signal-soft); font-weight: 660;
  box-shadow: inset 0 -2px 0 var(--wbd-signal);
}
.wbd-tab-badge { border-radius: 6px; background: var(--wbd-signal); color: var(--wbd-card); border: 0; padding: 0 5px; }

.wbd-hero {
  position: relative; overflow: hidden; grid-template-columns: minmax(0, 1.24fr) minmax(306px, 0.86fr);
  gap: 30px; padding: 34px 34px 31px; border: 1px solid var(--wbd-rule); border-radius: 24px 24px 24px 7px;
  background:
    linear-gradient(132deg, color-mix(in srgb, var(--wbd-signal) 12%, var(--wbd-card)) 0%, var(--wbd-card) 46%, color-mix(in srgb, var(--wbd-card-2) 84%, var(--wbd-card)) 100%);
  box-shadow: 0 26px 54px -42px color-mix(in srgb, var(--dsw-alias-label-primary) 62%, transparent);
}
.wbd-hero::before {
  content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 6px;
  background: linear-gradient(to bottom, var(--wbd-signal) 0%, color-mix(in srgb, var(--wbd-signal) 16%, transparent) 100%);
}
.wbd-hero::after {
  content: "声"; position: absolute; right: 24px; bottom: -46px; pointer-events: none;
  font-family: var(--wbd-serif); font-size: 196px; font-weight: 700; line-height: 1;
  color: color-mix(in srgb, var(--wbd-signal) 7%, transparent);
}
.wbd-hero-copy, .wbd-hero-flow { position: relative; z-index: 1; }
.wbd-hero-copy { padding-left: 5px; }
.wbd-kicker { color: var(--wbd-signal); font-size: 12px; font-weight: 660; letter-spacing: .12em; }
.wbd-kicker-line { width: 28px; }
.wbd-hero-title {
  margin-top: 17px; font-family: var(--wbd-serif); font-size: clamp(34px, 4.2vw, 50px);
  line-height: 1.18; font-weight: 700; letter-spacing: -.005em;
}
.wbd-hero-em { color: var(--wbd-signal); }
.wbd-hero-desc { margin-top: 17px; max-width: 600px; font-size: 14px; line-height: 1.9; }
.wbd-hero-actions { gap: 9px; margin-top: 24px; }
.wbd-hero-flow {
  position: relative; align-self: stretch; padding: 20px 20px 17px; border: 1px solid var(--wbd-signal-line);
  border-radius: 16px 16px 16px 5px;
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 56%, transparent);
  box-shadow: inset 0 1px 0 color-mix(in srgb, var(--wbd-card) 72%, transparent);
  backdrop-filter: blur(5px);
}
.wbd-hero-flow::before, .wbd-hero-flow::after {
  content: ""; position: absolute; top: 50%; width: 13px; height: 13px; margin-top: -7px; border-radius: 50%;
  background: var(--wbd-card); border: 1px solid var(--wbd-signal-line);
}
.wbd-hero-flow::before { left: -7px; }
.wbd-hero-flow::after { right: -7px; }
.wbd-flow-title { color: var(--dsw-alias-label-primary); font-family: var(--wbd-serif); font-size: 14px; font-weight: 700; letter-spacing: .04em; }
.wbd-flow-engine { padding: 2px 8px; border-radius: 5px; border-color: var(--wbd-rule); font-family: var(--wbd-mono); font-size: 11px; }
.wbd-flow-list { margin-top: 15px; }
.wbd-flow-step { grid-template-columns: 36px minmax(0, 1fr); gap: 12px; padding: 11px 0; }
.wbd-flow-num {
  width: 34px; height: 34px; border-radius: 50%;
  background: var(--wbd-signal-soft); border: 1px solid var(--wbd-signal-line);
  color: var(--wbd-signal); font-family: var(--wbd-serif); font-size: 13px; font-weight: 700;
}
.wbd-flow-copy strong { font-family: var(--wbd-serif); font-size: 15.5px; font-weight: 700; letter-spacing: .015em; }
.wbd-flow-copy span { font-size: 12.2px; line-height: 1.62; }
.wbd-flow-note { margin-top: 10px; padding-top: 13px; }

.wbd-btn { border-radius: 10px; letter-spacing: .01em; }
.wbd-btn.is-lg { height: 42px; padding: 0 19px; border-radius: 11px; }
.wbd-btn.is-primary {
  background: linear-gradient(180deg, color-mix(in srgb, var(--wbd-signal) 15%, var(--wbd-card)) 0%, color-mix(in srgb, var(--wbd-signal) 9%, var(--wbd-card)) 100%);
  border-color: color-mix(in srgb, var(--wbd-signal) 42%, var(--wbd-border, var(--dsw-alias-border-l1)));
  box-shadow: 0 6px 16px -12px color-mix(in srgb, var(--wbd-signal) 75%, transparent);
}
.wbd-btn.is-public {
  background: linear-gradient(180deg, color-mix(in srgb, var(--dsw-alias-state-warn-primary) 16%, var(--wbd-card)) 0%, color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, var(--wbd-card)) 100%);
}

.wbd-quick-launch {
  margin-top: 16px; padding: 12px 4px; border: 0; border-top: 1px dashed var(--wbd-rule);
  border-bottom: 1px dashed var(--wbd-rule); border-radius: 0; background: transparent; gap: 8px;
}
.wbd-quick-label { color: var(--dsw-alias-label-primary); font-family: var(--wbd-serif); font-size: 13px; font-weight: 700; letter-spacing: .03em; }
.wbd-quick-btn {
  min-height: 31px; padding: 0 12px; border-radius: 999px; background: var(--wbd-card);
  border-color: var(--wbd-rule); color: var(--dsw-alias-label-secondary); box-shadow: 0 1px 0 var(--wbd-rule);
}
.wbd-quick-btn:hover { color: var(--wbd-signal); border-color: var(--wbd-signal-line); background: var(--wbd-signal-soft); }

.wbd-feature-grid {
  grid-template-columns: 1.14fr 0.98fr 0.88fr; gap: 0; overflow: hidden;
  margin-top: 18px; border: 1px solid var(--wbd-rule); border-radius: 20px 20px 20px 6px;
  background: var(--wbd-card);
  box-shadow: 0 22px 42px -36px color-mix(in srgb, var(--dsw-alias-label-primary) 55%, transparent);
}
.wbd-feature { min-height: 0; padding: 23px 23px 20px; border: 0; border-radius: 0; background: transparent; transition: background .18s ease; }
.wbd-feature + .wbd-feature { border-left: 1px solid var(--wbd-rule); }
.wbd-feature.is-primary {
  border: 0; background: linear-gradient(180deg, color-mix(in srgb, var(--wbd-signal) 8%, var(--wbd-card)) 0%, var(--wbd-card) 78%);
  box-shadow: inset 0 3px 0 var(--wbd-signal);
}
.wbd-feature:hover { border-color: transparent; transform: none; background: color-mix(in srgb, var(--wbd-signal) 3.5%, var(--wbd-card)); }
.wbd-feature.is-primary:hover { background: linear-gradient(180deg, color-mix(in srgb, var(--wbd-signal) 11%, var(--wbd-card)) 0%, var(--wbd-card) 82%); }
.wbd-feature-kicker { color: var(--wbd-signal); font-size: 11.2px; letter-spacing: .06em; }
.wbd-feature h3, .wbd-feature .wbd-feature-kicker + h3 {
  font-family: var(--wbd-serif); margin-top: 7px; font-size: 23px; font-weight: 700; letter-spacing: .015em; line-height: 1.3;
}
.wbd-feature-desc { font-size: 12.9px; line-height: 1.78; }
.wbd-feature-list { margin-top: 13px; gap: 7px; }
.wbd-feature-list li { font-size: 12px; line-height: 1.62; }
.wbd-feature-list svg { color: var(--wbd-signal); }
.wbd-feature-status { margin-top: 11px; border-radius: 7px; padding: 3px 9px; font-size: 11px; background: var(--wbd-card-2); }
.wbd-feature-link { margin-top: 16px; font-weight: 660; letter-spacing: .01em; }

.wbd-alert-band {
  margin-top: 16px; padding: 13px 16px 13px 15px; border-radius: 12px 12px 12px 4px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 23%, var(--wbd-rule));
  border-left: 4px solid var(--dsw-alias-state-warn-primary);
  background: linear-gradient(90deg, color-mix(in srgb, var(--dsw-alias-state-warn-primary) 6%, var(--wbd-card)) 0%, var(--wbd-card) 72%);
}
.wbd-alert-title { font-family: var(--wbd-serif); font-size: 13px; letter-spacing: .03em; }

.wbd-section { margin-top: 26px; }
.wbd-section-head { margin-bottom: 13px; }
.wbd-section-head h3 { font-family: var(--wbd-serif); font-size: 19px; font-weight: 700; letter-spacing: .02em; }
.wbd-section-head p { max-width: 760px; font-size: 12.3px; line-height: 1.65; }

.wbd-case-mini-list {
  gap: 0; overflow: hidden; border: 1px solid var(--wbd-rule); border-radius: 16px 16px 16px 5px; background: var(--wbd-card);
}
.wbd-case-mini { padding: 16px 17px 15px; border: 0; border-radius: 0; background: transparent; box-shadow: inset 0 3px 0 transparent; }
.wbd-case-mini + .wbd-case-mini { border-left: 1px solid var(--wbd-rule); }
.wbd-case-mini[data-severity="high"] { box-shadow: inset 0 3px 0 var(--dsw-alias-state-warn-primary); }
.wbd-case-mini[data-severity="medium"] { box-shadow: inset 0 3px 0 color-mix(in srgb, var(--wbd-signal) 55%, transparent); }
.wbd-case-mini:hover { border-color: transparent; background: var(--wbd-signal-soft); }
.wbd-case-mini-title { font-family: var(--wbd-serif); font-size: 15.5px; font-weight: 700; line-height: 1.42; letter-spacing: .01em; }
.wbd-case-mini-badge { border-radius: 6px; font-size: 10.5px; }
.wbd-case-mini-empty { border-style: dashed; border-color: var(--wbd-rule); border-radius: 14px 14px 14px 4px; background: var(--wbd-card); }

.wbd-stat-grid { gap: 0; margin-top: 19px; border-top: 1px solid var(--wbd-rule); border-bottom: 1px solid var(--wbd-rule); }
.wbd-stat { padding: 16px 19px 15px; border: 0; border-radius: 0; background: transparent; }
.wbd-stat + .wbd-stat { border-left: 1px solid var(--wbd-rule); }
.wbd-stat-head { font-size: 11.8px; letter-spacing: .025em; }
.wbd-stat-value { margin-top: 5px; font-family: var(--wbd-serif); font-size: 31px; font-weight: 700; letter-spacing: 0; }
.wbd-stat-sub { margin-top: 3px; font-size: 11.2px; }

.wbd-card {
  border: 1px solid var(--wbd-rule); border-radius: 19px 19px 19px 6px; background: var(--wbd-card);
  box-shadow: 0 20px 42px -38px color-mix(in srgb, var(--dsw-alias-label-primary) 58%, transparent);
}
.wbd-form-card { padding: 26px 28px 22px; }
.wbd-form-head h2, .wbd-archive-head h2 { font-family: var(--wbd-serif); font-size: 27px; font-weight: 700; letter-spacing: .01em; line-height: 1.3; }
.wbd-form-head p, .wbd-archive-head p { font-size: 12.8px; line-height: 1.75; }
.wbd-eyebrow { color: var(--wbd-signal); font-size: 11px; font-weight: 660; letter-spacing: .1em; text-transform: none; }
.wbd-form-body { margin-top: 21px; gap: 16px; }
.wbd-label { font-size: 12.4px; font-weight: 630; }
.wbd-input, .wbd-select, .wbd-textarea {
  border: 1px solid var(--wbd-rule); border-radius: 10px;
  background: color-mix(in srgb, var(--wbd-card-2) 78%, var(--wbd-card));
}
.wbd-input, .wbd-select { height: 40px; }
.wbd-textarea { padding: 11px 13px; }
.wbd-input:hover, .wbd-select:hover, .wbd-textarea:hover { border-color: color-mix(in srgb, var(--wbd-signal) 26%, var(--wbd-rule)); }
.wbd-input:focus, .wbd-select:focus, .wbd-textarea:focus {
  border-color: var(--wbd-signal); box-shadow: 0 0 0 3px color-mix(in srgb, var(--wbd-signal) 12%, transparent);
  background: var(--wbd-card);
}
.wbd-form-foot { margin-top: 22px; padding-top: 17px; }
.wbd-form-note, .wbd-form-foot-hint { line-height: 1.62; }
.wbd-side-card { padding: 20px 21px 18px; border-radius: 16px 16px 16px 5px; background: var(--wbd-card); }
.wbd-side-card h3 { font-family: var(--wbd-serif); font-size: 16px; font-weight: 700; letter-spacing: .02em; }
.wbd-step-num { border-radius: 50%; border-color: var(--wbd-signal-line); background: var(--wbd-signal-soft); color: var(--wbd-signal); font-family: var(--wbd-serif); font-size: 11px; }
.wbd-side-head h3 { font-family: var(--wbd-serif); font-size: 15px; font-weight: 700; letter-spacing: .02em; }

.wbd-job, .wbd-record, .wbd-auto-card, .wbd-ev-card, .wbd-case-card {
  border-color: var(--wbd-rule); background: var(--wbd-card);
  box-shadow: 0 12px 26px -30px color-mix(in srgb, var(--dsw-alias-label-primary) 58%, transparent);
}
.wbd-job { border-radius: 15px; }
.wbd-record { border-radius: 15px; }
.wbd-auto-card, .wbd-case-card { border-radius: 17px 17px 17px 5px; }
.wbd-ev-card { border-radius: 14px 14px 14px 4px; }
.wbd-case-title { font-family: var(--wbd-serif); font-size: 17px; font-weight: 700; line-height: 1.42; letter-spacing: .01em; }
.wbd-case-block { border-color: var(--wbd-rule); background: color-mix(in srgb, var(--wbd-card-2) 80%, var(--wbd-card)); }
.wbd-case-block.is-response { background: linear-gradient(120deg, color-mix(in srgb, var(--wbd-signal) 7%, var(--wbd-card-2)) 0%, var(--wbd-card-2) 100%); border-color: var(--wbd-signal-line); }
.wbd-case-block-label { color: var(--wbd-signal); font-size: 10.8px; letter-spacing: .07em; }
.wbd-case-badge { border-radius: 6px; }

.wbd-launch-head, .wbd-settings-band {
  border: 1px solid var(--wbd-rule); border-radius: 18px 18px 18px 5px;
  background: linear-gradient(132deg, color-mix(in srgb, var(--wbd-signal) 8%, var(--wbd-card)) 0%, var(--wbd-card) 62%);
}
.wbd-launch-copy h2, .wbd-settings-copy h2 { font-family: var(--wbd-serif); font-size: 22px; font-weight: 700; letter-spacing: .01em; }
.wbd-launch-mode { border-radius: 9px; border-color: var(--wbd-rule); background: color-mix(in srgb, var(--wbd-card-2) 70%, var(--wbd-card)); }
.wbd-launch-mode[data-active="true"] { border-color: var(--wbd-signal-line); box-shadow: inset 0 -2px 0 var(--wbd-signal); }
.wbd-settings-fact { border-radius: 9px; border-color: var(--wbd-rule); background: color-mix(in srgb, var(--wbd-card-2) 66%, var(--wbd-card)); }
.wbd-settings-fact strong { font-family: var(--wbd-serif); font-size: 16px; font-weight: 700; }

.wbd-subtab[data-active="true"] { background: var(--wbd-signal-soft); border-radius: 8px 8px 0 0; }
.wbd-empty { border-radius: 15px 15px 15px 5px; border-color: var(--wbd-rule); background: color-mix(in srgb, var(--wbd-card-2) 55%, transparent); }
.wbd-footer { border-top-color: var(--wbd-rule); }

@keyframes wbd-panel-in {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}
.wbd-tabpanel:not([hidden]) { animation: wbd-panel-in .28s ease-out; }

@media (max-width: 980px) {
  .wbd-shell { padding: 22px 22px 24px; }
  .wbd-hero { grid-template-columns: minmax(0, 1fr); gap: 20px; padding: 28px 26px; }
  .wbd-hero::after { right: 8px; bottom: -34px; font-size: 150px; }
  .wbd-hero-flow { max-width: 620px; }
  .wbd-feature-grid { grid-template-columns: minmax(0, 1fr); }
  .wbd-feature + .wbd-feature { border-left: 0; border-top: 1px solid var(--wbd-rule); }
  .wbd-feature.is-primary { box-shadow: inset 0 3px 0 var(--wbd-signal); }
  .wbd-case-mini-list { grid-template-columns: minmax(0, 1fr); }
  .wbd-case-mini + .wbd-case-mini { border-left: 0; border-top: 1px solid var(--wbd-rule); }
  .wbd-stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wbd-stat:nth-child(3) { border-left: 0; }
  .wbd-stat:nth-child(n+3) { border-top: 1px solid var(--wbd-rule); }
}
@media (max-width: 700px) {
  .wbd-shell { padding: 18px 15px 22px; gap: 14px; }
  .wbd-top { align-items: flex-start; padding-bottom: 12px; }
  .wbd-top-copy h1 { font-size: 23px; }
  .wbd-tabs { position: sticky; top: 0; padding: 4px; border-radius: 11px; }
  .wbd-tab { min-height: 34px; padding: 8px 9px; font-size: 12.4px; }
  .wbd-hero { padding: 24px 19px 21px; border-radius: 20px 20px 20px 5px; }
  .wbd-hero::after { display: none; }
  .wbd-hero-title { font-size: 32px; }
  .wbd-hero-desc { font-size: 13.3px; line-height: 1.8; }
  .wbd-feature-grid { grid-template-columns: minmax(0, 1fr); }
  .wbd-feature { padding: 20px 18px 18px; }
  .wbd-feature h3, .wbd-feature .wbd-feature-kicker + h3 { font-size: 21px; }
  .wbd-case-mini-list { grid-template-columns: minmax(0, 1fr); }
  .wbd-stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wbd-stat { padding: 14px 13px 13px; }
  .wbd-stat-value { font-size: 26px; }
  .wbd-form-card { padding: 20px 16px 18px; border-radius: 17px 17px 17px 5px; }
  .wbd-form-head h2, .wbd-archive-head h2 { font-size: 23px; }
  .wbd-launch-head, .wbd-settings-band { padding: 17px 15px; border-radius: 16px 16px 16px 5px; }
  .wbd-launch-copy h2, .wbd-settings-copy h2 { font-size: 20px; }
}

@media (prefers-reduced-motion: reduce) {
  .wbd-root *, .wbd-root *::before, .wbd-root *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; scroll-behavior: auto !important; }
}

/* mobile & DSH Go web-island ergonomics */
.wbd-root { -webkit-text-size-adjust: 100%; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
@media (pointer: coarse), (max-width: 700px) {
  .wbd-btn { min-height: 44px; }
  .wbd-btn.is-lg { min-height: 46px; }
  .wbd-btn.is-sm { min-height: 44px; padding-left: 12px; padding-right: 12px; }
  .wbd-iconbtn { width: 44px; height: 44px; flex-basis: 44px; }
  .wbd-tab { min-height: 44px; padding-top: 10px; padding-bottom: 10px; }
  .wbd-quick-btn, .wbd-launch-mode, .wbd-subtab, .wbd-segment-btn { min-height: 44px; }
  .wbd-input, .wbd-select { height: 46px; font-size: 16px; }
  .wbd-textarea { min-height: 128px; font-size: 16px; }
  .wbd-link-option { min-height: 44px; align-items: center; padding: 8px 6px; }
  .wbd-link-option input { width: 22px; height: 22px; margin-top: 0; }
  .wbd-case-mini { min-height: 44px; }
  .wbd-footer .wbd-btn.is-sm { min-height: 44px; }
}
@media (max-width: 700px) {
  .wbd-shell {
    padding-left: max(15px, env(safe-area-inset-left, 0px));
    padding-right: max(15px, env(safe-area-inset-right, 0px));
    padding-bottom: calc(22px + env(safe-area-inset-bottom, 0px));
  }
  .wbd-tabs { scrollbar-width: none; -ms-overflow-style: none; }
  .wbd-tabs::-webkit-scrollbar { display: none; }
  .wbd-toast { bottom: calc(12px + env(safe-area-inset-bottom, 0px)); max-width: calc(100vw - 24px); }
  .wbd-modal { max-height: calc(100dvh - 24px); }
  .wbd-form-head .wbd-btn.is-sm { align-self: flex-start; }
  .wbd-feature { padding-left: 17px; padding-right: 17px; }
  .wbd-case-mini { padding-left: 14px; padding-right: 14px; }
  .wbd-case-evidence { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .wbd-case-actions { gap: 7px; }
  .wbd-case-actions .wbd-record-spacer { flex-basis: 100%; height: 0; }
  .wbd-stat-sub { line-height: 1.55; }
}
@media (max-width: 430px) {
  .wbd-tabs { gap: 0; padding: 4px 3px; }
  .wbd-tab { flex: 1 1 0; min-width: 0; justify-content: center; gap: 4px; padding-left: 3px; padding-right: 3px; font-size: 11.8px; letter-spacing: 0; }
  .wbd-hero-title { font-size: 30px; }
  .wbd-shell { padding-left: max(12px, env(safe-area-inset-left, 0px)); padding-right: max(12px, env(safe-area-inset-right, 0px)); }
  .wbd-case-evidence { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wbd-form-foot { gap: 8px; }
  .wbd-form-foot .wbd-btn.is-lg { width: 100%; }
  .wbd-export-actions { flex-direction: column; align-items: stretch; }
  .wbd-export-actions .wbd-btn { width: 100%; }
}

/* Older iOS 15 / Android WebView fallbacks: no color-mix(), plain theme tokens only. */
@supports not (color: color-mix(in srgb, currentColor, transparent)) {
  .wbd-root { --wbd-rule: var(--dsw-alias-border-l1); --wbd-signal-soft: var(--dsw-alias-bg-layer-2); --wbd-signal-line: var(--dsw-alias-border-l2); background-image: none; }
  .wbd-top { border-bottom-color: var(--dsw-alias-border-l1); }
  .wbd-brandmark { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l1); box-shadow: none; }
  .wbd-tabs { background: var(--dsw-alias-bg-base); border-color: var(--dsw-alias-border-l1); box-shadow: none; backdrop-filter: none; }
  .wbd-tab:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
  .wbd-tab[data-active="true"] { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-brand-primary); }
  .wbd-tab-badge { background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-layer-1); }
  .wbd-hero { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l1); box-shadow: none; }
  .wbd-hero::before { background: var(--dsw-alias-brand-primary); }
  .wbd-hero::after { display: none; }
  .wbd-hero-flow { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l1); box-shadow: none; backdrop-filter: none; }
  .wbd-flow-num { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l1); color: var(--dsw-alias-brand-primary); }
  .wbd-btn { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l1); box-shadow: none; }
  .wbd-btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l2); }
  .wbd-btn.is-primary { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); box-shadow: none; }
  .wbd-btn.is-public { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-state-warn-primary); color: var(--dsw-alias-state-warn-primary); box-shadow: none; }
  .wbd-btn.is-primary:hover:not(:disabled), .wbd-btn.is-public:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-1); }
  .wbd-btn.is-quiet { background: transparent; border-color: transparent; color: var(--dsw-alias-label-secondary); box-shadow: none; }
  .wbd-quick-btn { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l1); box-shadow: none; }
  .wbd-quick-btn:hover { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l2); color: var(--dsw-alias-brand-primary); }
  .wbd-feature-grid { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l1); box-shadow: none; }
  .wbd-feature + .wbd-feature { border-left-color: var(--dsw-alias-border-l1); }
  .wbd-feature.is-primary { background: var(--dsw-alias-bg-layer-1); box-shadow: inset 0 3px 0 var(--dsw-alias-brand-primary); }
  .wbd-feature:hover, .wbd-feature.is-primary:hover { background: var(--dsw-alias-bg-layer-2); }
  .wbd-feature-status { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l1); }
  .wbd-alert-band { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l1); border-left-color: var(--dsw-alias-state-warn-primary); }
  .wbd-case-mini-list { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l1); }
  .wbd-case-mini + .wbd-case-mini { border-left-color: var(--dsw-alias-border-l1); }
  .wbd-case-mini:hover { background: var(--dsw-alias-bg-layer-2); }
  .wbd-case-mini[data-severity="high"] { box-shadow: inset 0 3px 0 var(--dsw-alias-state-warn-primary); }
  .wbd-case-mini[data-severity="medium"] { box-shadow: inset 0 3px 0 var(--dsw-alias-brand-primary); }
  .wbd-card, .wbd-job, .wbd-record, .wbd-auto-card, .wbd-side-card, .wbd-ev-card, .wbd-case-card, .wbd-case-mini-empty, .wbd-empty, .wbd-modal { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l1); box-shadow: none; }
  .wbd-case-mini-badge, .wbd-case-badge, .wbd-case-block, .wbd-case-record, .wbd-case-id { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l1); }
  .wbd-case-block.is-response { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-brand-primary); }
  .wbd-input, .wbd-select, .wbd-textarea, .wbd-input-accent { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l1); }
  .wbd-input:focus, .wbd-select:focus, .wbd-textarea:focus, .wbd-input-accent:focus-within { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 3px var(--dsw-alias-bg-layer-2); background: var(--dsw-alias-bg-layer-1); }
  .wbd-segment, .wbd-launch-mode, .wbd-launch-head, .wbd-settings-band, .wbd-settings-fact, .wbd-note, .wbd-form-notice { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l1); }
  .wbd-segment-btn[data-active="true"], .wbd-subtab[data-active="true"], .wbd-launch-mode[data-active="true"] { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l1); color: var(--dsw-alias-brand-primary); }
  .wbd-side-card.is-public { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-state-warn-primary); }
  .wbd-job::before { background: var(--dsw-alias-border-l2); }
  .wbd-job[data-status="running"]::before { background: var(--dsw-alias-brand-primary); }
  .wbd-job[data-status="done"]::before { background: var(--dsw-alias-state-success-primary); }
  .wbd-job[data-status="blocked"]::before { background: var(--dsw-alias-state-warn-primary); }
  .wbd-toast { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l1); }
}
`;

    /* ------------------------------------------------------------ mounting */

    async function dispatchToConversation(ctx, prompt) {
      try {
        const uiSession = typeof ctx.get === 'function' ? ctx.get('uiSession') : null;
        const source = uiSession && uiSession.adapter && uiSession.adapter.current;
        const binding = source && typeof source.getSnapshot === 'function' ? source.getSnapshot() : null;
        if (!binding || !binding.key) return false;
        const sessions = typeof ctx.get === 'function' ? ctx.get('sessions') : null;
        const scoped = (sessions && typeof sessions.scope === 'function' ? sessions.scope(binding.key) : null) || binding.ctx;
        let conversation = null;
        for (const candidate of [scoped, binding.ctx]) {
          if (!candidate || typeof candidate.get !== 'function') continue;
          const service = candidate.get('conversation');
          if (service && typeof service.send === 'function') { conversation = service; break; }
        }
        if (!conversation) return false;
        await conversation.send(String(prompt || ''));
        return true;
      } catch (err) {
        try { console.warn('[weibo-topic-desk] conversation dispatch unavailable', err); } catch { /* no console */ }
        return false;
      }
    }

    function attempt(label, fn) {
      try {
        return fn();
      } catch (err) {
        try { console.warn(`[weibo-topic-desk] ${label} failed`, err); } catch { /* no console */ }
        return undefined;
      }
    }

    function apply(ctx) {
      let t = (key) => T[key] || key;
      try {
        const locale = typeof ctx.get === 'function' ? ctx.get('locale') : null;
        if (locale && typeof locale.register === 'function' && typeof locale.bind === 'function') {
          ctx.effect(() => locale.register(LOCALE_NS, { zh: T, en: T }));
          t = locale.bind(LOCALE_NS);
        }
      } catch (err) {
        try { console.warn('[weibo-topic-desk] locale registration unavailable', err); } catch { /* no console */ }
      }

      const HostedApp = (slotProps) => h(App, {
        ...slotProps,
        t,
        dispatchToConversation: (text) => dispatchToConversation(ctx, text),
      });

      attempt('main-panel', () => ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID }, HostedApp)));
      attempt('sidebar-entry', () => ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 7,
        label: () => t('sidebar_label'),
      }, GuideIcon))));
    }

    return {
      inject: ['slots'],
      apply,
    };
  },
});
