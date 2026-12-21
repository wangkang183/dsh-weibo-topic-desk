import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const source = readFileSync(join(root, 'client.js'), 'utf8');

test('client copy dictionary covers every t() key and carries both baseline locales', () => {
  const block = source.match(/const T = \{([\s\S]*?)\n    \};/);
  assert.ok(block, 'T dictionary found');
  const keys = new Set([...block[1].matchAll(/^\s{6}([a-zA-Z0-9_]+):/gm)].map((match) => match[1]));
  const used = new Set([...source.matchAll(/\bt\('([^']+)'\)/g)].map((match) => match[1]));
  // Keys projected through metadata objects (tabs, type/status labels, runtime badges).
  const afterDictionary = source.slice(block.index + block[0].length);
  for (const match of afterDictionary.matchAll(/'([a-z][a-z0-9_]+)'/g)) {
    if (keys.has(match[1])) used.add(match[1]);
  }
  for (const match of source.matchAll(/purpose_\$\{[^}]+\}/g)) {
    for (const purpose of ['context', 'hit', 'result', 'blocked']) if (keys.has(`purpose_${purpose}`)) used.add(`purpose_${purpose}`);
  }
  for (const match of source.matchAll(/account_status_\$\{[^}]+\}/g)) {
    for (const status of ['pending', 'ready', 'expired']) if (keys.has(`account_status_${status}`)) used.add(`account_status_${status}`);
  }
  const missing = [...used].filter((key) => !keys.has(key));
  const unused = [...keys].filter((key) => !used.has(key));
  assert.deepEqual(missing, []);
  assert.deepEqual(unused, []);
});

test('client icon names are all defined', () => {
  const iconsBlock = source.match(/const ICONS = \{([\s\S]*?)\n    \};/);
  assert.ok(iconsBlock, 'ICONS dictionary found');
  const icons = new Set([...iconsBlock[1].matchAll(/^\s{6}([a-zA-Z0-9_]+):/gm)].map((match) => match[1]));
  const names = new Set();
  for (const match of source.matchAll(/icon:\s*'([a-z]+)'/g)) names.add(match[1]);
  for (const match of source.matchAll(/h\(Icon,\s*\{[^}]*?name:\s*'([a-z]+)'/g)) names.add(match[1]);
  for (const match of source.matchAll(/h\(Icon,\s*\{[^}]*?name:\s*[^,}]*\?\s*'([a-z]+)'\s*:\s*'([a-z]+)'/g)) {
    names.add(match[1]);
    names.add(match[2]);
  }
  for (const match of source.matchAll(/h\(Icon,\s*\{[^}]*?name:\s*props\.[a-z]+\s*\|\|\s*'([a-z]+)'/g)) names.add(match[1]);
  const missing = [...names].filter((name) => !icons.has(name));
  assert.deepEqual(missing, []);
});

test('client CSS uses only theme tokens for colors', () => {
  const css = source.match(/const CSS = `([\s\S]*?)`;/);
  assert.ok(css, 'CSS block found');
  assert.doesNotMatch(css[1], /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(css[1], /\brgba?\s*\(/);
  assert.doesNotMatch(css[1], /\bhsla?\s*\(/);
  assert.match(css[1], /var\(--dsw-alias-bg-base\)/);
  assert.match(css[1], /\.wbd-tabpanel\[hidden\]\s*\{\s*display:\s*none\s*!important/);
});

test('visual identity layer uses an editorial campaign ledger, not more identical cards', () => {
  const css = source.match(/const CSS = `([\s\S]*?)`;/)[1];
  assert.match(css, /visual identity: campaign field journal/);
  assert.match(css, /--wbd-serif:\s*Georgia, "Noto Serif SC"/);
  assert.match(css, /\.wbd-feature-grid \{[^}]*grid-template-columns: 1\.14fr 0\.98fr 0\.88fr/s);
  assert.match(css, /\.wbd-feature \+ \.wbd-feature \{ border-left: 1px solid var\(--wbd-rule\); \}/);
  assert.match(css, /\.wbd-hero::after \{\s*content: "声"/);
  assert.match(css, /\.wbd-tabs \{\s*position: sticky; top: 0;/);
  assert.match(css, /\.wbd-tabpanel:not\(\[hidden\]\) \{ animation: wbd-panel-in \.28s ease-out; \}/);
  assert.doesNotMatch(css, /wbd-panel-in \.28s ease-out both/);
});

test('mobile web-island ergonomics cover touch targets, safe areas and input zoom', () => {
  const css = source.match(/const CSS = `([\s\S]*?)`;/)[1];
  assert.match(css, /mobile & DSH Go web-island ergonomics/);
  assert.match(css, /@media \(pointer: coarse\), \(max-width: 700px\) \{/);
  assert.match(css, /\.wbd-btn \{ min-height: 44px; \}/);
  assert.match(css, /\.wbd-btn\.is-sm \{ min-height: 44px; padding-left: 12px; padding-right: 12px; \}/);
  assert.match(css, /\.wbd-iconbtn \{ width: 44px; height: 44px; flex-basis: 44px; \}/);
  assert.match(css, /\.wbd-input, \.wbd-select \{ height: 46px; font-size: 16px; \}/);
  assert.match(css, /\.wbd-textarea \{ min-height: 128px; font-size: 16px; \}/);
  assert.match(css, /env\(safe-area-inset-bottom, 0px\)/);
  assert.match(css, /max-height: calc\(100dvh - 24px\)/);
  assert.match(css, /\.wbd-root \{ -webkit-text-size-adjust: 100%;/);
});

test('mobile WebView fallbacks keep evidence export and image preview in-page', () => {
  const start = source.indexOf('function CasesTab(props)');
  const end = source.indexOf('/* -------------------------------------------------------- automations tab */');
  const casesBlock = source.slice(start, end);
  for (const term of ['exportPreview', 'downloadExport', 'copyExport', 'wbd-export-text', 'wbd-export-modal', 'setImagePreview(entry)', 'setExportPreview({ filename:', 'case_export_download', 'case_export_copy']) {
    assert.ok(casesBlock.includes(term), `cases tab should contain ${term}`);
  }
  assert.doesNotMatch(casesBlock, /linkedEvidence\.slice\(0, 6\)\.map\(\(entry\) => h\('a', \{/);
  assert.match(casesBlock, /onClick: \(\) => setImagePreview\(entry\)/);

  const css = source.match(/const CSS = `([\s\S]*?)`;/)[1];
  assert.match(css, /@supports not \(color: color-mix\(in srgb, currentColor, transparent\)\) \{/);
  assert.match(css, /--wbd-rule: var\(--dsw-alias-border-l1\); --wbd-signal-soft: var\(--dsw-alias-bg-layer-2\);/);
  assert.match(css, /\.wbd-export-actions \{ flex-direction: column; align-items: stretch; \}/);
  assert.match(css, /\.wbd-export-text \{/);
  assert.match(css, /\.wbd-export-image-wrap \{/);
});

test('DSH Go phone evidence is rendered as a text capture and never faked as a local image', () => {
  assert.match(source, /item\.kind === 'phone-screen' \? 'archive_open_phone_hint' : 'archive_open_hint'/);
  assert.match(source, /className: 'wbd-ev-thumb is-note'/);
  assert.match(source, /archive_phone_storage_note/);
  assert.match(source, /const linkedShots = linkedEvidence\.filter\(\(entry\) => entry\.archiveUrl\)/);
  assert.match(source, /linkedEvidence\.some\(\(entry\) => entry\.kind === 'phone-screen'\)/);
  assert.match(source, /evidence\.kind === 'phone-screen'/);
  assert.match(source, /手机屏幕截图：本体保留在 DSH Go 对话的工具结果中/);
  const css = source.match(/const CSS = `([\s\S]*?)`;/)[1];
  assert.match(css, /\.wbd-ev-thumb\.is-note \{/);
  assert.match(css, /\.wbd-modal-note \{/);
});

test('interactive confirmation resets on edits and submit validates a snapshot', () => {
  const start = source.indexOf('function InteractTab(props)');
  const end = source.indexOf('/* ---------------------------------------------------------- archive tab */');
  assert.ok(start > 0 && end > start);
  const block = source.slice(start, end);
  assert.match(block, /const editField = \(setter\) => \(event\) => \{[\s\S]*?setter\(event\.target\.value\);[\s\S]*?resetConfirm\(\);[\s\S]*?setError\(''\);/);
  assert.match(block, /const snapshot = \{[\s\S]*?postConfirm,[\s\S]*?likeConfirm,[\s\S]*?commentConfirm,/);
  assert.match(block, /const topic = validateTopic\(snapshot\.topicUrl, snapshot\.topicName, t\);/);
  assert.match(block, /if \(!snapshot\.postConfirm\)/);
  assert.match(block, /if \(!snapshot\.likeConfirm\)/);
  assert.match(block, /if \(!snapshot\.commentConfirm\)/);
  assert.doesNotMatch(block, /onChange: \(event\) => set(?:TopicUrl|TopicName|PostText|LikeUrl|LikeSnippet|CommentUrl|CommentSnippet|CommentText)/);
  assert.ok([...block.matchAll(/onChange: editField\(/g)].length >= 8);
  assert.equal([...source.matchAll(/field_one_of/g)].length - 1, 8); // declaration + eight topic fields across four forms
  assert.doesNotMatch(block, /topic_(?:url|name)_label'\), optional: t\('field_optional'\)/);
});

test('archive preview includes keyboard focus management and purpose display', () => {
  const start = source.indexOf('function ArchiveTab(props)');
  const end = source.indexOf('function metaKeyFor(type)');
  const block = source.slice(start, end);
  assert.match(block, /if \(closeBtnRef\.current && typeof closeBtnRef\.current\.focus === 'function'\) closeBtnRef\.current\.focus\(\)/);
  assert.match(block, /if \(event\.key === 'Escape'\)/);
  assert.match(block, /event\.key !== 'Tab'/);
  assert.match(block, /previous[\s\S]*?previous\.focus\(\)/);
  assert.match(block, /data-purpose/);
  assert.match(block, /purpose_\$\{/);
});

test('daily automation form resets confirmation on edits, validates a snapshot and requires a ready account', () => {
  const start = source.indexOf('function AutomationsTab(props)');
  const end = source.indexOf('/* ---------------------------------------------------------- archive tab */');
  assert.ok(start > 0 && end > start);
  const block = source.slice(start, end);
  assert.match(block, /confirmed: key === 'confirmed' \? Boolean\(value\) : false/);
  assert.match(block, /const snapshot = \{ \.\.\.form \};/);
  assert.match(block, /if \(!account\) \{ setError\(t\('auto_err_need_account'\)\); return; \}/);
  assert.match(block, /if \(account\.status !== 'ready'\) \{ setError\(t\('auto_account_not_ready'\)\); return; \}/);
  assert.match(block, /if \(!snapshot\.confirmed\) \{ setError\(t\('err_need_confirm'\)\); return; \}/);
  assert.match(block, /action: editingId \? 'update' : 'create'/);
  assert.match(block, /confirmed: true,/);
  assert.match(block, /automationRequest\(\{ action: 'toggle'/);
  assert.match(block, /automationRequest\(\{ action: 'delete'/);
  assert.match(block, /const \[notice, setNotice\] = useState\(''\);/);
  assert.match(block, /setField\('confirmed', event\.target\.checked\)/);
  assert.match(block, /const startDate = String\(snapshot\.startDate \|\| ''\)\.trim\(\);/);
  assert.match(block, /const endDate = String\(snapshot\.endDate \|\| ''\)\.trim\(\);/);
  assert.match(block, /if \(!isCalendarDate\(startDate\) \|\| !isCalendarDate\(endDate\)\)/);
  assert.match(block, /if \(startDate > endDate\)/);
  assert.match(block, /if \(endDate < dateInTimeZone\(timeZone, 0\)\)/);
  assert.match(block, /startDate,\n\s+endDate,/);
  assert.match(block, /type: 'date'/);
  assert.match(block, /auto_start_date_label/);
  assert.match(block, /auto_period_hint/);
  assert.match(block, /auto_badge_ended/);
  assert.match(block, /auto_btn_ended/);
  assert.match(block, /auto_ended_hint/);
  assert.match(block, /disabled: Boolean\(rowBusy\) \|\| unavailable/);
  assert.match(block, /auto_btn_unavailable/);
});

test('penetration form accepts keywords or sentiments, profile caps, and archive renders profile posts', () => {
  const start = source.indexOf('function PenetrateTab(props)');
  const end = source.indexOf('/* --------------------------------------------------------- interact tab */');
  assert.ok(start > 0 && end > start);
  const block = source.slice(start, end);
  assert.match(block, /SENTIMENT_SUGGESTIONS\.map/);
  assert.match(block, /parseKeywordInput\(sentiments\)/);
  assert.match(block, /if \(!parsedKeywords\.length && !parsedSentiments\.length\)/);
  assert.match(block, /sentiments: parsedSentiments/);
  assert.match(block, /maxProfiles: Number\(maxProfiles\)/);
  assert.match(block, /maxProfilePosts: Number\(maxProfilePosts\)/);
  assert.doesNotMatch(block, /scope/);
  assert.match(block, /wbd-suggest-chip/);
  const archive = source.slice(source.indexOf('function ContentCard(props)'), source.indexOf('function MetaRow(props)'));
  assert.match(archive, /kind === 'profile_post'/);
  assert.match(archive, /item\.matchedSentiments/);
  assert.match(archive, /item\.matchReason/);
  assert.match(archive, /item\.authorProfileUrl/);
  assert.match(archive, /item\.sourceCommentId/);
  assert.match(source, /kind: item\.kind \|\| 'post'/);
});

test('navigation is goal-driven: today → promotion / anti-smear / evidence, with settings centralised', () => {
  const tabsStart = source.indexOf('const TABS = [');
  const tabsEnd = source.indexOf('];', tabsStart);
  const tabsBlock = source.slice(tabsStart, tabsEnd + 2);
  const ids = [...tabsBlock.matchAll(/id: '([^']+)'/g)].map((match) => match[1]);
  assert.deepEqual(ids, ['today', 'promotion', 'cases', 'archive', 'settings']);
  assert.doesNotMatch(tabsBlock, /id: '(overview|launch|automations|browse|penetrate|interact|accounts)'/);

  const appStart = source.indexOf('function App(props)');
  const appEnd = source.indexOf('/* ------------------------------------------------------------------ css */');
  const appBlock = source.slice(appStart, appEnd);
  assert.match(appBlock, /const \[launchMode, setLaunchMode\] = useState\('browse'\)/);
  assert.match(appBlock, /const \[todayView, setTodayView\] = useState\('dashboard'\)/);
  assert.match(appBlock, /if \(nextTab === 'browse' \|\| nextTab === 'penetrate' \|\| nextTab === 'interact'\)/);
  assert.match(appBlock, /setLaunchMode\(nextTab\);/);
  assert.match(appBlock, /setTodayView\('launch'\);\s*target = 'today';/);
  assert.match(appBlock, /else if \(nextTab === 'overview' \|\| nextTab === 'today'\) \{\s*setTodayView\('dashboard'\);/);
  assert.match(appBlock, /else if \(nextTab === 'automations'\) \{\s*target = 'promotion';/);
  assert.match(appBlock, /else if \(nextTab === 'accounts'\) \{\s*target = 'settings';/);
  assert.match(appBlock, /id: 'wbd-panel-today'/);
  assert.match(appBlock, /id: 'wbd-panel-promotion'/);
  assert.match(appBlock, /id: 'wbd-panel-cases'/);
  assert.match(appBlock, /id: 'wbd-panel-settings'/);
  assert.doesNotMatch(appBlock, /id: 'wbd-panel-launch'|id: 'wbd-panel-overview'|id: 'wbd-panel-browse'|id: 'wbd-panel-penetrate'|id: 'wbd-panel-interact'|id: 'wbd-panel-accounts'/);
  assert.match(appBlock, /const handleLaunchCreated = useCallback/);
  assert.match(appBlock, /setTimeout\(\(\) => go\('today'\), 0\)/);
  assert.match(appBlock, /h\(CasesTab, \{ \.\.\.tabProps, applyState: setState, notify, go \}\)/);

  const launchStart = source.indexOf('function LaunchTab(props)');
  const launchEnd = source.indexOf('function SettingsTab(props)');
  const launchBlock = source.slice(launchStart, launchEnd);
  assert.match(launchBlock, /\{ id: 'browse', labelKey: 'tab_browse', icon: 'eye' \}/);
  assert.match(launchBlock, /\{ id: 'penetrate', labelKey: 'tab_penetrate', icon: 'scan' \}/);
  assert.match(launchBlock, /\{ id: 'interact', labelKey: 'tab_interact', icon: 'pen' \}/);
  assert.match(launchBlock, /h\(BrowseTab, props\)/);
  assert.match(launchBlock, /h\(PenetrateTab, props\)/);
  assert.match(launchBlock, /h\(InteractTab, props\)/);
  assert.match(launchBlock, /wbd-launch-mode/);
  assert.match(launchBlock, /t\('launch_back'\)/);

  const settingsEnd = source.indexOf('/* ---------------------------------------------------------- browse tab */');
  const settingsBlock = source.slice(launchEnd, settingsEnd);
  assert.match(settingsBlock, /h\(AccountsTab, props\)/);
  assert.match(settingsBlock, /settings_fact_scheduler/);
  assert.match(settingsBlock, /settings_fact_accounts/);
  assert.match(settingsBlock, /settings_fact_evidence/);
  assert.match(settingsBlock, /settings_fact_cases/);

  const todayStart = source.indexOf('function TodayTab(props)');
  const todayEnd = source.indexOf('/* ------------------------------------------------------- launch & settings */');
  const todayBlock = source.slice(todayStart, todayEnd);
  assert.match(todayBlock, /overview_alert_no_accounts/);
  assert.match(todayBlock, /overview_alert_scheduler_down/);
  assert.match(todayBlock, /overview_alert_blocked/);
  assert.match(todayBlock, /action: \(\) => go\('promotion'\)/);
  assert.match(todayBlock, /action: \(\) => go\('cases'\)/);
  assert.match(todayBlock, /action: \(\) => go\('settings'\)/);
  assert.match(todayBlock, /today_quick_label/);
  assert.match(todayBlock, /wbd-case-mini/);
  assert.match(todayBlock, /wbd-alert-band/);
  assert.match(todayBlock, /hero_cta_cases/);
});

test('v1.5 anti-smear workbench and promotion content rotation are present and non-automated', () => {
  const packStart = source.indexOf('function buildCaseEvidencePack(');
  const packEnd = source.indexOf('function downloadTextFile(');
  assert.ok(packStart > 0 && packEnd > packStart);
  const packBlock = source.slice(packStart, packEnd);
  assert.match(packBlock, /不构成事实结论或法律意见/);
  assert.match(packBlock, /不自动发布/);
  assert.match(packBlock, /来源链接/);
  assert.match(packBlock, /截图原图/);
  assert.doesNotMatch(packBlock, /fetch\(|createJobRequest|automationRequest/);

  const casesStart = source.indexOf('function CasesTab(props)');
  const casesEnd = source.indexOf('/* -------------------------------------------------------- automations tab */');
  assert.ok(casesStart > 0 && casesEnd > casesStart);
  const casesBlock = source.slice(casesStart, casesEnd);
  for (const term of ['caseRequest', 'recordIds', 'evidenceIds', 'case_btn_export', 'downloadTextFile', 'case_claim_label', 'case_facts_label', 'case_response_label', 'case_record_count', 'case_no_links']) {
    assert.ok(casesBlock.includes(term), `cases tab should contain ${term}`);
  }
  assert.match(casesBlock, /caseRequest\(\{ action: 'delete', id: item\.id \}\)/);
  assert.match(casesBlock, /caseRequest\(payload\)/);

  const autoStart = source.indexOf('function AutomationsTab(props)');
  const autoEnd = source.indexOf('/* ---------------------------------------------------------- archive tab */');
  const autoBlock = source.slice(autoStart, autoEnd);
  assert.match(autoBlock, /parseVariantLines\(snapshot\.postVariants\)/);
  assert.match(autoBlock, /parseVariantLines\(snapshot\.commentVariants\)/);
  assert.match(autoBlock, /payload\.variants = variants/);
  assert.match(autoBlock, /auto_variants_label/);
  assert.match(autoBlock, /auto_variants_hint/);
  assert.match(autoBlock, /auto_err_too_many_variants/);
});

test('factory registers main page, sidebar entry and locale; module mounts cleanly', async () => {
  let loaded = null;
  const previousWindow = globalThis.window;
  globalThis.window = { __ModuleLoader__: { load(definition) { loaded = definition; } } };
  try {
    const url = `${pathToFileURL(join(root, 'client.js')).href}?t=${Date.now()}`;
    await import(url);
  } finally {
    globalThis.window = previousWindow;
  }
  assert.ok(loaded);
  assert.equal(loaded.id, '@local/weibo-topic-desk');
  const ReactStub = {
    createElement() { return null; },
    useState() { return [null, () => {}]; },
    useEffect() {},
    useRef() { return { current: null }; },
    useCallback(fn) { return fn; },
  };
  const plugin = loaded.factory((name) => {
    assert.equal(name, 'react');
    return ReactStub;
  });
  assert.deepEqual(plugin.inject, ['slots']);
  assert.equal(typeof plugin.apply, 'function');

  const slots = [];
  const injections = [];
  const localeCalls = [];
  let boundKey = '';
  const ctx = {
    get(name) {
      if (name !== 'locale') return undefined;
      return {
        register(ns, dicts) { localeCalls.push({ ns, dicts }); return () => {}; },
        bind(ns) { boundKey = ns; return (key) => localeCalls[0].dicts.zh[key] || key; },
      };
    },
    effect(fn) { return fn(); },
    slots: {
      inject(key, callback) { injections.push(key); return callback(); },
      register(meta, component) { slots.push({ meta, component }); return () => {}; },
    },
  };
  plugin.apply(ctx);
  assert.deepEqual(injections, ['main', 'sidebar.panellist']);
  const main = slots.find((slot) => slot.meta.name === 'main');
  const side = slots.find((slot) => slot.meta.name === 'sidebar.panellist');
  assert.equal(main.meta.key, 'weibo-topic-desk');
  assert.equal(side.meta.id, 'weibo-topic-desk');
  assert.equal(side.meta.label(), '超话工作台');
  assert.equal(side.meta.order, 7);
  assert.equal(typeof side.component, 'function');
  assert.equal(localeCalls.length, 1);
  assert.equal(localeCalls[0].ns, boundKey);
  assert.ok(localeCalls[0].dicts.zh && localeCalls[0].dicts.en);
  assert.deepEqual(Object.keys(localeCalls[0].dicts.zh).sort(), Object.keys(localeCalls[0].dicts.en).sort());
});
