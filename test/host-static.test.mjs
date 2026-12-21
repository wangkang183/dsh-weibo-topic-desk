import test from 'node:test';
import assert from 'node:assert/strict';
import { apply } from '../index.js';

test('host apply registers seven auth-required routes, nine tools and a prompt section', () => {
  const routes = [];
  const tools = [];
  const sections = [];
  const disposers = [];
  const injectCalls = [];
  const webCtx = {
    webServer: {
      register(route) {
        routes.push(route);
        return () => {};
      },
    },
    effect(fn) {
      const dispose = fn();
      if (typeof dispose === 'function') disposers.push(dispose);
      return dispose;
    },
  };
  const ctx = {
    get(name) {
      if (name === 'tools') {
        return {
          register(tool) {
            tools.push(tool);
            return () => {};
          },
        };
      }
      if (name === 'systemPrompt') {
        return {
          section(section) {
            sections.push(section);
            return () => {};
          },
        };
      }
      return undefined;
    },
    effect(fn) {
      const dispose = fn();
      if (typeof dispose === 'function') disposers.push(dispose);
      return dispose;
    },
    inject(names, callback) {
      injectCalls.push(names.slice());
      if (names.length === 1 && names[0] === 'dshGo') return undefined;
      assert.deepEqual(names, ['webServer']);
      return callback(webCtx);
    },
  };
  apply(ctx);
  assert.deepEqual(routes.map((route) => route.path), [
    '/weibo-desk/state', '/weibo-desk/jobs', '/weibo-desk/dispatched', '/weibo-desk/accounts', '/weibo-desk/automations', '/weibo-desk/cases', '/weibo-desk/file',
  ]);
  assert.ok(routes.every((route) => route.kind === 'exact' && route.auth === 'required'));
  assert.ok(routes.every((route) => typeof route.handler === 'function'));
  assert.deepEqual(tools.map((tool) => tool.name), [
    'weibo_job_create', 'weibo_jobs', 'weibo_job_update', 'weibo_content_record', 'weibo_evidence_archive',
    'weibo_accounts', 'weibo_account_report', 'weibo_automations', 'weibo_automation_run',
  ]);
  assert.equal(sections.length, 1);
  assert.equal(sections[0].name, 'weibo-topic-desk');
  assert.equal(sections[0].order, 182);
  assert.match(sections[0].text, /cua_run_code/);
  assert.match(sections[0].text, /weibo_job_update/);
  assert.match(sections[0].text, /不绕过/);
  assert.ok(injectCalls.some((names) => names.length === 1 && names[0] === 'dshGo'));
  assert.ok(disposers.length >= routes.length);
});

test('state route rejects non-GET and jobs route rejects non-POST', async () => {
  const routes = [];
  const webCtx = {
    webServer: { register(route) { routes.push(route); return () => {}; } },
    effect(fn) { return fn(); },
  };
  const ctx = {
    get(name) { return name === 'tools' || name === 'systemPrompt' ? undefined : undefined; },
    effect(fn) { return fn(); },
    inject(_names, callback) { return callback(webCtx); },
  };
  apply(ctx);
  const response = () => {
    const result = { status: 0, headers: {}, body: '' };
    return {
      result,
      writeHead(status, headers) { result.status = status; Object.assign(result.headers, headers); },
      end(body) { result.body = body || ''; },
      destroy() {},
    };
  };
  const stateRoute = routes.find((route) => route.path === '/weibo-desk/state');
  let res = response();
  await stateRoute.handler({ method: 'POST', url: '/weibo-desk/state' }, res);
  assert.equal(res.result.status, 405);
  assert.equal(JSON.parse(res.result.body).code, 'method');

  const jobsRoute = routes.find((route) => route.path === '/weibo-desk/jobs');
  res = response();
  await jobsRoute.handler({ method: 'GET', url: '/weibo-desk/jobs' }, res);
  assert.equal(res.result.status, 405);

  const dispatchRoute = routes.find((route) => route.path === '/weibo-desk/dispatched');
  res = response();
  await dispatchRoute.handler({ method: 'GET', url: '/weibo-desk/dispatched' }, res);
  assert.equal(res.result.status, 405);

  for (const path of ['/weibo-desk/accounts', '/weibo-desk/automations', '/weibo-desk/cases']) {
    const route = routes.find((item) => item.path === path);
    res = response();
    await route.handler({ method: 'GET', url: path }, res);
    assert.equal(res.result.status, 405);
  }

  const fileRoute = routes.find((route) => route.path === '/weibo-desk/file');
  res = response();
  await fileRoute.handler({ method: 'GET', url: '/weibo-desk/file?evidenceId=EV-NOPE' }, res);
  assert.equal(res.result.status, 404);
  assert.equal(JSON.parse(res.result.body).code, 'evidence-not-found');
});
