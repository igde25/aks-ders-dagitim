/* =========================================================
   NOCTIS · Uygulama kabuğu ve yönlendirme
   ========================================================= */
(function () {
  const N = window.N;
  const { esc } = N.util;
  const icon = N.icon;
  const ui = N.ui;
  const store = N.store;

  const NAV = [
    { group: 'Genel', items: [{ id: 'dashboard', label: 'Panel', icon: 'grid' }] },
    { group: 'Tanımlar', items: [
      { id: 'lessons', label: 'Dersler', icon: 'book', badge: () => store.state.lessons.length },
      { id: 'teachers', label: 'Öğretmenler', icon: 'users', badge: () => store.state.teachers.length },
      { id: 'classes', label: 'Sınıflar', icon: 'cap', badge: () => store.state.classes.length },
      { id: 'students', label: 'Öğrenciler', icon: 'user', badge: () => (store.state.students || []).length },
      { id: 'oneToOne', label: 'Birebir Listesi', icon: 'link', badge: () => (store.state.oneToOne || []).length },
      { id: 'rooms', label: 'Derslikler', icon: 'door', badge: () => store.state.rooms.length }
    ] },
    { group: 'Planlama', items: [
      { id: 'assignments', label: 'Atamalar', icon: 'link', badge: () => store.state.assignments.length },
      { id: 'program', label: 'Ders Programı', icon: 'calendar' }
    ] },
    { group: 'Sistem', items: [
      { id: 'reports', label: 'Raporlar', icon: 'chart' },
      { id: 'settings', label: 'Ayarlar', icon: 'sliders' }
    ] }
  ];

  const TITLES = {};
  NAV.forEach((g) => g.items.forEach((i) => { TITLES[i.id] = { title: i.label, group: g.group }; }));

  let current = 'dashboard';

  function navMeta(id) {
    return TITLES[id] || { title: 'Panel', group: 'Genel' };
  }

  /* ---------------- Kabuk çizimi ---------------- */
  function renderTitlebar() {
    const el = document.getElementById('titlebar');
    if (!el) return;
    const logo = store.state && store.state.settings ? store.state.settings.logo : '';
    el.innerHTML = `
      <div class="titlebar-brand">
        <div class="titlebar-mark">${logo ? `<img src="${logo}" alt="Logo" />` : icon('logo')}</div>
        <div class="titlebar-title"><b>AKS</b> · DERS DAĞITIM STÜDYOSU</div>
      </div>
      <div class="win-controls">
        <button class="win-btn" data-wa title="WhatsApp Gönderim">${icon('table')}</button>
        <button class="win-btn" data-win="minimize" title="Küçült">${icon('minus')}</button>
        <button class="win-btn" data-win="maximize" title="Büyüt">${icon('square')}</button>
        <button class="win-btn close" data-win="close" title="Kapat">${icon('x')}</button>
      </div>`;
  }

  function renderSidebar() {
    const el = document.getElementById('sidebar');
    const s = store.state;
    const groups = NAV.map((g) => `<div class="nav-group">
      <div class="nav-label">${g.group}</div>
      ${g.items.map((i) => `<a class="nav-item ${current === i.id ? 'active' : ''}" data-nav="${i.id}">
        ${icon(i.icon)}<span>${i.label}</span>
        ${i.badge ? `<span class="nav-badge">${i.badge()}</span>` : ''}
      </a>`).join('')}
      ${g.group === 'Sistem' && N.sendPop ? `<button type="button" class="nav-send-head ${N.sendPop.isOpen() ? 'active' : ''}" data-send-pop-toggle>
        ${icon('whatsapp')}<span>Toplu Gönderim</span>
        <span class="nav-badge ${N.sendPop.count() ? 'on' : ''}">${N.sendPop.count() || ''}</span>
        <span class="nav-send-caret">${N.sendPop.isOpen() ? '▾' : '◂'}</span>
      </button>` : ''}
    </div>`).join('');
    el.innerHTML = `
      <div class="brand">
        <button class="brand-mark ${s.settings.logo ? 'has-logo' : ''} shape-${s.settings.logoShape === 'rect' ? 'rect' : 'circle'}" id="brandMark" title="Paneli aç / kapat" aria-label="Paneli aç / kapat">
          ${s.settings.logo ? `<img src="${s.settings.logo}" alt="Logo" />` : icon('logo')}
        </button>
        <div class="brand-text"><div class="brand-name">${esc(s.settings.school)}</div><div class="brand-sub">${esc(s.settings.year)} · Ders Dağıtım Stüdyosu</div></div>
      </div>
      <div class="nav">${groups}</div>
      `;
    document.getElementById('brandMark').addEventListener('click', () => {
      document.body.classList.toggle('sidebar-collapsed');
    });
    if (N.bindSendCard) N.bindSendCard(el);
    const popToggle = el.querySelector('[data-send-pop-toggle]');
    if (popToggle && N.sendPop) popToggle.addEventListener('click', () => N.sendPop.toggle());
    const waBtn = el.querySelector('[data-wa]');
    if (waBtn) waBtn.dataset.ready = '1';
    const brand = el.querySelector('.brand');
    if (brand) brand.addEventListener('dblclick', (e) => {
      if (e.target.closest('#brandMark')) return;
      if (window.noctis) window.noctis.maximize();
    });
  }

  function refreshChrome() {
    renderTitlebar();
    renderSidebar();
  }

  /* ---------------- Yönlendirme ---------------- */
  function renderCurrent() {
    const view = N.views[current] || N.views.dashboard;
    const content = document.getElementById('content');
    content.classList.toggle('content-fit', current === 'program');
    if (current === 'program') store.snapshotWeek();
    content.innerHTML = view.render();
    const root = content.querySelector('.view');
    if (root && view.bind) view.bind(root);
    document.querySelectorAll('.nav-item').forEach((a) => a.classList.toggle('active', a.dataset.nav === current));
    document.title = 'AKS · ' + navMeta(current).title;
  }

  function go(id) {
    if (id === 'whatsapp') {
      if (N.wa) N.wa.open();
      return;
    }
    if (!N.views[id]) id = 'dashboard';
    current = id;
    renderSidebar();
    renderCurrent();
    document.getElementById('content').scrollTop = 0;
  }

  function renderAll() {
    refreshChrome();
    renderCurrent();
  }

  /* ---------------- Yükleyici ---------------- */
  function showLoader(text = 'Program hesaplanıyor', sub = 'Dersler çakışmalara göre yerleştiriliyor…') {
    const el = document.createElement('div');
    el.className = 'loading-overlay';
    el.id = 'loader';
    el.innerHTML = `<div class="loader-box"><div class="loader-ring"></div><div class="loader-text">${esc(text)}</div><div class="loader-sub">${esc(sub)}</div></div>`;
    document.body.appendChild(el);
  }
  function hideLoader() {
    const el = document.getElementById('loader');
    if (el) el.remove();
  }

  /* ---------------- Global işlemler ---------------- */
  const planOptions = { keepExisting: true, spread: true, compact: true, morning: true, preferBlock: false, deep: false };

  function openPlanOptions() {
    const s = store.state;
    if (!s.assignments.length) return ui.toast('Planlanacak atama yok', 'Önce ders atamaları oluşturun.', 'warn');
    const total = s.assignments.reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
    const locked = s.placements.filter((p) => p.locked).length;
    const warnings = N.plan.capacityWarnings(s);
    const rules = Object.assign({}, s.planRules || {});
    const opt = (key, title, sub, checked) => `<label class="plan-opt">
      <span><b>${title}</b><small>${sub}</small></span>
      <span class="switch"><input type="checkbox" data-opt="${key}" ${checked ? 'checked' : ''}><span></span></span>
    </label>`;
    const num = (key, title, sub, val, min, max) => `<label class="plan-opt">
      <span><b>${title}</b><small>${sub}</small></span>
      <input class="input plan-num" type="number" data-num="${key}" value="${val}" min="${min}" max="${max}" />
    </label>`;

    ui.modal({
      title: 'Program Oluştur',
      sub: `${total} ders saati · ${s.placements.length} yerleşti · ${locked} kilitli`,
      body: `<div class="plan-section-title">Yerleşim</div>
      <div class="plan-options">
        ${opt('keepExisting', 'Mevcut yerleşimleri koru', 'Çakışmasız dersler ve kilitli hücreler yerinde kalır; çakışanlar yeniden dağıtılır.', planOptions.keepExisting)}
        ${opt('spread', 'Dersleri günlere yay', 'Aynı dersin saatlerini farklı günlere dengeli dağıtır.', planOptions.spread)}
        ${opt('compact', 'Boşlukları en aza indir', 'Sınıf ve öğretmen programında aralıksız bloklar oluşturur.', planOptions.compact)}
        ${opt('morning', 'Zor dersleri sabah saatlerine al', 'Ders ağırlığı "Zor" olanları erken saatlere yerleştirir.', planOptions.morning)}
        ${opt('preferBlock', 'Blok dersleri tercih et', 'Aynı dersin saatlerini art arda yerleştirmeye çalışır.', planOptions.preferBlock)}
        ${opt('deep', 'Derin arama', 'Daha uzun hesaplama ile daha iyi bir yerleşim arar.', planOptions.deep)}
      </div>

      <div class="plan-section-title">Boşluk Kuralları</div>
      <div class="plan-options">
        ${opt('allowGaps', 'Dersler arasında boşluk verilsin', 'Kapalıyken program aralıksız (blok) olmaya zorlanır.', rules.allowGaps !== false)}
        ${num('maxGaps', 'Haftada en fazla boşluk', 'Sınıf programında izin verilen toplam boşluk. 0 = sınırsız.', Number(rules.maxGaps) || 0, 0, 40)}
        ${num('maxGapBetween', 'İki ders arasında en fazla boşluk', 'Aynı gün içinde iki ders arasındaki boşluk sınırı.', Number(rules.maxGapBetween) || 0, 0, 10)}
        ${opt('gapDaily', 'Haftalık boşluk sınırını güne uygula', 'Boşluk sınırı haftalık yerine günlük olarak değerlendirilir.', !!rules.gapDaily)}
      </div>

      <div class="plan-section-title">Dağıtım Kuralları</div>
      <div class="plan-options">
        ${num('teacherDailyMax', 'Öğretmene günde en fazla saat', '0 = öğretmenin kendi limiti kullanılır.', Number(rules.teacherDailyMax) || 0, 0, 14)}
        ${opt('diffHours', 'Farklı günlere farklı saatler', 'Aynı ders farklı günlerde farklı saatlerde olsun.', rules.diffHours !== false)}
        ${opt('minDayGap', 'Aynı ders günleri arasına ara ver', 'Bir ders birden fazla güne dağılıyorsa günler arasında en az bir gün ara olsun.', rules.minDayGap !== false)}
        ${opt('merge11', '(1+1) saatleri (2) bloğunda birleştir', 'Aynı dersin ardışık iki saati blok olarak yerleştirilebilir.', rules.merge11 !== false)}
        ${opt('split2', '(2) blokları (1+1) olarak böl', 'Blok dersler bölünebiliyorsa (1+1) biçiminde dağıtılır.', rules.split2 !== false)}
        ${num('tolerance', 'Dağıtım toleransı', 'Arama sırasında seçim çeşitliliği. 0 = katı, 5 = esnek.', Number(rules.tolerance) || 0, 0, 5)}
        ${num('level', 'Arama düzeyi', 'Yüksek düzey daha uzun ve daha iyi arama yapar (1–12).', Number(rules.level) || 4, 1, 12)}
      </div>

      ${warnings.length ? `<div class="plan-warnings">${warnings.slice(0, 5).map((w) => `<div class="plan-warning">${icon('alert')}<span>${esc(w)}</span></div>`).join('')}</div>` : ''}
      <div class="form-note" style="margin-top:14px">Kilitli dersler her durumda korunur. Ayrıntılı kurallar (izinli günler, saat aralığı, günlük limitler) Dersler ve Öğretmenler ekranlarında tanımlanır.</div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-run>${icon('wand')} Planı Oluştur</button>`,
      onMount(wrap, close) {
        wrap.querySelector('[data-run]').addEventListener('click', () => {
          wrap.querySelectorAll('[data-opt]').forEach((c) => { planOptions[c.dataset.opt] = c.checked; });
          wrap.querySelectorAll('[data-num]').forEach((inp) => {
            const v = N.util.clamp(parseInt(inp.value, 10) || 0, parseInt(inp.min, 10) || 0, parseInt(inp.max, 10) || 99);
            rules[inp.dataset.num] = v;
          });
          ['allowGaps', 'gapDaily', 'diffHours', 'minDayGap', 'merge11', 'split2'].forEach((k) => {
            const el = wrap.querySelector(`[data-opt="${k}"]`);
            if (el) rules[k] = el.checked;
          });
          store.mutate((st) => { st.planRules = rules; }, { silent: true });
          close();
          runAutoPlan(Object.assign({}, planOptions, rules));
        });
      }
    });
  }

  function runAutoPlan(opts) {
    const wk = N.weekEdit ? N.weekEdit.current() : null;
    const hist = wk ? (store.state.weekHistory || []).find((h) => h.weekStart === wk) : null;
    const live = store.state.placements;
    if (hist) store.state.placements = hist.placements;
    const finish = () => { if (hist) store.state.placements = live; };
    const before = store.state.placements.length;
    const beforeList = JSON.parse(JSON.stringify(store.state.placements));
    const hadConflicts = N.plan.conflicts(store.state).size > 0;
    showLoader();
    setTimeout(() => {
      const res = N.plan.auto(store.state, opts);
      if (!hadConflicts && res.placements.length <= before) {
        hideLoader();
        finish();
        N.plan.lastDiff = null;
        ui.toast('Mevcut plan korundu', `Yeni dağıtım ${res.placements.length} saat üretti; mevcut program (${before} saat) daha dolu.`, 'info', 5200);
        return;
      }
      N.plan.lastDiff = N.plan.diff(store.state, beforeList, res.placements);
      if (hist) {
        hist.placements = res.placements;
        finish();
        store.mutate(() => { store.log(`Otomatik plan çalıştı · ${res.placements.length} yerleşim`, 'wand'); });
      } else {
        store.mutate((st) => {
          st.placements = res.placements;
          store.log(`Otomatik plan çalıştı · ${res.placements.length} yerleşim`, 'wand');
        });
      }
      hideLoader();
      const missing = res.unscheduled.reduce((m, u) => m + u.remaining, 0);
      if (res.complete) {
        ui.toast('Program hazır', `${res.placements.length} ders saati ${res.ms} ms'de çakışmasız yerleştirildi · ${res.gaps} boşluk.`, 'success');
      } else {
        ui.toast('Kısmi plan oluştu', `${missing} ders saati yerleştirilemedi · ${res.gaps} boşluk.`, 'warn', 5200);
        const rows = res.unscheduled.map((u) => {
          const a = store.assignment(u.assignmentId);
          if (!a) return '';
          const les = store.lesson(a.lessonId) || {};
          return `<div class="missing-item"><span class="palette-bar" style="background:${les.color || 'var(--accent)'}"></span><div class="palette-body"><b>${esc(les.name || 'Ders')}</b><small>${esc((a.classIds || []).map((c) => (store.klass(c) || {}).name || '').join(', '))} · ${esc((store.teacher(a.teacherId) || {}).name || 'Öğretmen yok')}</small></div><span class="palette-count" style="--lc:var(--amber)">${u.remaining}</span></div>`;
        }).join('');
        ui.modal({
          title: 'Yerleşmeyen Dersler',
          sub: `${missing} ders saati için uygun yer bulunamadı`,
          body: `<div class="missing-list">${rows}</div>
            <div class="form-note" style="margin-top:14px">Gün/saat sayısını artırmayı, öğretmenin dolu saatlerini azaltmayı veya derslerin gün/saat kurallarını gevşetmeyi deneyin.</div>`,
          foot: `<button class="btn btn-primary" data-close>Tamam</button>`
        });
      }
    }, 90);
  }

  function autoPlan() {
    openPlanOptions();
  }

  async function clearWeekPlan() {
    const wp = N.weekEdit ? N.weekEdit.placements() : store.state.placements;
    if (!wp.length) return ui.toast('Temizlenecek yerleşim yok', '', 'info');
    const ok = await ui.confirm({
      title: 'Program temizlensin mi?',
      html: `<b>${wp.length} ders saati</b> yerleşimi silinecek. Tanımlar ve atamalar korunur.`,
      confirmText: 'Temizle'
    });
    if (!ok) return;
    N.plan.lastDiff = null;
    const fn = (s) => { s.placements = []; store.log('Ders programı temizlendi', 'trash'); };
    if (N.weekEdit) N.weekEdit.mutate(fn); else store.mutate(fn);
    ui.toast('Program temizlendi', '', 'success');
  }
  const clearPlan = clearWeekPlan;

  /* ---------------- Olaylar ---------------- */
  function bindChrome() {
    /* Telefon alanları odaktan çıkınca 0544 000 00 00 biçimine getirilir */
    document.addEventListener('blur', (e) => {
      const el = e.target;
      if (el && el.matches && el.matches('[data-phone-input]')) el.value = N.util.fmtPhone(el.value);
    }, true);
    document.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]');
      if (nav) { e.preventDefault(); go(nav.dataset.nav); return; }
      const action = e.target.closest('[data-action]');
      if (action) {
        const act = action.dataset.action;
        if (act === 'auto-plan') autoPlan();
        if (act === 'clear-plan') clearPlan();
        if (act === 'programs' && N.programs) N.programs.open();
        if (act === 'print-dialog' && N.print) N.print.open();
      }
      const win = e.target.closest('[data-win]');
      if (win && window.noctis) {
        if (win.dataset.win === 'minimize') window.noctis.minimize();
        if (win.dataset.win === 'maximize') window.noctis.maximize();
        if (win.dataset.win === 'close') window.noctis.close();
      }
      const wa = e.target.closest('[data-wa]');
      if (wa && N.wa) N.wa.open();
    });
  }

  /* ---------------- Başlangıç ---------------- */
  async function init() {
    await store.init();

    // İlk açılış: örnek haftalık programı hazırla
    if (!store.state.meta.firstRunDone && store.state.assignments.length) {
      const res = N.plan.auto(store.state, { keepExisting: false });
      store.state.placements = res.placements;
      store.state.meta.firstRunDone = true;
      store.log('Örnek haftalık program oluşturuldu', 'wand');
      store.saveSoon();
    }

    bindChrome();
    renderAll();
    store.onChange(() => renderCurrent());
    /* WhatsApp Lite (Baileys) durum güncellemeleri */
    if (window.noctis && window.noctis.onWaLite) {
      window.noctis.onWaLite((d) => {
        N.waLite = d;
        if (typeof N._waLiteUI === 'function') N._waLiteUI(d);
        if (d && d.sent) {
          if (d.sent.ok) ui.toast('WhatsApp ile gönderildi', d.sent.to + ' · PDF arka planda yollandı', 'success');
          else ui.toast('Gönderilemedi', (d.sent.error || '') + (d.sent.file ? ' · ' + d.sent.file : ''), 'error', 8000);
        }
        if (d && d.loggedOut) ui.toast('WhatsApp oturumu kapandı', 'Tekrar QR ile bağlanın', 'warn');
      });
    }
    window.__NOCTIS_READY__ = true;
  }

  N.app = { go, renderCurrent, renderAll, refreshChrome, autoPlan, clearPlan };

  init();
})();
