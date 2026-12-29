/*
 * window.forge (also window.palmtop) for an app that runs as a website of its own: saved with "Save as a website folder" or
 * published to GitHub Pages from PriorStates Studio. studio/app.js, loaded before this file, says which app it is.
 *
 *   kept in this browser   forge.kv and forge.files.write (localStorage), the Python part's data/ (IndexedDB)
 *   from this website      the app's own files, its Python (studio/python.json, run in the page with Pyodide)
 *   not here               what only Studio can do: AI, reminders, other apps, a computer. Each answers so, and never throws
 *
 * Nothing here talks to PriorStates. docs/studio/ideas/publish-app-files.md
 */
(function () {
  if (window.forge) return;
  var APP = window.__studioSite || {}, ID = String(APP.id || 'app'), KEY = 'studio:' + String(APP.key || ID) + ':';
  var HOME = new URL('./', document.currentScript ? document.currentScript.src : location.href).href, BASE = new URL('../', HOME).href;   // this file's folder, and the app's

  var WORDS = {
    no: { en: 'This works in PriorStates Studio, not on this page.', zh: '此功能需要在 PriorStates Studio 中使用，本页面不支持。', 'zh-hant': '此功能需要在 PriorStates Studio 中使用，本頁面不支援。', es: 'Esto funciona en PriorStates Studio, no en esta página.', pt: 'Isto funciona no PriorStates Studio, não nesta página.' },
    py: { en: 'Starting Python… The first time takes a moment.', zh: '正在启动 Python… 第一次需要一点时间。', 'zh-hant': '正在啟動 Python… 第一次需要一點時間。', es: 'Iniciando Python… La primera vez tarda un poco.', pt: 'Iniciando o Python… Na primeira vez demora um pouco.' },
    full: { en: 'Storage is full: the last change was not kept.', zh: '存储空间已满：上一次更改没有保存。', 'zh-hant': '儲存空間已滿：上一次變更沒有保存。', es: 'No queda espacio: el último cambio no se guardó.', pt: 'Sem espaço: a última alteração não foi salva.' },
    copied: { en: 'Link copied', zh: '链接已复制', 'zh-hant': '連結已複製', es: 'Enlace copiado', pt: 'Link copiado' }
  };
  function word(k) {
    var c = ''; try { c = localStorage.getItem('palmtop:lang') || ''; } catch (e) {}
    c = String(c && c !== 'system' ? c : navigator.language || 'en').toLowerCase();
    return WORDS[k][/^zh-(hant|tw|hk|mo)/.test(c) ? 'zh-hant' : c.slice(0, 2)] || WORDS[k].en;
  }

  // ---- what the visitor saves. A browser that keeps nothing (a private window, storage turned off) gets it for this page
  var mem = null, store = (function () {
    try { var s = window.localStorage; s.setItem(KEY + '?', '1'); s.removeItem(KEY + '?'); return s; } catch (e) {}
    mem = {};
    return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; }, setItem: function (k, v) { mem[k] = String(v); }, removeItem: function (k) { delete mem[k]; } };
  })();
  function names(kind) {
    var out = [], p = KEY + kind, i, k;
    if (mem) Object.keys(mem).forEach(function (n) { if (n.indexOf(p) === 0) out.push(n.slice(p.length)); });
    else for (i = 0; i < store.length; i++) { k = store.key(i); if (k.indexOf(p) === 0) out.push(k.slice(p.length)); }
    return out.sort();
  }
  function put(k, v) { try { store.setItem(k, v); } catch (e) { toast(word('full')); throw e; } }
  // what its maker sent along: once for each browser, and never over something saved here
  if (APP.data && store.getItem(KEY + 'had') == null) {
    try { Object.keys(APP.data).forEach(function (k) { if (store.getItem(KEY + 'kv:' + k) == null) store.setItem(KEY + 'kv:' + k, String(APP.data[k])); }); store.setItem(KEY + 'had', '1'); } catch (e) {}
  }

  function toast(msg) {
    var el = document.getElementById('__studio_toast');
    if (!document.body) return;
    if (!el) {
      el = document.createElement('div'); el.id = '__studio_toast'; el.setAttribute('role', 'status');
      el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:86%;text-align:center;background:#333;color:#fff;padding:10px 16px;border-radius:20px;font:14px system-ui,sans-serif;z-index:2147483647;box-shadow:0 4px 20px rgba(0,0,0,.4);transition:opacity .25s;pointer-events:none';
      document.body.appendChild(el);
    }
    el.textContent = String(msg); el.style.opacity = '1';
    clearTimeout(el._t); el._t = setTimeout(function () { el.style.opacity = '0'; }, 2500);
  }
  function no() { return Promise.resolve({ ok: false, unsupported: true, error: word('no') }); }
  function none(v) { return function () { return Promise.resolve(v); }; }
  function refuse() { return Promise.reject(new Error(word('no'))); }

  // ---- light and dark, as the visitor's device has it
  var dark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: false }, themeFns = [];
  function theme() { return dark.matches ? 'dark' : 'light'; }
  document.documentElement.dataset.palmtopTheme = theme();
  if (dark.addEventListener) dark.addEventListener('change', function () { document.documentElement.dataset.palmtopTheme = theme(); themeFns.forEach(function (f) { try { f(theme()); } catch (e) {} }); });

  // ---- the app's own files
  function own(p) { return String(p).replace(/^(\.?\/)+/, ''); }
  function readFile(p) {
    p = own(p);
    var kept = store.getItem(KEY + 'file:' + p); if (kept != null) return kept;
    if ((APP.files || []).indexOf(p) < 0) throw new Error('no such file: ' + p);
    var x = new XMLHttpRequest(); x.open('GET', BASE + p.split('/').map(encodeURIComponent).join('/'), false); x.send();
    if (x.status !== 200) throw new Error('no such file: ' + p);
    return x.responseText;
  }
  function save(name, content, type, o) {
    try {
      var body = content, a = document.createElement('a');
      if (o && o.base64) { var bin = atob(String(content)), i; body = new Uint8Array(bin.length); for (i = 0; i < bin.length; i++) body[i] = bin.charCodeAt(i); }
      a.href = URL.createObjectURL(new Blob([body], { type: type || 'application/octet-stream' })); a.download = String(name || 'file');
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
      return Promise.resolve({ ok: true, how: 'download' });
    } catch (e) { return Promise.resolve({ ok: false, error: e.message }); }
  }

  // ---- Python, in this page: started at the first forge.py call, and main.py stays loaded
  var PY = 'https://cdn.jsdelivr.net/pyodide/v0.28.3/full/', ROOT = '/studio/' + String(APP.key || ID), pyReady = null, entry = String(APP.python || 'main').replace(/\.py$/, '').replace(/\//g, '.');
  function sync(py, load) { return new Promise(function (res) { py.FS.syncfs(load, function (e) { if (e) console.warn('[py] data/ was not kept: ' + e); res(); }); }); }
  function python() {
    if (pyReady) return pyReady;
    var slow = setTimeout(function () { toast(word('py')); }, 1200), code = '', py = null, files = {};
    function write(rel, c) { var d = rel.split('/').slice(0, -1).join('/'); if (d) py.FS.mkdirTree(ROOT + '/' + d); py.FS.writeFile(ROOT + '/' + rel, c); }
    pyReady = fetch(HOME + 'python.json').then(function (r) { if (!r.ok) throw new Error('python.json: ' + r.status); return r.json(); }).then(function (j) {
      files = j.files || {}; files['forge.py'] = j.forge || '';
      return new Promise(function (resolve, reject) {
        var s = document.createElement('script'); s.src = PY + 'pyodide.js'; s.onload = function () { resolve(j); };
        s.onerror = function () { s.remove(); reject(new Error('could not load Python (offline?)')); };
        document.head.appendChild(s);
      });
    }).then(function (j) {
      return window.loadPyodide({ indexURL: PY }).then(function (p) {
        py = p; py.FS.mkdirTree(ROOT + '/data');
        try { py.FS.mount(py.FS.filesystems.IDBFS, {}, ROOT + '/data'); } catch (e) { console.warn('[py] data/ lasts for this page only'); }
        Object.keys(files).forEach(function (f) { write(f, files[f]); if (/\.py$/.test(f) && f !== 'forge.py') code += files[f] + '\n'; });
        return sync(py, true);
      }).then(function () {      // what its maker sent along: only into an empty data/
        if (!j.data || py.FS.readdir(ROOT + '/data').length > 2) return;
        Object.keys(j.data).forEach(function (r) { var b = atob(j.data[r]), u = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); write('data/' + r, u); });
        return sync(py, false);
      });
    }).then(function () { return py.loadPackage('sqlite3'); }).then(function () {
      return Object.keys(files).filter(function (f) { return /\.py$/.test(f); }).reduce(function (p, f) {
        return p.then(function () { return py.loadPackagesFromImports(files[f]).catch(function (e) { console.warn('[py] ' + f + ': ' + e.message); }); });
      }, Promise.resolve());
    }).then(function () {        // urllib and requests through the browser: the other site must allow it (CORS)
      if (!/\burllib\b|\brequests\b/.test(code)) return;
      return py.loadPackage('pyodide-http').then(function () { py.runPython('import pyodide_http\npyodide_http.patch_all()'); }).catch(function (e) { console.warn('[py] ' + e.message); });
    }).then(function () {
      py.runPython('import sys, json, io, contextlib, traceback, inspect, importlib, os\n' +
        'sys.path.insert(0, ' + JSON.stringify(ROOT) + ')\nos.chdir(' + JSON.stringify(ROOT) + ')\nimport forge\n' +
        'def __studio_call(fn_name, args_json, entry):\n' +
        '    out = io.StringIO()\n' +
        '    try:\n' +
        '        forge._bind(' + JSON.stringify(ID) + ', ' + JSON.stringify(ROOT) + ')\n' +
        '        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):\n' +
        '            fn = getattr(importlib.import_module(entry), fn_name, None)\n' +
        '            if fn is None or not callable(fn): raise AttributeError("%s defines no function %r" % (entry, fn_name))\n' +
        '            args = json.loads(args_json) if args_json else {}\n' +
        '            r = fn(args) if len(inspect.signature(fn).parameters) else fn()\n' +
        '        return json.dumps({"ok": True, "result": r, "stdout": out.getvalue()[-4000:]}, default=str)\n' +
        '    except Exception as e:\n' +
        '        return json.dumps({"ok": False, "error": "%s: %s" % (type(e).__name__, e), "traceback": traceback.format_exc(limit=6), "stdout": out.getvalue()[-4000:]})\n' +
        '    finally:\n' +
        '        forge._unbind()\n');
      clearTimeout(slow); return py;
    });
    pyReady.catch(function () { clearTimeout(slow); pyReady = null; });
    return pyReady;
  }

  var backs = [], forge = {
    id: ID, host: 'web', site: true,
    log: function () { console.log.apply(console, arguments); },
    toast: toast,
    notify: function (t, b) {
      var title = String(t), body = String(b == null ? '' : b), show = function () { try { new Notification(title, { body: body }); } catch (e) { toast(title + ' — ' + body); } };
      if (!('Notification' in window) || Notification.permission === 'denied') return toast(title + ' — ' + body);
      if (Notification.permission === 'granted') return show();
      Promise.resolve(Notification.requestPermission()).then(function (p) { p === 'granted' ? show() : toast(title + ' — ' + body); });
    },
    kv: {
      get: function (k) { return store.getItem(KEY + 'kv:' + k); },
      set: function (k, v) { v == null ? store.removeItem(KEY + 'kv:' + k) : put(KEY + 'kv:' + k, String(v)); },
      keys: function () { return names('kv:'); },
      getJSON: function (k, d) { var v = store.getItem(KEY + 'kv:' + k); if (v != null) { try { return JSON.parse(v); } catch (e) {} } return d === undefined ? null : d; },
      setJSON: function (k, v) { forge.kv.set(k, v === undefined ? null : JSON.stringify(v)); }
    },
    files: {
      read: readFile,
      write: function (p, c) { put(KEY + 'file:' + own(p), String(c)); return true; },
      list: function () { return (APP.files || []).concat(names('file:').filter(function (f) { return (APP.files || []).indexOf(f) < 0; })).sort(); },
      opened: none(null), save: save, bytes: true
    },
    http: function (url, o) {
      o = o || {};
      if (!/^https:\/\//.test(url)) return Promise.resolve({ ok: false, error: 'https only' });
      return fetch(url, { method: o.method || 'GET', headers: o.headers || {}, body: o.body }).then(function (r) { return r.text().then(function (t) { return { ok: r.ok, status: r.status, body: t }; }); })
        .catch(function (e) { return { ok: false, error: String(e && e.message || e) }; });
    },
    py: function (fn, args) {
      if (!APP.python) return Promise.reject(new Error('this app has no Python part'));
      return python().then(function (py) {
        var r = JSON.parse(py.globals.get('__studio_call')(String(fn), JSON.stringify(args || {}), entry));
        sync(py, false);
        if (r.stdout) console.log('[py] ' + r.stdout.trim());
        if (!r.ok) { console.error('[py] ' + r.traceback); var e = new Error(r.error); e.traceback = r.traceback; throw e; }
        return r.result;
      });
    },
    open: function (url) {
      var u; try { u = new URL(String(url), location.href); } catch (e) { return Promise.resolve(false); }
      if (!/^(https?|mailto|tel|sms):$/.test(u.protocol)) return Promise.resolve(false);
      if (/^https?:$/.test(u.protocol)) window.open(u.href, '_blank', 'noopener'); else location.href = u.href;
      return Promise.resolve(true);
    },
    share: function (o) {
      o = o || {};
      var d = { title: String(o.title || document.title), text: String(o.text || ''), url: String(o.url || location.href) };
      if (navigator.share) return navigator.share(d).then(function () { return true; }, function () { return false; });
      if (!navigator.clipboard) return Promise.resolve(false);
      return navigator.clipboard.writeText([d.text, d.url].filter(Boolean).join('\n')).then(function () { toast(word('copied')); return true; }, function () { return false; });
    },
    onBack: function (fn) { backs.push(fn); return function () { var i = backs.indexOf(fn); if (i >= 0) backs.splice(i, 1); }; },
    theme: function () { return Promise.resolve(theme()); },
    onTheme: function (fn) { themeFns.push(fn); },

    // what only Studio has
    ai: no, aiRoute: none({ ok: true, route: 'none' }), dictate: function (o) { return o && o.probe ? Promise.resolve({ ok: true, available: false }) : no(); },
    remind: { set: no, cancel: none({ ok: true }), skip: none({ ok: true }), list: none({ ok: true, supported: false, items: [] }), onFire: function () {} },
    apps: { list: none([]), open: none(false), opened: none(null), read: none(null) },
    operable: { register: function () { return false; } },
    gallery: { list: none([]), install: no }, spaces: { list: none([]), start: no },
    hub: no, hubActions: no, build: no, suggest: no, reply: refuse, replies: refuse,
    circles: { list: none([]), send: refuse, verify: refuse }, tv: { list: none([]), show: refuse },
    liveNotify: none({ on: false, why: 'unsupported', boards: [] }),
    alerts: { list: none({ ok: true, items: [] }), raise: no, ack: no, ackAll: no, clear: no, servers: none({ ok: true, servers: [] }), addServer: no, revokeServer: no, push: no, rotate: no, notifications: no }
  };
  window.forge = window.palmtop = forge;
})();
