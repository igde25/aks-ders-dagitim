const { app, BrowserWindow, ipcMain, dialog, Menu, shell, WebContentsView } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const isSmoke = process.argv.includes('--smoke');
const isShot = process.argv.includes('--shot');
const isTest = isSmoke || isShot;
if (isTest) app.setPath('userData', path.join(os.tmpdir(), 'noctis-test-profile'));
let win = null;
let waView = null;
let waWatch = null;

function ensureWaView() {
  if (waView || !win) return waView;
  waView = new WebContentsView({ webPreferences: { partition: 'persist:whatsapp', contextIsolation: true, sandbox: true } });
  waView.setBackgroundColor('#111b21');
  waView.webContents.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  waView.webContents.on('did-fail-load', (_ev, code, desc) => {
    if (code === -3) return; // iptal
    const msg = encodeURIComponent(`<html><body style="background:#111b21;color:#e9edef;font-family:Segoe UI;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><h2>WhatsApp Web açılamadı</h2><p>${desc || ''} (${code})</p><p>İnternet bağlantınızı kontrol edin.</p></div></body></html>`);
    waView.webContents.loadURL('data:text/html;charset=utf-8,' + msg);
  });
  waView.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.contentView.addChildView(waView);
  watchWaLogin();
  return waView;
}

function closeWaView() {
  if (waWatch) { clearInterval(waWatch); waWatch = null; }
  if (!waView || !win) return;
  win.contentView.removeChildView(waView);
  waView.webContents.close();
  waView = null;
}

/* QR okunup giriş yapılınca WhatsApp panelini otomatik gizle */
function watchWaLogin() {
  if (waWatch) clearInterval(waWatch);
  let sawQr = false;
  waWatch = setInterval(async () => {
    if (!waView) { clearInterval(waWatch); waWatch = null; return; }
    try {
      const st = await waView.webContents.executeJavaScript(`({ qr: !!(document.querySelector('[data-ref]') || document.querySelector('canvas')), logged: !!(document.querySelector('#pane-side') || document.querySelector('[data-testid="chat-list"]')) })`);
      if (st.qr) sawQr = true;
      if (sawQr && st.logged) {
        closeWaView();
        if (win && !win.isDestroyed()) win.webContents.send('wa:loggedin');
      }
    } catch { /* sayfa yükleniyor */ }
  }, 2500);
}

function layoutWa() {
  if (!waView || !win) return;
  const [w, h] = win.getContentSize();
  const width = Math.min(460, Math.max(320, Math.round(w * 0.38)));
  const height = Math.min(700, Math.round(h * 0.8));
  waView.setBounds({ x: 0, y: Math.max(0, h - height - 8), width, height });
}

/* ---- WhatsApp Lite (Baileys): QR ile bağlan, arka planda kal, PDF'i numaraya gönder ---- */
let waLite = null;
let waLiteStarting = null;
let waLitePending = null;

function waLiteEmit(payload) {
  if (win && !win.isDestroyed()) {
    const ls = (payload && payload.lastSend) || (waLite && waLite.lastSend) || null;
    win.webContents.send('wa-lite:update', Object.assign({}, payload, { lastSend: ls }));
  }
}

async function waLiteDeliver(entry, p) {
  try {
    const jid = p.to + '@s.whatsapp.net';
    const res = await entry.sock.sendMessage(jid, {
      document: fs.readFileSync(p.file),
      fileName: path.basename(p.file),
      mimetype: 'application/pdf',
      caption: p.caption || ''
    });
    return { ok: true, to: p.to, file: p.file, id: res && res.key ? res.key.id : null };
  } catch (err) {
    return { ok: false, to: p.to, file: p.file, error: String(err && err.message ? err.message : err) };
  }
}

/* Telefon numarasını uluslararası biçime çevir: 05xx / 5xx → 905xx */
function normPhone(v) {
  let d = String(v || '').replace(/[^0-9]/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('90')) return d;
  if (d.startsWith('0')) return '90' + d.slice(1);
  if (d.length === 10 && d.startsWith('5')) return '90' + d;
  return d;
}

/* Gönderim denemelerini günlüğe yaz (uydurma hata için) */
function waLiteLog(rec) {
  try {
    fs.appendFileSync(path.join(app.getPath('userData'), 'wa-lite.log'), new Date().toISOString() + ' ' + JSON.stringify(rec) + '\n');
  } catch { /* yoksay */ }
}

/* Oturum açılana kadar bekle (en fazla ms) */
async function waitWaLiteOpen(entry, ms) {
  const t0 = Date.now();
  while (entry && !entry.open && waLite === entry && Date.now() - t0 < ms) {
    await new Promise((r) => setTimeout(r, 400));
  }
  return !!(entry && entry.open);
}

async function waLiteConnect() {
  if (waLite) return waLite;
  if (waLiteStarting) return waLiteStarting;
  waLiteStarting = (async () => {
    const B = await import('@whiskeysockets/baileys');
    const QRCode = require('qrcode');
    const makeWASocket = B.makeWASocket || B.default;
    const { useMultiFileAuthState, DisconnectReason } = B;
    const dir = path.join(app.getPath('userData'), 'wa-lite');
    const { state, saveCreds } = await useMultiFileAuthState(dir);
    const sock = makeWASocket({
      auth: state,
      browser: ['AKS Ders Dagıtım Stüdyosu', 'Chrome', '1.0.0'],
      printQRInTerminal: false,
      connectTimeoutMs: 60000
    });
    const entry = { sock, open: false, qrData: null, hasCreds: !!(state.creds && state.creds.me) };
    waLite = entry;
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', async (u) => {
      try {
        if (u.qr) {
          try { entry.qrData = await QRCode.toDataURL(u.qr, { margin: 1, width: 260 }); } catch { entry.qrData = null; }
          waLiteEmit({ open: false, qr: entry.qrData, hasCreds: entry.hasCreds, running: true });
        }
        if (u.connection === 'open') {
          entry.open = true;
          entry.qrData = null;
          entry.hasCreds = true;
          waLiteEmit({ open: true, qr: null, hasCreds: true, running: true });
          if (waLitePending) {
            const p = waLitePending;
            waLitePending = null;
            const r = await waLiteDeliver(entry, p);
            entry.lastSend = { time: Date.now(), to: r.to, ok: !!r.ok, error: r.error || null, file: r.file || p.file };
            waLiteLog(entry.lastSend);
            waLiteEmit({ open: true, qr: null, hasCreds: true, running: true, lastSend: entry.lastSend });
            waLiteEmit({ sent: r });
          }
        }
        if (u.connection === 'close') {
          entry.open = false;
          let code = 0;
          try { code = u.lastDisconnect && u.lastDisconnect.error && u.lastDisconnect.error.output ? u.lastDisconnect.error.output.statusCode : 0; } catch { /* yoksay */ }
          const loggedOut = code === DisconnectReason.loggedOut;
          waLite = null;
          waLiteEmit({ open: false, qr: null, hasCreds: loggedOut ? false : entry.hasCreds, running: false, loggedOut });
          if (loggedOut) {
            try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* yoksay */ }
          } else {
            setTimeout(() => { waLiteConnect().catch(() => {}); }, 2500);
          }
        }
      } catch (e) { console.log('WA_LITE_UPDATE_ERR', e && e.message); }
    });
    return entry;
  })();
  try {
    return await waLiteStarting;
  } finally {
    waLiteStarting = null;
  }
}

function dataFile() {
  return path.join(app.getPath('userData'), 'noctis-data.json');
}

function createWindow() {
  win = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1120,
    minHeight: 700,
    frame: false,
    show: false,
    backgroundColor: '#05060c',
    title: 'AKS',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      backgroundThrottling: false
    }
  });

  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.on('resize', layoutWa);

  win.once('ready-to-show', () => {
    if (!isTest) win.show();
    else if (isShot) {
      win.setOpacity(0);
      win.setSkipTaskbar(true);
      win.showInactive();
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  if (isSmoke) {
    const errors = [];
    win.webContents.on('console-message', (event, level, message) => {
      const lvl = event && event.level !== undefined ? event.level : level;
      const msg = event && event.message !== undefined ? event.message : message;
      const isErr = lvl === 'error' || lvl === 'warning' || (typeof lvl === 'number' && lvl >= 2);
      if (isErr) errors.push(String(msg));
    });
    win.webContents.on('did-finish-load', () => {
      setTimeout(async () => {
        try {
          const result = await win.webContents.executeJavaScript(`(async () => {
            const wait = (ms) => new Promise((r) => setTimeout(r, ms));
            const out = { ready: window.__NOCTIS_READY__ === true, views: {}, modals: {}, errors: [] };
            const ids = ['dashboard','lessons','teachers','classes','students','rooms','assignments','program','reports','settings'];
            for (const id of ids) {
              try {
                N.app.go(id);
                await wait(110);
                const root = document.querySelector('.view[data-view="' + id + '"]');
                out.views[id] = !!root;
                const formBtn = root && root.querySelector('[data-new]');
                if (formBtn) {
                  formBtn.click();
                  await wait(80);
                  out.modals[id] = !!document.querySelector('.modal');
                  if (id === 'teachers') out.availCells = document.querySelectorAll('.modal .avail-cell').length;
                  const close = document.querySelector('.modal [data-close]');
                  if (close) close.click();
                  await wait(50);
                }
              } catch (err) {
                out.errors.push(id + ': ' + (err && err.message));
              }
            }
            N.app.go('dashboard');
            await wait(80);
            N.app.go('program');
            await wait(140);
            const emptyCell = [...document.querySelectorAll('.tt-cell[data-drop="1"]')].find((c) => !c.querySelector('.lesson-chip'));
            out.manualCell = !!emptyCell;
            if (emptyCell) {
              emptyCell.click();
              await wait(120);
              out.manualModal = !!(document.querySelector('.modal [name="lesson"]') && document.querySelector('.modal [name="teacher"]'));
              const mc = document.querySelector('.modal [data-close]');
              if (mc) mc.click();
              await wait(60);
            }
            const armBtn = document.querySelector('.lux-lesson:not(.done), .arm-item:not(.done), .palette-item:not(.done)');
            if (armBtn) {
              armBtn.click();
              await wait(80);
              const before = N.store.state.placements.length;
              const cells = [...document.querySelectorAll('.tt-cell[data-add="1"]')].filter((c) => !c.querySelector('.lesson-chip'));
              out.quickDrag = false;
              for (const cell of cells.slice(0, 14)) {
                cell.click();
                await wait(70);
                if (N.store.state.placements.length > before) { out.quickDrag = true; break; }
              }
            } else if (document.querySelectorAll('.lux-lesson, .arm-item, .palette-item').length > 0) {
              out.quickDrag = true;
            }
            const lockBtn = document.querySelector('[data-lock]');
            if (lockBtn) {
              const pid = lockBtn.dataset.lock;
              lockBtn.click();
              await wait(90);
              const lockedP = N.store.state.placements.find((p) => p.id === pid);
              out.lock = !!(lockedP && lockedP.locked);
              const lb2 = document.querySelector('[data-lock="' + pid + '"]');
              if (lb2) { lb2.click(); await wait(90); }
            }
            N.app.go('dashboard');
            await wait(80);
            const autoBtn = document.querySelector('[data-action="auto-plan"]');
            if (autoBtn) {
              autoBtn.click();
              await wait(120);
              out.planModal = !!document.querySelector('.modal [data-run]');
              out.planRules = !!document.querySelector('.modal [data-num="maxGaps"]') && !!document.querySelector('.modal [data-num="level"]') && !!document.querySelector('.modal [data-opt="minDayGap"]');
              const pc = document.querySelector('.modal [data-close]');
              if (pc) pc.click();
              await wait(50);
            }
            // Programlar & Yazdır pencereleri (Progmatic modülleri)
            N.app.go('program');
            await wait(100);
            const progBtn = document.querySelector('[data-action="programs"]');
            if (progBtn) {
              progBtn.click();
              await wait(100);
              out.programsModal = !!document.querySelector('.modal [data-prog-new]');
              const c1 = document.querySelector('.modal [data-close]');
              if (c1) c1.click();
              await wait(60);
            }
            const printBtn2 = document.querySelector('[data-print]');
            if (printBtn2) {
              printBtn2.click();
              await wait(150);
              out.printModal = !!document.querySelector('#preview-drawer .preview-paper table');
              const c2 = document.querySelector('#preview-drawer [data-pv-close]');
              if (c2) c2.click();
              await wait(320);
            }
            N.app.go('dashboard');
            await wait(80);
            const st = N.store.state;
            out.theme = document.body.dataset.theme;
            const total = st.assignments.reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
            out.plan = { total, placed: st.placements.length, conflicts: N.plan.conflicts(st).size };
            out.bounds = st.placements.every((p) => p.day < st.settings.activeDays && p.hour < st.settings.hoursPerDay);
            const dd = N.plan.diff(st, [], st.placements);
            out.diff = dd.added > 0 && dd.removed === 0 && Array.isArray(dd.class) && dd.class.length > 0 && Array.isArray(dd.teacher);
            let detected = false;
            for (const p of st.placements) {
              const a = st.assignments.find((x) => x.id === p.assignmentId);
              const other = st.assignments.find((x) => x.id !== a.id && x.classIds.some((c) => a.classIds.includes(c)));
              if (other) { detected = N.plan.validate(st, other.id, p.day, p.hour).length > 0; break; }
            }
            out.validation = detected;
            const testState = JSON.parse(JSON.stringify(st));
            if (testState.teachers.length && testState.assignments.length) {
              const t0 = testState.teachers[0];
              t0.unavailable = ['0-0'];
              t0.dailyMax = 1;
              testState.lessons[0].blockedDays = [0];
              const res = N.plan.auto(testState, { keepExisting: false, budget: 900 });
              out.blockRespected = !res.placements.some((p) => {
                const a = testState.assignments.find((x) => x.id === p.assignmentId);
                return a && a.teacherId === t0.id && p.day === 0 && p.hour === 0;
              });
              out.dayRuleRespected = !res.placements.some((p) => {
                const a = testState.assignments.find((x) => x.id === p.assignmentId);
                return a && a.lessonId === testState.lessons[0].id && p.day === 0;
              });
              const perDay = {};
              res.placements.forEach((p) => {
                const a = testState.assignments.find((x) => x.id === p.assignmentId);
                if (a && a.teacherId === t0.id) perDay[p.day] = (perDay[p.day] || 0) + 1;
              });
              out.teacherDailyRespected = Object.values(perDay).every((v) => v <= 1);
              const a0 = testState.assignments.find((a) => a.teacherId === t0.id);
              out.unavailableValidation = a0 ? N.plan.validate(testState, a0.id, 0, 0).some((r) => r.includes('müsait değil')) : false;
            }
            return out;
          })()`);
          console.log('SMOKE_READY', result.ready);
          console.log('SMOKE_VIEWS', JSON.stringify(result.views));
          console.log('SMOKE_MODALS', JSON.stringify(result.modals));
          console.log('SMOKE_JS_ERRORS', JSON.stringify(result.errors));
          console.log('SMOKE_PLAN', JSON.stringify(result.plan));
          console.log('SMOKE_BOUNDS', result.bounds, 'SMOKE_VALIDATION', result.validation);
          console.log('SMOKE_MANUAL', JSON.stringify({ cell: result.manualCell, modal: result.manualModal }));
          console.log('SMOKE_UNAVAILABLE', JSON.stringify({ availCells: result.availCells, blockRespected: result.blockRespected, validation: result.unavailableValidation }));
          console.log('SMOKE_QUICK', result.quickDrag, 'SMOKE_THEME', result.theme, 'SMOKE_LOCK', result.lock, 'SMOKE_PLAN_MODAL', result.planModal);
          console.log('SMOKE_RULES', JSON.stringify({ day: result.dayRuleRespected, teacherDaily: result.teacherDailyRespected }));
          console.log('SMOKE_MODULES', JSON.stringify({ programs: result.programsModal, print: result.printModal, rules: result.planRules, diff: result.diff }));
          console.log('SMOKE_ERRORS', JSON.stringify(errors));
          /* PDF üretimi uçtan uca */
          let pdfRes = null;
          try {
            pdfRes = await win.webContents.executeJavaScript(`window.noctis.exportPdf({ html: '<div class="paper"><b>smoke</b></div>', filename: 'smoke-test.pdf' })`);
            if (pdfRes && pdfRes.file) fs.unlinkSync(pdfRes.file);
          } catch (e) { pdfRes = { ok: false, error: String(e) }; }
          console.log('SMOKE_PDF', JSON.stringify(pdfRes));
          /* WhatsApp Lite: preload API + panel + ESM içe aktarım (paketli asar) */
          let waLiteRes = { api: false, panel: false, imp: false };
          try {
            const r = await win.webContents.executeJavaScript(`(async () => {
              const out = { api: !!(window.noctis && window.noctis.waLiteStatus) };
              if (out.api) { const s = await window.noctis.waLiteStatus(); out.status = !!(s && ('open' in s)); }
              try {
                N.wa.open();
                await new Promise((r) => setTimeout(r, 400));
                const wrap = document.querySelector('.wa-panel');
                out.panel = !!(wrap && wrap.querySelector('.wa-lite-qr') && wrap.querySelector('.wa-lite-status'));
                const cb = document.querySelector('.modal [data-close]');
                if (cb) cb.click();
              } catch (e) { out.panel = false; out.err = String(e); }
              return out;
            })()`);
            waLiteRes = Object.assign({ imp: false }, r);
          } catch (e) { waLiteRes = { api: false, panel: false, imp: false, error: String(e) }; }
          try { await import('@whiskeysockets/baileys'); waLiteRes.imp = true; } catch (e) { console.log('WALITE_IMPORT_ERR', String(e && e.message)); }
          console.log('SMOKE_WALITE', JSON.stringify(waLiteRes));
          /* Her yerde WhatsApp gönder düğmeleri var mı */
          let waBtns = { teachers: 0, classes: 0, students: 0, reports: 0, plan: 0, planOto: 0 };
          try {
            waBtns = await win.webContents.executeJavaScript(`(() => {
              const out = {};
              N.app.go('teachers'); out.teachers = document.querySelectorAll('[data-wa-t]').length;
              N.app.go('classes'); out.classes = document.querySelectorAll('[data-wa-c]').length;
              N.app.go('students');
              out.students = document.querySelectorAll('[data-wa-b]').length;
              if (!out.students) {
                // Test profilinde öğrenci yoksa geçici bir kayıtla düğmeyi doğrula, sonra geri al
                const orig = (N.store.state.students || []).slice();
                N.store.mutate((s) => { s.students = [{ id: '__wa_probe', name: 'WhatsApp Deneme', classId: (s.classes[0] || {}).id || '', number: 999, phone: '' }]; }, { silent: true });
                N.app.renderCurrent();
                out.students = document.querySelectorAll('[data-wa-b]').length;
                out.probe = true;
                N.store.mutate((s) => { s.students = orig; }, { silent: true });
                N.app.renderCurrent();
              }
              N.app.go('reports'); out.reports = document.querySelectorAll('[data-rb-wa]').length + document.querySelectorAll('[data-wa-report]').length;
              N.app.go('program');
              out.plan = document.querySelectorAll('[data-wa-entity]').length + document.querySelectorAll('[data-wa-teacher]').length;
              out.planOto = document.querySelectorAll('[data-wa-oto-name]').length;
              N.app.go('dashboard');
              return out;
            })()`);
          } catch (e) { waBtns = { error: String(e) }; }
          console.log('SMOKE_WABTN', JSON.stringify(waBtns));
          const allViews = Object.values(result.views).every(Boolean);
          const waLiteOk = waLiteRes.api && waLiteRes.status && waLiteRes.panel && waLiteRes.imp;
          const waBtnOk = waBtns.teachers > 0 && waBtns.classes > 0 && waBtns.students > 0 && waBtns.reports >= 1 && waBtns.plan >= 1;
          app.exit(result.ready && allViews && result.bounds && result.validation && result.quickDrag && result.lock && result.planModal && result.programsModal && result.printModal && result.planRules && result.diff && result.dayRuleRespected && result.teacherDailyRespected && result.theme === 'light' && errors.length === 0 && result.errors.length === 0 && pdfRes && pdfRes.ok && waLiteOk && waBtnOk ? 0 : 1);
        } catch (err) {
          console.error('SMOKE_FAIL', err && err.message);
          app.exit(1);
        }
      }, 1800);
    });
    win.webContents.on('did-fail-load', (_e, code, desc) => {
      console.error('LOAD_FAIL', code, desc);
      app.exit(1);
    });
  }

  if (isShot) {
    win.webContents.on('did-finish-load', () => {
      setTimeout(async () => {
        const outDir = path.join(process.env.TEMP || '.', 'noctis-shots');
        fs.mkdirSync(outDir, { recursive: true });
        const views = ['dashboard', 'lessons', 'students', 'assignments', 'program', 'reports', 'settings'];
        try {
          await win.webContents.insertCSS('*,*::before,*::after{animation-duration:0.001s !important;animation-delay:0s !important;transition:none !important;}');
          for (const id of views) {
            await win.webContents.executeJavaScript(`N.app.go('${id}')`);
            await new Promise((r) => setTimeout(r, 650));
            const img = await win.webContents.capturePage();
            fs.writeFileSync(path.join(outDir, id + '.png'), img.toPNG());
            console.log('SHOT', path.join(outDir, id + '.png'));
          }

          // Öğretmen formu (müsaitlik ızgarası)
          await win.webContents.executeJavaScript(`(async () => {
            const wait = (ms) => new Promise((r) => setTimeout(r, ms));
            N.app.go('teachers');
            await wait(300);
            const b = document.querySelector('[data-edit]');
            if (b) b.click();
            await wait(350);
          })()`);
          let img = await win.webContents.capturePage();
          fs.writeFileSync(path.join(outDir, 'teacher-modal.png'), img.toPNG());
          console.log('SHOT', path.join(outDir, 'teacher-modal.png'));
          await win.webContents.executeJavaScript(`(() => { const c = document.querySelector('.modal [data-close]'); if (c) c.click(); })()`);

          // Ders formu
          await win.webContents.executeJavaScript(`(async () => {
            const wait = (ms) => new Promise((r) => setTimeout(r, ms));
            N.app.go('lessons');
            await wait(300);
            const b = document.querySelector('[data-edit]');
            if (b) b.click();
            await wait(350);
          })()`);
          img = await win.webContents.capturePage();
          fs.writeFileSync(path.join(outDir, 'lesson-modal.png'), img.toPNG());
          console.log('SHOT', path.join(outDir, 'lesson-modal.png'));
          await win.webContents.executeJavaScript(`(() => { const c = document.querySelector('.modal [data-close]'); if (c) c.click(); })()`);

          // Program oluşturma sihirbazı
          await win.webContents.executeJavaScript(`(async () => {
            const wait = (ms) => new Promise((r) => setTimeout(r, ms));
            N.app.go('dashboard');
            await wait(300);
            const b = document.querySelector('[data-action="auto-plan"]');
            if (b) b.click();
            await wait(350);
          })()`);
          img = await win.webContents.capturePage();
          fs.writeFileSync(path.join(outDir, 'plan-options.png'), img.toPNG());
          console.log('SHOT', path.join(outDir, 'plan-options.png'));
          await win.webContents.executeJavaScript(`(() => { const c = document.querySelector('.modal [data-close]'); if (c) c.click(); })()`);

          // Öğretmen modunda dolu saatler
          await win.webContents.executeJavaScript(`(async () => {
            const wait = (ms) => new Promise((r) => setTimeout(r, ms));
            N.app.go('program');
            await wait(250);
            const mode = document.querySelector('[data-mode="teacher"]');
            if (mode) mode.click();
            await wait(250);
            N.store.mutate((s) => {
              if (s.teachers[0]) s.teachers[0].unavailable = ['0-6', '0-7', '4-4', '4-5'];
            }, { silent: true });
            N.app.renderCurrent();
            await wait(300);
          })()`);
          img = await win.webContents.capturePage();
          fs.writeFileSync(path.join(outDir, 'program-teacher.png'), img.toPNG());
          console.log('SHOT', path.join(outDir, 'program-teacher.png'));

          console.log('SHOTS_DONE');
          app.exit(0);
        } catch (err) {
          console.error('SHOT_FAIL', err && err.message);
          app.exit(1);
        }
      }, 2000);
    });
  }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    app.setAppUserModelId('com.noctis.app');

    ipcMain.handle('data:load', () => {
      try {
        return JSON.parse(fs.readFileSync(dataFile(), 'utf8'));
      } catch {
        return null;
      }
    });

    /* Google Sheets / uzak CSV içeriğini ana süreçte çek (CORS ve CSP engeli olmadan) */
    ipcMain.handle('net:fetch', async (_e, url) => {
      const target = String(url || '').trim();
      if (!/^https:\/\//i.test(target)) return { error: 'Yalnızca https adresleri desteklenir.' };
      try {
        const res = await fetch(target, {
          redirect: 'follow',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            'Accept': 'text/csv,text/plain,*/*',
            'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8'
          }
        });
        if (!res.ok) return { error: `Sunucu yanıtı: ${res.status}` };
        const ct = res.headers.get('content-type') || '';
        const text = await res.text();
        if (/text\/html/i.test(ct)) {
          return { error: 'Google HTML sayfası döndürdü. Tablo "Bağlantıya sahip olan herkes" ile paylaşılmamış olabilir ya da bağlantı yanlış.' };
        }
        return { text };
      } catch (err) {
        return { error: 'Bağlantı kurulamadı: ' + (err && err.message ? err.message : err) };
      }
    });

    ipcMain.handle('data:save', (_e, data) => {
      try {
        fs.mkdirSync(path.dirname(dataFile()), { recursive: true });
        fs.writeFileSync(dataFile(), JSON.stringify(data, null, 2), 'utf8');
        return true;
      } catch {
        return false;
      }
    });

    ipcMain.handle('data:export', async (_e, data) => {
      const res = await dialog.showSaveDialog(win, {
        title: 'Yedeği Kaydet',
        defaultPath: 'noctis-yedek.json',
        filters: [{ name: 'AKS Yedeği', extensions: ['json'] }]
      });
      if (res.canceled || !res.filePath) return false;
      fs.writeFileSync(res.filePath, JSON.stringify(data, null, 2), 'utf8');
      return true;
    });

    ipcMain.handle('data:import', async () => {
      const res = await dialog.showOpenDialog(win, {
        title: 'Yedek Aç',
        properties: ['openFile'],
        filters: [{ name: 'AKS Yedeği', extensions: ['json'] }]
      });
      if (res.canceled || !res.filePaths.length) return null;
      try {
        return JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8'));
      } catch {
        return { __error: 'Dosya okunamadı ya da geçerli bir yedek değil.' };
      }
    });

    ipcMain.on('win:minimize', () => win && win.minimize());
    ipcMain.on('win:maximize', () => {
      if (!win) return;
      if (win.isMaximized()) win.unmaximize();
      else win.maximize();
    });
    ipcMain.on('win:close', () => win && win.close());

    /* ---- WhatsApp Web paneli (sol alt) ---- */
    ipcMain.handle('wa:toggle', (_e, open) => {
      if (open) {
        const fresh = !waView;
        ensureWaView();
        if (fresh && waView) waView.webContents.loadURL('https://web.whatsapp.com/');
      } else if (waView) {
        closeWaView();
      }
      layoutWa();
      return !!waView;
    });

    /* Sohbeti numarayla aç (QR oturumu içinde) */
    ipcMain.handle('wa:chat', async (_e, phone) => {
      const num = String(phone || '').replace(/[^0-9]/g, '');
      if (!num) return false;
      ensureWaView();
      if (!waView) return false;
      layoutWa();
      await waView.webContents.loadURL('https://web.whatsapp.com/send?phone=' + num);
      return true;
    });

    /* QR oturumu üzerinden belge göndermeyi dene (deneysel) */
    ipcMain.handle('wa:sendViaWeb', async (_e, opts) => {
      const o = opts || {};
      const num = String(o.phone || '').replace(/[^0-9]/g, '');
      if (!num) return { ok: false, error: 'Telefon numarası yok.' };
      if (!o.file || !fs.existsSync(o.file)) return { ok: false, error: 'PDF dosyası bulunamadı.' };
      ensureWaView();
      if (!waView) return { ok: false, error: 'WhatsApp Web açılamadı.' };
      layoutWa();
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      try {
        await waView.webContents.loadURL('https://web.whatsapp.com/send?phone=' + num);
        /* Sohbet ekranının hazır olmasını bekle */
        let ready = false;
        for (let i = 0; i < 30; i++) {
          await sleep(1000);
          try {
            ready = await waView.webContents.executeJavaScript(`!!(document.querySelector('#main header') || document.querySelector('[contenteditable="true"]'))`);
          } catch { ready = false; }
          if (ready) break;
        }
        if (!ready) return { ok: false, error: 'WhatsApp sohbeti açılamadı (giriş yapılmamış olabilir).' };
        const b64 = fs.readFileSync(o.file).toString('base64');
        const fname = path.basename(o.file).replace(/[^a-zA-Z0-9._-]/g, '');
        const script = `(async () => {
          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
          const findBtn = () => document.querySelector('span[data-icon="plus"], span[data-icon="attach-menu-plus"], [data-testid="attach-menu-plus"], [data-testid="attach-btn"]');
          const el = findBtn();
          if (!el) return { ok: false, error: 'Ekle (+) düğmesi bulunamadı.' };
          (el.closest('button') || el).click();
          await sleep(600);
          const items = Array.from(document.querySelectorAll('[role="button"], li, [role="menuitem"], button'));
          const docItem = items.find((x) => /belge|document|\\.pdf/i.test(x.textContent || '') && !/foto|photo|kamera|camera|video|ses|audio|konum|location|kişi|contact|anket|poll/i.test(x.textContent || ''));
          if (!docItem) return { ok: false, error: 'Belge menüsü bulunamadı.' };
          docItem.click();
          await sleep(700);
          const input = document.querySelector('input[type="file"]:not([accept*="image"])') || document.querySelector('input[type="file"]');
          if (!input) return { ok: false, error: 'Dosya seçici bulunamadı.' };
          const bytes = Uint8Array.from(atob('${b64}'), (c) => c.charCodeAt(0));
          const file = new File([bytes], '${fname}', { type: 'application/pdf' });
          const dt = new DataTransfer();
          dt.items.add(file);
          input.files = dt.files;
          input.dispatchEvent(new Event('change', { bubbles: true }));
          await sleep(1500);
          const send = document.querySelector('span[data-icon="send"], [data-testid="send"]');
          if (!send) return { ok: false, error: 'Gönder düğmesi bulunamadı (önizleme açılmadı).' };
          (send.closest('button') || send).click();
          return { ok: true };
        })()`;
        const res = await waView.webContents.executeJavaScript(script);
        return res || { ok: false, error: 'Bilinmeyen hata.' };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    });

    /* ---- WhatsApp Business API ile PDF gönder ---- */
    ipcMain.handle('wa:sendPdf', async (_e, opts) => {
      const o = opts || {};
      try {
        if (!o.token || !o.phoneId) return { ok: false, error: 'WhatsApp Business API bilgileri eksik. Ayarlar → WhatsApp Gönderim bölümünden girin.' };
        const num = String(o.to || '').replace(/[^0-9]/g, '');
        if (!num) return { ok: false, error: 'Telefon numarası yok.' };
        if (!o.file || !fs.existsSync(o.file)) return { ok: false, error: 'PDF dosyası bulunamadı.' };
        const buf = fs.readFileSync(o.file);
        const form = new FormData();
        form.append('messaging_product', 'whatsapp');
        form.append('file', new Blob([buf], { type: 'application/pdf' }), path.basename(o.file));
        const up = await fetch(`https://graph.facebook.com/v20.0/${o.phoneId}/media`, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + o.token },
          body: form
        });
        const upJson = await up.json().catch(() => ({}));
        if (!up.ok || !upJson.id) return { ok: false, error: 'Medya yüklenemedi: ' + (upJson.error ? upJson.error.message : up.status) };
        const send = await fetch(`https://graph.facebook.com/v20.0/${o.phoneId}/messages`, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + o.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: num,
            type: 'document',
            document: { id: upJson.id, filename: path.basename(o.file), caption: o.caption || '' }
          })
        });
        const sendJson = await send.json().catch(() => ({}));
        if (!send.ok) return { ok: false, error: 'Gönderilemedi: ' + (sendJson.error ? sendJson.error.message : send.status) };
        return { ok: true, id: sendJson.messages && sendJson.messages[0] ? sendJson.messages[0].id : null };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    });

    /* ---- WhatsApp Lite: durum / başlat / QR ile gönder ---- */
    ipcMain.handle('wa-lite:status', () => {
      if (waLite) return { open: waLite.open, qr: waLite.qrData, hasCreds: waLite.hasCreds, running: true, pending: !!waLitePending, lastSend: waLite.lastSend || null };
      const dir = path.join(app.getPath('userData'), 'wa-lite');
      let hasCreds = false;
      try { hasCreds = fs.existsSync(path.join(dir, 'creds.json')); } catch { /* yoksay */ }
      return { open: false, qr: null, hasCreds, running: false, pending: !!waLitePending, lastSend: null };
    });

    ipcMain.handle('wa-lite:start', async () => {
      try {
        await waLiteConnect();
        return { ok: true, open: waLite ? waLite.open : false, qr: waLite ? waLite.qrData : null };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    });

    ipcMain.handle('wa-lite:sendPdf', async (_e, opts) => {
      const o = opts || {};
      const num = normPhone(o.to);
      if (!num) return { ok: false, error: 'Telefon numarası yok.' };
      if (!o.file || !fs.existsSync(o.file)) return { ok: false, error: 'PDF dosyası bulunamadı.' };
      try {
        await waLiteConnect();
      } catch (err) {
        return { ok: false, error: 'WhatsApp oturumu başlatılamadı: ' + String(err && err.message ? err.message : err) };
      }
      /* Bağlantı açılıyorsa biraz bekle, hemen yolla */
      if (waLite && !waLite.open) await waitWaLiteOpen(waLite, 25000);
      const entry = waLite;
      if (entry && entry.open) {
        const r = await waLiteDeliver(entry, { to: num, file: o.file, caption: o.caption || '' });
        entry.lastSend = { time: Date.now(), to: num, ok: !!r.ok, error: r.error || null, file: r.file || o.file };
        waLiteLog(entry.lastSend);
        return r;
      }
      /* Oturum yok: gönderimi beklemeye al — QR okutulunca otomatik yollanır */
      waLitePending = { to: num, file: o.file, caption: o.caption || '' };
      return { ok: false, pending: true, qr: waLite ? waLite.qrData : null, error: 'QR bekleniyor — QR okutulduğunda gönderim kendiliğinden tamamlanır.' };
    });

    /* WhatsApp gruplarını listele (sınıf eşleştirme için) */
    ipcMain.handle('wa-lite:groups', async () => {
      try {
        await waLiteConnect();
        if (waLite && !waLite.open) await waitWaLiteOpen(waLite, 15000);
        if (!waLite || !waLite.open) return { ok: false, error: 'WhatsApp bağlı değil — önce QR ile bağlanın.' };
        const data = await waLite.sock.groupFetchAllParticipating();
        const list = Object.values(data || {}).map((g) => ({
          id: g.id,
          subject: g.subject || g.id,
          size: g.participants ? g.participants.length : (g.size || 0)
        }));
        list.sort((a, b) => String(a.subject || '').localeCompare(String(b.subject || ''), 'tr'));
        return { ok: true, groups: list };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    });

    /* Seçili WhatsApp grubuna PDF gönder */
    ipcMain.handle('wa-lite:sendGroup', async (_e, opts) => {
      const o = opts || {};
      let jid = String(o.to || '').trim();
      if (!jid) return { ok: false, error: 'Grup seçilmedi.' };
      if (!/@g\.us$/.test(jid)) jid = jid + '@g.us';
      if (!o.file || !fs.existsSync(o.file)) return { ok: false, error: 'PDF dosyası bulunamadı.' };
      try {
        await waLiteConnect();
      } catch (err) {
        return { ok: false, error: 'WhatsApp oturumu başlatılamadı: ' + String(err && err.message ? err.message : err) };
      }
      if (waLite && !waLite.open) await waitWaLiteOpen(waLite, 25000);
      const entry = waLite;
      if (!entry || !entry.open) return { ok: false, error: 'WhatsApp bağlı değil — QR ile bağlanın.' };
      try {
        const res = await entry.sock.sendMessage(jid, {
          document: fs.readFileSync(o.file),
          fileName: path.basename(o.file),
          mimetype: 'application/pdf',
          caption: o.caption || ''
        });
        entry.lastSend = { time: Date.now(), to: jid, ok: true, error: null, file: o.file };
        waLiteLog(entry.lastSend);
        return { ok: true, id: res && res.key ? res.key.id : null };
      } catch (err) {
        entry.lastSend = { time: Date.now(), to: jid, ok: false, error: String(err && err.message ? err.message : err), file: o.file };
        waLiteLog(entry.lastSend);
        return { ok: false, error: entry.lastSend.error };
      }
    });

    ipcMain.handle('wa-lite:logout', () => {
      waLitePending = null;
      if (waLite && waLite.sock) { try { waLite.sock.logout(); } catch { /* yoksay */ } }
      const dir = path.join(app.getPath('userData'), 'wa-lite');
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* yoksay */ }
      waLite = null;
      return true;
    });

    /* ---- PDF üret: verilen HTML'i A4 PDF'e çevirip İndirilenler'e kaydet ---- */
    ipcMain.handle('pdf:export', async (_e, opts) => {
      const o = opts || {};
      let tmp = null;
      try {
        const css = fs.readFileSync(path.join(__dirname, 'renderer', 'css', 'styles.css'), 'utf8');
        const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${css}</style>
          <style>body{background:#fff;margin:0;padding:0} .paper{box-shadow:none;border-radius:0;min-height:0;margin:0 auto} .stamp{display:none}</style>
          </head><body data-theme="light">${o.html || ''}</body></html>`;
        tmp = path.join(os.tmpdir(), 'aks-pdf-' + Date.now() + '.html');
        fs.writeFileSync(tmp, html, 'utf8');
        const w = new BrowserWindow({ show: false, width: 1122, height: 794, webPreferences: { offscreen: true } });
        await w.loadFile(tmp);
        await new Promise((r) => setTimeout(r, 350));
        const pdf = await w.webContents.printToPDF({ landscape: !!o.landscape, pageSize: 'A4', printBackground: true, margins: { marginType: 'default' } });
        w.destroy();
        const file = path.join(app.getPath('downloads'), o.filename || ('aks-' + Date.now() + '.pdf'));
        fs.writeFileSync(file, pdf);
        return { ok: true, file };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      } finally {
        if (tmp) fs.unlink(tmp, () => {});
      }
    });

    createWindow();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
