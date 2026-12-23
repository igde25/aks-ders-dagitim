/* =========================================================
   NOCTIS · Görünümler I (Panel, Dersler, Öğretmenler, Sınıflar, Derslikler)
   ========================================================= */
(function () {
  const N = window.N;
  const { esc, uid, hash } = N.util;
  const icon = N.icon;
  const ui = N.ui;
  const store = N.store;
  N.views = N.views || {};

  const gradFor = (name) => {
    const h = hash(name);
    const c1 = N.COLORS[h % N.COLORS.length];
    const c2 = N.COLORS[(h * 7 + 5) % N.COLORS.length];
    return `linear-gradient(135deg, ${c1}, ${c2})`;
  };
  N.gradFor = gradFor;

  function head(title, sub, right = '', eyebrow = '') {
    return `<div class="page-head">
      <div>${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ''}<h2>${title}</h2><div class="sub">${sub}</div></div>
      <div class="toolbar">${right}</div>
    </div>`;
  }

  function searchBox(placeholder) {
    return `<div class="search">${icon('search')}<input class="input" data-search placeholder="${esc(placeholder)}" /></div>`;
  }

  function bindSearch(root) {
    const input = root.querySelector('[data-search]');
    if (!input) return;
    input.addEventListener('input', () => {
      const q = input.value.toLowerCase().trim();
      root.querySelectorAll('[data-filter]').forEach((el) => {
        el.style.display = el.dataset.filter.includes(q) ? '' : 'none';
      });
    });
  }

  function statCard({ c, ic, value, label, foot, idx }) {
    return `<div class="card stat" style="--c:${c}">
      <div class="stat-top"><div class="stat-icon">${icon(ic)}</div><span class="stat-index">0${idx}</span></div>
      <div><div class="stat-value">${value}</div><div class="stat-label">${esc(label)}</div></div>
      <div class="stat-foot">${foot}</div>
    </div>`;
  }

  /* ---------------- Panel ---------------- */
  N.views.dashboard = {
    render() {
      const s = store.state;
      const st = store.stats();
      const days = s.settings.days.slice(0, s.settings.activeDays);
      const hours = s.settings.hoursPerDay;
      const conflicts = N.plan.conflicts(s).size;
      const remaining = Math.max(0, st.totalHours - st.placed);
      const C = 2 * Math.PI * 48;

      const counts = {};
      s.placements.forEach((p) => { counts[p.day + '-' + p.hour] = (counts[p.day + '-' + p.hour] || 0) + 1; });
      const cellLes = {};
      s.placements.forEach((p) => {
        const a = store.assignment(p.assignmentId);
        const les = a ? store.lesson(a.lessonId) : null;
        if (!les) return;
        const k = p.day + '-' + p.hour;
        const arr = cellLes[k] = cellLes[k] || [];
        const nm = les.short || les.name;
        if (!arr.includes(nm)) arr.push(nm);
      });
      const maxCount = Math.max(1, ...Object.values(counts));
      let heat = `<div class="heatmap" style="grid-template-columns:34px repeat(${days.length}, 1fr)">`;
      heat += `<div></div>` + days.map((d, i) => `<div class="heat-head">${esc(N.DAYS_SHORT[i] || d.slice(0, 3))}</div>`).join('');
      for (let h = 0; h < hours; h++) {
        heat += `<div class="heat-time">${h + 1}. saat</div>`;
        for (let d = 0; d < days.length; d++) {
          const c = counts[d + '-' + h] || 0;
          const level = c === 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((c / maxCount) * 4)));
          const list = cellLes[d + '-' + h] || [];
          heat += `<div class="heat-cell" data-level="${level}" title="${esc(days[d])} · ${h + 1}. saat · ${list.join(', ') || c + ' ders'}">${list.slice(0, 3).map((n) => `<i>${esc(n)}</i>`).join('')}${list.length > 3 ? `<i>+${list.length - 3}</i>` : ''}</div>`;
        }
      }
      heat += `</div>
        <div class="heat-legend"><span class="sq"></span><span class="sq"></span><span class="sq"></span><span class="sq"></span><span>boş → dolu</span></div>`;

      const acts = s.activity.slice(0, 6).map((a) => `<div class="activity-item">
          <div class="activity-dot">${icon(a.kind || 'sparkles')}</div>
          <div class="activity-body"><div class="activity-text">${esc(a.text)}</div><div class="activity-time">${N.util.timeAgo(a.ts)}</div></div>
        </div>`).join('');

      return `<section class="view" data-view="dashboard">
        <div class="card glow hero">
          <div class="hero-copy">
            <div class="eyebrow">AKS Edition · ${esc(s.settings.year)}</div>
            <h2>Haftalık ders programınız, <span class="grad-text">bir sanat eseri</span> gibi.</h2>
            <p>${esc(s.settings.school)} için dersleri, öğretmenleri ve derslikleri tek bir zarif çalışma alanında yönetin; çakışmasız programı saniyeler içinde otomatik oluşturun.</p>
            <div class="hero-actions">
              <button class="btn btn-primary" data-action="auto-plan">${icon('wand')} Otomatik Planla</button>
              <button class="btn btn-ghost" data-nav="program">${icon('calendar')} Programı Aç</button>
            </div>
          </div>
          <div class="hero-visual">
            <div class="orbit">
              <div class="orbit-ring"></div><div class="orbit-ring r2"></div><div class="orbit-ring r3"></div>
              <div class="orbit-core">${s.settings.logo ? `<img src="${s.settings.logo}" alt="Logo" />` : icon('logo')}</div>
            </div>
          </div>
        </div>

        <div class="stat-grid">
          ${statCard({ idx: 1, c: 'var(--cyan)', ic: 'book', value: st.lessons, label: 'Ders', foot: '<b>' + st.assignments + '</b> atama ile bağlı' })}
          ${statCard({ idx: 2, c: 'var(--violet)', ic: 'users', value: st.teachers, label: 'Öğretmen', foot: 'kadro tanımlı' })}
          ${statCard({ idx: 3, c: 'var(--magenta)', ic: 'cap', value: st.classes, label: 'Sınıf', foot: 'aktif şube' })}
          ${statCard({ idx: 4, c: 'var(--lime)', ic: 'door', value: st.rooms, label: 'Derslik', foot: 'kullanıma hazır' })}
        </div>

        <div class="dash-grid">
          <div class="dash-col">
            <div class="card panel">
              <div class="panel-head"><div class="panel-title">${icon('calendar')} Haftalık yoğunluk</div><span class="panel-sub">${days.length} gün · ${hours} saat</span></div>
              ${heat}
            </div>

            <div class="card panel">
              <div class="panel-head"><div class="panel-title">${icon('target')} Yerleşim durumu</div><span class="pill ${st.pct >= 100 ? 'lime' : 'accent'}">${st.pct}%</span></div>
              <div class="plan-summary">
                <div class="progress-ring">
                  <svg viewBox="0 0 112 112">
                    <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stop-color="var(--accent)"/><stop offset="55%" stop-color="var(--accent-2)"/><stop offset="100%" stop-color="var(--accent-3)"/>
                    </linearGradient></defs>
                    <circle class="track" cx="56" cy="56" r="48" fill="none" stroke-width="7"/>
                    <circle class="bar" cx="56" cy="56" r="48" fill="none" stroke-width="7"
                      stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - st.pct / 100)).toFixed(1)}"/>
                  </svg>
                  <div class="center"><span class="pct">${st.pct}%</span><span class="cap">yerleşti</span></div>
                </div>
                <div class="plan-legend" style="flex:1">
                  <div class="row"><span class="dot" style="background:var(--accent)"></span> Toplam ders saati <b>${st.totalHours}</b></div>
                  <div class="row"><span class="dot" style="background:var(--lime)"></span> Yerleşen <b>${st.placed}</b></div>
                  <div class="row"><span class="dot" style="background:var(--amber)"></span> Kalan <b>${remaining}</b></div>
                  <div class="row"><span class="dot" style="background:var(--rose)"></span> Çakışma <b>${conflicts}</b></div>
                </div>
              </div>
            </div>
          </div>

          <div class="dash-col">
            <div class="card panel">
              <div class="panel-head"><div class="panel-title">${icon('zap')} Hızlı işlemler</div></div>
              <div class="quick-grid">
                <button class="quick" data-nav="lessons">${icon('book')}<span>Ders tanımla</span><small>Müfredat & saatler</small></button>
                <button class="quick" data-nav="teachers">${icon('users')}<span>Öğretmen ekle</span><small>Kadro & branş</small></button>
                <button class="quick" data-nav="students">${icon('user')}<span>Öğrenci ekle</span><small>Sınıf & mevcut</small></button>
                <button class="quick" data-nav="assignments">${icon('link')}<span>Atama yap</span><small>Sınıf · ders · öğretmen</small></button>
                <button class="quick" data-nav="reports">${icon('printer')}<span>Rapor al</span><small>Yazdır & önizle</small></button>
              </div>
            </div>

            <div class="card panel" style="flex:1">
              <div class="panel-head"><div class="panel-title">${icon('clock')} Son hareketler</div><span class="panel-sub">canlı günlük</span></div>
              <div class="activity">${acts || '<div class="panel-sub">Henüz bir hareket yok.</div>'}</div>
            </div>
          </div>
        </div>
      </section>`;
    },
    bind() {}
  };

  /* ---------------- Dersler ---------------- */
  function lessonForm(id) {
    const les = id ? store.lesson(id) : null;
    const s = store.state;
    const days = s.settings.days.slice(0, s.settings.activeDays);
    const hours = s.settings.hoursPerDay;
    let picked = les ? les.color : N.COLORS[store.state.lessons.length % N.COLORS.length];
    const blocked = new Set((les && les.blockedDays) || []);
    const hourFrom = les && Number.isInteger(les.hourFrom) ? les.hourFrom : 0;
    const hourTo = les && Number.isInteger(les.hourTo) ? les.hourTo : hours - 1;
    const difficulty = les ? (les.difficulty || 'normal') : 'normal';
    const swatches = N.COLORS.map((c) => `<button type="button" class="swatch ${c === picked ? 'active' : ''}" data-color="${c}" style="background:${c};color:${c}"></button>`).join('');

    ui.modal({
      title: les ? 'Dersi Düzenle' : 'Yeni Ders',
      sub: 'Müfredat tanımı ve yerleşim kuralları',
      width: '720px',
      body: `<div class="form-grid">
        <div class="field span-2"><label>Ders Adı</label><input class="input" name="name" value="${esc(les ? les.name : '')}" placeholder="örn. Matematik" /></div>
        <div class="field"><label>Kısa Ad</label><input class="input" name="short" maxlength="8" value="${esc(les ? les.short : '')}" placeholder="MAT" /></div>
        <div class="field"><label>Haftalık Ders Saati</label><input class="input" type="number" name="weeklyHours" min="1" max="40" value="${les ? les.weeklyHours : 4}" /></div>
        <div class="field"><label>Yerleşim Biçimi</label><select class="select" name="placement">
          <option value="normal" ${!les || les.placement === 'normal' ? 'selected' : ''}>Dağınık (günlere yay)</option>
          <option value="blok" ${les && les.placement === 'blok' ? 'selected' : ''}>Blok (art arda)</option>
        </select></div>
        <div class="field"><label>Günlük En Fazla</label><input class="input" type="number" name="maxPerDay" min="1" max="12" value="${les ? les.maxPerDay : 2}" /></div>

        <div class="field span-2"><label>Yerleşebileceği Günler</label>
          <div class="choice-row">${days.map((d, i) => `<button type="button" class="choice ${blocked.has(i) ? '' : 'active'}" data-day-toggle="${i}"><span class="dot"></span>${esc(N.DAYS_SHORT[i] || d.slice(0, 3))}</button>`).join('')}</div>
        </div>
        <div class="field"><label>En Erken Saat</label><select class="select" name="hourFrom">${Array.from({ length: hours }).map((_, i) => `<option value="${i}" ${i === hourFrom ? 'selected' : ''}>${i + 1}. saat</option>`).join('')}</select></div>
        <div class="field"><label>En Geç Saat</label><select class="select" name="hourTo">${Array.from({ length: hours }).map((_, i) => `<option value="${i}" ${i === hourTo ? 'selected' : ''}>${i + 1}. saat</option>`).join('')}</select></div>
        <div class="field"><label>Ders Ağırlığı</label><select class="select" name="difficulty">
          <option value="kolay" ${difficulty === 'kolay' ? 'selected' : ''}>Kolay</option>
          <option value="normal" ${difficulty === 'normal' ? 'selected' : ''}>Normal</option>
          <option value="zor" ${difficulty === 'zor' ? 'selected' : ''}>Zor (sabah saatlerine öncelik)</option>
        </select></div>
        <div class="field span-2"><label>Ders Rengi</label><div class="swatches" data-swatches>${swatches}</div></div>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-save>${icon('check')} Kaydet</button>`,
      onMount(wrap, close) {
        wrap.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => {
          picked = b.dataset.color;
          wrap.querySelectorAll('[data-color]').forEach((x) => x.classList.toggle('active', x === b));
        }));
        wrap.querySelectorAll('[data-day-toggle]').forEach((b) => b.addEventListener('click', () => {
          const idx = parseInt(b.dataset.dayToggle, 10);
          if (blocked.has(idx)) blocked.delete(idx);
          else {
            if (blocked.size >= days.length - 1) return ui.toast('En az bir gün açık kalmalı', 'Tüm günleri kapatamazsınız.', 'warn');
            blocked.add(idx);
          }
          b.classList.toggle('active', !blocked.has(idx));
        }));
        wrap.querySelector('[data-save]').addEventListener('click', () => {
          const get = (n) => wrap.querySelector(`[name="${n}"]`).value.trim();
          const name = get('name');
          if (!name) return ui.toast('Ders adı gerekli', 'Lütfen dersin adını yazın.', 'error');
          const from = parseInt(get('hourFrom'), 10) || 0;
          const to = parseInt(get('hourTo'), 10) || 0;
          if (from > to) return ui.toast('Saat aralığı hatalı', 'En erken saat, en geç saatten büyük olamaz.', 'error');
          const payload = {
            name,
            short: get('short') || name.slice(0, 3).toUpperCase(),
            weeklyHours: N.util.clamp(parseInt(get('weeklyHours'), 10) || 1, 1, 40),
            placement: wrap.querySelector('[name="placement"]').value,
            maxPerDay: N.util.clamp(parseInt(get('maxPerDay'), 10) || 1, 1, 12),
            blockedDays: [...blocked].sort(),
            hourFrom: from,
            hourTo: to,
            difficulty: wrap.querySelector('[name="difficulty"]').value,
            color: picked
          };
          if (les) store.patch('lessons', les.id, payload, `Ders güncellendi: ${name}`);
          else store.add('lessons', Object.assign({ id: uid('les') }, payload), `Yeni ders eklendi: ${name}`);
          close();
          ui.toast(les ? 'Ders güncellendi' : 'Ders eklendi', name, 'success');
        });
      }
    });
  }

  N.views.lessons = {
    render() {
      const list = store.state.lessons;
      const rows = list.map((l) => {
        const asg = store.state.assignments.filter((a) => a.lessonId === l.id);
        const cls = new Set();
        asg.forEach((a) => a.classIds.forEach((c) => cls.add(c)));
        return `<tr data-filter="${esc((l.name + ' ' + l.short).toLowerCase())}">
          <td><div class="cell-main">
            <span class="avatar" style="background:${l.color};color:#05060c">${esc(l.short)}</span>
            <div><div class="cell-title">${esc(l.name)}</div><div class="cell-sub">${asg.length} atama · ${cls.size} sınıf</div></div>
          </div></td>
          <td><b class="mono">${l.weeklyHours}</b> <span class="faint">saat</span></td>
          <td>${l.maxPerDay} <span class="faint">/ gün</span></td>
          <td><span class="pill ${l.placement === 'blok' ? 'violet' : ''}"><span class="dot"></span>${l.placement === 'blok' ? 'Blok' : 'Dağınık'}</span></td>
          <td><div class="row-actions">
            <button class="btn-icon" data-edit="${l.id}" title="Düzenle">${icon('pencil')}</button>
            <button class="btn-icon danger" data-del="${l.id}" title="Sil">${icon('trash')}</button>
          </div></td>
        </tr>`;
      }).join('');

      return `<section class="view" data-view="lessons">
        ${head('Dersler', `<b>${list.length}</b> ders tanımlı · haftalık müfredat ve yerleşim kuralları`,
          `${searchBox('Ders ara...')}<button class="btn btn-primary" data-new>${icon('plus')} Yeni Ders</button>`, 'Tanımlar')}
        <div class="card">
          ${list.length ? `<div class="table-wrap"><table class="data-table">
            <thead><tr><th>Ders</th><th>Haftalık</th><th>Günlük Limit</th><th>Yerleşim</th><th style="text-align:right">İşlem</th></tr></thead>
            <tbody>${rows}</tbody>
          </table></div>` : ui.empty({ ic: 'book', title: 'Henüz ders tanımlanmadı', text: 'Müfredatınızdaki ilk dersi ekleyerek haftalık plana başlayın.', action: `<button class="btn btn-primary" data-new>${icon('plus')} İlk Dersi Ekle</button>` })}
        </div>
      </section>`;
    },
    bind(root) {
      bindSearch(root);
      root.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => lessonForm()));
      root.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => lessonForm(b.dataset.edit)));
      root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        const l = store.lesson(b.dataset.del);
        if (!l) return;
        const asg = store.state.assignments.filter((a) => a.lessonId === l.id);
        const plc = store.state.placements.filter((p) => asg.some((a) => a.id === p.assignmentId));
        const ok = await ui.confirm({
          title: 'Ders silinsin mi?',
          html: `<b>${esc(l.name)}</b> dersi silinecek. Bu derse bağlı <b>${asg.length} atama</b> ve <b>${plc.length} ders saati</b> yerleşimi de kaldırılacak.<br><br><span class="warn">Bu işlem geri alınamaz.</span>`
        });
        if (!ok) return;
        store.mutate((s) => {
          const ids = new Set(asg.map((a) => a.id));
          s.assignments = s.assignments.filter((a) => a.lessonId !== l.id);
          s.placements = s.placements.filter((p) => !ids.has(p.assignmentId));
          s.lessons = s.lessons.filter((x) => x.id !== l.id);
          store.log(`Ders silindi: ${l.name}`, 'trash');
        });
        ui.toast('Ders silindi', l.name, 'success');
      }));
    }
  };

  /* ---------------- Öğretmenler ---------------- */
  function teacherForm(id) {
    const t = id ? store.teacher(id) : null;
    const s = store.state;
    const days = s.settings.days.slice(0, s.settings.activeDays);
    const hours = s.settings.hoursPerDay;
    const blocked = new Set((t && t.unavailable) || []);
    const busy = new Set();
    if (t) {
      s.placements.forEach((p) => {
        const a = store.assignment(p.assignmentId);
        if (a && a.teacherId === t.id) busy.add(p.day + '-' + p.hour);
      });
    }

    const availGrid = `<div class="avail-grid" style="grid-template-columns:30px repeat(${days.length}, minmax(0, 1fr))">
      <div></div>${days.map((d, i) => `<div class="avail-head">${esc(N.DAYS_SHORT[i] || d.slice(0, 3))}</div>`).join('')}
      ${Array.from({ length: hours }).map((_, h) => `<div class="avail-hour">${h + 1}</div>` + days.map((_, d) => {
        const k = d + '-' + h;
        const isBusy = busy.has(k);
        const isBlocked = blocked.has(k);
        return `<button type="button" class="avail-cell ${isBlocked ? 'blocked' : ''} ${isBusy ? 'busy' : ''}" data-block="${k}" ${isBusy ? 'disabled' : ''} title="${esc(days[d])} ${h + 1}. saat${isBusy ? ' · ders var' : isBlocked ? ' · dolu' : ''}">${isBusy ? '<span class="avail-dot"></span>' : ''}</button>`;
      }).join('')).join('')}
    </div>`;

    ui.modal({
      title: t ? 'Öğretmeni Düzenle' : 'Yeni Öğretmen',
      sub: 'Kadro tanımı ve müsaitlik',
      width: '720px',
      body: `<div class="form-grid">
        <div class="field span-2"><label>Ad Soyad</label><input class="input" name="name" value="${esc(t ? t.name : '')}" placeholder="örn. Elif Sude Yılmaz" /></div>
        <div class="field"><label>Kısa Ad</label><input class="input" name="short" value="${esc(t ? t.short || '' : '')}" placeholder="örn. E.S.Y." /></div>
        <div class="field"><label>Branş</label><input class="input" name="branch" value="${esc(t ? t.branch : '')}" placeholder="Matematik" /></div>
        <div class="field"><label>Telefon</label><input class="input" name="phone" data-phone-input value="${esc(t ? t.phone : '')}" placeholder="0555 000 00 00" /></div>
        <div class="field"><label>Haftalık En Fazla Saat</label><input class="input" type="number" name="maxHours" min="1" max="60" value="${t ? t.maxHours : 24}" /></div>
        <div class="field"><label>Günlük En Fazla Saat</label><input class="input" type="number" name="dailyMax" min="1" max="14" value="${t && t.dailyMax ? t.dailyMax : s.settings.hoursPerDay}" /></div>
        <div class="field"><label>Nöbet Günü ve Yeri</label><input class="input" name="duty" value="${esc(t ? t.duty || '' : '')}" placeholder="örn. Pazartesi · Kantin" /></div>
        <div class="field span-2"><div class="form-note">Haftalık sınır aşıldığında atama ekranında uyarı görünür; günlük sınır otomatik dağıtımda kesin kural olarak uygulanır.</div></div>
        <div class="field span-2">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
            <label>Müsait Olmadığı Saatler <span class="faint" style="text-transform:none;letter-spacing:0">— hücreye tıklayarak dolu işaretleyin</span></label>
            <button type="button" class="btn btn-ghost btn-sm" data-clear-avail>${icon('refresh')} Temizle</button>
          </div>
          ${availGrid}
          <div class="form-note" style="margin-top:4px">İşaretli saatlere otomatik dağıtım ve manuel yerleştirme ders yazmaz. Dersi olan saatler kilitlidir.</div>
        </div>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-save>${icon('check')} Kaydet</button>`,
      onMount(wrap, close) {
        const clearAvail = wrap.querySelector('[data-clear-avail]');
        if (clearAvail) clearAvail.addEventListener('click', () => {
          blocked.clear();
          wrap.querySelectorAll('[data-block]').forEach((b) => b.classList.remove('blocked'));
        });
        wrap.querySelectorAll('[data-block]').forEach((b) => b.addEventListener('click', () => {
          if (b.classList.contains('busy')) return;
          const k = b.dataset.block;
          if (blocked.has(k)) { blocked.delete(k); b.classList.remove('blocked'); }
          else { blocked.add(k); b.classList.add('blocked'); }
        }));
        wrap.querySelector('[data-save]').addEventListener('click', () => {
          const get = (n) => wrap.querySelector(`[name="${n}"]`).value.trim();
          const name = get('name');
          if (!name) return ui.toast('Ad soyad gerekli', 'Öğretmenin adını yazın.', 'error');
          const payload = {
            name,
            short: get('short'),
            branch: get('branch') || 'Genel',
            phone: N.util.fmtPhone(get('phone')),
            maxHours: N.util.clamp(parseInt(get('maxHours'), 10) || 24, 1, 60),
            dailyMax: N.util.clamp(parseInt(get('dailyMax'), 10) || s.settings.hoursPerDay, 1, 14),
            duty: get('duty'),
            unavailable: [...blocked].sort()
          };
          if (t) store.patch('teachers', t.id, payload, `Öğretmen güncellendi: ${name}`);
          else store.add('teachers', Object.assign({ id: uid('tea') }, payload), `Yeni öğretmen eklendi: ${name}`);
          close();
          ui.toast(t ? 'Öğretmen güncellendi' : 'Öğretmen eklendi', `${name}${blocked.size ? ' · ' + blocked.size + ' dolu saat' : ''}`, 'success');
        });
      }
    });
  }

  N.views.teachers = {
    render() {
      const list = store.state.teachers;
      const rows = list.map((t) => {
        const load = store.state.assignments.filter((a) => a.teacherId === t.id).reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
        const pct = t.maxHours ? Math.min(100, Math.round((load / t.maxHours) * 100)) : 0;
        return `<tr data-filter="${esc((t.name + ' ' + t.branch).toLowerCase())}">
          <td><div class="cell-main">${ui.avatar(t.name, gradFor(t.name))}
            <div><div class="cell-title">${esc(t.name)}</div><div class="cell-sub">${esc(t.branch)}${t.phone ? ' · ' + esc(t.phone) : ''}${t.unavailable && t.unavailable.length ? ' · ' + t.unavailable.length + ' dolu saat' : ''}</div></div>
          </div></td>
          <td><div style="display:flex;align-items:center;gap:10px">
            <div class="meter"><i style="width:${pct}%;background:${pct > 92 ? 'linear-gradient(90deg,var(--amber),var(--rose))' : ''}"></i></div>
            <span class="mono" style="font-size:11px">${load} / ${t.maxHours}</span>
          </div></td>
          <td><span class="pill ${pct > 92 ? 'rose' : 'lime'}"><span class="dot"></span>${pct > 92 ? 'Yoğun' : 'Müsait'}</span></td>
          <td><div class="row-actions">
            <button class="btn-icon" data-wa-t="${t.id}" title="WhatsApp'tan program gönder">${icon('whatsapp')}</button>
            <button class="btn-icon" data-edit="${t.id}" title="Düzenle">${icon('pencil')}</button>
            <button class="btn-icon danger" data-del="${t.id}" title="Sil">${icon('trash')}</button>
          </div></td>
        </tr>`;
      }).join('');

      return `<section class="view" data-view="teachers">
        ${head('Öğretmenler', `<b>${list.length}</b> kişi kadroda · branşlar, iletişim ve haftalık yük`,
          `${searchBox('Öğretmen ara...')}<button class="btn btn-primary" data-new>${icon('plus')} Yeni Öğretmen</button>`, 'Tanımlar')}
        <div class="card">
          ${list.length ? `<div class="table-wrap"><table class="data-table">
            <thead><tr><th>Öğretmen</th><th>Haftalık Yük</th><th>Durum</th><th style="text-align:right">İşlem</th></tr></thead>
            <tbody>${rows}</tbody>
          </table></div>` : ui.empty({ ic: 'users', title: 'Kadro boş', text: 'İlk öğretmeni ekleyin; atamalarda kullanılabilsin.', action: `<button class="btn btn-primary" data-new>${icon('plus')} İlk Öğretmeni Ekle</button>` })}
        </div>
      </section>`;
    },
    bind(root) {
      bindSearch(root);
      root.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => teacherForm()));
      root.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => teacherForm(b.dataset.edit)));
      root.querySelectorAll('[data-wa-t]').forEach((b) => b.addEventListener('click', async () => {
        const t = store.teacher(b.dataset.waT);
        if (!t) return;
        if (!t.phone) return ui.toast('Telefon numarası yok', 'Öğretmeni düzenleyip telefon ekleyin', 'warn');
        if (!N.wa || !N.wa.sendTo) return;
        b.disabled = true;
        try {
          await N.wa.sendTo(t.phone, N.wa.paper('teacher', t), `ogretmen-${trNorm(t.name)}.pdf`, `${t.name} ders programı`);
        } finally {
          b.disabled = false;
        }
      }));
      root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        const t = store.teacher(b.dataset.del);
        if (!t) return;
        const asg = store.state.assignments.filter((a) => a.teacherId === t.id);
        const ok = await ui.confirm({
          title: 'Öğretmen silinsin mi?',
          html: `<b>${esc(t.name)}</b> kadrodan çıkarılacak. Bağlı <b>${asg.length} atamada</b> öğretmen alanı boşaltılacak; dersler ve yerleşimler korunur.`
        });
        if (!ok) return;
        store.mutate((s) => {
          s.assignments.forEach((a) => { if (a.teacherId === t.id) a.teacherId = ''; });
          s.teachers = s.teachers.filter((x) => x.id !== t.id);
          store.log(`Öğretmen silindi: ${t.name}`, 'trash');
        });
        ui.toast('Öğretmen silindi', t.name, 'success');
      }));
    }
  };

  /* ---------------- Sınıflar ---------------- */
  function classForm(id) {
    const c = id ? store.klass(id) : null;
    ui.modal({
      title: c ? 'Sınıfı Düzenle' : 'Yeni Sınıf',
      sub: 'Şube tanımı',
      body: `<div class="form-grid">
        <div class="field"><label>Sınıf Adı</label><input class="input" name="name" value="${esc(c ? c.name : '')}" placeholder="9-A" /></div>
        <div class="field"><label>Seviye</label><input class="input" name="level" value="${esc(c ? c.level : '')}" placeholder="9. Sınıf" /></div>
        <div class="field"><label>Günlük En Fazla Ders</label><input class="input" type="number" name="dailyMax" min="1" max="14" value="${c ? c.dailyMax : store.state.settings.classDailyMax}" /></div>
        <div class="field"><label>Derslik</label><select class="select" name="roomId"><option value="">— Atanmadı —</option>${(store.state.rooms || []).map((r) => `<option value="${r.id}" ${c && c.roomId === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></div>
        <div class="field"><label>&nbsp;</label><div class="form-note" style="padding-top:10px">Günlük limit, otomatik dağıtımda sınıfın bir günde alabileceği en fazla ders saatidir. Derslik, bu sınıfın varsayılan mekânıdır.</div></div>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-save>${icon('check')} Kaydet</button>`,
      onMount(wrap, close) {
        wrap.querySelector('[data-save]').addEventListener('click', () => {
          const get = (n) => wrap.querySelector(`[name="${n}"]`).value.trim();
          const name = get('name');
          if (!name) return ui.toast('Sınıf adı gerekli', '', 'error');
          const payload = { name, level: get('level') || 'Genel', dailyMax: N.util.clamp(parseInt(get('dailyMax'), 10) || 8, 1, 14), roomId: wrap.querySelector('[name="roomId"]').value };
          if (c) store.patch('classes', c.id, payload, `Sınıf güncellendi: ${name}`);
          else store.add('classes', Object.assign({ id: uid('cls') }, payload), `Yeni sınıf eklendi: ${name}`);
          close();
          ui.toast(c ? 'Sınıf güncellendi' : 'Sınıf eklendi', name, 'success');
        });
      }
    });
  }

  N.views.classes = {
    render() {
      const list = store.state.classes;
      const cap = store.state.settings.activeDays * store.state.settings.hoursPerDay;
      const rows = list.map((c) => {
        const asg = store.state.assignments.filter((a) => a.classIds.includes(c.id));
        const hours = asg.reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
        const pct = cap ? Math.min(100, Math.round((hours / cap) * 100)) : 0;
        return `<tr data-filter="${esc((c.name + ' ' + c.level).toLowerCase())}">
          <td><div class="cell-main"><span class="avatar soft">${esc(c.name.split('-')[0])}</span>
            <div><div class="cell-title">${esc(c.name)}</div><div class="cell-sub">${esc(c.level)} · ${(store.state.students || []).filter((x) => x.classId === c.id).length} öğrenci${c.roomId && store.room(c.roomId) ? ' · ' + esc(store.room(c.roomId).name) : ''}</div></div>
          </div></td>
          <td><div style="display:flex;align-items:center;gap:10px"><div class="meter"><i style="width:${pct}%"></i></div><span class="mono" style="font-size:11px">${hours} / ${cap}</span></div></td>
          <td><span class="pill"><span class="dot"></span>${c.dailyMax} saat / gün</span></td>
          <td><div class="row-actions">
            <button class="btn-icon" data-wa-c="${c.id}" title="Programı WhatsApp grubuna gönder">${icon('whatsapp')}</button>
            <button class="btn-icon" data-edit="${c.id}" title="Düzenle">${icon('pencil')}</button>
            <button class="btn-icon danger" data-del="${c.id}" title="Sil">${icon('trash')}</button>
          </div></td>
        </tr>`;
      }).join('');

      return `<section class="view" data-view="classes">
        ${head('Sınıflar', `<b>${list.length}</b> şube · günlük limitler ve ders yükü`,
          `${searchBox('Sınıf ara...')}<button class="btn btn-primary" data-new>${icon('plus')} Yeni Sınıf</button>`, 'Tanımlar')}
        <div class="card">
          ${list.length ? `<div class="table-wrap"><table class="data-table">
            <thead><tr><th>Sınıf</th><th>Haftalık Doluluk</th><th>Kural</th><th style="text-align:right">İşlem</th></tr></thead>
            <tbody>${rows}</tbody>
          </table></div>` : ui.empty({ ic: 'cap', title: 'Henüz sınıf yok', text: 'Şubelerinizi ekleyin; atamalar ve program bu şubelere göre kurulur.', action: `<button class="btn btn-primary" data-new>${icon('plus')} İlk Sınıfı Ekle</button>` })}
        </div>
      </section>`;
    },
    bind(root) {
      bindSearch(root);
      root.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => classForm()));
      root.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => classForm(b.dataset.edit)));
      root.querySelectorAll('[data-wa-c]').forEach((b) => b.addEventListener('click', async () => {
        const c = store.klass(b.dataset.waC);
        if (!c) return;
        if (!N.wa || !N.wa.groupSend) return;
        b.disabled = true;
        try {
          await N.wa.groupSend(c);
        } finally {
          b.disabled = false;
        }
      }));
      root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        const c = store.klass(b.dataset.del);
        if (!c) return;
        const asg = store.state.assignments.filter((a) => a.classIds.includes(c.id));
        const ok = await ui.confirm({
          title: 'Sınıf silinsin mi?',
          html: `<b>${esc(c.name)}</b> silinecek. Bu sınıfa ait <b>${asg.length} atama</b> ve bunların yerleşimleri de kaldırılacak. Sınıftaki öğrenciler "sınıfsız" duruma geçecek.`
        });
        if (!ok) return;
        store.mutate((s) => {
          (s.students || []).forEach((std) => { if (std.classId === c.id) std.classId = ''; });
          const ids = new Set();
          s.assignments = s.assignments.filter((a) => {
            if (!a.classIds.includes(c.id)) return true;
            a.classIds = a.classIds.filter((x) => x !== c.id);
            if (!a.classIds.length) { ids.add(a.id); return false; }
            return true;
          });
          s.placements = s.placements.filter((p) => !ids.has(p.assignmentId));
          s.classes = s.classes.filter((x) => x.id !== c.id);
          store.log(`Sınıf silindi: ${c.name}`, 'trash');
        });
        ui.toast('Sınıf silindi', c.name, 'success');
      }));
    }
  };

  /* ---------------- Öğrenciler ---------------- */
  const studentUI = { filter: 'all' };

  function studentForm(id) {
    const std = id ? store.byId('students', id) : null;
    const s = store.state;
    ui.modal({
      title: std ? 'Öğrenciyi Düzenle' : 'Yeni Öğrenci',
      sub: 'Öğrenci kaydı',
      body: `<div class="form-grid">
        <div class="field span-2"><label>Ad Soyad</label><input class="input" name="name" value="${esc(std ? std.name : '')}" placeholder="örn. Ada Yılmaz" /></div>
        <div class="field"><label>Sınıf</label><select class="select" name="classId">
          <option value="">— Sınıf seçin —</option>
          ${s.classes.map((c) => `<option value="${c.id}" ${std && std.classId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select></div>
        <div class="field"><label>Öğrenci No</label><input class="input" type="number" name="number" min="0" max="99999" value="${std ? std.number : 100 + (s.students || []).length}" /></div>
        <div class="field"><label>Birebir Kredi</label><input class="input" type="number" name="birebirCredit" min="0" max="9999" value="${std ? (std.birebirCredit || 0) : (s.settings.birebirCreditDefault || 0)}" title="30 dk birebir = 1 kredi, 60 dk = 2 kredi" /></div>
        <div class="field span-2"><label>Telefon (opsiyonel)</label><input class="input" name="phone" data-phone-input value="${esc(std ? std.phone : '')}" placeholder="0555 000 00 00" /></div>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-save>${icon('check')} Kaydet</button>`,
      onMount(wrap, close) {
        wrap.querySelector('[data-save]').addEventListener('click', () => {
          const get = (n) => wrap.querySelector(`[name="${n}"]`).value.trim();
          const name = get('name');
          if (!name) return ui.toast('Ad soyad gerekli', 'Öğrencinin adını yazın.', 'error');
          const payload = {
            name,
            classId: wrap.querySelector('[name="classId"]').value,
            number: parseInt(get('number'), 10) || 0,
            birebirCredit: parseInt(get('birebirCredit'), 10) || 0,
            phone: N.util.fmtPhone(get('phone'))
          };
          if (std) store.patch('students', std.id, payload, `Öğrenci güncellendi: ${name}`);
          else store.add('students', Object.assign({ id: uid('std') }, payload), `Yeni öğrenci eklendi: ${name}`);
          close();
          ui.toast(std ? 'Öğrenci güncellendi' : 'Öğrenci eklendi', name, 'success');
        });
      }
    });
  }

  /* ---- Öğrenci içe aktarma (Excel / CSV / Google Sheet) ortak yardımcıları ---- */
  const trNorm = (v) => String(v == null ? '' : v).trim().toLowerCase()
    .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/\s+/g, '');

  function sheetRowsToStudents(rows2d) {
    if (!rows2d || !rows2d.length) return [];
    const header = (rows2d[0] || []).map(trNorm);
    const known = ['adsoyad', 'adisoyadi', 'ad', 'isim', 'ogrenci', 'ogrenciadi', 'sinif', 'sinifi', 'sube', 'class', 'sinifadi', 'no', 'numara', 'ogrencino', 'num', 'telefon', 'cep', 'gsm', 'tel', 'telefonno', 'velitelefon', 'veli', 'veligsm'];
    const hasHeader = header.some((h) => known.includes(h));
    const col = (keys, extra) => header.findIndex((h) => keys.includes(h) || (extra && extra(h)));
    const map = hasHeader
      ? {
        name: col(['adsoyad', 'adisoyadi', 'ad', 'isim', 'ogrenci', 'ogrenciadi'], (h) => h.includes('ad') && h.includes('soyad')),
        cls: col(['sinif', 'sinifi', 'sube', 'class', 'sinifadi']),
        num: col(['no', 'numara', 'ogrencino', 'num']),
        phone: col(['telefon', 'cep', 'gsm', 'tel', 'telefonno']),
        veli: col(['velitelefon', 'veli', 'veligsm'])
      }
      : { name: 0, cls: 1, num: 2, phone: 3, veli: 4 };
    const cell = (row, i) => (i >= 0 && row[i] != null ? String(row[i]).trim() : '');
    return rows2d.slice(hasHeader ? 1 : 0)
      .map((row) => ({ name: cell(row, map.name), cls: cell(row, map.cls), num: cell(row, map.num), phone: cell(row, map.phone), veli: cell(row, map.veli) }))
      .filter((x) => x.name);
  }

  function importStudents(list, sourceLabel) {
    let added = 0, updated = 0, classesMade = 0;
    const s = store.state;
    for (const row of list) {
      let classId = '';
      if (row.cls) {
        let cls = s.classes.find((c) => trNorm(c.name) === trNorm(row.cls));
        if (!cls) {
          cls = { id: uid('cls'), name: row.cls, level: 'Genel', dailyMax: 8 };
          s.classes.push(cls);
          classesMade++;
        }
        classId = cls.id;
      }
      const number = row.num || String(100 + (s.students || []).length + 1);
      const exist = (s.students || []).find((x) => trNorm(x.name) === trNorm(row.name) && (!classId || x.classId === classId));
      if (exist) {
        store.patch('students', exist.id, { number, phone: row.phone || exist.phone, classId: classId || exist.classId, veli: row.veli || exist.veli });
        updated++;
      } else {
        store.add('students', { id: uid('stu'), name: row.name, classId, number, phone: row.phone, veli: row.veli || '' }, `${sourceLabel} ile öğrenci eklendi: ${row.name}`);
        added++;
      }
    }
    N.app.renderCurrent();
    ui.toast(`${sourceLabel} yükleme tamamlandı`, `${added} yeni · ${updated} güncellendi${classesMade ? ` · ${classesMade} sınıf oluşturuldu` : ''}`, 'success');
    return { added, updated, classesMade };
  }

  function sheetUrlToCsv(url) {
    const u = String(url || '').trim();
    if (!u) return '';
    if (/output=csv|format=csv|\.csv($|[?#])/i.test(u)) return u;
    if (/\/spreadsheets\/d\/e\//.test(u)) {
      const base = u.split(/[?#]/)[0].replace(/\/pubhtml?$/, '').replace(/\/pub$/, '');
      return `${base}/pub?output=csv`;
    }
    const idm = u.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!idm) return u;
    const gid = (u.match(/[#&?]gid=(\d+)/) || [])[1];
    return `https://docs.google.com/spreadsheets/d/${idm[1]}/export?format=csv${gid ? `&gid=${gid}` : ''}`;
  }

  N.views.students = {
    render() {
      const s = store.state;
      const list = (s.students || []).filter((x) => studentUI.filter === 'all' || x.classId === studentUI.filter);
      const rows = list.map((std) => {
        const cls = std.classId ? store.klass(std.classId) : null;
        return `<tr data-filter="${esc((std.name + ' ' + (cls ? cls.name : '') + ' ' + std.number).toLowerCase())}">
          <td><div class="cell-main">${ui.avatar(std.name, gradFor(std.name))}
            <div><div class="cell-title">${esc(std.name)}</div><div class="cell-sub">No: ${esc(std.number)}${std.phone ? ' · ' + esc(std.phone) : ''}${std.birebirCredit ? ` · <b style="color:var(--accent)">${esc(std.birebirCredit)} kredi</b>` : ''}</div></div>
          </div></td>
          <td>${cls ? `<span class="pill accent">${esc(cls.name)}</span>` : '<span class="pill rose"><span class="dot"></span>Sınıfsız</span>'}</td>
          <td><span class="mono">${esc(std.number)}</span></td>
          <td><div class="row-actions">
            <button class="btn-icon" data-wa-b="${std.id}" title="Birebir kartını WhatsApp'tan gönder">${icon('whatsapp')}</button>
            <button class="btn-icon" data-edit="${std.id}" title="Düzenle">${icon('pencil')}</button>
            <button class="btn-icon danger" data-del="${std.id}" title="Sil">${icon('trash')}</button>
          </div></td>
        </tr>`;
      }).join('');
      const classCounts = s.classes.map((c) => `<option value="${c.id}" ${studentUI.filter === c.id ? 'selected' : ''}>${esc(c.name)} (${(s.students || []).filter((x) => x.classId === c.id).length})</option>`).join('');

      return `<section class="view" data-view="students">
        ${head('Öğrenciler', `<b>${(s.students || []).length}</b> öğrenci kayıtlı · sınıf bazlı mevcut listesi`,
          `${searchBox('Öğrenci ara...')}
           <select class="select" data-class-filter style="width:auto;min-width:150px;height:36px">
             <option value="all">Tüm sınıflar</option>${classCounts}
           </select>
           <button class="btn btn-ghost" data-tpl title="Excel için örnek şablon indir">${icon('download')} Şablon İndir</button>
           <button class="btn btn-ghost" data-xls title="Şablona göre Excel dosyası yükle">${icon('upload')} Excel'den Yükle</button>
           <button class="btn btn-ghost" data-gsheet title="Google Sheet tablosundan öğrencileri çek">${icon('table')} Google Sheet</button>
           <input type="file" data-xls-input accept=".xlsx,.xls,.csv" hidden />
           <button class="btn btn-primary" data-new>${icon('plus')} Yeni Öğrenci</button>`, 'Tanımlar')}
        <div class="card">
          ${list.length ? `<div class="table-wrap"><table class="data-table">
            <thead><tr><th>Öğrenci</th><th>Sınıf</th><th>No</th><th style="text-align:right">İşlem</th></tr></thead>
            <tbody>${rows}</tbody>
          </table></div>` : ui.empty({ ic: 'user', title: 'Öğrenci listesi boş', text: 'Öğrencileri sınıflarıyla birlikte ekleyin; program hücrelerinde mevcut ve kapasite uyarıları görünsün.', action: `<button class="btn btn-primary" data-new>${icon('plus')} İlk Öğrenciyi Ekle</button>` })}
        </div>
      </section>`;
    },
    bind(root) {
      bindSearch(root);
      root.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => studentForm()));
      root.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => studentForm(b.dataset.edit)));
      root.querySelectorAll('[data-wa-b]').forEach((b) => b.addEventListener('click', async () => {
        const std = store.byId('students', b.dataset.waB);
        if (!std) return;
        const html = N.oto && N.oto.cardsForStudent ? N.oto.cardsForStudent(std.name) : null;
        if (!html) return ui.toast('Birebir kaydı yok', 'Birebir Listesi\'nden öğrenci + ders eşleştirin', 'warn');
        if (!std.phone) return ui.toast('Telefon numarası yok', 'Öğrenciyi düzenleyip telefon ekleyin', 'warn');
        if (!N.wa || !N.wa.sendTo) return;
        b.disabled = true;
        try {
          await N.wa.sendTo(std.phone, html, `birebir-${trNorm(std.name)}.pdf`, `${std.name} birebir kartı`);
        } finally {
          b.disabled = false;
        }
      }));

      /* ---- Excel şablon indir ---- */
      const tplBtn = root.querySelector('[data-tpl]');
      if (tplBtn) tplBtn.addEventListener('click', () => {
        const ws = XLSX.utils.aoa_to_sheet([
          ['Sınıf', 'Numara', 'Ad Soyad', 'Telefon', 'Veli Telefon'],
          ['9-A', '101', 'Ahmet Yılmaz', '0555 111 22 33', '0555 444 55 66'],
          ['9-A', '102', 'Ayşe Demir', '0555 222 33 44', ''],
          ['10-B', '201', 'Mehmet Kaya', '', '0555 555 66 77']
        ]);
        ws['!cols'] = [{ wch: 10 }, { wch: 9 }, { wch: 24 }, { wch: 18 }, { wch: 18 }];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Ogrenciler');
        XLSX.writeFile(wb, 'AKS-Ogrenci-Sablon.xlsx');
        ui.toast('Şablon indirildi', 'AKS-Ogrenci-Sablon.xlsx', 'success');
      });

      /* ---- Excel'den öğrenci yükle ---- */
      const xlsBtn = root.querySelector('[data-xls]');
      const xlsInput = root.querySelector('[data-xls-input]');
      if (xlsBtn && xlsInput) {
        xlsBtn.addEventListener('click', () => xlsInput.click());
        xlsInput.addEventListener('change', async () => {
          const file = xlsInput.files && xlsInput.files[0];
          if (!file) return;
          try {
            const buf = new Uint8Array(await file.arrayBuffer());
            let codepage;
            if (/\.csv$/i.test(file.name || '')) {
              try { new TextDecoder('utf-8', { fatal: true }).decode(buf); codepage = 65001; }
              catch { codepage = 1254; } // UTF-8 değilse Windows Türkçe kodlaması varsay
            }
            const wb = XLSX.read(buf, codepage ? { type: 'array', codepage } : { type: 'array' });
            const rows2d = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
            const list = sheetRowsToStudents(rows2d);
            xlsInput.value = '';
            if (!list.length) return ui.toast('Dosyada öğrenci satırı bulunamadı', '', 'error');
            importStudents(list, 'Excel');
          } catch (err) {
            console.error(err);
            xlsInput.value = '';
            ui.toast('Dosya okunamadı', 'Şablon formatına uygun .xlsx / .csv deneyin', 'error');
          }
        });
      }

      /* ---- Google Sheet'ten öğrenci çek ---- */
      const gsBtn = root.querySelector('[data-gsheet]');
      if (gsBtn) gsBtn.addEventListener('click', () => {
        ui.modal({
          title: "Google Sheet'ten Öğrenci Yükle",
          sub: 'Paylaşılan tablodan adları otomatik çek',
          body: `<div class="form-grid">
            <div class="field span-2"><label>Google Sheet Bağlantısı</label>
              <input class="input" name="link" placeholder="https://docs.google.com/spreadsheets/d/..." autocomplete="off" />
            </div>
          </div>
          <div class="form-note" style="margin-top:12px">Tablo paylaşıma açık olmalı: Google Sheet → <b>Paylaş</b> → <b>Bağlantıya sahip olan herkes</b> → Görüntüleyen. Sütunlar şablonla aynı olabilir: <b>Sınıf, Numara, Ad Soyad, Telefon, Veli Telefon</b>. Sadece ad listesi varsa ilk sütun öğrenci adı olarak alınır.</div>`,
          foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-pull>${icon('download')} Çek ve Yükle</button>`,
          onMount(wrap, close) {
            wrap.querySelector('[data-pull]').addEventListener('click', async () => {
              const link = wrap.querySelector('[name="link"]').value.trim();
              if (!link) return ui.toast('Bağlantı gerekli', '', 'error');
              const csvUrl = sheetUrlToCsv(link);
              const btn = wrap.querySelector('[data-pull]');
              btn.disabled = true;
              try {
                let text = null;
                if (window.noctis && window.noctis.fetchText) {
                  const res = await window.noctis.fetchText(csvUrl);
                  if (res && res.error) throw new Error(res.error);
                  text = res && res.text;
                } else {
                  const res = await fetch(csvUrl);
                  if (!res.ok) throw new Error('HTTP ' + res.status);
                  text = await res.text();
                }
                if (!text) throw new Error('İçerik boş döndü');
                const wb = XLSX.read(new TextEncoder().encode(text), { type: 'array', codepage: 65001 });
                const rows2d = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
                const list = sheetRowsToStudents(rows2d);
                if (!list.length) throw new Error('Sayfada öğrenci satırı bulunamadı');
                close();
                importStudents(list, 'Google Sheet');
              } catch (err) {
                btn.disabled = false;
                ui.toast('Google Sheet alınamadı', String(err && err.message ? err.message : err), 'error');
              }
            });
          }
        });
      });
      const filter = root.querySelector('[data-class-filter]');
      if (filter) filter.addEventListener('change', () => { studentUI.filter = filter.value; N.app.renderCurrent(); });
      root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        const std = store.byId('students', b.dataset.del);
        if (!std) return;
        const ok = await ui.confirm({ title: 'Öğrenci silinsin mi?', html: `<b>${esc(std.name)}</b> öğrenci listesinden kaldırılacak.` });
        if (!ok) return;
        store.remove('students', std.id, `Öğrenci silindi: ${std.name}`);
        ui.toast('Öğrenci silindi', std.name, 'success');
      }));
    }
  };

  /* ---------------- Birebir Listesi ---------------- */
  const DEFAULT_OTO_LINK = 'https://docs.google.com/spreadsheets/d/1snLvdwxoblDg31IuEU9OhLZ3nPz5vFKZTQgRpeP2WMs/edit?gid=0#gid=0';

  function parseSheetStamp(v) {
    if (v instanceof Date) return v;
    // Excel seri tarih numarası (SheetJS tarih benzeri metni böyle döndürebilir)
    if (typeof v === 'number' && isFinite(v)) {
      const ms = Math.round((v - 25569) * 86400000);
      const dt = new Date(ms);
      return new Date(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate(), dt.getUTCHours(), dt.getUTCMinutes(), dt.getUTCSeconds());
    }
    const m = String(v || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (!m) return null;
    return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0));
  }

  function minutesOf(v) {
    const m = String(v || '').match(/(\d+)\s*(dk|dakika|sa|saat)?/i);
    if (!m) return 0;
    const n = Number(m[1]);
    return /^sa/i.test(m[2] || '') ? n * 60 : n;
  }

  function parseOtoSheet(rows2d, fromTs, toTs) {
    const empty = { rows: [], byStudent: [], byLesson: [] };
    if (!rows2d || rows2d.length < 2) return empty;
    const header = rows2d[0].map((h) => String(h || '').replace(/^\uFEFF/, '').trim().toLowerCase());
    const col = (names) => header.findIndex((h) => names.includes(h));
    const iTs = col(['zaman damgası', 'zaman damgasi', 'tarih']);
    const iNo = col(['öğr.no', 'ogr.no', 'no', 'numara']);
    const iName = col(['ad soyad', 'adı soyadı', 'adi soyadi']);
    const iCls = col(['sınıf', 'sinif']);
    const iExam = col(['sınav türü', 'sinav turu']);
    const iFriend = col(['ark. adı', 'ark. adi']);
    const iFriendCls = col(['ark. sınıfı', 'ark. sinifi']);
    const iNote = col(['not[öneri]', 'not[oner]', 'not']);
    const known = ['zaman damgası', 'zaman damgasi', 'tarih', 'öğr.no', 'ogr.no', 'no', 'numara', 'ad soyad', 'adı soyadı', 'adi soyadi', 'sınıf', 'sinif', 'sınav türü', 'sinav turu', 'ark. adı', 'ark. adi', 'ark. sınıfı', 'ark. sinifi', 'not[öneri]', 'not[oner]', 'not'];
    const subjectCols = header.map((h, i) => ({ h, i })).filter(({ h, i }) => h && ![iTs, iNo, iName, iCls, iExam, iFriend, iFriendCls, iNote].includes(i) && !known.includes(h));
    const str = (row, i) => (i >= 0 && row[i] != null ? String(row[i]).trim() : '');

    const rows = [];
    for (let r = 1; r < rows2d.length; r++) {
      const row = rows2d[r] || [];
      const ts = parseSheetStamp(row[iTs]);
      if (!ts) continue;
      if (fromTs && ts.getTime() < fromTs) continue;
      if (toTs && ts.getTime() > toTs) continue;
      const name = str(row, iName);
      if (!name) continue;
      const subjects = {};
      for (const { h, i } of subjectCols) {
        const mins = minutesOf(row[i]);
        if (mins) subjects[h] = mins;
      }
      rows.push({
        ts: ts.getTime(),
        no: str(row, iNo),
        name,
        className: str(row, iCls),
        exam: str(row, iExam),
        friend: str(row, iFriend),
        friendClass: str(row, iFriendCls),
        subjects,
        note: str(row, iNote)
      });
    }

    /* Öğrenciye göre grupla */
    const smap = new Map();
    rows.forEach((x) => {
      const key = x.no ? 'no:' + x.no : 'nm:' + trNorm(x.name);
      let g = smap.get(key);
      if (!g) { g = { id: key, no: x.no, name: x.name, className: x.className, subjects: {}, notes: [], total: 0, count: 0, first: x.ts, last: x.ts }; smap.set(key, g); }
      g.count++;
      if (x.className) g.className = x.className;
      if (x.note) g.notes.push(x.note);
      if (x.ts < g.first) g.first = x.ts;
      if (x.ts > g.last) g.last = x.ts;
      Object.entries(x.subjects).forEach(([sub, mins]) => { g.subjects[sub] = (g.subjects[sub] || 0) + mins; g.total += mins; });
    });
    const byStudent = [...smap.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'tr'));

    /* Derse göre grupla */
    const lmap = new Map();
    rows.forEach((x) => {
      Object.entries(x.subjects).forEach(([sub, mins]) => {
        let lg = lmap.get(sub);
        if (!lg) { lg = { lesson: sub, total: 0, students: new Map() }; lmap.set(sub, lg); }
        lg.total += mins;
        const sk = x.no ? 'no:' + x.no : 'nm:' + trNorm(x.name);
        let st = lg.students.get(sk);
        if (!st) { st = { no: x.no, name: x.name, className: x.className, minutes: 0, notes: [] }; lg.students.set(sk, st); }
        st.minutes += mins;
        if (x.className) st.className = x.className;
        if (x.note && !st.notes.includes(x.note)) st.notes.push(x.note);
      });
    });
    const byLesson = [...lmap.values()].map((g) => ({ lesson: g.lesson, total: g.total, students: [...g.students.values()].sort((a, b) => b.minutes - a.minutes) }))
      .sort((a, b) => b.total - a.total);

    return { rows, byStudent, byLesson };
  }

  function otoSheetForm() {
    const cur = store.state.otoSheet || {};
    ui.modal({
      title: "Google Sheet'ten Birebir Çek",
      sub: 'Tarih aralığına göre grupla',
      width: '720px',
      body: `<div class="form-grid">
        <div class="field span-2"><label>Google Sheet Bağlantısı</label><input class="input" name="link" value="${esc(cur.link || DEFAULT_OTO_LINK)}" placeholder="https://docs.google.com/spreadsheets/d/..." /></div>
        <div class="field"><label>Başlangıç Tarihi</label><input class="input" type="date" name="from" value="${esc(cur.from || '')}" /></div>
        <div class="field"><label>Bitiş Tarihi</label><input class="input" type="date" name="to" value="${esc(cur.to || '')}" /></div>
        <div class="field span-2"><div class="form-note">Tablo paylaşıma açık olmalı (Bağlantıya sahip olan herkes görüntüleyebilir). Boş bırakılan tarih tüm kayıtları dahil eder. Satırlar öğrenciye göre gruplanır; her dersteki süre toplanır.</div></div>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-pull>${icon('download')} Çek ve Grupla</button>`,
      onMount(wrap, close) {
        wrap.querySelector('[data-pull]').addEventListener('click', async () => {
          const link = wrap.querySelector('[name="link"]').value.trim();
          const fromV = wrap.querySelector('[name="from"]').value;
          const toV = wrap.querySelector('[name="to"]').value;
          if (!link) return ui.toast('Bağlantı gerekli', '', 'error');
          const btn = wrap.querySelector('[data-pull]');
          btn.disabled = true;
          try {
            if (!(window.noctis && window.noctis.fetchText)) throw new Error('Bu özellik yalnızca masaüstü uygulamada çalışır');
            const res = await window.noctis.fetchText(sheetUrlToCsv(link));
            if (res && res.error) throw new Error(res.error);
            if (!res || !res.text) throw new Error('İçerik boş döndü');
            const wb = XLSX.read(new TextEncoder().encode(res.text), { type: 'array', codepage: 65001 });
            const rows2d = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
            const fromTs = fromV ? new Date(fromV + 'T00:00:00').getTime() : null;
            const toTs = toV ? new Date(toV + 'T23:59:59').getTime() : null;
            const parsed = parseOtoSheet(rows2d, fromTs, toTs);
            if (!parsed.rows.length) throw new Error('Seçilen aralıkta kayıt bulunamadı');
            store.mutate((st) => {
              st.otoSheet = { link, from: fromV, to: toV, rows: parsed.rows, groups: parsed.byStudent, lessonGroups: parsed.byLesson, updatedAt: Date.now() };
            }, { silent: true });
            close();
            N.app.renderCurrent();
            ui.toast('Birebir listesi çekildi', `${parsed.rows.length} kayıt · ${parsed.byLesson.length} ders · ${parsed.byStudent.length} öğrenci`, 'success');
          } catch (err) {
            btn.disabled = false;
            ui.toast('Google Sheet alınamadı', String(err && err.message ? err.message : err), 'error');
          }
        });
      }
    });
  }

  function oneToOneForm(id) {
    const s = store.state;
    const e = id ? (s.oneToOne || []).find((x) => x.id === id) : null;
    const linkedStd = e && e.studentId ? store.byId('students', e.studentId) : null;
    const linkedLes = e && e.lessonId ? store.lesson(e.lessonId) : null;
    const linkedCls = linkedStd && linkedStd.classId ? store.klass(linkedStd.classId) : null;
    ui.modal({
      title: e ? 'Birebir Kaydı Düzenle' : 'Yeni Birebir Kaydı',
      sub: 'Tüm bilgiler elle girilir · kayıtta yoksa otomatik oluşturulur',
      body: `<div class="form-grid">
        <div class="field"><label>Öğrenci Adı Soyadı</label><input class="input" name="studentName" list="otoStudents" value="${esc(linkedStd ? linkedStd.name : '')}" placeholder="örn. Ada Yılmaz" autocomplete="off" /></div>
        <div class="field"><label>Sınıfı</label><input class="input" name="className" list="otoClasses" value="${esc(linkedCls ? linkedCls.name : '')}" placeholder="örn. 9-A" autocomplete="off" /></div>
        <div class="field"><label>Ders</label><input class="input" name="lessonName" list="otoLessons" value="${esc(linkedLes ? linkedLes.name : '')}" placeholder="örn. Matematik" autocomplete="off" /></div>
        <div class="field"><label>Öğretmen</label><select class="select" name="teacherId"><option value="">— Seçilmedi —</option>${s.teachers.map((t) => `<option value="${t.id}" ${e && e.teacherId === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Haftalık Saat</label><input class="input" type="number" name="hours" min="1" max="20" value="${e ? (e.hours || 1) : 2}" /></div>
        <div class="field"><label>Not</label><input class="input" name="note" value="${esc(e ? e.note || '' : '')}" placeholder="İsteğe bağlı" /></div>
        <div class="field span-2"><div class="form-note">Öğrenci, sınıf veya ders kayıtlı değilse kaydederken oluşturulur. Listeden seçmek için yazmaya başlayın.</div></div>
        <datalist id="otoStudents">${s.students.map((x) => `<option value="${esc(x.name)}"></option>`).join('')}</datalist>
        <datalist id="otoClasses">${s.classes.map((c) => `<option value="${esc(c.name)}"></option>`).join('')}</datalist>
        <datalist id="otoLessons">${s.lessons.map((l) => `<option value="${esc(l.name)}"></option>`).join('')}</datalist>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-save>${icon('check')} Kaydet</button>`,
      onMount(wrap, close) {
        wrap.querySelector('[data-save]').addEventListener('click', () => {
          const get = (n) => wrap.querySelector(`[name="${n}"]`).value.trim();
          const name = get('studentName');
          const clsName = get('className');
          const lesName = get('lessonName');
          if (!name) return ui.toast('Öğrenci adı gerekli', '', 'error');
          if (!lesName) return ui.toast('Ders adı gerekli', '', 'error');
          const teacherId = get('teacherId');
          const hours = N.util.clamp(parseInt(get('hours'), 10) || 1, 1, 20);
          const note = get('note');
          store.mutate((st) => {
            let cls = null;
            if (clsName) {
              cls = st.classes.find((c) => trNorm(c.name) === trNorm(clsName));
              if (!cls) { cls = { id: uid('cls'), name: clsName, level: 'Genel', dailyMax: 8 }; st.classes.push(cls); }
            }
            let std = N.util.matchName(name, st.students);
            if (!std) {
              std = { id: uid('std'), name, classId: cls ? cls.id : '', number: 100 + st.students.length, phone: '' };
              st.students.push(std);
            } else if (cls) {
              std.classId = cls.id;
            }
            let les = st.lessons.find((l) => trNorm(l.name) === trNorm(lesName));
            if (!les) {
              les = { id: uid('les'), name: lesName, short: lesName.slice(0, 3).toLocaleUpperCase('tr-TR'), weeklyHours: 2, type: 'normal', color: '' };
              st.lessons.push(les);
            }
            const payload = { studentId: std.id, lessonId: les.id, teacherId, hours, note };
            if (e) {
              const target = st.oneToOne.find((x) => x.id === e.id);
              if (target) Object.assign(target, payload);
            } else {
              st.oneToOne.push(Object.assign({ id: uid('oto') }, payload));
            }
            store.log(e ? 'Birebir kaydı güncellendi: ' + name : 'Yeni birebir kaydı eklendi: ' + name, 'link');
          });
          close();
          ui.toast(e ? 'Birebir kaydı güncellendi' : 'Birebir kaydı eklendi', name, 'success');
        });
      }
    });
  }

  /* ---- Birebir kredi: öğrenciye tanımlı kredi, harcanan (30 dk = 1 kredi) ve kalan ---- */
  function birebirCreditOf(std) {
    const s = store.state;
    const total = Number(std.birebirCredit) || 0;
    const byLesson = new Map();
    ((s.otoSheet && s.otoSheet.lessonGroups) || []).forEach((g) => {
      const st = (g.students || []).find((x) => N.util.samePerson(x.name, std.name));
      if (st) byLesson.set(trNorm(g.lesson), Number(st.minutes) || 0);
    });
    (s.oneToOne || []).forEach((e) => {
      if (e.studentId !== std.id) return;
      const les = store.lesson(e.lessonId);
      if (!les) return;
      const k = trNorm(les.name);
      if (!byLesson.has(k)) byLesson.set(k, (Number(e.hours) || 1) * 60);
    });
    let used = 0;
    byLesson.forEach((m) => { used += Math.ceil(m / 30); });
    return { total, used, remaining: total - used, minutes: Array.from(byLesson.values()).reduce((a, b) => a + b, 0) };
  }

  /* Birebir ders kartı: öğrenci, ders, öğretmen, ders saati, süre, derslik */
  function buildOtoCards(rawName, rawLesson) {
    const s = store.state;
    const std = N.util.matchName(rawName, s.students);
    const les = s.lessons.find((l) => trNorm(l.name) === trNorm(rawLesson))
      || s.lessons.find((l) => trNorm(l.name).startsWith(trNorm(rawLesson)) || trNorm(rawLesson).startsWith(trNorm(l.name)));
    const asg = std && les ? s.assignments.find((a) => a.lessonId === les.id && a.classIds.includes(std.classId)) : null;
    const flow = N.schedule.day(s.settings).flow;
    const plc = asg ? s.placements.filter((p) => p.assignmentId === asg.id) : [];
    const teacher = asg && asg.teacherId ? store.teacher(asg.teacherId) : null;
    const room = asg && asg.roomId ? store.room(asg.roomId) : null;
    const cred = std ? birebirCreditOf(std) : null;
    const cards = (plc.length ? plc : [null]).map((p) => {
      const slot = p ? flow.find((f) => f.kind === 'lesson' && f.hour === p.hour) : null;
      return `<div class="oto-card">
        <div class="oto-card-head"><b>${esc(s.settings.school)}</b><span>Birebir Ders Kartı · ${esc(s.settings.year)}</span></div>
        <div class="oto-card-grid">
          <div><span>Öğrenci</span><b>${esc(std ? std.name : rawName)}</b></div>
          <div><span>Ders</span><b>${esc(les ? les.name : rawLesson)}</b></div>
          <div><span>Öğretmen</span><b>${esc(teacher ? teacher.name : '—')}</b></div>
          <div><span>Ders Saati</span><b>${p ? `${esc(s.settings.days[p.day] || '')} · ${p.hour + 1}. saat` : 'Henüz yerleşmedi'}</b></div>
          <div><span>Saat Aralığı</span><b>${slot ? `${N.schedule.fmt(slot.start)}–${N.schedule.fmt(slot.end)}` : '—'}</b></div>
          <div><span>Ders Süresi</span><b>${p && p.minutes ? `${p.minutes} dk` : slot ? `${slot.end - slot.start} dk` : '—'}</b></div>
          <div><span>Derslik</span><b>${esc(room ? room.name : '—')}</b></div>
          <div><span>Birebir Kredi</span><b>${cred ? `${cred.total} toplam · ${cred.used} kullanılan · ${cred.remaining} kalan` : '—'}</b></div>
        </div>
      </div>`;
    }).join('');
    return `<div class="paper oto-paper">${cards}</div>`;
  }
  /* Öğrencinin tüm birebir kartları tek PDF'de (otoSheet + Birebir Listesi) */
  function buildOtoCardsForStudent(rawName) {
    const s = store.state;
    const parts = [];
    const push = (lesson) => {
      const inner = buildOtoCards(rawName, lesson)
        .replace(/^<div class="paper oto-paper">/, '')
        .replace(/<\/div>$/, '');
      if (inner.trim()) parts.push(inner);
    };
    const groups = (s.otoSheet && s.otoSheet.lessonGroups) || [];
    const added = [];
    groups.forEach((g) => {
      if (g.students.some((st) => N.util.samePerson(st.name, rawName))) {
        added.push(trNorm(g.lesson));
        push(g.lesson);
      }
    });
    (s.oneToOne || []).forEach((e) => {
      const std = store.byId('students', e.studentId);
      const les = store.lesson(e.lessonId);
      if (!std || !les || !N.util.samePerson(std.name, rawName)) return;
      if (added.includes(trNorm(les.name))) return;
      added.push(trNorm(les.name));
      push(les.name);
    });
    if (!parts.length) return null;
    return `<div class="paper oto-paper">${parts.join('')}</div>`;
  }
  N.oto = { cards: buildOtoCards, cardsForStudent: buildOtoCardsForStudent, credit: birebirCreditOf, pairs: birebirPairs };

  /* ---- Birebir kartları: programdan otomatik bilgi çeker ---- */
  function birebirPairs() {
    const s = store.state;
    const out = [];
    const seen = new Set();
    const push = (name, lesson, extra) => {
      const k = trNorm(name) + '|' + trNorm(lesson);
      if (seen.has(k)) return;
      seen.add(k);
      out.push(Object.assign({ name, lesson }, extra || {}));
    };
    ((s.otoSheet && s.otoSheet.lessonGroups) || []).forEach((g) => {
      (g.students || []).forEach((st) => push(st.name, g.lesson, {
        minutes: Number(st.minutes) || 0, no: st.no, className: st.className, notes: st.notes || []
      }));
    });
    (s.oneToOne || []).forEach((e) => {
      const std = store.byId('students', e.studentId);
      const les = store.lesson(e.lessonId);
      if (!std || !les) return;
      push(std.name, les.name, {
        hours: e.hours || 1, note: e.note || '', teacherId: e.teacherId || '', oneToOneId: e.id
      });
    });
    return out;
  }

  function birebirCardsHtml() {
    const s = store.state;
    const pairs = birebirPairs();
    if (!pairs.length) return '';
    const flow = N.schedule.day(s.settings).flow;
    const weekMonday = N.util.weekStart(new Date());
    const days = s.settings.days || [];
    const cards = pairs.map((p) => {
      const std = N.util.matchName(p.name, s.students);
      const ln = trNorm(p.lesson);
      const les = s.lessons.find((l) => trNorm(l.name) === ln)
        || s.lessons.find((l) => trNorm(l.name).startsWith(ln) || ln.startsWith(trNorm(l.name)));
      const asg = std && les ? s.assignments.find((a) => a.lessonId === les.id && a.classIds.includes(std.classId)) : null;
      const teacher = (asg && asg.teacherId ? store.teacher(asg.teacherId) : null)
        || (p.teacherId ? store.teacher(p.teacherId) : null);
      const all = asg ? s.placements.filter((x) => x.assignmentId === asg.id) : [];
      const birebir = all.filter((x) => x.minutes);
      const plc = birebir.length ? birebir : all;
      const cred = std ? birebirCreditOf(std) : null;
      const color = les ? (les.color || 'var(--accent)') : 'var(--accent)';
      const cls = std && std.classId ? store.klass(std.classId) : null;
      const shown = plc.slice(0, 4);
      const when = plc.length ? shown.map((x) => {
        const slot = flow.find((f) => f.kind === 'lesson' && f.hour === x.hour);
        const d = N.util.addDays(weekMonday, x.day);
        const mins = x.minutes || (slot ? slot.end - slot.start : 0);
        return `<div class="bb-when">
          <b>${N.util.fmtDate(d)}</b>
          <span>${esc(days[x.day] || '')}</span>
          <span>${slot ? `${N.schedule.fmt(slot.start)}–${N.schedule.fmt(slot.end)}` : `${x.hour + 1}. saat`}</span>
          <em>${mins} dk</em>
        </div>`;
      }).join('') + (plc.length > shown.length ? `<div class="bb-when more">+${plc.length - shown.length} ders saati daha</div>` : '')
        : `<div class="bb-when none">Henüz programa yerleştirilmedi</div>`;
      return `<div class="bb-card" style="--lc:${color}" data-filter="${esc(((std ? std.name : p.name) + ' ' + (les ? les.name : p.lesson) + ' ' + (teacher ? teacher.name : '')).toLowerCase())}">
        <div class="bb-name">${esc(std ? std.name : p.name)}${cls ? `<span class="bb-cls">${esc(cls.name)}</span>` : ''}</div>
        <div class="bb-teacher">${teacher ? esc(teacher.name) : 'Öğretmen atanmadı'}</div>
        <div class="bb-lesson"><span class="pill accent">${esc(les ? les.name : p.lesson)}</span>${p.minutes ? `<span class="pill">${p.minutes} dk</span>` : (p.hours ? `<span class="pill">${p.hours} saat</span>` : '')}</div>
        <div class="bb-when-list">${when}</div>
        ${cred ? `<div class="bb-credit">
          <span>Toplam <b>${cred.total}</b></span>
          <span>Kullanılan <b>${cred.used}</b></span>
          <span class="bb-left">Kalan <b>${cred.remaining}</b></span>
        </div>` : ''}
        <div class="bb-actions">
          <button class="btn-icon" data-oto-pdf data-name="${esc(std ? std.name : p.name)}" data-lesson="${esc(les ? les.name : p.lesson)}" title="Birebir kartını PDF indir">${icon('download')}</button>
          <button class="btn-icon" data-oto-wa data-name="${esc(std ? std.name : p.name)}" data-lesson="${esc(les ? les.name : p.lesson)}" title="Birebir kartını WhatsApp'tan gönder">${icon('whatsapp')}</button>
        </div>
      </div>`;
    }).join('');
    return `<div class="card" style="margin-top:16px">
      <div class="panel-head">
        <div class="panel-title">${icon('sparkles')} Birebir Kartları</div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="pill accent">${pairs.length} kart</span>
          <span class="faint" style="font-size:10px">programdan otomatik</span>
        </div>
      </div>
      <div class="bb-grid">${cards}</div>
    </div>`;
  }

  N.views.oneToOne = {
    render() {
      const s = store.state;
      const list = s.oneToOne || [];
      const rows = list.map((e) => {
        const std = store.byId('students', e.studentId);
        const les = store.lesson(e.lessonId);
        const tea = e.teacherId ? store.teacher(e.teacherId) : null;
        return `<tr data-filter="${esc(((std ? std.name : '') + ' ' + (les ? les.name : '')).toLowerCase())}">
          <td><div class="cell-main">${ui.avatar(std ? std.name : '?', gradFor(std ? std.name : '?'))}
            <div><div class="cell-title">${esc(std ? std.name : 'Öğrenci silinmiş')}</div><div class="cell-sub">${tea ? esc(tea.name) : 'Öğretmen seçilmedi'}${e.note ? ' · ' + esc(e.note) : ''}</div></div>
          </div></td>
          <td><span class="pill accent">${esc(les ? les.name : 'Ders silinmiş')}</span></td>
          <td><span class="pill"><span class="dot"></span>${e.hours || 1} saat</span></td>
          <td><div class="row-actions">
            <button class="btn-icon" data-wa-e="${e.id}" title="Birebir kartını WhatsApp'tan gönder">${icon('whatsapp')}</button>
            <button class="btn-icon" data-edit="${e.id}" title="Düzenle">${icon('pencil')}</button>
            <button class="btn-icon danger" data-del="${e.id}" title="Sil">${icon('trash')}</button>
          </div></td>
        </tr>`;
      }).join('');
      const sheet = s.otoSheet;
      const lessonGroups = (sheet && (sheet.lessonGroups || [])) || [];
      const sheetCard = sheet ? `<div class="card" style="margin-top:16px">
        <div class="panel-head">
          <div class="panel-title">${icon('table')} Google Sheet · Birebir İstekleri</div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <span class="pill accent">${(sheet.rows || []).length} kayıt</span>
            <span class="pill">${lessonGroups.length} ders</span>
            <span class="pill">${(sheet.groups || []).length} öğrenci</span>
            <span class="faint" style="font-size:10px">${sheet.from || sheet.to ? `${esc(sheet.from || '…')} – ${esc(sheet.to || '…')}` : 'tüm tarihler'}</span>
            <button class="btn btn-ghost btn-sm" data-sheet-clear>${icon('trash')} Temizle</button>
          </div>
        </div>
        ${lessonGroups.length ? `<div class="oto-lessons">${lessonGroups.map((lg) => {
          const les = s.lessons.find((l) => trNorm(l.name) === trNorm(lg.lesson) || trNorm(l.name).startsWith(trNorm(lg.lesson)) || trNorm(lg.lesson).startsWith(trNorm(l.name)));
          return `<details class="acc oto-acc" open>
            <summary><span class="bulk-dot" style="background:${les ? (les.color || 'var(--accent)') : 'var(--accent)'}"></span> ${esc(lg.lesson.toUpperCase())}
              <span class="pill">${lg.students.length} öğrenci</span>
              <span class="pill accent">${lg.total} dk</span>
            </summary>
            <div class="acc-body">
              <div class="table-wrap"><table class="data-table oto-mini">
                <thead><tr><th>Öğrenci</th><th>Sınıf</th><th>Süre</th><th>Not</th><th></th></tr></thead>
                <tbody>${lg.students.map((st) => `<tr>
                  <td><div class="cell-main">${ui.avatar(st.name, gradFor(st.name))}<div><div class="cell-title">${esc(st.name)}</div>${st.no ? `<div class="cell-sub">No: ${esc(st.no)}</div>` : ''}</div></div></td>
                  <td>${esc(st.className || '—')}</td>
                  <td><b>${st.minutes} dk</b></td>
                  <td>${st.notes.length ? esc(st.notes.join(' · ')) : '<span class="faint">—</span>'}</td>
                  <td><div class="row-actions" style="justify-content:flex-end;display:flex;gap:4px">
                    <button class="btn-icon" data-oto-pdf data-name="${esc(st.name)}" data-lesson="${esc(lg.lesson)}" title="Birebir kartını PDF indir">${icon('download')}</button>
                    <button class="btn-icon" data-oto-wa data-name="${esc(st.name)}" data-lesson="${esc(lg.lesson)}" title="Birebir kartını WhatsApp'tan gönder">${icon('whatsapp')}</button>
                  </div></td>
                </tr>`).join('')}</tbody>
              </table></div>
            </div>
          </details>`;
        }).join('')}</div>` : `<div class="panel-sub">Ders bazlı grup yok. Listeyi yeniden çekin.</div>`}
      </div>` : '';

      return `<section class="view" data-view="oneToOne">
        ${head('Birebir Listesi', `<b>${list.length}</b> kayıt · öğrenci ↔ ders eşleşmeleri${sheet ? ` · <b>${(sheet.lessonGroups || []).length}</b> Sheet dersi` : ''}`,
          `${searchBox('Birebir ara...')}<button class="btn btn-ghost" data-sheet-pull>${icon('table')} Google Sheet'ten Çek</button><button class="btn btn-primary" data-new>${icon('plus')} Yeni Kayıt</button>`, 'Tanımlar')}
        <div class="card">
          ${list.length ? `<div class="table-wrap"><table class="data-table">
            <thead><tr><th>Öğrenci</th><th>Ders</th><th>Saat</th><th style="text-align:right">İşlem</th></tr></thead>
            <tbody>${rows}</tbody>
          </table></div>` : ui.empty({ ic: 'user', title: 'Birebir listesi boş', text: 'Birebir ders alan öğrencileri dersleriyle eşleştirin; bu kayıtlar program ekranındaki panelde de görünür.', action: `<button class="btn btn-primary" data-new>${icon('plus')} İlk Kaydı Ekle</button>` })}
        </div>
        ${birebirCardsHtml()}
        ${sheetCard}
      </section>`;
    },
    bind(root) {
      bindSearch(root);
      root.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => oneToOneForm()));
      root.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => oneToOneForm(b.dataset.edit)));
      const pull = root.querySelector('[data-sheet-pull]');
      if (pull) pull.addEventListener('click', otoSheetForm);
      const clear = root.querySelector('[data-sheet-clear]');
      if (clear) clear.addEventListener('click', async () => {
        const ok = await ui.confirm({ title: 'Sheet verisi temizlensin mi?', html: 'Çekilen birebir grupları listeden kaldırılacak.' });
        if (!ok) return;
        store.mutate((st) => { st.otoSheet = null; }, { silent: true });
        N.app.renderCurrent();
        ui.toast('Sheet verisi temizlendi', '', 'success');
      });
      // Birebir kartı PDF
      root.querySelectorAll('[data-oto-pdf]').forEach((b) => b.addEventListener('click', async () => {
        if (!(window.noctis && window.noctis.exportPdf)) return ui.toast('PDF yalnızca masaüstü uygulamada', '', 'warn');
        const html = buildOtoCards(b.dataset.name, b.dataset.lesson);
        const res = await window.noctis.exportPdf({ html, landscape: false, filename: `birebir-${trNorm(b.dataset.name).slice(0, 24)}-${trNorm(b.dataset.lesson)}.pdf` });
        if (res && res.ok) {
          try { await navigator.clipboard.writeText(res.file); } catch { /* yoksay */ }
          ui.toast('Birebir kartı PDF kaydedildi', res.file + ' · dosya yolu kopyalandı', 'success');
        } else ui.toast('PDF oluşturulamadı', (res && res.error) || '', 'error');
      }));
      root.querySelectorAll('[data-oto-wa]').forEach((b) => b.addEventListener('click', async () => {
        if (!N.wa || !N.wa.sendTo) return;
        const std = N.util.matchName(b.dataset.name, store.state.students);
        if (!std) return ui.toast('Öğrenci bulunamadı', b.dataset.name, 'warn');
        if (!std.phone) return ui.toast('Telefon numarası yok', 'Öğrenciyi düzenleyip telefon ekleyin', 'warn');
        b.disabled = true;
        try {
          await N.wa.sendTo(std.phone, buildOtoCards(b.dataset.name, b.dataset.lesson), `birebir-${trNorm(b.dataset.name).slice(0, 24)}-${trNorm(b.dataset.lesson)}.pdf`, `${b.dataset.name} · ${b.dataset.lesson} birebir kartı`);
        } finally {
          b.disabled = false;
        }
      }));
      root.querySelectorAll('[data-wa-e]').forEach((b) => b.addEventListener('click', async () => {
        const e = (store.state.oneToOne || []).find((x) => x.id === b.dataset.waE);
        if (!e) return;
        const std = store.byId('students', e.studentId);
        const les = store.lesson(e.lessonId);
        if (!std) return ui.toast('Öğrenci bulunamadı', '', 'warn');
        if (!std.phone) return ui.toast('Telefon numarası yok', 'Öğrenciyi düzenleyip telefon ekleyin', 'warn');
        if (!les) return ui.toast('Ders bulunamadı', '', 'warn');
        if (!N.wa || !N.wa.sendTo) return;
        b.disabled = true;
        try {
          await N.wa.sendTo(std.phone, buildOtoCards(std.name, les.name), `birebir-${trNorm(std.name)}.pdf`, `${std.name} · ${les.name} birebir kartı`);
        } finally {
          b.disabled = false;
        }
      }));
      root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        const e = (store.state.oneToOne || []).find((x) => x.id === b.dataset.del);
        if (!e) return;
        const ok = await ui.confirm({ title: 'Birebir kaydı silinsin mi?', html: 'Bu eşleşme listeden kaldırılacak.' });
        if (!ok) return;
        store.remove('oneToOne', e.id, 'Birebir kaydı silindi');
        ui.toast('Birebir kaydı silindi', '', 'success');
      }));
    }
  };

  /* ---------------- Derslikler ---------------- */
  function roomForm(id) {
    const r = id ? store.room(id) : null;
    const s = store.state;
    const types = ['Derslik', 'Laboratuvar', 'Atölye', 'Konferans', 'Diğer'];
    const roomId = r ? r.id : uid('rom');
    const sel = new Set((s.classes || []).filter((c) => r && c.roomId === r.id).map((c) => c.id));
    ui.modal({
      title: r ? 'Dersliği Düzenle' : 'Yeni Derslik',
      sub: 'Mekân tanımı ve sınıf ataması',
      body: `<div class="form-grid">
        <div class="field"><label>Derslik Adı</label><input class="input" name="name" value="${esc(r ? r.name : '')}" placeholder="A-101" /></div>
        <div class="field"><label>Tür</label><select class="select" name="type">${types.map((t) => `<option ${r && r.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field"><label>Kapasite</label><input class="input" type="number" name="capacity" min="1" max="500" value="${r ? r.capacity : 30}" /></div>
        <div class="field span-2">
          <label>Bu Dersliği Kullanan Sınıflar</label>
          <div class="choice-row" data-room-classes>${(s.classes || []).map((c) => `<button type="button" class="choice ${sel.has(c.id) ? 'active' : ''}" data-room-class="${c.id}"><span class="dot"></span>${esc(c.name)}</button>`).join('') || '<span class="faint">Sınıf yok.</span>'}</div>
          <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-ghost btn-sm" data-room-all>${icon('check')} Tümünü Seç</button>
            <button type="button" class="btn btn-ghost btn-sm" data-room-none>${icon('x')} Temizle</button>
            <span class="faint" style="font-size:10px;align-self:center">Tek tek tıklayabilir ya da topluca seçebilirsiniz.</span>
          </div>
        </div>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-save>${icon('check')} Kaydet</button>`,
      onMount(wrap, close) {
        wrap.querySelectorAll('[data-room-class]').forEach((b) => b.addEventListener('click', () => {
          const cid = b.dataset.roomClass;
          if (sel.has(cid)) { sel.delete(cid); b.classList.remove('active'); }
          else { sel.add(cid); b.classList.add('active'); }
        }));
        const all = wrap.querySelector('[data-room-all]');
        if (all) all.addEventListener('click', () => {
          (store.state.classes || []).forEach((c) => sel.add(c.id));
          wrap.querySelectorAll('[data-room-class]').forEach((b) => b.classList.add('active'));
        });
        const none = wrap.querySelector('[data-room-none]');
        if (none) none.addEventListener('click', () => {
          sel.clear();
          wrap.querySelectorAll('[data-room-class]').forEach((b) => b.classList.remove('active'));
        });
        wrap.querySelector('[data-save]').addEventListener('click', () => {
          const get = (n) => wrap.querySelector(`[name="${n}"]`).value.trim();
          const name = get('name');
          if (!name) return ui.toast('Derslik adı gerekli', '', 'error');
          const payload = { name, type: wrap.querySelector('[name="type"]').value, capacity: N.util.clamp(parseInt(get('capacity'), 10) || 30, 1, 500) };
          store.mutate((st) => {
            let room = r ? st.rooms.find((x) => x.id === r.id) : null;
            if (room) Object.assign(room, payload);
            else { room = Object.assign({ id: roomId }, payload); st.rooms.push(room); }
            (st.classes || []).forEach((c) => {
              if (sel.has(c.id)) c.roomId = room.id;
              else if (c.roomId === room.id) c.roomId = '';
            });
            store.log(`${r ? 'Derslik güncellendi' : 'Yeni derslik eklendi'}: ${name}`, 'door');
          });
          close();
          ui.toast(r ? 'Derslik güncellendi' : 'Derslik eklendi', `${name} · ${sel.size} sınıf`, 'success');
        });
      }
    });
  }

  N.views.rooms = {
    render() {
      const list = store.state.rooms;
      const rows = list.map((r) => {
        const used = store.state.assignments.filter((a) => a.roomId === r.id).length;
        return `<tr data-filter="${esc((r.name + ' ' + r.type).toLowerCase())}">
          <td><div class="cell-main"><span class="avatar soft">${icon('door')}</span>
            <div><div class="cell-title">${esc(r.name)}</div><div class="cell-sub">${esc(r.type)}</div></div>
          </div></td>
          <td><span class="pill"><span class="dot"></span>${r.capacity} kişi</span></td>
          <td>${used ? `<span class="pill violet">${used} atamada kullanılıyor</span>` : '<span class="faint">atanmamış</span>'}</td>
          <td><div class="row-actions">
            <button class="btn-icon" data-edit="${r.id}" title="Düzenle">${icon('pencil')}</button>
            <button class="btn-icon danger" data-del="${r.id}" title="Sil">${icon('trash')}</button>
          </div></td>
        </tr>`;
      }).join('');

      return `<section class="view" data-view="rooms">
        ${head('Derslikler', `<b>${list.length}</b> mekân · kapasiteler ve atama kullanımı`,
          `${searchBox('Derslik ara...')}<button class="btn btn-primary" data-new>${icon('plus')} Yeni Derslik</button>`, 'Tanımlar')}
        <div class="card">
          ${list.length ? `<div class="table-wrap"><table class="data-table">
            <thead><tr><th>Derslik</th><th>Kapasite</th><th>Kullanım</th><th style="text-align:right">İşlem</th></tr></thead>
            <tbody>${rows}</tbody>
          </table></div>` : ui.empty({ ic: 'door', title: 'Derslik tanımlı değil', text: 'Dersliklerinizi ekleyerek programda mekân çakışmalarını önleyin.', action: `<button class="btn btn-primary" data-new>${icon('plus')} İlk Dersliği Ekle</button>` })}
        </div>
      </section>`;
    },
    bind(root) {
      bindSearch(root);
      root.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => roomForm()));
      root.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => roomForm(b.dataset.edit)));
      root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        const r = store.room(b.dataset.del);
        if (!r) return;
        const used = store.state.assignments.filter((a) => a.roomId === r.id).length;
        const ok = await ui.confirm({
          title: 'Derslik silinsin mi?',
          html: `<b>${esc(r.name)}</b> silinecek.${used ? ` <b>${used} atamada</b> derslik alanı boşaltılacak.` : ''}`
        });
        if (!ok) return;
        store.mutate((s) => {
          s.assignments.forEach((a) => { if (a.roomId === r.id) a.roomId = ''; });
          s.rooms = s.rooms.filter((x) => x.id !== r.id);
          store.log(`Derslik silindi: ${r.name}`, 'trash');
        });
        ui.toast('Derslik silindi', r.name, 'success');
      }));
    }
  };
})();
