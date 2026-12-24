/* =========================================================
   NOCTIS · Görünümler II (Atamalar, Program, Raporlar, Ayarlar)
   ========================================================= */
(function () {
  const N = window.N;
  const { esc, uid } = N.util;
  const icon = N.icon;
  const ui = N.ui;
  const store = N.store;
  N.views = N.views || {};

  function head(title, sub, right = '', eyebrow = '') {
    return `<div class="page-head">
      <div>${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ''}<h2>${title}</h2><div class="sub">${sub}</div></div>
      <div class="toolbar">${right}</div>
    </div>`;
  }

  const lessonName = (id) => (store.lesson(id) || {}).name || 'Ders';
  const lessonShort = (id) => (store.lesson(id) || {}).short || '?';
  const lessonColor = (id) => (store.lesson(id) || {}).color || 'var(--accent)';
  const teacherName = (id) => N.util.tname(store.teacher(id));
  const classNames = (ids) => (ids || []).map((id) => (store.klass(id) || {}).name).filter(Boolean).join(', ');
  const roomName = (id) => (store.room(id) || {}).name || '';

  /* =====================================================
     ATAMALAR
     ===================================================== */
  const assignUI = { filter: 'all' };

  function assignmentForm() {
    const s = store.state;
    const selected = new Set();
    if (!s.classes.length || !s.lessons.length) {
      return ui.toast('Önce tanımlar gerekli', 'Atama yapmak için en az bir sınıf ve ders olmalı.', 'warn');
    }
    ui.modal({
      title: 'Yeni Atama',
      sub: 'Sınıf · Ders · Öğretmen',
      width: '700px',
      body: `<div class="form-grid">
        <div class="field span-2"><label> Sınıflar <span class="faint">(ortak ders için birden fazla seçin)</span></label>
          <div class="choice-row" data-classes>${s.classes.map((c) => `<button type="button" class="choice" data-class="${c.id}"><span class="dot"></span>${esc(c.name)}</button>`).join('')}</div>
        </div>
        <div class="field"><label>Ders</label><select class="select" name="lesson">${s.lessons.map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Haftalık Saat</label><input class="input" type="number" name="weeklyHours" min="1" max="40" value="${s.lessons[0] ? s.lessons[0].weeklyHours : 4}" /></div>
        <div class="field"><label>Öğretmen</label><select class="select" name="teacher"><option value="">— Atanmadı —</option>${s.teachers.map((t) => `<option value="${t.id}">${esc(t.name)} · ${esc(t.branch)}</option>`).join('')}</select></div>
        <div class="field"><label>Derslik</label><select class="select" name="room"><option value="">— Atanmadı —</option>${s.rooms.map((r) => `<option value="${r.id}">${esc(r.name)} · ${esc(r.type)}</option>`).join('')}</select></div>
        <div class="field span-2"><div class="form-note">Aynı ders ve sınıf için ikinci bir atama oluşturmadan önce mevcut atamayı düzenlemeniz önerilir. Ortak derslerde birden fazla sınıf seçebilirsiniz.</div></div>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-save>${icon('check')} Atamayı Kaydet</button>`,
      onMount(wrap, close) {
        wrap.querySelectorAll('[data-class]').forEach((b) => b.addEventListener('click', () => {
          const id = b.dataset.class;
          if (selected.has(id)) { selected.delete(id); b.classList.remove('active'); }
          else { selected.add(id); b.classList.add('active'); }
        }));
        const lessonSel = wrap.querySelector('[name="lesson"]');
        const hourInput = wrap.querySelector('[name="weeklyHours"]');
        lessonSel.addEventListener('change', () => {
          const l = store.lesson(lessonSel.value);
          if (l) hourInput.value = l.weeklyHours;
        });
        wrap.querySelector('[data-save]').addEventListener('click', () => {
          if (!selected.size) return ui.toast('Sınıf seçin', 'En az bir sınıf işaretleyin.', 'error');
          const lessonId = lessonSel.value;
          const teacherId = wrap.querySelector('[name="teacher"]').value;
          const roomId = wrap.querySelector('[name="room"]').value;
          const hours = N.util.clamp(parseInt(hourInput.value, 10) || 1, 1, 40);
          const classIds = [...selected];

          const dup = s.assignments.find((a) => a.lessonId === lessonId && a.classIds.some((c) => classIds.includes(c)));
          if (dup) return ui.toast('Bu atama zaten var', `${classNames(dup.classIds)} · ${lessonName(lessonId)} için zaten bir atama tanımlı.`, 'error');

          for (const cid of classIds) {
            const cls = store.klass(cid);
            const cap = s.settings.activeDays * ((cls && cls.dailyMax) || s.settings.hoursPerDay);
            const used = s.assignments.filter((a) => a.classIds.includes(cid)).reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
            if (used + hours > cap) return ui.toast('Kapasite aşılıyor', `${cls.name} sınıfının haftalık kapasitesi ${cap} saat; ${used + hours} saat atanamaz.`, 'error');
          }

          store.add('assignments', { id: uid('asg'), classIds, lessonId, teacherId, roomId, weeklyHours: hours },
            `Atama eklendi: ${classNames(classIds)} · ${lessonName(lessonId)}`);
          close();
          ui.toast('Atama oluşturuldu', `${classNames(classIds)} · ${lessonName(lessonId)}`, 'success');

          if (teacherId) {
            const t = store.teacher(teacherId);
            const load = store.state.assignments.filter((a) => a.teacherId === teacherId).reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
            if (t && load > t.maxHours) ui.toast('Öğretmen yükü yüksek', `${t.name}: ${load} saat / sınır ${t.maxHours} saat.`, 'warn', 5000);
          }
        });
      }
    });
  }

  function bulkClassAssignForm() {
    const s = store.state;
    if (!s.classes.length || !s.lessons.length) return ui.toast('Önce tanımlar gerekli', 'En az bir sınıf ve ders olmalı.', 'warn');
    let classId = assignUI.filter !== 'all' ? assignUI.filter : s.classes[0].id;
    const rowsHtml = (cid) => s.lessons.map((l) => {
      const exists = s.assignments.find((a) => a.lessonId === l.id && a.classIds.includes(cid));
      const guess = s.teachers.find((t) => (t.branch || '').toLocaleLowerCase('tr').includes(l.name.toLocaleLowerCase('tr'))) || s.teachers[0];
      return `<div class="bulk-row">
        <label class="bulk-check"><input type="checkbox" data-lesson="${l.id}" ${exists ? 'disabled' : ''} />
          <span class="bulk-dot" style="background:${lessonColor(l.id)}"></span>
          <b>${esc(l.name)}</b>
          ${exists ? `<span class="faint">zaten atanmış</span>` : ''}
        </label>
        <select class="select" data-teacher-for="${l.id}" ${exists ? 'disabled' : ''}>
          <option value="">Öğretmen seç</option>
          ${s.teachers.map((t) => `<option value="${t.id}" ${guess && guess.id === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
        </select>
        <input class="input" type="number" min="1" max="20" value="${l.weeklyHours}" data-hours-for="${l.id}" ${exists ? 'disabled' : ''} />
      </div>`;
    }).join('');
    ui.modal({
      title: 'Sınıfa Göre Ders Ata',
      sub: 'Sınıf · Dersler · Öğretmenler',
      width: '760px',
      body: `<div class="form-grid">
        <div class="field span-2"><label>Sınıf</label><select class="select" name="class">${s.classes.map((c) => `<option value="${c.id}" ${c.id === classId ? 'selected' : ''}>${esc(c.name)} · ${esc(c.level || '')}</option>`).join('')}</select></div>
        <div class="field span-2"><label>Dersler</label><div class="bulk-assign" data-bulk>${rowsHtml(classId)}</div></div>
        <div class="field span-2"><div class="form-note">İşaretlediğiniz her ders için seçilen sınıfa ayrı bir atama oluşturulur. Öğretmen ve haftalık saat satır bazında ayarlanır.</div></div>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-save>${icon('check')} Atamaları Kaydet</button>`,
      onMount(wrap, close) {
        const classSel = wrap.querySelector('[name="class"]');
        classSel.addEventListener('change', () => {
          classId = classSel.value;
          wrap.querySelector('[data-bulk]').innerHTML = rowsHtml(classId);
        });
        wrap.querySelector('[data-save]').addEventListener('click', () => {
          const cid = classSel.value;
          const cls = store.klass(cid);
          const picks = [...wrap.querySelectorAll('[data-lesson]')].filter((i) => i.checked && !i.disabled);
          if (!picks.length) return ui.toast('Ders seçin', 'En az bir ders işaretleyin.', 'error');
          const cap = s.settings.activeDays * ((cls && cls.dailyMax) || s.settings.hoursPerDay);
          const used = s.assignments.filter((a) => a.classIds.includes(cid)).reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
          let addHours = 0;
          const items = picks.map((i) => {
            const lid = i.dataset.lesson;
            const hrs = N.util.clamp(parseInt(wrap.querySelector(`[data-hours-for="${lid}"]`).value, 10) || 1, 1, 40);
            addHours += hrs;
            return { lid, hrs, tid: wrap.querySelector(`[data-teacher-for="${lid}"]`).value };
          });
          if (used + addHours > cap) return ui.toast('Kapasite aşılıyor', `${cls ? cls.name : ''} kapasitesi ${cap} saat; ${used + addHours} saat atanamaz.`, 'error');
          items.forEach(({ lid, hrs, tid }) => store.add('assignments',
            { id: uid('asg'), classIds: [cid], lessonId: lid, teacherId: tid, roomId: '', weeklyHours: hrs },
            `Atama eklendi: ${cls ? cls.name : ''} · ${lessonName(lid)}`));
          close();
          ui.toast('Atamalar oluşturuldu', `${items.length} ders · ${cls ? cls.name : ''}`, 'success');
        });
      }
    });
  }

  N.views.assignments = {
    render() {
      const s = store.state;
      const list = s.assignments.filter((a) => assignUI.filter === 'all' || a.classIds.includes(assignUI.filter));
      const total = list.reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
      const rows = list.map((a) => `<tr>
        <td><div style="display:flex;gap:4px;flex-wrap:wrap">${a.classIds.map((c) => `<span class="pill accent">${esc((store.klass(c) || {}).name || '?')}</span>`).join('')}</div></td>
        <td><div class="cell-main"><span class="avatar" style="background:${lessonColor(a.lessonId)};color:#05060c;width:28px;height:28px;border-radius:8px">${esc(lessonShort(a.lessonId))}</span><div class="cell-title">${esc(lessonName(a.lessonId))}</div></div></td>
        <td>${a.teacherId ? esc(teacherName(a.teacherId)) : '<span class="faint">atanmadı</span>'}</td>
        <td>${a.roomId ? `<span class="pill"><span class="dot"></span>${esc(roomName(a.roomId))}</span>` : '<span class="faint">—</span>'}</td>
        <td><b class="mono">${a.weeklyHours}</b> <span class="faint">saat</span></td>
        <td><div class="row-actions">
          <button class="btn-icon" data-edit="${a.id}" title="Düzenle">${icon('pencil')}</button>
          <button class="btn-icon danger" data-del="${a.id}" title="Sil">${icon('trash')}</button>
        </div></td>
      </tr>`).join('');

      const filterChips = `<div class="segmented">
        <button class="${assignUI.filter === 'all' ? 'active' : ''}" data-filter-class="all">Tümü</button>
        ${s.classes.map((c) => `<button class="${assignUI.filter === c.id ? 'active' : ''}" data-filter-class="${c.id}">${esc(c.name)}</button>`).join('')}
      </div>`;

      return `<section class="view" data-view="assignments">
        ${head('Ders Atamaları', `<b>${s.assignments.length}</b> atama · <b>${total}</b> saat görüntüleniyor`,
          `${filterChips}<button class="btn btn-ghost" data-bulk-new>${icon('cap')} Sınıfa Göre Ata</button><button class="btn btn-primary" data-new>${icon('plus')} Yeni Atama</button>`, 'Planlama')}
        <div class="card">
          ${list.length ? `<div class="table-wrap"><table class="data-table">
            <thead><tr><th>Sınıf</th><th>Ders</th><th>Öğretmen</th><th>Derslik</th><th>Haftalık</th><th style="text-align:right">İşlem</th></tr></thead>
            <tbody>${rows}</tbody>
          </table></div>` : ui.empty({ ic: 'link', title: 'Bu görünümde atama yok', text: 'Yeni bir atama oluşturun ya da filtreyi değiştirin.', action: `<button class="btn btn-primary" data-new>${icon('plus')} Yeni Atama</button>` })}
        </div>
      </section>`;
    },
    bind(root) {
      root.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', assignmentForm));
      root.querySelectorAll('[data-bulk-new]').forEach((b) => b.addEventListener('click', bulkClassAssignForm));
      root.querySelectorAll('[data-filter-class]').forEach((b) => b.addEventListener('click', () => {
        assignUI.filter = b.dataset.filterClass;
        N.app.renderCurrent();
      }));
      root.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => editAssignment(b.dataset.edit)));
      root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        const a = store.assignment(b.dataset.del);
        if (!a) return;
        const plc = store.state.placements.filter((p) => p.assignmentId === a.id).length;
        const ok = await ui.confirm({
          title: 'Atama silinsin mi?',
          html: `<b>${esc(classNames(a.classIds))} · ${esc(lessonName(a.lessonId))}</b> ataması ve bağlı <b>${plc} ders saati</b> yerleşimi silinecek.`
        });
        if (!ok) return;
        store.mutate((st) => {
          st.assignments = st.assignments.filter((x) => x.id !== a.id);
          st.placements = st.placements.filter((p) => p.assignmentId !== a.id);
          store.log(`Atama silindi: ${classNames(a.classIds)} · ${lessonName(a.lessonId)}`, 'trash');
        });
        ui.toast('Atama silindi', '', 'success');
      }));
    }
  };

  /* Manuel hücre girişi */
  function commitManualPlacement({ cls, day, hour, lessonText, teacherText, roomId, minutes }) {
    const lower = (v) => v.toLocaleLowerCase('tr');
    const lesson = store.state.lessons.find((l) => lower(l.name) === lower(lessonText));
    const teacher = teacherText ? store.state.teachers.find((t) => lower(t.name) === lower(teacherText)) : null;

    // Geçici atama ile çakışma ön kontrolü
    const temp = {
      id: '__manual_tmp',
      classIds: [cls.id],
      lessonId: lesson ? lesson.id : '__manual_lesson',
      teacherId: teacher ? teacher.id : '',
      roomId,
      weeklyHours: 1
    };
    const tempState = Object.assign({}, weekState(), { assignments: store.state.assignments.concat([temp]) });
    const reasons = N.plan.validate(tempState, temp.id, day, hour, [], minutes || null);
    if (reasons.length) return { ok: false, reason: reasons[0] };

    mutatePlacements((st) => {
      let les = st.lessons.find((l) => lower(l.name) === lower(lessonText));
      if (!les) {
        les = {
          id: uid('les'),
          name: lessonText,
          short: lessonText.slice(0, 3).toLocaleUpperCase('tr'),
          weeklyHours: 1,
          placement: 'normal',
          maxPerDay: 2,
          color: N.COLORS[st.lessons.length % N.COLORS.length]
        };
        st.lessons.push(les);
      }
      let tea = null;
      if (teacherText) {
        tea = st.teachers.find((t) => lower(t.name) === lower(teacherText));
        if (!tea) {
          tea = { id: uid('tea'), name: teacherText, branch: 'Genel', phone: '', maxHours: 24 };
          st.teachers.push(tea);
        }
      }

      let asg = st.assignments.find((a) => a.classIds.length === 1 && a.classIds[0] === cls.id && a.lessonId === les.id && (a.teacherId || '') === (tea ? tea.id : ''));
      const placed = asg ? st.placements.filter((p) => p.assignmentId === asg.id).length : 0;
      if (!asg) {
        asg = { id: uid('asg'), classIds: [cls.id], lessonId: les.id, teacherId: tea ? tea.id : '', roomId, weeklyHours: 1 };
        st.assignments.push(asg);
      } else {
        if (placed >= asg.weeklyHours) asg.weeklyHours = placed + 1;
        if (roomId && !asg.roomId) asg.roomId = roomId;
      }

      st.placements.push(Object.assign({ id: uid('plc'), assignmentId: asg.id, day, hour }, minutes && minutes > 0 ? { minutes } : {}));
      store.log(`Manuel ders eklendi: ${les.name} · ${cls.name}`, 'calendar');
    });

    return { ok: true };
  }

  function openManualLesson(day, hour, cls, teacher, minutes) {
    const s = store.state;
    const dayName = s.settings.days[day] || ('Gün ' + (day + 1));
    const initialClass = cls || (planUI.classPick ? store.klass(planUI.classPick) : null);
    /* Hücrede kalan yer: 30 dk varsa ikinci 30 dk için alan */
    const slot = N.schedule.day(s.settings).flow.find((f) => f.kind === 'lesson' && f.hour === hour);
    const slotLen = slot ? slot.end - slot.start : 60;
    /* Hücre kapasitesi en az 60 dk → 30 + 30 aynı hücrede */
    const cap = Math.max(slotLen, 60);
    const target0 = cls || initialClass || s.classes[0] || null;
    const usedInCell = target0 ? activePlacements().reduce((m, p) => {
      if (p.day !== day || p.hour !== hour) return m;
      const a = store.assignment(p.assignmentId);
      if (!a || !a.classIds.includes(target0.id)) return m;
      return m + (p.minutes && p.minutes > 0 ? Math.min(p.minutes, cap) : slotLen);
    }, 0) : 0;
    const freeInCell = Math.max(0, cap - usedInCell);
    /* Varsayılan süre: yer varsa 60, yarım yer varsa 30 */
    const dur0 = minutes && minutes <= freeInCell ? minutes : (freeInCell >= 60 ? 60 : (freeInCell >= 30 ? 30 : 0));

    ui.modal({
      title: 'Manuel Ders Ekle',
      sub: `${cls ? cls.name : teacher ? teacher.name : ''} · ${dayName} · ${hour + 1}. saat`,
      body: `<div class="form-grid">
        <div class="field span-2"><label>Süre</label>
          <div class="mt-templates">
            <button type="button" class="mt-chip ${dur0 === 30 ? 'active' : ''}" data-dur="30" ${freeInCell < 30 ? 'disabled' : ''}>30 dk</button>
            <button type="button" class="mt-chip ${dur0 !== 30 ? 'active' : ''}" data-dur="60" ${freeInCell < 60 ? 'disabled' : ''}>60 dk</button>
          </div>
          <div class="form-note ${freeInCell <= 0 ? 'danger' : freeInCell < 30 ? 'warn' : 'ok'}" data-dur-note>${freeInCell <= 0
            ? 'Bu hücre dolu — başka bir saat seçin.'
            : freeInCell < 30
              ? `Hücrede yalnızca ${freeInCell} dk yer var — 30 dk için yer yok.`
              : freeInCell < cap
                ? `Hücrede ${freeInCell} dk yer var: 30 dk seçerseniz ikinci 30 dk da eklenebilir.`
                : `Tam hücre (${cap} dk) · 30 dk seçerseniz aynı hücreye ikinci bir 30 dk daha eklenebilir.`}</div>
        </div>
        <div class="field span-2"><label>Hazır Şablonlar</label>
          <div class="mt-templates">
            ${['Birebir', 'Soru Çözümü', 'Etüt', 'Deneme', 'Görüşme'].map((t) => `<button type="button" class="mt-chip" data-tpl="${esc(t)}">${esc(t)}</button>`).join('')}
          </div>
        </div>
        <div class="field span-2"><label>Not <span class="faint">(hucreye manuel yazılan metin programa işlenir)</span></label>
          <input class="input" name="note" placeholder="örn. ETÜT / DENEME / görüşme" />
          <div class="form-note">Not yazarsanız hücrede yalnızca bu metin görünür; şablon seçerseniz ders olarak işlenir.</div>
        </div>
      </div>
      <div class="form-note" style="margin-top:14px">Süreyi seçin, bir <b>şablon</b> ya da <b>not</b> girin — program <b>${esc((cls || initialClass || {}).name || '')}</b> · ${esc(dayName)} · ${hour + 1}. saat hücresine işlenir. <b>30 dk</b> seçerseniz aynı hücreye ikinci bir 30 dk daha eklenebilir.</div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-save>${icon('check')} Dersi Yerleştir</button>`,
      onMount(wrap, close) {
        let selectedTpl = '';
        let dur = dur0;
        const targetCls = cls || initialClass || s.classes[0] || null;
        const durNote = wrap.querySelector('[data-dur-note]');

        /* Süre seçimi: 30 dk aynı hücreye ikinci 30 dk fırsatı verir */
        wrap.querySelectorAll('[data-dur]').forEach((b) => b.addEventListener('click', () => {
          if (b.disabled) return;
          wrap.querySelectorAll('[data-dur]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          dur = parseInt(b.dataset.dur, 10);
          if (durNote && freeInCell > 0) {
            durNote.className = 'form-note ' + (dur === 30 && freeInCell >= 30 ? 'ok' : '');
            durNote.textContent = dur === 30
              ? `30 dk seçildi${freeInCell >= 30 && freeInCell < cap ? ` — hücrede ${freeInCell} dk yer var, ikinci 30 dk eklenebilir` : ' — aynı hücreye ikinci bir 30 dk daha eklenebilir'}.`
              : `${dur} dk seçildi — hücre tamamen dolar.`;
          }
        }));

        /* Hazır şablonlar: tek seçimli */
        wrap.querySelectorAll('[data-tpl]').forEach((b) => b.addEventListener('click', () => {
          const on = b.classList.contains('active');
          wrap.querySelectorAll('[data-tpl]').forEach((x) => x.classList.remove('active'));
          if (on) { selectedTpl = ''; return; }
          b.classList.add('active');
          selectedTpl = b.dataset.tpl;
        }));

        wrap.querySelector('[data-save]').addEventListener('click', () => {
          if (freeInCell <= 0) return ui.toast('Bu hücre dolu', `${targetCls ? targetCls.name : ''} · ${dayName} · ${hour + 1}. saat`, 'error');
          if (dur > freeInCell) return ui.toast('Yer yok', `Bu hücrede yalnızca ${freeInCell} dk yer var.`, 'error');
          const noteText = wrap.querySelector('[name="note"]') ? wrap.querySelector('[name="note"]').value.trim() : '';
          if (!noteText && !selectedTpl) return ui.toast('Ders veya not gerekli', 'Hazır şablonlardan birine tıklayın ya da not yazın.', 'error');
          if (!targetCls) return ui.toast('Sınıf gerekli', 'Önce bir sınıf tanımlayın.', 'error');

          /* Not hücresi: elle yazılan metin programa işlenir */
          if (noteText) {
            mutatePlacements((st) => {
              let les = st.lessons.find((l) => l.name === 'NOT');
              if (!les) {
                les = { id: uid('les'), name: 'NOT', short: 'NOT', weeklyHours: 1, placement: 'normal', maxPerDay: 2, color: (N.COLORS || ['#94a3b8'])[0], blockedDays: [], hourFrom: 0, hourTo: 9, difficulty: 'normal' };
                st.lessons.push(les);
              }
              let asg = st.assignments.find((a) => a.classIds.length === 1 && a.classIds[0] === targetCls.id && a.lessonId === les.id && !a.teacherId);
              if (!asg) {
                asg = { id: uid('asg'), classIds: [targetCls.id], lessonId: les.id, teacherId: '', roomId: '', weeklyHours: 1 };
                st.assignments.push(asg);
              } else {
                const placedN = st.placements.filter((p) => p.assignmentId === asg.id).length;
                if (placedN >= asg.weeklyHours) asg.weeklyHours = placedN + 1;
              }
              st.placements.push(Object.assign({ id: uid('plc'), assignmentId: asg.id, day, hour, note: noteText }, { minutes: dur }));
              store.log('Not kartı eklendi: ' + noteText, 'calendar');
            });
            close();
            return ui.toast('Not kartı eklendi', `${noteText} · ${dayName} · ${hour + 1}. saat`, 'success');
          }

          /* Şablon: öğretmen/derslik sınıfın atamasından otomatik alınır */
          const les = s.lessons.find((l) => l.name.toLocaleLowerCase('tr') === selectedTpl.toLocaleLowerCase('tr'));
          const asg = les
            ? s.assignments.find((a) => a.classIds.length === 1 && a.classIds[0] === targetCls.id && a.lessonId === les.id)
            : null;
          const teacherText = teacher
            ? teacher.name
            : (asg && asg.teacherId ? ((store.teacher(asg.teacherId) || {}).name || '') : '');
          const roomId = (asg && asg.roomId) || targetCls.roomId || '';
          const res = commitManualPlacement({
            cls: targetCls,
            day,
            hour,
            lessonText: selectedTpl,
            teacherText,
            roomId,
            minutes: dur
          });
          if (!res.ok) return ui.toast('Yerleştirilemedi', res.reason, 'error');
          close();
          ui.toast('Ders yerleştirildi', `${selectedTpl} · ${targetCls.name} · ${dayName} · ${hour + 1}. saat · ${dur} dk`, 'success');
        });
      }
    });
  }

  function tryPlaceAssignment(a, day, hour, cell) {
    if (!a) return;
    const done = activePlacements().filter((p) => p.assignmentId === a.id).length;
    if (done >= (Number(a.weeklyHours) || 0)) return ui.toast('Bu dersin saati doldu', '', 'warn');
    const minutes = planUI.birebirMinutes || null;
    const reasons = N.plan.validate(weekState(), a.id, day, hour, [], minutes);
    if (reasons.length) {
      if (cell) {
        cell.classList.add('shake');
        setTimeout(() => cell.classList.remove('shake'), 450);
      }
      return ui.toast('Yerleştirilemedi', reasons[0], 'error');
    }
    mutatePlacements((s) => {
      s.placements.push(Object.assign({ id: uid('plc'), assignmentId: a.id, day, hour }, minutes ? { minutes } : {}));
      store.log(`${lessonName(a.lessonId)} yerleştirildi`, 'calendar');
    });
  }

  function editAssignment(id) {
    const a = store.assignment(id);
    if (!a) return;
    const s = store.state;
    const selected = new Set(a.classIds);
    ui.modal({
      title: 'Atamayı Düzenle',
      sub: `${classNames(a.classIds)} · ${lessonName(a.lessonId)}`,
      body: `<div class="form-grid">
        <div class="field span-2"><label>Sınıflar</label>
          <div class="choice-row" data-classes>${s.classes.map((c) => `<button type="button" class="choice ${selected.has(c.id) ? 'active' : ''}" data-class="${c.id}"><span class="dot"></span>${esc(c.name)}</button>`).join('')}</div>
        </div>
        <div class="field"><label>Ders</label><select class="select" name="lesson">${s.lessons.map((l) => `<option value="${l.id}" ${l.id === a.lessonId ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Haftalık Saat</label><input class="input" type="number" name="weeklyHours" min="1" max="40" value="${a.weeklyHours}" /></div>
        <div class="field"><label>Öğretmen</label><select class="select" name="teacher"><option value="">— Atanmadı —</option>${s.teachers.map((t) => `<option value="${t.id}" ${t.id === a.teacherId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Derslik</label><select class="select" name="room"><option value="">— Atanmadı —</option>${s.rooms.map((r) => `<option value="${r.id}" ${r.id === a.roomId ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></div>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-save>${icon('check')} Güncelle</button>`,
      onMount(wrap, close) {
        wrap.querySelectorAll('[data-class]').forEach((b) => b.addEventListener('click', () => {
          const cid = b.dataset.class;
          if (selected.has(cid)) { selected.delete(cid); b.classList.remove('active'); }
          else { selected.add(cid); b.classList.add('active'); }
        }));
        wrap.querySelector('[data-save]').addEventListener('click', () => {
          if (!selected.size) return ui.toast('Sınıf seçin', '', 'error');
          const payload = {
            classIds: [...selected],
            lessonId: wrap.querySelector('[name="lesson"]').value,
            teacherId: wrap.querySelector('[name="teacher"]').value,
            roomId: wrap.querySelector('[name="room"]').value,
            weeklyHours: N.util.clamp(parseInt(wrap.querySelector('[name="weeklyHours"]').value, 10) || 1, 1, 40)
          };
          store.patch('assignments', a.id, payload, `Atama güncellendi: ${classNames(payload.classIds)} · ${lessonName(payload.lessonId)}`);
          close();
          ui.toast('Atama güncellendi', '', 'success');
        });
      }
    });
  }

  /* =====================================================
     PROGRAM
     ===================================================== */
  const planUI = { mode: 'class', selected: { class: null, teacher: null, room: null }, teacherPick: null, classPick: '__all__', armed: null, availEdit: false, collapsed: { pool: false, missing: true }, sideHidden: false, viewWeek: null, birebirMinutes: null, sheet: false };

  /* --- Hafta düzenleme: bu hafta dışındaki bir haftada işlemler o haftanın dizisine yazılır --- */
  function isOtherWeek() { return !!planUI.viewWeek && planUI.viewWeek !== N.util.weekKey(new Date()); }
  function activePlacements() {
    if (!isOtherWeek()) return store.state.placements;
    const h = (store.state.weekHistory || []).find((x) => x.weekStart === planUI.viewWeek);
    return h ? h.placements : store.state.placements;
  }
  function mutatePlacements(fn) {
    if (!isOtherWeek()) return store.mutate(fn);
    store.mutate((st) => {
      const h = (st.weekHistory || []).find((x) => x.weekStart === planUI.viewWeek);
      if (!h) return fn(st);
      const live = st.placements;
      st.placements = h.placements;
      try { fn(st); } finally { h.placements = st.placements; st.placements = live; }
    });
  }
  function weekState() { return isOtherWeek() ? Object.assign({}, store.state, { placements: activePlacements() }) : store.state; }

  /* Hücredeki boş yer (dk): 30 + 30 dk aynı hücrede iki ders barınabilir */
  function cellFreeFor(day, hour, classId) {
    const s = store.state;
    const slot = N.schedule.day(s.settings).flow.find((f) => f.kind === 'lesson' && f.hour === hour);
    const slotLen = slot ? slot.end - slot.start : 60;
    const cap = Math.max(slotLen, 60);
    if (!classId) return cap;
    const used = activePlacements().reduce((m, p) => {
      if (p.day !== day || p.hour !== hour) return m;
      const a = store.assignment(p.assignmentId);
      if (!a || !a.classIds.includes(classId)) return m;
      return m + (p.minutes && p.minutes > 0 ? Math.min(p.minutes, cap) : slotLen);
    }, 0);
    return Math.max(0, cap - used);
  }
  function cellFreeMinutes(day, hour) {
    const s = store.state;
    const target = planUI.mode === 'class'
      ? selectedEntity()
      : (planUI.classPick ? store.klass(planUI.classPick) : null) || (s.classes[0] || null);
    return cellFreeFor(day, hour, target ? target.id : null);
  }

  /* PDF: öğretmen · ders · sınıf · saat tablosu (Ayarlar > Görünüm'den açılır) */
  function paperTeacherHours() {
    const s = store.state;
    if (!s.settings.teacherHoursTable) return '';
    const teachers = s.teachers || [];
    if (!teachers.length) return '';
    const rows = teachers.map((t) => {
      const asg = s.assignments.filter((a) => a.teacherId === t.id);
      const byLesson = new Map();
      asg.forEach((a) => {
        const nm = lessonName(a.lessonId);
        byLesson.set(nm, (byLesson.get(nm) || 0) + (Number(a.weeklyHours) || 0));
      });
      const total = [...byLesson.values()].reduce((m, x) => m + x, 0);
      const lessons = [...byLesson.entries()].map(([nm, h]) => `${nm} ${h}`).join(' · ') || 'ders yok';
      return `<tr><td><b>${esc(N.util.tname(t))}</b></td><td>${esc(lessons)}</td><td style="text-align:center"><b>${total}</b></td></tr>`;
    });
    const total = teachers.reduce((m, t) => m + s.assignments.filter((a) => a.teacherId === t.id).reduce((x, a) => x + (Number(a.weeklyHours) || 0), 0), 0);
    return `<div style="margin-top:24px">
      <div class="paper-title"><h2>Öğretmen Ders Tablosu</h2><span>${teachers.length} öğretmen · ${total} saat</span></div>
      <table>
        <thead><tr><th>Öğretmen</th><th>Dersler</th><th style="width:64px;text-align:center">Saat</th></tr></thead>
        <tbody>${rows.join('')}</tbody>
      </table>
    </div>`;
  }

  const normTr = (v) => String(v == null ? '' : v).trim().toLowerCase()
    .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/\s+/g, '');

  /* Birebir kaydını uygulama verisiyle eşleştir: öğrenci → sınıf, ders → atama */
  function matchOto(rawName, rawLesson, mins, session) {
    const s = store.state;
    const std = N.util.matchName(rawName, s.students);
    if (!std) return ui.toast('Öğrenci eşleşmedi', `${rawName} öğrenci listesinde yok.`, 'warn');
    if (!std.classId) return ui.toast('Öğrencinin sınıfı yok', std.name, 'warn');
    const les = s.lessons.find((l) => normTr(l.name) === normTr(rawLesson))
      || s.lessons.find((l) => normTr(l.name).startsWith(normTr(rawLesson)) || normTr(rawLesson).startsWith(normTr(l.name)));
    if (!les) return ui.toast('Ders eşleşmedi', rawLesson, 'warn');
    let asg = s.assignments.find((a) => a.lessonId === les.id && a.classIds.includes(std.classId));
    if (!asg) {
      const t = s.teachers.find((x) => normTr(x.branch || '').includes(normTr(les.name))) || s.teachers[0];
      store.add('assignments', { id: uid('asg'), classIds: [std.classId], lessonId: les.id, teacherId: t ? t.id : '', roomId: (store.klass(std.classId) || {}).roomId || '', weeklyHours: Math.max(1, Math.round((mins || 60) / 60)) },
        `Birebir eşleşmesinden atama: ${std.name} · ${les.name}`);
      asg = s.assignments[s.assignments.length - 1];
    }
    planUI.mode = 'class';
    planUI.selected.class = std.classId;
    const done = s.placements.filter((p) => p.assignmentId === asg.id).length;
    const rem = (Number(asg.weeklyHours) || 0) - done;
    planUI.teacherPick = asg.teacherId || planUI.teacherPick;
    if (rem <= 0) {
      planUI.armed = null;
      planUI.birebirMinutes = null;
      N.app.renderCurrent();
      ui.toast('Dersin saatleri tamam', `${std.name} · ${les.name} için haftalık saati Atamalar'dan artırın`, 'info');
      return null;
    }
    planUI.armed = asg.id;
    planUI.birebirMinutes = session && session > 0 && session < 60 ? session : null;
    N.app.renderCurrent();
    ui.toast('Ders seçildi', `${std.name} · ${les.name}${planUI.birebirMinutes ? ' · ' + planUI.birebirMinutes + ' dk' : ''} · boş hücreye tıklayın`, 'success');
    return asg.id;
  }

  function entityList(mode) {
    if (mode === 'class') return store.state.classes;
    if (mode === 'teacher') return store.state.teachers;
    return store.state.rooms;
  }
  function selectedEntity() {
    const list = entityList(planUI.mode);
    if (!list.length) return null;
    let id = planUI.selected[planUI.mode];
    if (!id || !list.some((x) => x.id === id)) { id = list[0].id; planUI.selected[planUI.mode] = id; }
    return list.find((x) => x.id === id) || null;
  }
  function placementsFor(mode, entityId, source) {
    return (source || store.state.placements).filter((p) => {
      const a = store.assignment(p.assignmentId);
      if (!a) return false;
      if (mode === 'class') return a.classIds.includes(entityId);
      if (mode === 'teacher') return a.teacherId === entityId;
      return a.roomId === entityId;
    });
  }

  /* ---------------- Program yönetimi (Progmatic · PROGRAMLAR) ---------------- */
  function programById(id) { return (store.state.programs || []).find((p) => p.id === id); }
  function progDate(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
  }
  function nextProgramName() {
    const n = (store.state.programs || []).length;
    return n ? `Program ${n + 1}` : 'İlk Program';
  }

  function openNewProgram(onDone) {
    const s = store.state;
    const hasPlacements = s.placements.length > 0;
    const orphan = hasPlacements && !s.activeProgramId; // hiçbir programa kayıtlı değil
    ui.modal({
      title: 'Yeni Program',
      sub: 'Ad, grup ve tarih aralığı tanımlayın',
      body: `<div class="form-grid">
          <label class="field span-2"><span>Program Adı</span><input class="input" data-f="name" placeholder="Örn. 2025-2026 1. Dönem" value="${esc(nextProgramName())}"></label>
          <label class="field"><span>Grup</span><input class="input" data-f="group" placeholder="İsteğe bağlı"></label>
          <label class="field"><span>Gün Sayısı</span><input class="input" data-f="days" type="number" min="1" max="7" value="${s.settings.activeDays}"></label>
          <label class="field"><span>Başlangıç Tarihi</span><input class="input" data-f="start" type="date"></label>
          <label class="field"><span>Bitiş Tarihi</span><input class="input" data-f="end" type="date"></label>
        </div>
        ${hasPlacements ? `<label class="plan-opt" style="margin-top:6px">
          <span><b>Mevcut yerleşimler bu programla başlasın</b><small>${orphan
            ? 'Bu yerleşimler hiçbir programa kayıtlı değil; işareti kaldırırsanız yeni program boş açılır ve yerleşimler silinir.'
            : 'Açık program kendi adına kaydedilir; yeni program mevcut planın kopyasıyla açılır.'}</small></span>
          <span class="switch"><input type="checkbox" data-f="keep" ${orphan ? 'checked' : ''}><span></span></span>
        </label>` : ''}`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button><button class="btn btn-primary" data-create>${icon('check')} Oluştur</button>`,
      onMount(wrap, close) {
        wrap.querySelector('[data-create]').addEventListener('click', async () => {
          const g = (k) => wrap.querySelector(`[data-f="${k}"]`);
          const name = (g('name').value || '').trim() || nextProgramName();
          const keep = g('keep') ? !!g('keep').checked : false;
          if (!keep && orphan) {
            const ok = await ui.confirm({
              title: 'Yerleşimler silinecek mi?',
              html: `Çalışma alanındaki <b>${s.placements.length} ders saati</b> hiçbir programa kayıtlı değil. Yeni program boş başlatılırsa bu yerleşimler silinir.`,
              confirmText: 'Boş başlat'
            });
            if (!ok) return;
          }
          store.syncActiveProgram();
          const id = uid('prg');
          const days = N.util.clamp(parseInt(g('days').value, 10) || s.settings.activeDays, 1, 7);
          store.mutate((st) => {
            st.programs.push({
              id, name,
              group: (g('group').value || '').trim(),
              days,
              startDate: g('start').value || '',
              endDate: g('end').value || '',
              placements: keep ? JSON.parse(JSON.stringify(st.placements)) : [],
              updatedAt: Date.now()
            });
            st.activeProgramId = id;
            if (!keep) st.placements = [];
            store.log(`"${name}" programı oluşturuldu`, 'layers');
          });
          close();
          ui.toast('Program oluşturuldu', name, 'success');
          if (onDone) onDone();
        });
      }
    });
  }

  function openPrograms() {
    // Varsa açık pencereleri kapat (üst üste açılmasın)
    document.querySelectorAll('#modal-root .modal-backdrop').forEach((m) => m.remove());
    const s = store.state;
    const renderList = () => {
      const list = store.state.programs || [];
      if (!list.length) {
        return ui.empty({
          ic: 'layers', title: 'Kayıtlı program yok',
          text: 'Yeni Program ile planınızı isimlendirip saklayın; başka bir alternatif de aynı listede tutulur.',
          action: `<button class="btn btn-primary" data-prog-new>${icon('plus')} Yeni Program</button>`
        });
      }
      const activeId = store.state.activeProgramId;
      return `<div class="prog-list">${list.map((p) => `
        <div class="prog-row ${p.id === activeId ? 'active' : ''}">
          <div class="prog-info">
            <b>${esc(p.name)}</b>
            <small>${p.group ? esc(p.group) + ' · ' : ''}${(p.placements || []).length} ders saati${p.startDate ? ` · ${esc(p.startDate)}${p.endDate ? ' – ' + esc(p.endDate) : ''}` : ''} · ${progDate(p.updatedAt)}</small>
          </div>
          ${p.id === activeId ? `<span class="chip live">${icon('check')} Açık</span>` : ''}
          <div class="prog-actions">
            ${p.id !== activeId ? `<button class="btn btn-ghost btn-sm" data-prog-open="${p.id}">${icon('eye')} Aç</button>` : ''}
            <button class="btn btn-ghost btn-sm" data-prog-copy="${p.id}">${icon('save')} Kopyala</button>
            <button class="btn btn-ghost btn-sm danger" data-prog-del="${p.id}">${icon('trash')} Sil</button>
          </div>
        </div>`).join('')}</div>`;
    };

    ui.modal({
      title: 'Programlar',
      sub: store.state.activeProgramId
        ? `Açık program: ${(programById(store.state.activeProgramId) || {}).name || ''} · ${s.programs.length} kayıt`
        : `Çalışma alanı (adsız) · ${s.programs.length} kayıt`,
      body: `<div id="progList">${renderList()}</div>
        <div class="form-note" style="margin-top:12px">Açık program değiştiğinde mevcut yerleşimler önce kendi programına kaydedilir; hiçbir plan kaybolmaz.</div>`,
      foot: `<button class="btn btn-ghost" data-close>Kapat</button><button class="btn btn-primary" data-prog-new>${icon('plus')} Yeni Program</button>`,
      onMount(wrap, close) {
        const refresh = () => {
          const box = document.getElementById('progList');
          if (box) box.innerHTML = renderList();
        };
        wrap.addEventListener('click', async (e) => {
          const openBtn = e.target.closest('[data-prog-open]');
          const copyBtn = e.target.closest('[data-prog-copy]');
          const delBtn = e.target.closest('[data-prog-del]');
          const newBtn = e.target.closest('[data-prog-new]');
          if (newBtn) { close(); openNewProgram(() => openPrograms()); return; }

          if (openBtn) {
            const p = programById(openBtn.dataset.progOpen);
            if (!p) return;
            store.syncActiveProgram(); // açık programı önce kendi adına yaz
            store.mutate((st) => {
              st.placements = JSON.parse(JSON.stringify(p.placements || []));
              st.activeProgramId = p.id;
              store.log(`"${p.name}" programı açıldı`, 'layers');
            });
            close();
            ui.toast('Program açıldı', p.name, 'success');
            return;
          }

          if (copyBtn) {
            const p = programById(copyBtn.dataset.progCopy);
            if (!p) return;
            store.syncActiveProgram();
            store.mutate((st) => {
              const src = programById(p.id) || p;
              st.programs.push(Object.assign({}, JSON.parse(JSON.stringify(src)), {
                id: uid('prg'),
                name: src.name + ' (Kopya)',
                updatedAt: Date.now()
              }));
              store.log(`"${src.name}" programı kopyalandı`, 'save');
            });
            refresh();
            ui.toast('Program kopyalandı', '', 'success');
            return;
          }

          if (delBtn) {
            const p = programById(delBtn.dataset.progDel);
            if (!p) return;
            const wasActive = store.state.activeProgramId === p.id;
            const ok = await ui.confirm({
              title: 'Program silinsin mi?',
              html: `<b>${esc(p.name)}</b> (${(p.placements || []).length} ders saati) kalıcı olarak silinecek.${wasActive ? '<br><br>Açık program siliniyor; çalışma alanındaki yerleşimler korunur ama programa kayıtlı olmaz.' : ''}`,
              confirmText: 'Sil'
            });
            if (!ok) return;
            store.mutate((st) => {
              st.programs = st.programs.filter((x) => x.id !== p.id);
              if (st.activeProgramId === p.id) st.activeProgramId = null;
              store.log(`"${p.name}" programı silindi`, 'trash');
            });
            refresh();
            ui.toast('Program silindi', '', 'success');
          }
        });
      }
    });
  }

  N.programs = { open: openPrograms, openNew: openNewProgram };
  N.print = { open: openPrintDialog, fit: (area) => fitSheetPrint(area) };

  /* ---------- Ortak gönderim akışı ----------
     WhatsApp Lite (QR oturumu) üzerinden gönderir; oturum yoksa QR gösterip sıraya alır. */
  async function dispatchSend(phone, file, caption) {
    if (!phone) {
      ui.toast('Telefon numarası girin', 'PDF hazır: ' + file, 'warn', 6000);
      return null;
    }
    const liteReady = !!(window.noctis && window.noctis.waLiteSendPdf && window.noctis.waLiteStatus);
    if (!liteReady) {
      ui.toast('PDF hazır', 'Dosyayı WhatsApp\'tan gönderin: ' + file, 'warn', 7000);
      return null;
    }
    ui.toast('Gönderiliyor…', phone, 'info', 3000);
    const res = await window.noctis.waLiteSendPdf({ to: phone, file, caption });
    if (res && res.ok) {
      store.log('WhatsApp gönderildi: ' + phone, 'upload');
      ui.toast('WhatsApp ile gönderildi', phone + ' · QR oturumu', 'success');
      return res;
    }
    if (res && res.pending) {
      if (res.qr && typeof N._waLiteUI === 'function') N._waLiteUI({ open: false, qr: res.qr, pending: true });
      store.log('WhatsApp gönderimi bekliyor (QR): ' + phone, 'clock');
      ui.toast('Gönderim sıraya alındı', 'QR okuttuğunuzda PDF otomatik gidecek · ' + phone, 'warn', 8000);
      return res;
    }
    store.log('WhatsApp gönderim hatası: ' + ((res && res.error) || ''), 'alert');
    ui.toast('Gönderilemedi', ((res && res.error) || '') + ' · PDF: ' + file, 'error', 8000);
    return res;
  }

  /* PDF üret ve gönder */
  async function sendPdfTo(phone, html, filename, caption) {
    if (!(window.noctis && window.noctis.exportPdf)) {
      ui.toast('PDF yalnızca masaüstü uygulamada', '', 'warn');
      return null;
    }
    const gen = await window.noctis.exportPdf({ html, landscape: false, filename });
    if (!gen || !gen.ok) {
      pdfDone(gen);
      return null;
    }
    try { await navigator.clipboard.writeText(gen.file); } catch { /* yoksay */ }
    return dispatchSend(phone, gen.file, caption);
  }

  /* Sınıf programını, eşleştirilmiş WhatsApp grubuna gönder */
  async function sendClassToGroup(cls) {
    if (!cls) return null;
    const map = store.state.settings.waClassGroups || {};
    const jid = map[cls.id];
    if (!jid) {
      ui.toast('Grup seçilmedi', `${cls.name} için önce WhatsApp Gönderim panelinden grup eşleştirin`, 'warn', 6000);
      return null;
    }
    if (!(window.noctis && window.noctis.exportPdf && window.noctis.waLiteSendGroup)) {
      ui.toast('Yalnızca masaüstü uygulamada', '', 'warn');
      return null;
    }
    const gen = await window.noctis.exportPdf({ html: paperSchedule('class', cls), landscape: false, filename: `sinif-${normTr(cls.name)}.pdf` });
    if (!gen || !gen.ok) { pdfDone(gen); return null; }
    try { await navigator.clipboard.writeText(gen.file); } catch { /* yoksay */ }
    ui.toast('Gruba gönderiliyor…', cls.name, 'info', 3000);
    const res = await window.noctis.waLiteSendGroup({ to: jid, file: gen.file, caption: `${cls.name} ders programı` });
    if (res && res.ok) {
      store.log('WhatsApp gruba gönderildi: ' + cls.name, 'upload');
      ui.toast('Gruba gönderildi', cls.name, 'success');
    } else {
      store.log('WhatsApp grup gönderim hatası: ' + cls.name + ' · ' + ((res && res.error) || ''), 'alert');
      ui.toast('Gruba gönderilemedi', (res && res.error) || '', 'error', 8000);
    }
    return res;
  }

  /* Program ekranındaki seçili varlığı gönder: öğretmen → numara, sınıf → grup */
  async function sendPlanEntity() {
    const mode = planUI.mode;
    const ent = selectedEntity();
    if (!ent) return ui.toast('Kayıt seçilmedi', '', 'warn');
    if (mode === 'teacher') {
      if (!ent.phone) return ui.toast('Telefon numarası yok', 'Öğretmeni düzenleyip telefon ekleyin', 'warn');
      return sendPdfTo(ent.phone, paperSchedule('teacher', ent), `ogretmen-${normTr(ent.name)}.pdf`, `${ent.name} ders programı`);
    }
    if (mode === 'class') return sendClassToGroup(ent);
    return ui.toast('Derslik gönderimi yok', 'Sınıf veya öğretmen modunda kullanın', 'warn');
  }

  /* ---------- WhatsApp gönderim paneli ---------- */
  function openWhatsAppPanel() {
    const s = store.state;
    const otoGroups = (s.otoSheet && s.otoSheet.lessonGroups) || [];
    const grpCache = (s.settings.waGroups) || [];
    const grpMap = (s.settings.waClassGroups) || {};
    const grpOpts = (cid) => grpCache.map((g) => `<option value="${esc(g.id)}" ${grpMap[cid] === g.id ? 'selected' : ''}>${esc(g.subject)}${g.size ? ' (' + g.size + ')' : ''}</option>`).join('');
    ui.modal({
      title: 'WhatsApp Gönderim',
      sub: 'QR ile bağlan · "Gönder" deyince PDF numaraya kendiliğinden gider',
      width: '720px',
      body: `<div class="wa-panel">
        <div class="wa-bar">
          <span class="faint" style="font-size:10.5px">PDF, İndirilenler klasörüne kaydedilir.</span>
        </div>
        <div class="wa-lite">
          <div class="wa-lite-head">
            <span class="wa-lite-status"><span class="dot"></span> Otomatik gönderim · durum alınıyor…</span>
            <button class="btn btn-ghost btn-sm" data-wa-lite>${icon('link')} QR / Bağlan</button>
          </div>
          <div class="wa-lite-qr"><div class="wa-lite-hint">QR kod burada görünecek · telefonunuzdan WhatsApp → Bağlı cihazlar ile okutun</div></div>
          <div class="wa-lite-last faint"></div>
        </div>
        <div class="wa-sec">
          <div class="wa-sec-title">${icon('layers')} Toplu Gönderim</div>
          <div class="wa-row" style="flex-wrap:wrap;gap:8px">
            <select class="select" data-wa-bulk-kind style="width:auto;min-width:190px">
              <option value="teachers">Tüm Öğretmenler</option>
              <option value="classes">Gruplara Eşli Tüm Sınıflar</option>
              <option value="oto">Tüm Birebir Kartları</option>
            </select>
            <button class="btn btn-ghost btn-sm" data-wa-bulk>${icon('whatsapp')} Gönder</button>
            <span class="faint" style="font-size:10.5px">Göndermeden önce onay istenir.</span>
          </div>
        </div>
        <div class="wa-sec">
          <div class="wa-sec-title">${icon('users')} Öğretmen Programları</div>
          ${s.teachers.map((t) => `<div class="wa-row"><b>${esc(t.name)}</b><small>${esc(t.branch || '')}</small><input class="input wa-phone" data-phone-input data-phone-key="teacher:${t.id}" value="${esc(t.phone || '')}" placeholder="90555…" /><button class="btn btn-ghost btn-sm" data-wa-pdf="teacher" data-id="${t.id}">${icon('download')} PDF</button><button class="btn btn-ghost btn-sm" data-wa-send="teacher" data-id="${t.id}">${icon('whatsapp')} Gönder</button></div>`).join('')}
        </div>
        <div class="wa-sec">
          <div class="wa-sec-title">${icon('cap')} Sınıf Programları</div>
          ${s.classes.map((c) => `<div class="wa-row"><b>${esc(c.name)}</b><small>${esc(c.level || '')}</small><input class="input wa-phone" data-phone-input data-phone-key="class:${c.id}" value="" placeholder="90555…" /><button class="btn btn-ghost btn-sm" data-wa-pdf="class" data-id="${c.id}">${icon('download')} PDF</button><button class="btn btn-ghost btn-sm" data-wa-send="class" data-id="${c.id}">${icon('whatsapp')} Gönder</button></div>`).join('')}
        </div>
        <div class="wa-sec">
          <div class="wa-sec-title">${icon('users')} Sınıf → WhatsApp Grupları</div>
          <div class="wa-grp-bar">
            <button class="btn btn-ghost btn-sm" data-wa-groups>${icon('link')} Grupları Getir</button>
            <button class="btn btn-ghost btn-sm" data-wa-grp-all>${icon('whatsapp')} Eşleşen Tüm Gruplara Gönder</button>
          </div>
          <div class="panel-sub" style="margin-bottom:6px">Her sınıfa bir WhatsApp grubu eşleştirin; gönderim doğrudan o gruba gider.</div>
          <div class="wa-grp-list">
            ${s.classes.map((c) => `<div class="wa-row"><b>${esc(c.name)}</b><small>${(s.students || []).filter((x) => x.classId === c.id).length} öğrenci</small><select class="select wa-grp-sel" data-grp-for="${c.id}"><option value="">— grup seçin —</option>${grpOpts(c.id)}</select><button class="btn btn-ghost btn-sm" data-grp-send="${c.id}">${icon('whatsapp')} Gönder</button></div>`).join('') || '<div class="panel-sub">Sınıf yok.</div>'}
          </div>
        </div>
        <div class="wa-sec">
          <div class="wa-sec-title">${icon('link')} Birebir Kartları</div>
          ${otoGroups.length ? otoGroups.slice(0, 8).map((lg) => lg.students.slice(0, 5).map((st) => {
            const std = (s.students || []).find((x) => normTr(x.name) === normTr(st.name));
            const key = `oto:${st.name}|${lg.lesson}`;
            return `<div class="wa-row"><b>${esc(st.name)}</b><small>${esc(lg.lesson)} · ${st.minutes} dk</small><input class="input wa-phone" data-phone-input data-phone-key="${esc(key)}" value="${esc(std ? std.phone || '' : '')}" placeholder="90555…" /><button class="btn btn-ghost btn-sm" data-wa-oto data-name="${esc(st.name)}" data-lesson="${esc(lg.lesson)}">${icon('download')} PDF</button><button class="btn btn-ghost btn-sm" data-wa-oto-send data-name="${esc(st.name)}" data-lesson="${esc(lg.lesson)}">${icon('whatsapp')} Gönder</button></div>`;
          }).join('')).join('') : '<div class="panel-sub">Birebir verisi yok. Tanımlar → Birebir Listesi\'nden Google Sheet çekin.</div>'}
        </div>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>Kapat</button>`,
      async onMount(wrap) {
        /* Bölümler açılır-kapanır · varsayılan kapalı */
        wrap.querySelectorAll('.wa-sec').forEach((sec) => sec.classList.add('collapsed'));
        wrap.querySelectorAll('.wa-sec-title').forEach((t) => t.addEventListener('click', () => {
          const sec = t.closest('.wa-sec');
          if (sec) sec.classList.toggle('collapsed');
        }));
        /* ---- WhatsApp Lite (QR oturumu · arka planda otomatik gönderim) ---- */
        const liteStatus = wrap.querySelector('.wa-lite-status');
        const liteQr = wrap.querySelector('.wa-lite-qr');
        const liteLast = wrap.querySelector('.wa-lite-last');
        const renderLite = (d) => {
          if (!wrap.isConnected || !d || !liteStatus || !liteQr) return;
          if (liteLast) {
            const ls = d.lastSend;
            liteLast.textContent = ls
              ? `Son gönderim: ${new Date(ls.time).toLocaleTimeString('tr-TR')} → ${ls.to} · ${ls.ok ? 'gönderildi' : 'başarısız' + (ls.error ? ' (' + ls.error + ')' : '')}`
              : '';
          }
          if (d.open) {
            liteStatus.innerHTML = '<span class="dot on"></span> Bağlı · gönderim arka planda çalışıyor';
            liteQr.innerHTML = '<div class="wa-lite-ok">Oturum açık. "Gönder" dediğinizde PDF, ilgili numaraya kendiliğinden gider.</div>';
          } else if (d.qr) {
            liteStatus.innerHTML = '<span class="dot"></span> QR bekleniyor · telefonunuzdan okutun';
            liteQr.innerHTML = `<img src="${d.qr}" alt="WhatsApp QR" />`;
          } else if (d.pending) {
            liteStatus.innerHTML = '<span class="dot"></span> Gönderim bekliyor · QR okutunca yollanacak';
            liteQr.innerHTML = '<div class="wa-lite-hint">Gönderim sıraya alındı; QR okuttuğunuzda PDF otomatik gönderilecek.</div>';
          } else {
            liteStatus.innerHTML = '<span class="dot"></span> Bağlanıyor… · QR hazırlanıyor';
            liteQr.innerHTML = '<div class="wa-lite-hint">QR kod hazırlanıyor…</div>';
          }
        };
        N._waLiteUI = renderLite;
        const liteBtn = wrap.querySelector('[data-wa-lite]');
        if (liteBtn) liteBtn.addEventListener('click', async () => {
          if (!(window.noctis && window.noctis.waLiteStart)) return ui.toast('Yalnızca masaüstü uygulamada', '', 'warn');
          liteBtn.disabled = true;
          const res = await window.noctis.waLiteStart();
          liteBtn.disabled = false;
          if (!res || !res.ok) return ui.toast('Başlatılamadı', (res && res.error) || '', 'error');
          renderLite({ open: res.open, qr: res.qr, running: true });
        });
        if (window.noctis && window.noctis.waLiteStatus) {
          window.noctis.waLiteStatus().then((st) => {
            if (!st) return;
            renderLite(st);
            if (!st.open && window.noctis.waLiteStart) {
              window.noctis.waLiteStart().then((r) => { if (r && r.ok) renderLite({ open: r.open, qr: r.qr, running: true }); }).catch(() => {});
            }
          }).catch(() => {});
        } else {
          renderLite({ open: false, qr: null, running: false });
          if (liteStatus) liteStatus.innerHTML = '<span class="dot"></span> Otomatik gönderim yalnızca masaüstü uygulamada';
          if (liteQr) liteQr.innerHTML = '';
        }
        wrap.querySelectorAll('[data-wa-pdf]').forEach((b) => b.addEventListener('click', async () => {
          if (!(window.noctis && window.noctis.exportPdf)) return ui.toast('PDF yalnızca masaüstü uygulamada', '', 'warn');
          const type = b.dataset.waPdf;
          const ent = type === 'teacher' ? store.teacher(b.dataset.id) : store.klass(b.dataset.id);
          if (!ent) return;
          b.disabled = true;
          const res = await window.noctis.exportPdf({ html: paperSchedule(type, ent), landscape: false, filename: `${type === 'teacher' ? 'ogretmen' : 'sinif'}-${normTr(ent.name)}.pdf` });
          b.disabled = false;
          pdfDone(res, 'PDF hazır');
        }));
        wrap.querySelectorAll('[data-wa-oto]').forEach((b) => b.addEventListener('click', async () => {
          if (!(window.noctis && window.noctis.exportPdf) || !N.oto) return ui.toast('PDF yalnızca masaüstü uygulamada', '', 'warn');
          b.disabled = true;
          const res = await window.noctis.exportPdf({ html: N.oto.cards(b.dataset.name, b.dataset.lesson), landscape: false, filename: `birebir-${normTr(b.dataset.name).slice(0, 24)}-${normTr(b.dataset.lesson)}.pdf` });
          b.disabled = false;
          pdfDone(res, 'Birebir kartı hazır');
        }));

        /* ---- Numaraya otomatik gönder (ortak akış) ---- */
        const phoneOf = (key) => {
          const inp = Array.from(wrap.querySelectorAll('[data-phone-key]')).find((x) => x.dataset.phoneKey === key);
          return inp ? inp.value.trim() : '';
        };
        wrap.querySelectorAll('[data-wa-send]').forEach((b) => b.addEventListener('click', async () => {
          const type = b.dataset.waSend;
          const ent = type === 'teacher' ? store.teacher(b.dataset.id) : store.klass(b.dataset.id);
          if (!ent) return;
          b.disabled = true;
          await sendPdfTo(phoneOf(type + ':' + b.dataset.id), paperSchedule(type, ent), `${type === 'teacher' ? 'ogretmen' : 'sinif'}-${normTr(ent.name)}.pdf`, `${ent.name} ders programı`);
          b.disabled = false;
        }));
        wrap.querySelectorAll('[data-wa-oto-send]').forEach((b) => b.addEventListener('click', async () => {
          if (!N.oto) return;
          b.disabled = true;
          await sendPdfTo(phoneOf('oto:' + b.dataset.name + '|' + b.dataset.lesson), N.oto.cards(b.dataset.name, b.dataset.lesson), `birebir-${normTr(b.dataset.name).slice(0, 24)}-${normTr(b.dataset.lesson)}.pdf`, `${b.dataset.name} · ${b.dataset.lesson} birebir kartı`);
          b.disabled = false;
        }));

        /* ---- Sınıf → WhatsApp grubu eşleştirme ve grup gönderimi ---- */
        const refreshGrpSelects = (groups, map) => {
          wrap.querySelectorAll('[data-grp-for]').forEach((sel) => {
            const cid = sel.dataset.grpFor;
            sel.innerHTML = '<option value="">— grup seçin —</option>' + groups.map((g) => `<option value="${esc(g.id)}" ${map[cid] === g.id ? 'selected' : ''}>${esc(g.subject)}${g.size ? ' (' + g.size + ')' : ''}</option>`).join('');
          });
        };
        const groupsBtn = wrap.querySelector('[data-wa-groups]');
        if (groupsBtn) groupsBtn.addEventListener('click', async () => {
          if (!(window.noctis && window.noctis.waLiteGroups)) return ui.toast('Yalnızca masaüstü uygulamada', '', 'warn');
          groupsBtn.disabled = true;
          groupsBtn.innerHTML = `${icon('link')} Alınıyor…`;
          const res = await window.noctis.waLiteGroups();
          groupsBtn.disabled = false;
          groupsBtn.innerHTML = `${icon('link')} Grupları Getir`;
          if (!res || !res.ok) return ui.toast('Gruplar alınamadı', (res && res.error) || '', 'error', 7000);
          const map = store.state.settings.waClassGroups || {};
          store.mutate((st) => { st.settings.waGroups = res.groups; }, { silent: true });
          refreshGrpSelects(res.groups, map);
          ui.toast('Gruplar yüklendi', res.groups.length + ' WhatsApp grubu bulundu', 'success');
        });
        wrap.querySelectorAll('[data-grp-for]').forEach((sel) => sel.addEventListener('change', () => {
          const cid = sel.dataset.grpFor;
          store.mutate((st) => {
            st.settings.waClassGroups = st.settings.waClassGroups || {};
            if (sel.value) st.settings.waClassGroups[cid] = sel.value;
            else delete st.settings.waClassGroups[cid];
          }, { silent: true });
          const cls = store.klass(cid);
          ui.toast(sel.value ? 'Grup eşleştirildi' : 'Eşleştirme kaldırıldı', cls ? cls.name : '', 'success', 2500);
        }));
        const sendGroupPdf = sendClassToGroup;
        wrap.querySelectorAll('[data-grp-send]').forEach((b) => b.addEventListener('click', async () => {
          const cls = store.klass(b.dataset.grpSend);
          if (!cls) return;
          b.disabled = true;
          await sendGroupPdf(cls);
          b.disabled = false;
        }));
        const grpAllBtn = wrap.querySelector('[data-wa-grp-all]');
        if (grpAllBtn) grpAllBtn.addEventListener('click', async () => {
          const map = store.state.settings.waClassGroups || {};
          const targets = store.state.classes.filter((c) => map[c.id]);
          if (!targets.length) return ui.toast('Eşleştirilmiş sınıf yok', 'Önce her sınıf için grup seçin', 'warn');
          grpAllBtn.disabled = true;
          let ok = 0;
          for (const c of targets) {
            const r = await sendGroupPdf(c);
            if (r && r.ok) ok++;
          }
          grpAllBtn.disabled = false;
          ui.toast('Grup gönderimi bitti', `${ok}/${targets.length} gruba gitti`, ok === targets.length ? 'success' : 'warn', 6000);
        });

        /* ---- Onaylı toplu gönderim ---- */
        const bulkKind = wrap.querySelector('[data-wa-bulk-kind]');
        const bulkBtn = wrap.querySelector('[data-wa-bulk]');
        if (bulkBtn) bulkBtn.addEventListener('click', async () => {
          const kind = bulkKind ? bulkKind.value : 'teachers';
          const st = store.state;
          const jobs = [];
          if (kind === 'teachers') {
            (st.teachers || []).forEach((t) => jobs.push({ label: N.util.tname(t), phone: t.phone, html: paperSchedule('teacher', t), file: `ogretmen-${normTr(t.name)}.pdf`, cap: `${t.name} ders programı` }));
          } else if (kind === 'classes') {
            (st.classes || []).forEach((c) => jobs.push({ label: c.name, cls: c }));
          } else {
            ((N.oto && N.oto.pairs) ? N.oto.pairs() : []).forEach((p) => {
              const std = N.util.matchName(p.name, st.students);
              jobs.push({ label: `${p.name} · ${p.lesson}`, phone: std ? std.phone : '', html: N.oto.cards(p.name, p.lesson), file: `birebir-${normTr(p.name).slice(0, 24)}-${normTr(p.lesson)}.pdf`, cap: `${p.name} · ${p.lesson} birebir kartı` });
            });
          }
          if (!jobs.length) return ui.toast('Gönderilecek kayıt yok', '', 'warn');
          const ok = await ui.confirm({ title: 'Toplu gönderim onayı', html: `<b>${jobs.length}</b> kayda gönderilecek. Onaylıyor musunuz?` });
          if (!ok) return;
          bulkBtn.disabled = true;
          let sent = 0, skipped = 0;
          for (let i = 0; i < jobs.length; i++) {
            const j = jobs[i];
            ui.toast('Gönderiliyor…', `${i + 1} / ${jobs.length}`, 'info', 2000);
            if (j.cls) {
              const rr = await sendClassToGroup(j.cls);
              if (rr && rr.ok) sent++; else skipped++;
              continue;
            }
            if (!j.phone) { skipped++; continue; }
            await sendPdfTo(j.phone, j.html, j.file, j.cap);
            sent++;
          }
          bulkBtn.disabled = false;
          ui.toast('Toplu gönderim bitti', `${sent} gönderildi${skipped ? ` · ${skipped} atlandı (telefon/grup yok)` : ''}`, skipped ? 'warn' : 'success', 6000);
        });
      }
    });
  }
  N.wa = { open: openWhatsAppPanel, sendTo: sendPdfTo, paper: paperSchedule, groupSend: sendClassToGroup, entitySend: sendPlanEntity };
  N.weekEdit = { current: () => planUI.viewWeek, placements: activePlacements, mutate: mutatePlacements };

  /* PDF hazır olunca dosya yolunu panoya kopyala */
  async function pdfDone(res, label) {
    if (res && res.ok) {
      try { await navigator.clipboard.writeText(res.file); } catch { /* yoksay */ }
      ui.toast(label || 'PDF hazır', res.file + ' · dosya yolu kopyalandı', 'success');
    } else {
      ui.toast('PDF oluşturulamadı', (res && res.error) || '', 'error');
    }
  }

  /* ---------- Programı Değişenler (Progmatic · TCHANGEFORM) ---------- */
  function openDiffView() {
    const d = N.plan.lastDiff;
    if (!d) return ui.toast('Değişiklik kaydı yok', 'Önce Otomatik Planla çalıştırın.', 'info');
    const section = (title, list) => (list.length ? `
      <div class="plan-section-title">${title}</div>
      <div class="diff-list">${list.map((r) => `
        <div class="diff-row">
          <div class="diff-info"><b>${esc(r.name)}</b><small>${r.before} → ${r.after} saat</small></div>
          <div class="diff-chips">
            ${r.added ? `<span class="diff-chip add">+${r.added} eklendi</span>` : ''}
            ${r.removed ? `<span class="diff-chip del">−${r.removed} kaldırıldı</span>` : ''}
            <span class="diff-delta ${r.after > r.before ? 'up' : r.after < r.before ? 'down' : 'flat'}">${r.after - r.before > 0 ? '+' : ''}${r.after - r.before}</span>
          </div>
        </div>`).join('')}</div>` : '');
    const empty = !d.teacher.length && !d.class.length && !d.room.length;
    ui.modal({
      title: 'Programı Değişenler',
      sub: 'Önceki ve sonraki programın karşılaştırması',
      body: `<div class="diff-summary">
          <div class="diff-stat"><b>${d.kept}</b><span>korundu</span></div>
          <div class="diff-stat add"><b>+${d.added}</b><span>eklendi</span></div>
          <div class="diff-stat del"><b>−${d.removed}</b><span>kaldırıldı</span></div>
        </div>
        ${section('Öğretmenler', d.teacher)}
        ${section('Sınıflar', d.class)}
        ${section('Derslikler', d.room)}
        ${empty ? `<div class="form-note" style="margin-top:12px">Program değişmedi — tüm yerleşimler aynı kaldı.</div>` : ''}
        <div class="form-note" style="margin-top:12px">Karşılaştırma son <b>Otomatik Planla</b> çalıştırmasıyla üretilen plana göredir. Sonuçtan memnun kalmazsanız programı yeniden planlayabilirsiniz.</div>`,
      foot: `<button class="btn btn-primary" data-close>Tamam</button>`
    });
  }

  N.views.program = {
    render() {
      const s = store.state;
      const days = s.settings.days.slice(0, s.settings.activeDays);
      const hours = s.settings.hoursPerDay;
      const list = entityList(planUI.mode);
      const entity = selectedEntity();

      if (!s.classes.length) {
        return `<section class="view" data-view="program">${head('Ders Programı', 'Haftalık yerleşim tahtası', '', 'Planlama')}
          <div class="card">${ui.empty({ ic: 'calendar', title: 'Program için sınıf gerekli', text: 'Önce Sınıflar bölümünden en az bir şube ekleyin.', action: `<button class="btn btn-primary" data-nav="classes">${icon('plus')} Sınıflara Git</button>` })}</div>
        </section>`;
      }

      /* --- Hafta gezinme / geçmiş program --- */
      const currentWeekKey = N.util.weekKey(new Date());
      const history = (s.weekHistory || []).slice().sort((a, b) => a.weekStart.localeCompare(b.weekStart));
      const viewingWeek = planUI.viewWeek || currentWeekKey;
      const isPast = viewingWeek < currentWeekKey;
      const isFuture = viewingWeek > currentWeekKey;
      const isOther = viewingWeek !== currentWeekKey;
      const snap = isOther ? history.find((h) => h.weekStart === viewingWeek) : null;
      /* Kayıtlı hafta yoksa bu haftanın programı birebir kopya olarak gösterilir */
      const isCopy = isOther && !snap;
      const srcPlacements = snap ? (snap.placements || []) : s.placements;
      const wkPlc = srcPlacements;
      const weekMonday = new Date(viewingWeek + 'T00:00:00');
      const prevWeek = N.util.weekKey(N.util.addDays(weekMonday, -7));
      const nextWeek = N.util.weekKey(N.util.addDays(weekMonday, 7));
      const conflicts = isPast ? new Set() : N.plan.conflicts(isOther ? Object.assign({}, s, { placements: srcPlacements }) : s);

      const placements = entity ? placementsFor(planUI.mode, entity.id, srcPlacements) : [];
      const sched = N.schedule.day(s.settings);

      /* Ortak öğretmen seçimi (Ders Havuzu + Eksik Saatler aynı seçimi kullanır) */
      const classAsg0 = planUI.mode === 'class' && entity ? s.assignments.filter((a) => a.classIds.includes(entity.id)) : [];
      const validPick = planUI.teacherPick && s.teachers.some((t) => t.id === planUI.teacherPick) ? planUI.teacherPick : null;
      const pickedTeacherId = planUI.mode === 'teacher'
        ? (entity ? entity.id : null)
        : (validPick || (classAsg0[0] && classAsg0[0].teacherId) || (s.teachers[0] ? s.teachers[0].id : null));
      if (planUI.mode === 'class') planUI.teacherPick = pickedTeacherId;
      /* Öğretmen görünümünde sağ panel sınıf verisini gösterir */
      const teacherCls0 = planUI.mode === 'teacher' && entity ? s.assignments.filter((a) => a.teacherId === entity.id) : [];
      /* '__all__' = sınıf filtresi yok (Tümü) */
      const pickedClassId = planUI.mode === 'teacher'
        ? (planUI.classPick === '__all__' ? null
          : planUI.classPick && s.classes.some((c) => c.id === planUI.classPick) ? planUI.classPick
            : ((teacherCls0[0] && teacherCls0[0].classIds[0]) || (s.classes[0] ? s.classes[0].id : null)))
        : null;
      if (planUI.mode === 'teacher' && planUI.classPick !== '__all__') planUI.classPick = pickedClassId;
      const teacherCardsHtml = (activeId) => `<div class="lux-tcards">${s.teachers.map((t) => {
        const rem = s.assignments.filter((a) => a.teacherId === t.id)
          .reduce((m, a) => m + Math.max(0, (Number(a.weeklyHours) || 0) - wkPlc.filter((p) => p.assignmentId === a.id).length), 0);
        return `<button type="button" class="lux-tcard ${t.id === activeId ? 'active' : ''}" data-pick-teacher="${t.id}" title="${esc(t.name)}${t.branch ? ' · ' + esc(t.branch) : ''}">
          ${ui.avatar(t.name, N.gradFor(t.name))}
          <span class="lux-tcard-body"><b>${esc(N.util.tname(t))}</b><small>${esc(t.branch || 'Öğretmen')}</small></span>
          <span class="lux-tcard-count ${rem ? '' : 'zero'}" title="Yerleşmeyen ders saati">${rem}</span>
          <span class="lux-tcard-wa" data-wa-teacher="${t.id}" title="WhatsApp'tan program gönder">${icon('whatsapp')}</span>
        </button>`;
      }).join('')}</div>`;
      const classCardsHtml = (activeId) => `<div class="lux-tcards">${s.classes.map((c) => {
        const n = (s.students || []).filter((x) => x.classId === c.id).length;
        const rem = s.assignments.filter((a) => a.classIds.includes(c.id))
          .reduce((m, a) => m + Math.max(0, (Number(a.weeklyHours) || 0) - wkPlc.filter((p) => p.assignmentId === a.id).length), 0);
        return `<button type="button" class="lux-tcard ${c.id === activeId ? 'active' : ''}" data-pick-class="${c.id}" title="${esc(c.name)}${c.level ? ' · ' + esc(c.level) : ''}">
          ${ui.avatar(c.name, N.gradFor(c.name))}
          <span class="lux-tcard-body"><b>${esc(c.name)}</b><small>${n} öğrenci</small></span>
          <span class="lux-tcard-count ${rem ? '' : 'zero'}" title="Yerleşmeyen ders saati">${rem}</span>
        </button>`;
      }).join('')}</div>`;

      /* Otomatik arma: grid'den ÖNCE hesapla ki hücre durumları doğru yansısın */
      if (!isPast && entity && pickedTeacherId && (planUI.mode === 'class' || planUI.mode === 'teacher')) {
        const pool0 = s.assignments.filter((a) => planUI.mode === 'class'
          ? a.teacherId === pickedTeacherId && a.classIds.includes(entity.id)
          : a.teacherId === entity.id && (!pickedClassId || a.classIds.includes(pickedClassId)));
        const avail0 = pool0.filter((a) => Math.max(0, (Number(a.weeklyHours) || 0) - wkPlc.filter((p) => p.assignmentId === a.id).length) > 0);
        if (!avail0.some((a) => a.id === planUI.armed)) { planUI.armed = avail0[0] ? avail0[0].id : null; planUI.birebirMinutes = null; }
      }

      let grid = `<div class="timetable" style="grid-template-columns:64px repeat(${days.length}, minmax(0,1fr))">`;
      grid += `<div></div>` + days.map((d, di) => `<div class="tt-head"><b>${esc(d)}</b><span class="tt-head-date">${N.util.fmtDate(N.util.addDays(weekMonday, di))}</span></div>`).join('');
      for (const slot of sched.flow) {
        if (slot.kind === 'lunch') {
          grid += `<div class="tt-time tt-lunch"><b>${icon('clock')}</b><span>öğle</span></div>`;
          grid += `<div class="tt-lunch-row" style="grid-column:span ${days.length}"><b>${icon('clock')} Öğle Arası</b><span>${N.schedule.fmt(slot.start)} – ${N.schedule.fmt(slot.end)} · ${slot.end - slot.start} dk</span></div>`;
          continue;
        }
        if (slot.kind === 'evening') {
          grid += `<div class="tt-time tt-evening"><b>${icon('moon')}</b><span>akşam</span></div>`;
          grid += `<div class="tt-evening-row" style="grid-column:span ${days.length}"><b>${icon('moon')} Akşam Arası</b><span>${N.schedule.fmt(slot.start)} – ${N.schedule.fmt(slot.end)} · ${slot.end - slot.start} dk</span></div>`;
          continue;
        }
        if (slot.kind === 'break') continue;
        const h = slot.hour;
        grid += `<div class="tt-time" title="${N.schedule.fmt(slot.start)} – ${N.schedule.fmt(slot.end)}"><b>${h + 1}</b><span>${N.schedule.fmt(slot.start)}</span></div>`;
        for (let d = 0; d < days.length; d++) {
          const cellPlacements = entity ? placements.filter((p) => p.day === d && p.hour === h) : [];
          const cellConflict = cellPlacements.some((p) => conflicts.has(p.id));
          const isBlocked = planUI.mode === 'teacher' && entity && !cellPlacements.length && (entity.unavailable || []).includes(d + '-' + h);
          const gd = s.settings.guidance;
          const isGuidance = planUI.mode === 'class' && !!entity && !cellPlacements.length && !isBlocked
            && gd && gd.enabled && d === Number(gd.day) && h === Number(gd.hour);
          const chips = cellPlacements.map((p) => {
            const a = store.assignment(p.assignmentId);
            const color = lessonColor(a.lessonId);
            const room = a.roomId ? store.room(a.roomId) : null;
            /* Öğretmen görünümünde sınıf üstte belirgin, ders adı altta küçük */
            const mainText = p.note ? p.note : planUI.mode === 'teacher' ? classNames(a.classIds) : lessonName(a.lessonId);
            const subParts = p.note ? [] : planUI.mode === 'teacher'
              ? [lessonName(a.lessonId)]
              : planUI.mode === 'class'
                ? [teacherName(a.teacherId)]
                : [teacherName(a.teacherId), classNames(a.classIds)];
            let sub = subParts.filter(Boolean).join(' · ');
            if (room && planUI.mode !== 'room') sub += (sub ? ' / ' : '') + room.name;
            if (p.minutes) sub += (sub ? ' · ' : '') + p.minutes + ' dk';
            const roster = a.classIds.reduce((m, cid) => m + (store.state.students || []).filter((x) => x.classId === cid).length, 0);
            const over = !!(room && roster > room.capacity);
            const warnTitle = over ? `${roster} öğrenci · ${room.name} ${room.capacity} kişilik` : '';
            return `<div class="lesson-chip ${over ? 'warn' : ''} ${p.locked ? 'locked' : ''}" draggable="${!isPast && !p.locked ? 'true' : 'false'}" data-chip="${p.id}" style="--lc:${color}" ${warnTitle ? `title="${esc(warnTitle)}"` : ''}>
              <b>${esc(mainText)}${over ? `<span class="chip-alert">${icon('alert')}</span>` : ''}</b><small>${esc(sub)}${over ? ' · kapasite!' : ''}</small>
              ${isPast ? '' : `<button class="chip-lock" data-lock="${p.id}" title="${p.locked ? 'Kilidi aç' : 'Kilitle'}">${icon('lock')}</button>
              <button class="chip-x" data-remove="${p.id}" title="Kaldır">×</button>`}
            </div>`;
          }).join('');
          /* Durum renkleri: yerleşen beyaz, çakışan açık kırmızı, müsait açık yeşil */
          const armedAsg = !isPast && planUI.armed ? store.assignment(planUI.armed) : null;
          const othersAtCell = srcPlacements.filter((p) => p.day === d && p.hour === h
            && !cellPlacements.some((c) => c.id === p.id));
          const isFilled = cellPlacements.length > 0;
          const clashTeacher = armedAsg ? othersAtCell.filter((p) => {
            const a = store.assignment(p.assignmentId);
            if (!a || a.teacherId !== armedAsg.teacherId) return false;
            /* 2 × 30 dk birebir aynı hücreyi paylaşabilir */
            const halvesAtCell = srcPlacements.filter((q) => q.day === d && q.hour === h && q.id !== p.id && q.minutes && q.minutes <= 30).length;
            const shareOk = planUI.birebirMinutes && planUI.birebirMinutes <= 30 && p.minutes && p.minutes <= 30 && halvesAtCell < 2;
            return !shareOk;
          }) : [];
          const clashClass = armedAsg ? othersAtCell.filter((p) => {
            const a = store.assignment(p.assignmentId);
            return a && a.classIds.some((cid) => armedAsg.classIds.includes(cid));
          }) : [];
          const conflictHere = !isFilled && !isBlocked && !isGuidance && (clashTeacher.length > 0 || clashClass.length > 0);
          const armedRem = armedAsg ? (Number(armedAsg.weeklyHours) || 0) - wkPlc.filter((p) => p.assignmentId === armedAsg.id).length : 0;
          const ready = !!armedAsg && armedRem > 0 && !isFilled && !isBlocked && !isGuidance && !conflictHere;
          const stateCls = isFilled ? ' tt-filled' : conflictHere ? ' tt-foreign' : ready ? ' tt-ready' : (!isBlocked && !isGuidance) ? ' tt-empty' : '';
          const clashNote = conflictHere
            ? [clashTeacher.length ? 'öğretmen dolu' : '', clashClass.length ? 'sınıf dolu' : ''].filter(Boolean).join(' · ')
            : '';
          const stateTitle = conflictHere ? ` title="Yerleşemez: ${clashNote}"`
            : ready ? ' title="Seçili ders buraya yerleşebilir"' : '';
          const ghost = conflictHere
            ? [...new Set([...clashTeacher, ...clashClass])].slice(0, 2).map((p) => {
              const a = store.assignment(p.assignmentId);
              return `<span class="foreign-chip">${esc(lessonShort(a.lessonId))} · ${esc(classNames(a.classIds))}</span>`;
            }).join('') + `<span class="cell-note">${esc(clashNote)}</span>`
            : '';
          grid += `<div class="tt-cell ${cellConflict ? 'conflict' : ''} ${isBlocked ? 'tt-blocked' : ''} ${isGuidance ? 'tt-guidance' : ''}${stateCls}" data-day="${d}" data-hour="${h}" data-drop="${!isPast && !isGuidance ? '1' : '0'}" data-add="${!isPast && !isGuidance && (planUI.mode === 'class' || planUI.mode === 'teacher') ? '1' : '0'}"${stateTitle}>${isBlocked ? `<span class="blocked-tag">${icon('lock')} dolu</span>` : ''}${isGuidance ? `<span class="guidance-tag">${icon('users')} ${esc(gd.name)}</span>` : ''}${ghost}${chips}</div>`;
        }
      }
      grid += `</div>`;

      /* --- Çarşaf Düzenleme (ayrı sistem): gün × saat × tüm sınıflar, hücreden ekle/sil --- */
      let sheetEdit = '';
      if (planUI.sheet) {
        const gd = s.settings.guidance;
        const hourSlots = {};
        sched.flow.filter((f) => f.kind === 'lesson').forEach((f) => { hourSlots[f.hour] = f; });
        /* Gün kolonlu çarşaf: satırlar = gün × saat, kolonlar = sınıflar */
        const rows = [];
        for (let d = 0; d < days.length; d++) {
          for (let h = 0; h < hours; h++) {
            const slot = hourSlots[h];
            const isGuidance = !isPast && gd && gd.enabled && d === Number(gd.day) && h === Number(gd.hour);
            const cells = s.classes.map((c) => {
              const ps = wkPlc.filter((p) => {
                if (p.day !== d || p.hour !== h) return false;
                const a = store.assignment(p.assignmentId);
                return a && a.classIds.includes(c.id);
              });
              const conflict = ps.some((p) => conflicts.has(p.id));
              const inner = ps.map((p) => {
                const a = store.assignment(p.assignmentId);
                const color = lessonColor(a.lessonId);
                const main = p.note ? p.note : lessonName(a.lessonId);
                const sub = p.note ? (p.minutes ? p.minutes + ' dk' : '') : (p.minutes ? `${p.minutes} dk · ` : '') + teacherName(a.teacherId);
                return `<div class="sheet-chip ${p.locked ? 'locked' : ''} ${conflict ? 'conflict' : ''}" style="--lc:${color}">
                  <b>${esc(main)}</b><small>${esc(sub)}</small>
                  ${isPast ? '' : `<button class="chip-x" data-remove="${p.id}" title="Kaldır">×</button>`}
                </div>`;
              }).join('');
              const freeHere = cellFreeFor(d, h, c.id);
              const addable = !isPast && !isGuidance && freeHere >= 30;
              return `<td class="sheet-cell ${conflict ? 'conflict' : ''} ${isGuidance ? 'guidance' : ''} ${addable ? 'addable' : ''}"
                ${addable ? `data-sheet-add="${c.id}" data-day="${d}" data-hour="${h}"` : ''}>
                ${isGuidance ? `<span class="guidance-tag">${icon('users')} Rehberlik</span>` : inner}
                ${addable ? `<span class="sheet-plus" title="Ders ekle">${icon('plus')}</span>` : ''}
              </td>`;
            }).join('');
            rows.push(`<tr class="${h === 0 ? 'sheet-day-start' : ''}">
              <td class="sheet-day">${h === 0 ? `<b>${esc(days[d])}</b><small>${N.util.fmtDate(N.util.addDays(weekMonday, d))}</small>` : ''}</td>
              <td class="sheet-hour"><b>${h + 1}</b><small>${slot ? N.schedule.fmt(slot.start) : ''}</small></td>
              ${cells}
            </tr>`);
          }
        }
        sheetEdit = `<div class="sheet-wrap">
          <div class="sheet-bar">
            <span class="sheet-title">${icon('table')} Çarşaf Düzenleme</span>
            <span class="sheet-hint">${isPast ? 'Geçmiş hafta · salt okunur' : 'Boş hücreye tıklayın → ders eklenir · × ile kaldırılır'}</span>
          </div>
          <div class="sheet-scroll">
            <table class="sheet-table">
              <thead><tr><th class="sheet-corner">Gün / Saat</th><th class="sheet-col-hour">Saat</th>${s.classes.map((c) => `<th>${esc(c.name)}</th>`).join('')}</tr></thead>
              <tbody>${rows.join('')}</tbody>
            </table>
          </div>
        </div>`;
      }

      let palette = '';
      if (!isPast && entity && (planUI.mode === 'class' || planUI.mode === 'teacher')) {
        const teacherId = pickedTeacherId;

        /* === SAĞ PANEL · ÜST TABLO: Öğretmenler (No / Adı Soyadı / Branşı / T / K) === */
        const tStats = (t) => {
          const asgs = s.assignments.filter((a) => a.teacherId === t.id);
          const total = asgs.reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
          const done = asgs.reduce((m, a) => m + wkPlc.filter((p) => p.assignmentId === a.id).length, 0);
          return { total, rem: Math.max(0, total - done) };
        };
        const teacherRows = s.teachers.map((t, i) => {
          const st = tStats(t);
          const on = t.id === teacherId;
          return `<tr class="lp-row ${on ? 'active' : ''}" data-pick-teacher="${t.id}" title="${esc(t.name)}${t.branch ? ' · ' + esc(t.branch) : ''}">
            <td class="lp-no">${i + 1}</td>
            <td class="lp-name"><span class="lp-avatar" style="background:${N.gradFor(t.name)}">${esc((t.name || '?').trim().charAt(0).toLocaleUpperCase('tr'))}</span>${esc(t.name)}</td>
            <td class="lp-branch">${esc(t.branch || '—')}</td>
            <td class="lp-num">${st.total}</td>
            <td class="lp-num lp-kalan ${st.rem ? 'has' : ''}">${st.rem}</td>
          </tr>`;
        }).join('');

        /* === SAĞ PANEL · ALT TABLO: seçili öğretmenin ders atamaları === */
        const pickedTeacher = store.teacher(pickedTeacherId);
        const asgOfTeacher = s.assignments.filter((a) => a.teacherId === pickedTeacherId
          && (planUI.mode !== 'teacher' || !pickedClassId || (a.classIds || []).includes(pickedClassId)));
        const asgRows = [];
        asgOfTeacher.forEach((a) => {
          const total = Number(a.weeklyHours) || 0;
          const done = wkPlc.filter((p) => p.assignmentId === a.id).length;
          const rem = Math.max(0, total - done);
          const room = a.roomId ? store.room(a.roomId) : null;
          const clsList = (a.classIds || []).map((cid) => store.klass(cid)).filter(Boolean);
          (clsList.length ? clsList : [null]).forEach((k) => {
            asgRows.push(`<tr class="lp-row ${planUI.armed === a.id ? 'active' : ''} ${rem ? '' : 'full'}" data-assign="${a.id}" draggable="${rem ? 'true' : 'false'}">
              <td class="lp-name"><span class="lp-dot" style="background:${lessonColor(a.lessonId)}"></span>${esc(k ? k.name : '—')}</td>
              <td class="lp-branch">${esc(k && k.level ? k.level : '—')}</td>
              <td class="lp-lesson">${esc(lessonName(a.lessonId))}</td>
              <td class="lp-num">${total}</td>
              <td class="lp-num lp-kalan ${rem ? 'has' : ''}">${rem}</td>
              <td class="lp-room">${esc(room ? room.name : '—')}</td>
            </tr>`);
          });
        });

        /* Öğretmen modunda sınıf filtresi çipleri (üst tablo ile alt tablo arasında) */
        const classFilter = planUI.mode === 'teacher'
          ? `<div class="lp-filter"><span class="lux-label">Sınıf Filtresi</span>
              <div class="lp-chips">
                <button type="button" class="lp-chip ${!pickedClassId ? 'active' : ''}" data-pick-class="__all__">Tümü</button>
                ${s.classes.map((c) => `<button type="button" class="lp-chip ${pickedClassId === c.id ? 'active' : ''}" data-pick-class="${c.id}">${esc(c.name)}</button>`).join('')}
              </div>
            </div>`
          : '';

        palette = `<div class="card panel lux-panel ${planUI.collapsed.pool ? 'collapsed' : ''}">
          <div class="panel-head"><button class="panel-menu" data-side-toggle title="Sağ paneli gizle / aç">☰</button><div class="panel-title">${icon('zap')} Ders Havuzu</div><button class="panel-collapse" data-collapse="pool" title="Daralt / genişlet"></button></div>

          <div class="lp-block">
            <div class="lp-cap">${icon('users')} Öğretmenler <i>${s.teachers.length}</i></div>
            <div class="lp-scroll">
              <table class="lp-table">
                <thead><tr><th class="lp-no">No</th><th>Adı Soyadı</th><th>Branşı</th><th class="lp-num" title="Toplam saat">T</th><th class="lp-num" title="Kalan saat">K</th></tr></thead>
                <tbody>${teacherRows || `<tr><td colspan="5" class="lp-empty">Öğretmen yok.</td></tr>`}</tbody>
              </table>
            </div>
          </div>

          ${classFilter}

          <div class="lp-block">
            <div class="lp-cap">${icon('layers')} Ders Atamaları <i>${asgRows.length}</i>
              <small>${pickedTeacher ? esc(pickedTeacher.name) : 'Öğretmen seçin'}</small>
            </div>
            <div class="lp-scroll">
              <table class="lp-table">
                <thead><tr><th>Sınıf</th><th>Bölüm</th><th>Dersin Adı</th><th class="lp-num" title="Haftalık">H</th><th class="lp-num" title="Kalan">K</th><th>Derslik</th></tr></thead>
                <tbody>${asgRows.join('') || `<tr><td colspan="6" class="lp-empty">Bu öğretmenin ataması yok.</td></tr>`}</tbody>
              </table>
            </div>
          </div>

          <div class="plan-hint" style="margin-top:12px">Öğretmen <b>seçin</b>, alttan dersi <b>tıklayın</b>, programda boş hücreye basın — yazılsın. Dolu hücrede <b>30 dk</b> yer varsa ikinci 30 dk da eklenebilir.</div>
          ${isFuture ? `<div class="plan-hint" style="margin-top:6px">${icon('calendar')} Gelecek hafta düzenleniyor · değişiklikler ${N.util.fmtDate(weekMonday)} haftasına kaydedilir.</div>` : ''}
        </div>`;
      }

      if (isPast) {
        palette = `<div class="card panel">
          <div class="panel-head"><div class="panel-title">${icon('calendar')} ${isFuture ? 'Gelecek Hafta' : 'Geçmiş Hafta'}</div><span class="pill">${N.util.fmtDate(weekMonday)}</span></div>
          <div class="panel-sub">${isCopy ? 'Bu hafta için kayıt yok · bu haftanın programı birebir kopya olarak gösteriliyor (salt okunur).' : 'Bu haftanın kayıtlı programı görüntüleniyor (salt okunur).'}</div>
          <button class="btn btn-ghost btn-sm" style="margin-top:10px" data-week="${currentWeekKey}">${icon('refresh')} Bu haftaya dön</button>
        </div>`;
      }

      const totalForEntity = planUI.mode === 'class' && entity
        ? s.assignments.filter((a) => a.classIds.includes(entity.id)).reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0)
        : placements.length;
      const conflictCount = placements.filter((p) => conflicts.has(p.id)).length;

      let missingPanel = '';
      if (!isPast && entity && pickedTeacherId && (planUI.mode === 'class' || planUI.mode === 'teacher')) {
        const rows = s.assignments
          .filter((a) => a.teacherId === pickedTeacherId)
          .map((a) => {
            const done = wkPlc.filter((p) => p.assignmentId === a.id).length;
            const rem = (Number(a.weeklyHours) || 0) - done;
            return rem > 0 ? { a, rem } : null;
          }).filter(Boolean)
          .sort((x, y) => y.rem - x.rem);
        const oto = s.oneToOne || [];
        const otoGroups = (s.otoSheet && s.otoSheet.lessonGroups) || [];
        const otoRows = (s.otoSheet && s.otoSheet.rows) || [];
        const sessionFor = (name, lesson) => {
          const durs = otoRows.filter((x) => normTr(x.name) === normTr(name)).map((x) => x.subjects[lesson]).filter(Boolean);
          if (!durs.length) return 0;
          const mn = Math.min(...durs);
          return mn >= 60 ? 60 : mn;
        };
        const otoSheetLinks = otoGroups.length
          ? otoGroups.flatMap((lg) => lg.students.map((st) => ({ name: st.name, lesson: lg.lesson, mins: st.minutes, cls: st.className, session: sessionFor(st.name, lg.lesson) })))
          : (((s.otoSheet && s.otoSheet.groups) || []).flatMap((g) => Object.entries(g.subjects).map(([sub, mins]) => ({ name: g.name, lesson: sub, mins, cls: g.className, session: 0 }))));
        const otoLinks = [
          ...otoSheetLinks,
          ...oto.map((e) => {
            const std = store.byId('students', e.studentId);
            const les = store.lesson(e.lessonId);
            return { name: std ? std.name : '', lesson: les ? les.name : '', mins: (e.hours || 1) * 60, cls: '', session: 0 };
          })
        ].filter((x) => x.name && x.lesson && x.mins > 0);

        missingPanel = `<div class="card panel lux-missing ${planUI.collapsed.missing ? 'collapsed' : ''}">
          <div class="panel-head"><div class="panel-title">${icon('alert')} Eksik Saatler</div><span class="pill ${rows.length ? 'amber' : 'lime'}">${rows.length ? rows.length + ' ders' : 'tamam'}</span><button class="panel-collapse" data-collapse="missing" title="Daralt / genişlet"></button></div>
          <details class="acc">
            <summary>${icon('users')} Öğretmenler</summary>
            <div class="acc-body">${teacherCardsHtml(pickedTeacherId)}</div>
          </details>
          <details class="acc">
            <summary>${icon('clock')} Eksik Dersler <span class="pill ${rows.length ? 'amber' : 'lime'}">${rows.length}</span></summary>
            <div class="acc-body">
              ${rows.length ? `<div class="missing-list">${rows.map(({ a, rem }) => `<button type="button" class="missing-item ${planUI.armed === a.id ? 'active' : ''}" data-assign="${a.id}" style="--lc:${lessonColor(a.lessonId)}">
                <span class="palette-bar" style="background:${lessonColor(a.lessonId)}"></span>
                <div class="palette-body"><b>${esc(lessonName(a.lessonId))}</b><small>${esc(classNames(a.classIds))}</small></div>
                <span class="palette-count" style="--lc:${lessonColor(a.lessonId)}">${rem}</span>
              </button>`).join('')}</div>` : `<div class="panel-sub">Bu öğretmenin tüm ders saatleri yerleşti.</div>`}
            </div>
          </details>
          <details class="acc" ${otoLinks.length ? 'open' : ''}>
            <summary>${icon('link')} Birebir Listesi <span class="pill">${otoLinks.length}</span></summary>
            <div class="acc-body">
              ${otoLinks.length ? `<div class="panel-sub" style="margin-bottom:6px">Kartı boş hücreye <b>sürükleyip bırakın</b> ya da <b>seçip hücreye tıklayın</b>.</div>` + otoLinks.slice(0, 14).map((x) => `<button type="button" class="oto-link" draggable="true" data-oto-name="${esc(x.name)}" data-oto-lesson="${esc(x.lesson)}" data-oto-min="${x.mins}" data-oto-session="${x.session || ''}">
                <span class="oto-link-body"><b>${esc(x.name)}</b><small>${esc(x.lesson)} · ${x.mins} dk${x.cls ? ' · ' + esc(x.cls) : ''}</small></span>
                <span class="oto-link-wa" data-wa-oto-name="${esc(x.name)}" data-wa-oto-lesson="${esc(x.lesson)}" title="Birebir kartını WhatsApp'tan gönder">${icon('whatsapp')}</span>
                <span class="oto-go">+</span>
              </button>`).join('') : `<div class="panel-sub">Birebir kaydı yok. Tanımlar → Birebir Listesi'nden ekleyin.</div>`}
            </div>
          </details>
        </div>`;
      }

      const summary = `<div class="card panel">
        <div class="panel-head"><div class="panel-title">${icon('target')} Özet</div><span class="pill ${conflictCount ? 'rose' : 'lime'}"><span class="dot"></span>${conflictCount ? conflictCount + ' çakışma' : 'temiz'}</span></div>
        <div class="plan-legend">
          <div class="row"><span class="dot" style="background:var(--accent)"></span> Görüntülenen <b>${placements.length}</b></div>
          <div class="row"><span class="dot" style="background:var(--lime)"></span> Hedef saat <b>${totalForEntity}</b></div>
          <div class="row"><span class="dot" style="background:var(--amber)"></span> Kalan <b>${Math.max(0, totalForEntity - placements.length)}</b></div>
          <div class="row"><span class="dot" style="background:var(--rose)"></span> Çakışan <b>${conflictCount}</b></div>
          ${planUI.mode === 'teacher' && entity ? `<div class="row"><span class="dot" style="background:var(--magenta)"></span> Dolu işaretli <b>${(entity.unavailable || []).length}</b></div>` : ''}
        </div>
        <div class="plan-hint" style="margin-top:14px">${planUI.mode === 'teacher'
          ? (planUI.availEdit ? 'İşaretleme açık: boş hücreye tıklayarak <b>dolu</b> işaretleyin; tekrar tıklayınca açılır.' : 'Müsaitlik işaretlemek için araç çubuğundaki <b>Müsaitlik işaretle</b> düğmesini açın.')
          : 'Farklı bir bakış için <b>Sınıf / Öğretmen / Derslik</b> sekmelerini kullanın.'}</div>
      </div>`;

      const activeProg = (s.programs || []).find((p) => p.id === s.activeProgramId);
      return `<section class="view" data-view="program">
        ${head('Ders Programı', `${activeProg ? `<b>${esc(activeProg.name)}</b> · ` : ''}Haftalık yerleşim · <b>${s.placements.length}</b> ders saati yerleşti`,
          `<button class="btn btn-ghost" data-action="programs">${icon('layers')} Programlar${(s.programs || []).length ? ` <span class="badge">${s.programs.length}</span>` : ''}</button>
           ${N.plan.lastDiff ? `<button class="btn btn-ghost" data-action="show-diff">${icon('refresh')} Değişiklikler</button>` : ''}
           <button class="btn btn-ghost" data-action="clear-plan">${icon('trash')} Temizle</button>
           <button class="btn btn-ghost" data-action="print-dialog">${icon('printer')} Yazdır</button>
           <button class="btn btn-primary" data-action="auto-plan">${icon('wand')} Otomatik Planla</button>`)}
        <div class="plan-layout">
          <div class="card plan-card">
            <div class="plan-toolbar">
              <div class="segmented">
                <button class="${planUI.mode === 'class' ? 'active' : ''}" data-mode="class">Sınıf</button>
                <button class="${planUI.mode === 'teacher' ? 'active' : ''}" data-mode="teacher">Öğretmen</button>
                <button class="${planUI.mode === 'room' ? 'active' : ''}" data-mode="room">Derslik</button>
              </div>
              <select class="select" data-entity>
                ${list.map((x) => `<option value="${x.id}" ${entity && x.id === entity.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}
              </select>
              <div class="week-nav">
                <button class="btn-icon" data-week="${prevWeek}" title="Önceki hafta">‹</button>
                <span class="week-label"><b>${N.util.fmtDate(weekMonday)}</b><small>${!isOther ? 'bu hafta' : isFuture ? 'gelecek hafta' : isCopy ? 'kopya hafta' : 'geçmiş hafta'}</small></span>
                <button class="btn-icon" data-week="${nextWeek}" title="Sonraki hafta">›</button>
              </div>
              ${planUI.mode === 'teacher' ? `<button class="btn btn-ghost btn-sm ${planUI.availEdit ? 'btn-lock-active' : ''}" data-avail-edit>${icon('lock')} ${planUI.availEdit ? 'İşaretleme açık' : 'Müsaitlik işaretle'}</button>` : ''}
              <button class="btn btn-ghost btn-sm ${planUI.sheet ? 'btn-lock-active' : ''}" data-sheet-toggle title="Çarşaf görünümünde tüm sınıflar için ders ekle / sil">${icon('table')} Çarşaf</button>
              <div class="spacer"></div>
              ${entity && planUI.mode !== 'room' ? `<button class="btn btn-ghost btn-sm" data-wa-entity title="${planUI.mode === 'class' ? 'Sınıf programını WhatsApp grubuna gönder' : 'Öğretmen programını WhatsApp\'tan gönder'}">${icon('whatsapp')} WhatsApp</button>` : ''}
              <button class="btn btn-ghost btn-sm" data-print>${icon('eye')} Ön İzleme</button>
            </div>
            ${planUI.sheet ? sheetEdit : grid}
          </div>
          <div class="plan-under ${planUI.sideHidden ? 'side-hidden' : ''}">
            ${planUI.sideHidden
              ? `<div class="side-rail">
                   <button class="panel-menu" data-side-toggle title="Sağ paneli aç">☰</button>
                   <span class="side-rail-ic" title="Ders Havuzu">${icon('zap')}</span>
                   <span class="side-rail-ic" title="Eksik Saatler">${icon('alert')}</span>
                 </div>`
              : palette + missingPanel}
          </div>
        </div>
      </section>`;
    },

    bind(root) {
      const entity = selectedEntity();
      root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
        planUI.mode = b.dataset.mode;
        N.app.renderCurrent();
      }));
      const availBtn = root.querySelector('[data-avail-edit]');
      if (availBtn) availBtn.addEventListener('click', () => {
        planUI.availEdit = !planUI.availEdit;
        N.app.renderCurrent();
      });
      /* --- Çarşaf Düzenleme (ayrı sistem) --- */
      const sheetBtn = root.querySelector('[data-sheet-toggle]');
      if (sheetBtn) sheetBtn.addEventListener('click', () => {
        planUI.sheet = !planUI.sheet;
        planUI.armed = null;
        N.app.renderCurrent();
        ui.toast(planUI.sheet ? 'Çarşaf düzenleme açık' : 'Çarşaf kapatıldı',
          planUI.sheet ? 'Boş hücreye tıklayın, ders eklelsin; × ile kaldırın.' : 'Tahtaya dönüldü.', 'info');
      });
      if (planUI.sheet) {
        root.querySelectorAll('[data-sheet-add]').forEach((cell) => {
          cell.addEventListener('click', (e) => {
            if (e.target.closest('[data-remove]')) return;
            const k = store.klass(cell.dataset.sheetAdd);
            if (!k) return;
            openManualLesson(parseInt(cell.dataset.day, 10), parseInt(cell.dataset.hour, 10), k);
          });
        });
      }
      const waEntBtn = root.querySelector('[data-wa-entity]');
      if (waEntBtn) waEntBtn.addEventListener('click', () => { sendPlanEntity(); });
      const sel = root.querySelector('[data-entity]');
      if (sel) sel.addEventListener('change', () => {
        planUI.selected[planUI.mode] = sel.value;
        N.app.renderCurrent();
      });
      const printBtn = root.querySelector('[data-print]');
      if (printBtn) printBtn.addEventListener('click', () => {
        const hasEnt = !!selectedEntity();
        const scope = hasEnt ? 'current' : (store.state.classes.length ? 'classes' : 'teachers');
        printScope(scope, 'portrait');
      });
      const diffBtn = root.querySelector('[data-action="show-diff"]');
      if (diffBtn) diffBtn.addEventListener('click', () => openDiffView());

      root.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const p = activePlacements().find((x) => x.id === b.dataset.remove);
        if (!p) return;
        mutatePlacements((s) => {
          s.placements = s.placements.filter((x) => x.id !== p.id);
          store.log('Yerleşim kaldırıldı', 'trash');
        });
      }));

      root.querySelectorAll('[data-lock]').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = b.dataset.lock;
        mutatePlacements((s) => {
          const target = s.placements.find((x) => x.id === id);
          if (!target) return;
          target.locked = !target.locked;
          store.log(target.locked ? 'Ders kilitlendi' : 'Ders kilidi açıldı', 'lock');
        });
      }));

      if (planUI.mode === 'teacher' && entity && planUI.availEdit) {
        root.querySelectorAll('.tt-cell').forEach((cell) => {
          cell.addEventListener('click', () => {
            if (cell.querySelector('.lesson-chip')) return;
            const day = parseInt(cell.dataset.day, 10);
            const hour = parseInt(cell.dataset.hour, 10);
            const k = day + '-' + hour;
            const t = store.teacher(entity.id);
            if (!t) return;
            const had = (t.unavailable || []).includes(k);
            store.mutate((st) => {
              const tt = st.teachers.find((x) => x.id === t.id);
              if (!tt) return;
              const list = new Set(tt.unavailable || []);
              if (had) list.delete(k); else list.add(k);
              tt.unavailable = [...list].sort();
              store.log(`${had ? 'Müsaitlik açıldı' : 'Dolu işaretlendi'}: ${t.name} · ${hour + 1}. saat`, 'lock');
            });
            ui.toast(had ? 'Müsaitlik açıldı' : 'Dolu işaretlendi', `${t.name} · ${hour + 1}. saat`, had ? 'success' : 'info');
          });
        });
        return;
      }

      const canPlace = (planUI.mode === 'class' || planUI.mode === 'teacher') && !!entity;
      if (!canPlace) return;
      const cells = root.querySelectorAll('.tt-cell[data-drop="1"]');

      cells.forEach((cell) => {
        cell.addEventListener('dragover', (e) => {
          e.preventDefault();
          if (e.dataTransfer) {
            const eff = e.dataTransfer.effectAllowed;
            e.dataTransfer.dropEffect = eff === 'move' ? 'move' : 'copy';
          }
          cell.classList.add('drop-over');
        });
        cell.addEventListener('dragleave', () => cell.classList.remove('drop-over'));
        cell.addEventListener('drop', (e) => {
          e.preventDefault();
          cell.classList.remove('drop-over');
          let payload = null;
          try { payload = JSON.parse(e.dataTransfer.getData('text/plain')); } catch { return; }
          if (!payload) return;
          const day = parseInt(cell.dataset.day, 10);
          const hour = parseInt(cell.dataset.hour, 10);

          if (payload.kind === 'oto') {
            const asgId = matchOto(payload.name, payload.lesson, Number(payload.mins) || 0, Number(payload.session) || 0);
            if (asgId) tryPlaceAssignment(store.assignment(asgId), day, hour, null);
          } else if (payload.kind === 'assignment') {
            tryPlaceAssignment(store.assignment(payload.id), day, hour, cell);
          } else if (payload.kind === 'placement') {
            const p = activePlacements().find((x) => x.id === payload.id);
            if (!p || (p.day === day && p.hour === hour)) return;
            const reasons = N.plan.validate(weekState(), p.assignmentId, day, hour, [p.id]);
            if (reasons.length) {
              cell.classList.add('shake');
              setTimeout(() => cell.classList.remove('shake'), 450);
              return ui.toast('Taşınamadı', reasons[0], 'error');
            }
            mutatePlacements((s) => {
              const target = s.placements.find((x) => x.id === p.id);
              if (target) { target.day = day; target.hour = hour; }
              store.log('Ders taşındı', 'calendar');
            });
          }
        });
      });

      cells.forEach((cell) => {
        cell.addEventListener('click', (e) => {
          if (e.target.closest('.lesson-chip')) return;
          const day = parseInt(cell.dataset.day, 10);
          const hour = parseInt(cell.dataset.hour, 10);
          if (planUI.armed) return tryPlaceAssignment(store.assignment(planUI.armed), day, hour, cell);
          if (planUI.mode !== 'class' && planUI.mode !== 'teacher') return;
          /* Hücrede yer varsa (30 + 30 dk) dolu görünse bile modal açılır */
          if (cell.querySelector('.lesson-chip') && cellFreeMinutes(day, hour) < 30) return;
          if (planUI.mode === 'class') openManualLesson(day, hour, entity);
          else openManualLesson(day, hour, null, entity);
        });
      });

      root.querySelectorAll('[data-assign]').forEach((item) => {
        item.addEventListener('click', () => {
          if (item.classList.contains('done')) return ui.toast('Bu dersin saatleri tamam', 'Tüm haftalık saatler yerleşti.', 'info');
          planUI.birebirMinutes = null;
          planUI.armed = planUI.armed === item.dataset.assign ? null : item.dataset.assign;
          N.app.renderCurrent();
        });
        item.addEventListener('dragstart', (e) => {
          if (item.classList.contains('done')) { e.preventDefault(); return; }
          e.dataTransfer.setData('text/plain', JSON.stringify({ kind: 'assignment', id: item.dataset.assign }));
          e.dataTransfer.effectAllowed = 'copy';
        });
      });
      root.querySelectorAll('[data-chip]').forEach((chip) => {
        chip.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/plain', JSON.stringify({ kind: 'placement', id: chip.dataset.chip }));
          e.dataTransfer.effectAllowed = 'move';
        });
      });

      // Öğretmen kartları (Ders Havuzu + Eksik Saatler)
      root.querySelectorAll('[data-pick-teacher]').forEach((b) => b.addEventListener('click', () => {
        if (planUI.mode === 'teacher') planUI.selected.teacher = b.dataset.pickTeacher;
        else planUI.teacherPick = b.dataset.pickTeacher;
        planUI.armed = null;
        N.app.renderCurrent();
      }));
      /* Öğretmen kartından WhatsApp'a program gönder */
      root.querySelectorAll('[data-wa-teacher]').forEach((b) => b.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
        const t = store.teacher(b.dataset.waTeacher);
        if (!t) return;
        if (!t.phone) return ui.toast('Telefon numarası yok', 'Öğretmeni düzenleyip telefon ekleyin', 'warn');
        if (!N.wa || !N.wa.sendTo) return;
        b.classList.add('sending');
        try {
          await N.wa.sendTo(t.phone, N.wa.paper('teacher', t), `ogretmen-${normTr(t.name)}.pdf`, `${t.name} ders programı`);
        } finally {
          b.classList.remove('sending');
        }
      }));
      // Öğretmen açılır listesi
      const planTeacher = root.querySelector('[data-plan-teacher]');
      if (planTeacher) planTeacher.addEventListener('change', () => {
        planUI.teacherPick = planTeacher.value;
        planUI.armed = null;
        N.app.renderCurrent();
      });
      // Sınıf açılır listesi + sınıf kartları (öğretmen görünümü)
      const planClass = root.querySelector('[data-plan-class]');
      if (planClass) planClass.addEventListener('change', () => {
        planUI.classPick = planClass.value;
        planUI.armed = null;
        N.app.renderCurrent();
      });
      root.querySelectorAll('[data-pick-class]').forEach((b) => b.addEventListener('click', () => {
        planUI.classPick = b.dataset.pickClass;
        planUI.armed = null;
        N.app.renderCurrent();
      }));
      // Birebir kaydı → ders eşleştir ve yerleştirmek üzere seç (tıkla) / sürükle
      root.querySelectorAll('[data-oto-name]').forEach((b) => {
        b.addEventListener('click', () => {
          matchOto(b.dataset.otoName, b.dataset.otoLesson, Number(b.dataset.otoMin) || 0, Number(b.dataset.otoSession) || 0);
        });
        b.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/plain', JSON.stringify({
            kind: 'oto',
            name: b.dataset.otoName,
            lesson: b.dataset.otoLesson,
            mins: Number(b.dataset.otoMin) || 0,
            session: Number(b.dataset.otoSession) || 0
          }));
          e.dataTransfer.effectAllowed = 'copy';
        });
      });
      // Birebir kartını WhatsApp'tan gönder (program ekranı · Birebir Listesi)
      root.querySelectorAll('[data-wa-oto-name]').forEach((b) => b.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
        const name = b.dataset.waOtoName;
        const lesson = b.dataset.waOtoLesson;
        const std = N.util.matchName(name, store.state.students);
        if (!std) return ui.toast('Öğrenci bulunamadı', name, 'warn');
        if (!std.phone) return ui.toast('Telefon numarası yok', 'Öğrenciyi düzenleyip telefon ekleyin', 'warn');
        b.classList.add('sending');
        try {
          await sendPdfTo(std.phone, N.oto.cards(name, lesson), `birebir-${normTr(name).slice(0, 24)}-${normTr(lesson)}.pdf`, `${name} · ${lesson} birebir kartı`);
        } finally {
          b.classList.remove('sending');
        }
      }));
      // Hafta gezinme: hedef haftanın kaydı yoksa mevcut hafta tüm verilerle kopyalanır
      root.querySelectorAll('[data-week]').forEach((b) => b.addEventListener('click', () => {
        if (b.disabled) return;
        const k = b.dataset.week;
        const cur = N.util.weekKey(new Date());
        if (k && k !== cur) {
          store.mutate((st) => {
            st.weekHistory = st.weekHistory || [];
            if (!st.weekHistory.some((h) => h.weekStart === k)) {
              st.weekHistory.push({ weekStart: k, placements: JSON.parse(JSON.stringify(st.placements || [])), savedAt: Date.now(), copied: true });
              st.weekHistory.sort((a, b2) => a.weekStart.localeCompare(b2.weekStart));
              store.log('Hafta kopyalandı: ' + k, 'calendar');
            }
          }, { silent: true });
          ui.toast('Hafta kopyalandı', `${N.util.fmtDate(new Date(k + 'T00:00:00'))} · tüm dersler`, 'success', 4000);
        }
        planUI.viewWeek = k && k !== cur ? k : null;
        N.app.renderCurrent();
      }));
      // Sağ paneli gizle / aç
      root.querySelectorAll('[data-side-toggle]').forEach((b) => b.addEventListener('click', () => {
        planUI.sideHidden = !planUI.sideHidden;
        N.app.renderCurrent();
      }));
      // Sağdaki kartları daralt / genişlet
      root.querySelectorAll('[data-collapse]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.collapse;
        planUI.collapsed[k] = !planUI.collapsed[k];
        N.app.renderCurrent();
      }));
    }
  };

  /* =====================================================
     RAPORLAR
     ===================================================== */
  const reportUI = { type: 'class', entity: { class: null, teacher: null, room: null }, range: { from: '', to: '' } };
  /* Raporlar · toplu gönderim seçimi (öğretmen id'leri + "ad|ders" anahtarları) */
  const sendUI = { teachers: new Set(), oto: new Set() };
  const foldUI = { birebir: false, send: false };

  const REPORT_TYPES = [
    { id: 'sheet', name: 'Çarşaf Ders Programı', sub: 'Tüm öğretmenler · gün × saat', ic: 'table' },
    { id: 'class', name: 'Sınıf Programı', sub: 'Bir şubenin haftalık programı', ic: 'cap' },
    { id: 'teacher', name: 'Öğretmen Programı', sub: 'Bir öğretmenin haftalık programı', ic: 'users' },
    { id: 'room', name: 'Derslik Programı', sub: 'Bir mekânın haftalık programı', ic: 'door' },
    { id: 'teacherSummary', name: 'Öğretmen Raporu', sub: '2 tarih arası öğrenci ders toplamı', ic: 'chart' },
    { id: 'extra', name: 'Ek Ders Çizelgesi', sub: 'Öğretmen bazında ders saatleri', ic: 'clock' },
    { id: 'summary', name: 'Genel Özet', sub: 'Tüm verilerin tek sayfa özeti', ic: 'chart' }
  ];

  function reportEntityList() {
    if (reportUI.type === 'class') return store.state.classes;
    if (reportUI.type === 'teacher') return store.state.teachers;
    if (reportUI.type === 'room') return store.state.rooms;
    return [];
  }
  function reportEntity() {
    const list = reportEntityList();
    if (!list.length) return null;
    let id = reportUI.entity[reportUI.type];
    if (!id || !list.some((x) => x.id === id)) { id = list[0].id; reportUI.entity[reportUI.type] = id; }
    return list.find((x) => x.id === id) || null;
  }

  /* ---------------- Yazdır / Excel (Progmatic · YAZDIR) ---------------- */
  function csvCell(v) {
    const t = String(v == null ? '' : v);
    return /[";\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }

  function placementMatches(p, type, entity) {
    const a = store.assignment(p.assignmentId);
    if (!a) return false;
    if (type === 'class') return a.classIds.includes(entity.id);
    if (type === 'teacher') return a.teacherId === entity.id;
    return a.roomId === entity.id;
  }

  function scopeEntities(scope) {
    const s = store.state;
    if (scope === 'classes') return s.classes.map((e) => ({ type: 'class', entity: e }));
    if (scope === 'teachers') return s.teachers.map((e) => ({ type: 'teacher', entity: e }));
    const ent = selectedEntity();
    return ent ? [{ type: planUI.mode, entity: ent }] : [];
  }

  function typeLabelOf(type) {
    return type === 'class' ? 'Sınıf' : type === 'teacher' ? 'Öğretmen' : 'Derslik';
  }

  function currentScopeLabel() {
    const ent = selectedEntity();
    return ent ? `${typeLabelOf(planUI.mode)} · ${ent.name}` : 'Seçili yok';
  }

  function exportScopeCsv(scope) {
    const s = store.state;
    const days = s.settings.days.slice(0, s.settings.activeDays);
    const lessons = N.schedule.day(s.settings).flow.filter((x) => x.kind === 'lesson');
    if (scope === 'sheet') {
      const lines = [];
      lines.push([csvCell(s.settings.school), csvCell(`${s.settings.year} Eğitim Öğretim Yılı`)].join(';'));
      lines.push([csvCell('Çarşaf Ders Programı')].join(';'));
      lines.push(['Gün', 'Saat', ...s.teachers.map((t) => csvCell(t.name))].join(';'));
      days.forEach((d, di) => {
        for (const slot of lessons) {
          const row = [csvCell(d), csvCell(`${N.schedule.fmt(slot.start)}-${N.schedule.fmt(slot.end)}`)];
          for (const t of s.teachers) {
            const cell = s.placements.filter((p) => p.day === di && p.hour === slot.hour).map((p) => {
              const a = store.assignment(p.assignmentId);
              if (!a || a.teacherId !== t.id) return '';
              const cls = (a.classIds || []).map((cid) => (store.klass(cid) || {}).name).filter(Boolean).join(',');
              return cls ? `${lessonName(a.lessonId)} (${cls})` : lessonName(a.lessonId);
            }).filter(Boolean).join(' + ');
            row.push(csvCell(cell));
          }
          lines.push(row.join(';'));
        }
      });
      const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'cersaf-ders-programi.csv';
      document.body.appendChild(link);
      link.click();
      const href = link.href;
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 4000);
      ui.toast('Excel dosyası indirildi', link.download, 'success');
      return;
    }
    const ents = scopeEntities(scope);
    if (!ents.length) return ui.toast('Dışa aktarılacak kayıt yok', '', 'warn');
    const lines = [];
    lines.push([csvCell(s.settings.school), csvCell(`${s.settings.year} Eğitim Öğretim Yılı`)].join(';'));
    for (const { type, entity } of ents) {
      lines.push('');
      lines.push([csvCell(typeLabelOf(type)), csvCell(entity.name)].join(';'));
      lines.push(['Saat', ...days].map(csvCell).join(';'));
      for (const slot of lessons) {
        const row = [`${N.schedule.fmt(slot.start)}-${N.schedule.fmt(slot.end)}`];
        const gd = s.settings.guidance;
        for (let d = 0; d < days.length; d++) {
          const cell = s.placements
            .filter((p) => p.day === d && p.hour === slot.hour && placementMatches(p, type, entity))
            .map((p) => {
              const a = store.assignment(p.assignmentId);
              if (!a) return '';
              const main = lessonName(a.lessonId);
              const second = type === 'class' ? teacherName(a.teacherId) : classNames(a.classIds);
              return second ? `${main} (${second})` : main;
            })
            .join(' + ');
          const gCell = !cell && type === 'class' && gd && gd.enabled && d === Number(gd.day) && slot.hour === Number(gd.hour) ? gd.name : '';
          row.push(cell || gCell);
        }
        lines.push(row.map(csvCell).join(';'));
      }
    }
    const name = scope === 'classes' ? 'tum-siniflar' : scope === 'teachers' ? 'tum-ogretmenler' : 'secili-program';
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `ders-programi-${name}.csv`;
    document.body.appendChild(link);
    link.click();
    const href = link.href;
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 4000);
    ui.toast('Excel dosyası indirildi', link.download, 'success');
  }

  /* Çarşaf yazdırmayı tek sayfaya otomatik sığdır */
  function fitSheetPrint(area) {
    let st = document.getElementById('sheet-print-fit');
    const paper = area.querySelector('.sheet-paper');
    if (!paper) { if (st) st.textContent = ''; return; }
    const rows = Math.max(1, Number(paper.dataset.rows) || 40);
    const paperMm = 180; // A4 yatayda varsayılan kenar boşluklarında bile taşmaz
    const headMm = 12, footMm = 5, theadMm = 8;
    const rowMm = Math.max(1.6, (paperMm - headMm - footMm - theadMm) / rows);
    const fs = Math.max(3.2, Math.min(7, rowMm * 2.6));
    const thFs = Math.max(3.2, Math.min(6, fs));
    const hideTime = rowMm < 4.2;
    if (!st) { st = document.createElement('style'); st.id = 'sheet-print-fit'; document.head.appendChild(st); }
    st.textContent = `@media print {
      #print-area .sheet-table { height: auto; flex: none; }
      #print-area .sheet-table th { height: ${theadMm}mm; max-height: ${theadMm}mm; overflow: hidden; font-size: ${thFs}px; line-height: 1.05; padding: 1px; }
      #print-area .sheet-table td,
      #print-area .sheet-table td.sh-cell,
      #print-area .sheet-table td.sh-hour-col,
      #print-area .sheet-table td.sh-day-col { height: ${rowMm}mm; max-height: ${rowMm}mm; overflow: hidden; font-size: ${fs}px; line-height: 1; padding: 0 1px; }
      #print-area .sheet-table td.sh-cell b,
      #print-area .sheet-table td.sh-cell small,
      #print-area .sheet-table td.sh-cell.sh-guide { font-size: ${fs}px; line-height: 1; white-space: nowrap; }
      #print-area .sheet-table td.sh-day-col { padding: 0; letter-spacing: 0.04em; }
      #print-area .sheet-table td.sh-hour-col { text-align: center; }
      ${hideTime ? '#print-area .sheet-table td.sh-hour-col small { display: none; }' : `#print-area .sheet-table td.sh-hour-col small { font-size: ${Math.max(3, fs - 1)}px; line-height: 1; }`}
    }`;
  }

  function printScope(scope, orient) {
    if (scope === 'sheet') return openSidePreview(paperSheet(), 'sheet', 'landscape');
    const ents = scopeEntities(scope);
    if (!ents.length) return ui.toast('Yazdırılacak kayıt yok', '', 'warn');
    const entsHtml = ents.map(({ type, entity }) => paperSchedule(type, entity)).join('');
    openSidePreview(entsHtml, scope, orient);
  }

  /* Sağ taraftan açılan ön izleme paneli */
  function openSidePreview(html, scope, orient) {
    let drawer = document.getElementById('preview-drawer');
    if (drawer) drawer.remove();
    drawer = document.createElement('div');
    drawer.id = 'preview-drawer';
    drawer.className = 'preview-drawer';
    drawer.innerHTML = `
      <div class="preview-drawer-head">
        <div>
          <b>${icon('eye')} Ön İzleme</b>
          <small>Ders programı çıktısı · ${orient === 'landscape' ? 'Yatay' : 'Dikey'}</small>
        </div>
        <div class="preview-drawer-actions">
          <button class="btn btn-ghost btn-sm" data-pv-csv>${icon('table')} Excel</button>
          <button class="btn btn-ghost btn-sm" data-pv-pdf>${icon('download')} PDF</button>
          <button class="btn btn-primary btn-sm" data-pv-print>${icon('printer')} Yazdır</button>
          <button class="btn-icon" data-pv-close aria-label="Kapat">${icon('x')}</button>
        </div>
      </div>
      <div class="preview-drawer-body">
        <div class="preview-paper">
          <div class="preview-paper-head">
            <h3>AKS · Ders Programı</h3>
            <div class="preview-paper-meta">
              <span><b>Okul:</b> ${esc(store.state.settings.school)}</span>
              <span><b>Yıl:</b> ${esc(store.state.settings.year)}</span>
              <span><b>Günler:</b> ${esc(store.state.settings.days.slice(0, store.state.settings.activeDays).join(', '))}</span>
            </div>
          </div>
          ${html}
        </div>
      </div>`;
    document.body.appendChild(drawer);
    requestAnimationFrame(() => drawer.classList.add('open'));

    const close = () => {
      drawer.classList.remove('open');
      setTimeout(() => drawer.remove(), 280);
    };
    drawer.querySelector('[data-pv-close]').addEventListener('click', close);
    drawer.querySelector('[data-pv-print]').addEventListener('click', () => {
      let area = document.getElementById('print-area');
      if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
      area.innerHTML = html;
      fitSheetPrint(area);
      let st = document.getElementById('page-orient');
      if (!st) { st = document.createElement('style'); st.id = 'page-orient'; document.head.appendChild(st); }
      st.textContent = `@media print { @page { size: A4 ${orient === 'landscape' ? 'landscape' : 'portrait'}; margin: ${orient === 'landscape' ? '8mm' : '12mm'}; } }`;
      window.print();
    });
    drawer.querySelector('[data-pv-csv]').addEventListener('click', () => exportScopeCsv(scope));
    drawer.querySelector('[data-pv-pdf]').addEventListener('click', async () => {
      if (!(window.noctis && window.noctis.exportPdf)) return ui.toast('PDF yalnızca masaüstü uygulamada', '', 'warn');
      const res = await window.noctis.exportPdf({ html, landscape: orient === 'landscape', filename: `ders-programi-${scope}-${new Date().toISOString().slice(0, 10)}.pdf` });
      pdfDone(res);
    });
    drawer.addEventListener('mousedown', (e) => { if (e.target === drawer) close(); });
  }

  function openPrintDialog() {
    const hasEnt = !!selectedEntity();
    let scope = hasEnt ? 'current' : (store.state.classes.length ? 'classes' : 'teachers');
    let orient = 'portrait';
    const btn = (group, val, label, active, disabled) =>
      `<button class="${active ? 'active' : ''}" data-${group}="${val}" ${disabled ? 'disabled' : ''}>${label}</button>`;
    ui.modal({
      title: 'Yazdır',
      sub: 'Ders programı çıktısı',
      body: `<div class="plan-section-title">Kapsam</div>
        <div class="segmented print-seg">
          ${btn('scope', 'current', `Seçili · ${esc(currentScopeLabel())}`, scope === 'current', !hasEnt)}
          ${btn('scope', 'classes', 'Tüm Sınıflar', scope === 'classes')}
          ${btn('scope', 'teachers', 'Tüm Öğretmenler', scope === 'teachers')}
          ${btn('scope', 'sheet', 'Çarşaf', scope === 'sheet')}
        </div>
        <div class="plan-section-title">Yön</div>
        <div class="segmented print-seg">
          ${btn('orient', 'portrait', 'Dikey', orient === 'portrait')}
          ${btn('orient', 'landscape', 'Yatay', orient === 'landscape')}
        </div>
        <div class="form-note" style="margin-top:14px">Çıktıya okul adı, eğitim yılı ve program başlığı dahil edilir. Birden fazla kayıt yazdırıldığında her kayıt ayrı sayfaya başlar. <b>Excel</b> düğmesi noktalı virgül ayracılı <b>.csv</b> dosyası indirir.</div>`,
      foot: `<button class="btn btn-ghost" data-close>Vazgeç</button>
        <button class="btn btn-ghost" data-csv>${icon('table')} Excel</button>
        <button class="btn btn-primary" data-do-print>${icon('printer')} Yazdır</button>`,
      onMount(wrap, close) {
        wrap.querySelectorAll('[data-scope]').forEach((b) => b.addEventListener('click', () => {
          if (b.disabled) return;
          wrap.querySelectorAll('[data-scope]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          scope = b.dataset.scope;
        }));
        wrap.querySelectorAll('[data-orient]').forEach((b) => b.addEventListener('click', () => {
          wrap.querySelectorAll('[data-orient]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          orient = b.dataset.orient;
        }));
        wrap.querySelector('[data-csv]').addEventListener('click', () => exportScopeCsv(scope));
        wrap.querySelector('[data-do-print]').addEventListener('click', () => { close(); printScope(scope, orient); });
      }
    });
  }

  function paperSheet() {
    const s = store.state;
    const days = s.settings.days.slice(0, s.settings.activeDays);
    const hours = s.settings.hoursPerDay;
    const weekMonday = N.util.weekStart(new Date());
    const teachers = s.teachers;
    const flow = N.schedule.day(s.settings).flow.filter((x) => x.kind === 'lesson');
    const timeOf = (h) => {
      const f = flow.find((x) => x.hour === h);
      return f ? `${N.schedule.fmt(f.start)}–${N.schedule.fmt(f.end)}` : `${h + 1}. saat`;
    };
    const gd = s.settings.guidance || {};

    const head = `<tr>
      <th class="sh-day-col">Gün</th>
      <th class="sh-hour-col">Saat</th>
      ${teachers.map((t) => `<th class="sh-teacher-col"><b>${esc(t.name)}</b><small>${esc(t.branch || '')}</small></th>`).join('')}
    </tr>`;

    const rows = [];
    days.forEach((d, di) => {
      for (let h = 0; h < hours; h++) {
        const isGuidance = gd.enabled && di === Number(gd.day) && h === Number(gd.hour);
        const cells = teachers.map((t) => {
          if (isGuidance) return `<td class="sh-cell sh-guide">${esc(gd.name || 'Rehberlik')}</td>`;
          const ps = s.placements.filter((p) => {
            if (p.day !== di || p.hour !== h) return false;
            const a = store.assignment(p.assignmentId);
            return a && a.teacherId === t.id;
          });
          if (!ps.length) return '<td class="sh-cell"></td>';
          const inner = ps.map((p) => {
            const a = store.assignment(p.assignmentId);
            const cls = (a.classIds || []).map((cid) => (store.klass(cid) || {}).name).filter(Boolean).join(',');
            const rm = a.roomId ? store.room(a.roomId) : null;
            return `<div class="sh-entry">
              <b class="cell-strong">${esc(cls)}</b>
              ${rm ? `<span class="cell-room">${esc(rm.name)}</span>` : ''}
              <small class="cell-lesson">${esc(lessonShort(a.lessonId))}</small>
            </div>`;
          }).join('');
          return `<td class="sh-cell filled">${inner}</td>`;
        }).join('');
        rows.push(`<tr class="sh-row ${h === 0 ? 'day-start' : ''} ${di % 2 ? 'day-alt' : ''}">${h === 0 ? `<td class="sh-day-col" rowspan="${hours}">${esc(d)}<small class="sh-day-date">${N.util.fmtDate(N.util.addDays(weekMonday, di))}</small></td>` : ''}<td class="sh-hour-col">${h + 1}<small>${timeOf(h)}</small></td>${cells}</tr>`);
      }
    });

    return `<div class="paper sheet-paper" data-rows="${days.length * hours}" data-teachers="${teachers.length}">
      <table class="sheet-table">
        <thead>${head}</thead>
        <tbody>${rows.join('')}</tbody>
      </table>
      <div class="paper-foot"><span>${esc(s.settings.school)} · Çarşaf Ders Programı</span></div>
    </div>`;
  }

  const DAY_HUES = ['#22d3ee', '#8b5cf6', '#e879f9', '#fbbf24', '#34d399', '#fb7185', '#60a5fa'];
  function paperStamp() {
    const d = new Date();
    return N.util.fmtDate(d) + ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  }

  /* Öğretmen ders programı: resmî yazı başlığı ve ekleri */
  function paperTeacherLetter(t) {
    const s = store.state;
    const dateStr = N.util.fmtDate(new Date());
    const pn = s.settings.principalName || 'Müdür';
    return `<div class="tl-head">
      <div class="tl-org"><b>T.C.</b><span>${esc(s.settings.school)}</span></div>
      <div class="tl-meta"><div>Sayı : ${dateStr}</div><div>Konu : Haftalık Ders Programı</div></div>
    </div>
    <div class="tl-greet">Sayın : <b>${esc(t.name)}</b></div>
    <div class="tl-text">${esc(s.settings.year)} Öğretim Yılında ${dateStr} tarihinden itibaren uygulanacak programda haftalık ders dağılımınız ve nöbet göreviniz aşağıya çıkartılmıştır. Bilgilerinizi ve gereğini rica eder, başarılar dilerim.</div>
    <div class="tl-sign"><b>${esc(pn)}</b><span>Müdür</span></div>`;
  }
  function paperTeacherTail(t) {
    const s = store.state;
    const asg = s.assignments.filter((a) => a.teacherId === t.id);
    const total = asg.reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
    const rows = asg.map((a) => `<tr>
      <td>${esc(classNames(a.classIds))}</td>
      <td>${esc(lessonName(a.lessonId))}</td>
      <td style="text-align:center">${Number(a.weeklyHours) || 0}</td>
      <td>${esc(a.roomId && store.room(a.roomId) ? store.room(a.roomId).name : '—')}</td>
    </tr>`).join('');
    return `<div class="tl-summary">
      <table>
        <thead><tr><th>Sınıf</th><th>Dersin Adı</th><th style="width:56px;text-align:center">HDS</th><th style="width:90px">Derslik</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4" style="text-align:center;color:#999">Atama yok</td></tr>'}</tbody>
      </table>
      <div class="tl-totals">TOPLAM : <b>${total}</b> saat</div>
      <div class="tl-foot">
        <div>Nöbet Günü ve Yeri : <b>${t.duty ? esc(t.duty) : '—'}</b></div>
        <div class="tl-receive">ASLINI ALDIM<br>Tarih ...../...../......</div>
      </div>
    </div>`;
  }

  function paperSchedule(type, entity) {
    const s = store.state;
    const days = s.settings.days.slice(0, s.settings.activeDays);
    const hours = s.settings.hoursPerDay;
    const weekMonday = N.util.weekStart(new Date());
    const flow = N.schedule.day(s.settings).flow;
    const timeOfHour = (h) => {
      const f = flow.find((x) => x.kind === 'lesson' && x.hour === h);
      return f ? `${N.schedule.fmt(f.start)}–${N.schedule.fmt(f.end)}` : '';
    };
    const rows = [];
    for (let h = 0; h < hours; h++) {
      const cells = days.map((d, di) => {
        const ps = s.placements.filter((p) => {
          if (p.day !== di || p.hour !== h) return false;
          const a = store.assignment(p.assignmentId);
          if (!a) return false;
          if (type === 'class') return a.classIds.includes(entity.id);
          if (type === 'teacher') return a.teacherId === entity.id;
          return a.roomId === entity.id;
        });
        if (!ps.length) return `<td style="background:color-mix(in srgb, ${DAY_HUES[di % 7]} 6%, #fff)"></td>`;
        const first = store.assignment(ps[0].assignmentId);
        const content = ps.map((p) => {
          const a = store.assignment(p.assignmentId);
          const rm = type !== 'room' && a.roomId ? store.room(a.roomId) : null;
          const cls = classNames(a.classIds);
          const les = p.note || lessonName(a.lessonId);
          const tea = N.util.tname(store.teacher(a.teacherId));
          /* Her raporda: üstte sınıf, ortada derslik, altta ders adı */
          const lines = type === 'room' ? [cls, tea, les] : [cls, rm ? rm.name : '', les];
          return `<div class="sched-entry" style="--lc:${lessonColor(a.lessonId)}">
            <b class="cell-strong">${esc(lines[0])}</b>
            ${lines[1] ? `<span class="cell-room">${esc(lines[1])}</span>` : ''}
            <small class="cell-lesson">${esc(lines[2] || '')}</small>
          </div>`;
        }).join('');
        return `<td class="filled sched-cell" style="--lc:${lessonColor(first.lessonId)}">${content}</td>`;
      }).join('');
      rows.push(`<tr><td class="hour"><b>${h + 1}</b><small>${timeOfHour(h)}</small></td>${cells}</tr>`);
    }
    const title = type === 'class' ? 'Sayın Sınıfım' : type === 'teacher' ? 'Sayın Öğretmenim' : 'Derslik';
    const isTeacher = type === 'teacher' && !!entity;
    return `<div class="paper">
      ${isTeacher ? paperTeacherLetter(entity) : `<div class="paper-head">
        <div class="school">${esc(s.settings.school)}</div>
        <h1>Haftalık Ders Programı</h1>
        <div class="meta">${esc(s.settings.year)} Eğitim Öğretim Yılı · ${esc(N.util.todayLabel())}</div>
      </div>
      <div class="paper-title"><h2>${title}${entity ? ' · ' + esc(entity.name) : ''}</h2></div>`}
      <table>
        <thead><tr><th style="width:34px">Saat</th>${days.map((d, di) => `<th class="th-day" style="--dh:${DAY_HUES[di % 7]}">${esc(d)}<small class="th-date">${N.util.fmtDate(N.util.addDays(weekMonday, di))}</small></th>`).join('')}</tr></thead>
        <tbody>${rows.join('')}</tbody>
      </table>
      ${isTeacher ? paperTeacherTail(entity) : ''}
      ${paperTeacherHours()}
      <div class="paper-foot"><span>${esc(s.settings.school)} · Haftalık Ders Dağıtım Çizelgesi<small class="paper-stamp">${paperStamp()}</small></span><span class="paper-brand">AKS v1.0 · Ultra Edition</span></div>
    </div>`;
  }

  function classNamesForClass(entity) {
    const c = store.state.assignments.filter((a) => a.classIds.includes(entity.id)).length;
    return `${c} ders ataması`;
  }

  function paperExtra() {
    const s = store.state;
    const rows = s.teachers.map((t) => {
      const asg = s.assignments.filter((a) => a.teacherId === t.id);
      const hours = asg.reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
      const cls = new Set();
      asg.forEach((a) => a.classIds.forEach((c) => cls.add(c)));
      return `<tr><td>${esc(t.name)}</td><td>${esc(t.branch)}</td><td style="text-align:center"><b>${hours}</b></td><td style="text-align:center">${cls.size}</td></tr>`;
    }).join('');
    const total = s.assignments.reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
    return `<div class="paper">
      <div class="paper-head">
        <div class="school">${esc(s.settings.school)}</div>
        <h1>Ek Ders Çizelgesi</h1>
        <div class="meta">${esc(s.settings.year)} Eğitim Öğretim Yılı · ${esc(N.util.todayLabel())}</div>
      </div>
      <div class="paper-title"><h2>Öğretmen Bazında Haftalık Ders Saatleri</h2><span>${s.teachers.length} öğretmen</span></div>
      <table>
        <thead><tr><th>Öğretmen</th><th>Branş</th><th style="width:90px;text-align:center">Ders Saati</th><th style="width:80px;text-align:center">Sınıf</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4" style="text-align:center;color:#999">Kayıt yok</td></tr>'}
          <tr><td colspan="2"><b>Toplam</b></td><td style="text-align:center"><b>${total}</b></td><td></td></tr>
        </tbody>
      </table>
      <div class="paper-foot"><span>${esc(s.settings.school)} · Ek Ders Çizelgesi</span></div>
    </div>`;
  }

  function paperSummary() {
    const s = store.state;
    const st = store.stats();
    const conflicts = N.plan.conflicts(s).size;
    const counts = s.placements.length;
    const rows = s.classes.map((c) => {
      const asg = s.assignments.filter((a) => a.classIds.includes(c.id));
      const hours = asg.reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
      const placed = s.placements.filter((p) => { const a = store.assignment(p.assignmentId); return a && a.classIds.includes(c.id); }).length;
      return `<tr><td>${esc(c.name)}</td><td>${esc(c.level)}</td><td style="text-align:center">${asg.length}</td><td style="text-align:center">${hours}</td><td style="text-align:center">${placed}</td></tr>`;
    }).join('');
    return `<div class="paper">
      <div class="paper-head">
        <div class="school">${esc(s.settings.school)}</div>
        <h1>Genel Özet</h1>
        <div class="meta">${esc(s.settings.year)} Eğitim Öğretim Yılı · ${esc(N.util.todayLabel())}</div>
      </div>
      <div class="paper-title"><h2>Planlama Durumu</h2><span>AKS</span></div>
      <div class="summary-list">
        <div class="summary-row"><span>Ders tanımı</span><b>${st.lessons}</b></div>
        <div class="summary-row"><span>Öğretmen</span><b>${st.teachers}</b></div>
        <div class="summary-row"><span>Sınıf</span><b>${st.classes}</b></div>
        <div class="summary-row"><span>Derslik</span><b>${st.rooms}</b></div>
        <div class="summary-row"><span>Atama</span><b>${st.assignments}</b></div>
        <div class="summary-row"><span>Toplam ders saati</span><b>${st.totalHours}</b></div>
        <div class="summary-row"><span>Yerleşen ders saati</span><b>${counts}</b></div>
        <div class="summary-row"><span>Çakışma</span><b>${conflicts}</b></div>
      </div>
      <div class="paper-title" style="margin-top:26px"><h2>Sınıf Bazında Yük</h2><span>atama · saat · yerleşen</span></div>
      <table>
        <thead><tr><th>Sınıf</th><th>Seviye</th><th style="text-align:center">Atama</th><th style="text-align:center">Saat</th><th style="text-align:center">Yerleşen</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="5" style="text-align:center;color:#999">Kayıt yok</td></tr>'}</tbody>
      </table>
      <div class="paper-foot"><span>${esc(s.settings.school)} · Genel Özet</span></div>
    </div>`;
  }

  function paperTeacherSummary() {
    const s = store.state;
    const rows = (s.otoSheet && s.otoSheet.rows) || [];
    const fromTs = reportUI.range.from ? new Date(reportUI.range.from + 'T00:00:00').getTime() : null;
    const toTs = reportUI.range.to ? new Date(reportUI.range.to + 'T23:59:59').getTime() : null;
    const filtered = rows.filter((x) => (!fromTs || x.ts >= fromTs) && (!toTs || x.ts <= toTs));
    const list = s.teachers.map((t) => {
      const branches = String(t.branch || '').split('/').map((b) => normTr(b)).filter(Boolean);
      const map = new Map();
      let total = 0;
      filtered.forEach((x) => Object.entries(x.subjects).forEach(([sub, mins]) => {
        const ns = normTr(sub);
        const hit = branches.some((b) => ns === b || ns.startsWith(b) || b.startsWith(ns) || b.includes(ns) || ns.includes(b));
        if (!hit) return;
        total += mins;
        const key = x.no || x.name;
        const cur = map.get(key) || { name: x.name, cls: x.className, mins: 0 };
        cur.mins += mins;
        if (x.className) cur.cls = x.className;
        map.set(key, cur);
      }));
      return { t, students: [...map.values()].sort((a, b) => b.mins - a.mins), total };
    }).sort((a, b) => b.total - a.total);
    const grand = list.reduce((m, x) => m + x.total, 0);
    const rangeLabel = reportUI.range.from || reportUI.range.to
      ? `${reportUI.range.from ? N.util.fmtDate(new Date(reportUI.range.from + 'T00:00:00')) : '…'} – ${reportUI.range.to ? N.util.fmtDate(new Date(reportUI.range.to + 'T00:00:00')) : '…'}`
      : 'Tüm tarihler';
    return `<div class="paper">
      <div class="paper-head">
        <div class="school">${esc(s.settings.school)}</div>
        <h1>Öğretmen Raporu</h1>
        <div class="meta">${esc(s.settings.year)} Eğitim Öğretim Yılı · ${esc(rangeLabel)} · ${esc(N.util.todayLabel())}</div>
      </div>
      <div class="paper-title"><h2>Öğrenci Ders Toplamları</h2><span>${filtered.length} kayıt · ${grand} dk</span></div>
      <table>
        <thead><tr><th>Öğretmen</th><th>Branş</th><th style="text-align:center">Öğrenci</th><th style="text-align:center">Toplam dk</th><th>Öğrenciler</th></tr></thead>
        <tbody>${list.map((x) => `<tr>
          <td>${esc(x.t.name)}</td>
          <td>${esc(x.t.branch || '—')}</td>
          <td style="text-align:center">${x.students.length}</td>
          <td style="text-align:center"><b>${x.total}</b></td>
          <td>${x.students.slice(0, 6).map((st) => `${esc(st.name)} <span style="color:#999">(${st.mins} dk)</span>`).join(' · ') || '<span style="color:#bbb">—</span>'}</td>
        </tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:#999">Kayıt yok</td></tr>'}</tbody>
      </table>
      ${rows.length ? '' : '<div class="form-note" style="margin-top:14px;color:#888">Birebir Google Sheet verisi yok. Birebir Listesi → Google Sheet\'ten Çek ile veri çekin.</div>'}
      <div class="paper-foot"><span>${esc(s.settings.school)} · Öğretmen Raporu</span></div>
    </div>`;
  }

  /* Raporlar · Birebir bölümü: her öğrenci × ders için PDF + WhatsApp gönder */
  function birebirReport() {
    const s = store.state;
    const seen = new Set();
    const rows = [];
    const push = (name, lesson, dur, cls, note) => {
      const k = normTr(name) + '|' + normTr(lesson);
      if (seen.has(k)) return;
      seen.add(k);
      rows.push({ name, lesson, dur, cls: cls || '', note: note || '' });
    };
    ((s.otoSheet && s.otoSheet.lessonGroups) || []).forEach((g) => {
      (g.students || []).forEach((st) => push(st.name, g.lesson, `${st.minutes} dk`, st.className || '', (st.notes || []).join(' · ')));
    });
    (s.oneToOne || []).forEach((e) => {
      const std = store.byId('students', e.studentId);
      const les = store.lesson(e.lessonId);
      if (!std || !les) return;
      const cls = std.classId && store.klass(std.classId) ? store.klass(std.classId).name : '';
      push(std.name, les.name, `${e.hours || 1} saat`, cls, e.note || '');
    });
    if (!rows.length) {
      return `<div class="card">
        <div class="panel-head"><div class="panel-title">${icon('link')} Birebir Listesi</div><span class="pill">0 kart</span></div>
        <div class="panel-sub" style="padding:14px">Birebir kaydı yok. Tanımlar → Birebir Listesi'nden Google Sheet çekin ya da kayıt ekleyin.</div>
      </div>`;
    }
    return `<div class="card ${foldUI.birebir ? 'folded' : ''}">
      <div class="panel-head"><div class="panel-title">${icon('link')} Birebir Listesi</div><span class="pill accent">${rows.length} kart</span><span class="panel-sub">PDF indir veya doğrudan WhatsApp'tan gönder</span><button class="panel-collapse" data-fold="birebir" title="Daralt / genişlet"></button></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Öğrenci</th><th>Ders</th><th>Süre</th><th>Sınıf</th><th>Kredi</th><th>Telefon</th><th style="text-align:right">İşlem</th></tr></thead>
        <tbody>${rows.map((r) => {
          const std = N.util.matchName(r.name, s.students);
          const phone = std ? std.phone || '' : '';
          const cred = std && N.oto && N.oto.credit ? N.oto.credit(std) : null;
          return `<tr>
            <td><div class="cell-title">${esc(r.name)}</div>${r.note ? `<div class="cell-sub">${esc(r.note)}</div>` : ''}</td>
            <td><span class="pill accent">${esc(r.lesson)}</span></td>
            <td><span class="mono">${esc(r.dur)}</span></td>
            <td>${esc(r.cls || '—')}</td>
            <td>${cred ? `<span class="mono" style="font-size:11px">${cred.total} / ${cred.remaining}</span><div class="cell-sub">toplam / kalan</div>` : '<span class="faint">—</span>'}</td>
            <td>${phone ? `<span class="mono" style="font-size:11px">${esc(phone)}</span>` : '<span class="faint">kayıtlı değil</span>'}</td>
            <td><div class="row-actions" style="justify-content:flex-end;display:flex;gap:4px">
              <button class="btn-icon" data-rb-pdf data-name="${esc(r.name)}" data-lesson="${esc(r.lesson)}" title="Birebir kartını PDF indir">${icon('download')}</button>
              <button class="btn-icon" data-rb-wa data-name="${esc(r.name)}" data-lesson="${esc(r.lesson)}" data-phone="${esc(phone)}" title="WhatsApp'tan gönder">${icon('whatsapp')}</button>
            </div></td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>
    </div>`;
  }

  /* Raporlar · Toplu Gönderim kartı: öğretmen ve birebir kayıtlarını çoklu seç, tek tıkla yolla */
  function multiSendCard() {
    const s = store.state;
    const teachers = s.teachers || [];
    const pairs = (N.oto && N.oto.pairs) ? N.oto.pairs() : [];
    const tIds = new Set(teachers.map((t) => t.id));
    sendUI.teachers.forEach((id) => { if (!tIds.has(id)) sendUI.teachers.delete(id); });
    const pKeys = new Set(pairs.map((p) => p.name + '|' + p.lesson));
    sendUI.oto.forEach((k) => { if (!pKeys.has(k)) sendUI.oto.delete(k); });
    const count = sendUI.teachers.size + sendUI.oto.size;
    const total = teachers.length + pairs.length;
    const pn = s.settings.principalName || '';
    const pp = s.settings.principalPhone || '';
    const tile = (on, attrs, who, title, sub, warn) => `<button type="button" class="send-tile ${on ? 'active' : ''}" ${attrs}>
      <span class="send-check">${icon('check')}</span>
      ${ui.avatar(who, N.gradFor(who))}
      <span class="send-tile-body"><b>${esc(title)}</b><small>${esc(sub)}</small></span>
      ${warn ? `<span class="send-warn" title="Telefon kayıtlı değil">${icon('alert')}</span>` : ''}
    </button>`;
    return `<div class="card panel send-card ${foldUI.send ? 'folded' : ''}">
      <div class="send-head">
        <div class="send-head-title">
          <span class="send-head-ic">${icon('whatsapp')}</span>
          <div><b>Toplu Gönderim</b><small>Kartları seçin, tek tıkla WhatsApp'tan gönderin</small></div>
        </div>
        <div class="send-head-actions">
          <span class="send-count ${count ? 'on' : ''}" data-send-count data-total="${total}">${count} / ${total} seçili</span>
          <button class="btn btn-primary btn-sm" data-send-many ${count ? '' : 'disabled'}>${icon('whatsapp')} Seçilenlere Gönder</button>
          <button class="panel-collapse" data-fold="send" title="Daralt / genişlet"></button>
        </div>
      </div>
      <div class="send-group">
        <div class="send-group-head">
          <span class="send-group-title">${icon('users')} Öğretmenler <i>${teachers.length}</i></span>
          <span class="send-group-tools"><button class="send-mini" data-send-all="teachers">Tümünü seç</button><button class="send-mini" data-send-none="teachers">Temizle</button></span>
        </div>
        <div class="send-tiles">${teachers.map((t) => tile(sendUI.teachers.has(t.id), `data-send-t="${t.id}"`, t.name, t.name, t.branch || 'Öğretmen', !t.phone)).join('') || '<div class="panel-sub">Öğretmen yok.</div>'}</div>
      </div>
      <div class="send-group">
        <div class="send-group-head">
          <span class="send-group-title">${icon('link')} Birebir <i>${pairs.length}</i></span>
          <span class="send-group-tools"><button class="send-mini" data-send-all="oto">Tümünü seç</button><button class="send-mini" data-send-none="oto">Temizle</button></span>
        </div>
        <div class="send-tiles">${pairs.map((p) => {
          const k = p.name + '|' + p.lesson;
          const std = N.util.matchName(p.name, s.students);
          return tile(sendUI.oto.has(k), `data-send-o="${esc(k)}"`, p.name, p.name, p.lesson, !std || !std.phone);
        }).join('') || '<div class="panel-sub">Birebir kaydı yok.</div>'}</div>
      </div>
      <div class="send-group">
        <div class="send-group-head">
          <span class="send-group-title">${icon('shield')} Yönetim</span>
          <span class="send-group-tools"><span class="send-mini" style="cursor:default">${teachers.length} öğretmen programı</span></span>
        </div>
        <div class="send-tiles">
          <button type="button" class="send-tile send-principal" data-send-principal>
            <span class="send-check send-check-static">${icon('check')}</span>
            ${ui.avatar(pn || 'Müdür', N.gradFor(pn || 'Müdür'))}
            <span class="send-tile-body"><b>Müdür${pn ? ' · ' + esc(pn) : ''}</b><small>${pp ? esc(pp) : 'telefon Ayarlar’da girilmedi'}</small></span>
            <span class="send-tile-state send-go">${icon('whatsapp')} Gönder</span>
          </button>
        </div>
      </div>
    </div>`;
  }
  N.multiSendCard = multiSendCard;

  /* Toplu gönderim kartının ortak bağlayıcısı: sidebar başlığı ve yüzen pencere kullanır */
  N.bindSendCard = function (root) {
    if (!root || !root.querySelector('[data-send-many]')) return;
    const redraw = () => {
      N.app.refreshChrome();
      if (sendPop && sendPop.open) sendPopRender();
    };
    const syncSend = () => {
      const n = sendUI.teachers.size + sendUI.oto.size;
      const pill = root.querySelector('[data-send-count]');
      if (pill) {
        pill.textContent = n + ' / ' + (pill.dataset.total || '') + ' seçili';
        pill.classList.toggle('on', n > 0);
      }
      const popPill = document.querySelector('[data-send-pop-count]');
      if (popPill) {
        popPill.textContent = n + ' seçili';
        popPill.classList.toggle('on', n > 0);
      }
      const sb = root.querySelector('[data-send-many]');
      if (sb) sb.disabled = !n;
    };
    root.querySelectorAll('[data-fold="send"]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      foldUI.send = !foldUI.send;
      redraw();
    }));
    /* Başlığa tıklayınca panel açılıp kapansın */
    root.querySelectorAll('.nav-send .send-head').forEach((h) => h.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      foldUI.send = !foldUI.send;
      redraw();
    }));
    root.querySelectorAll('[data-send-t]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.sendT;
      if (sendUI.teachers.has(id)) sendUI.teachers.delete(id); else sendUI.teachers.add(id);
      b.classList.toggle('active');
      syncSend();
    }));
    root.querySelectorAll('[data-send-o]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.sendO;
      if (sendUI.oto.has(k)) sendUI.oto.delete(k); else sendUI.oto.add(k);
      b.classList.toggle('active');
      syncSend();
    }));
    root.querySelectorAll('[data-send-all]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.sendAll === 'teachers') (store.state.teachers || []).forEach((t) => sendUI.teachers.add(t.id));
      else ((N.oto && N.oto.pairs) ? N.oto.pairs() : []).forEach((p) => sendUI.oto.add(p.name + '|' + p.lesson));
      redraw();
    }));
    root.querySelectorAll('[data-send-none]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.sendNone === 'teachers') sendUI.teachers.clear(); else sendUI.oto.clear();
      redraw();
    }));
    /* Müdür: tüm öğretmen programlarını tek tıkla gönder */
    const principalBtn = root.querySelector('[data-send-principal]');
    if (principalBtn) principalBtn.addEventListener('click', async () => {
      const st = store.state;
      const phone = st.settings.principalPhone || '';
      if (!phone) return ui.toast('Müdür telefonu yok', 'Ayarlar → Kurum Bilgileri bölümünden ekleyin', 'warn');
      if (!N.wa || !N.wa.sendTo) return ui.toast('WhatsApp yalnızca masaüstü uygulamada', '', 'warn');
      const teachers = st.teachers || [];
      if (!teachers.length) return ui.toast('Öğretmen yok', '', 'warn');
      const ok = await ui.confirm({ title: 'Müdüre gönderilsin mi?', html: `<b>${teachers.length}</b> öğretmenin ders programı tek PDF olarak <b>${esc(st.settings.principalName || 'Müdür')}</b> (${esc(phone)}) numarasına gönderilecek.` });
      if (!ok) return;
      principalBtn.disabled = true;
      try {
        const html = teachers.map((t) => paperSchedule('teacher', t)).join('');
        await sendPdfTo(phone, html, 'tum-ogretmen-programlari.pdf', 'Tüm öğretmen ders programları');
      } finally {
        principalBtn.disabled = false;
      }
    });

    const sendMany = root.querySelector('[data-send-many]');
    if (sendMany) sendMany.addEventListener('click', async () => {      if (!N.wa || !N.wa.sendTo) return ui.toast('WhatsApp yalnızca masaüstü uygulamada', '', 'warn');
      const jobs = [];
      (store.state.teachers || []).forEach((t) => { if (sendUI.teachers.has(t.id)) jobs.push({ kind: 'teacher', t }); });
      ((N.oto && N.oto.pairs) ? N.oto.pairs() : []).forEach((p) => { if (sendUI.oto.has(p.name + '|' + p.lesson)) jobs.push({ kind: 'oto', p }); });
      if (!jobs.length) return;
      sendMany.disabled = true;
      let ok = 0, skip = 0;
      for (let i = 0; i < jobs.length; i++) {
        const j = jobs[i];
        ui.toast('Gönderiliyor…', `${i + 1} / ${jobs.length}`, 'info', 2000);
        if (j.kind === 'teacher') {
          if (!j.t.phone) { skip++; continue; }
          await sendPdfTo(j.t.phone, paperSchedule('teacher', j.t), `ogretmen-${normTr(j.t.name)}.pdf`, `${j.t.name} ders programı`);
        } else {
          const std = N.util.matchName(j.p.name, store.state.students);
          if (!std || !std.phone) { skip++; continue; }
          await sendPdfTo(std.phone, N.oto.cards(j.p.name, j.p.lesson), `birebir-${normTr(j.p.name).slice(0, 24)}-${normTr(j.p.lesson)}.pdf`, `${j.p.name} · ${j.p.lesson} birebir kartı`);
        }
        ok++;
      }
      sendMany.disabled = false;
      ui.toast('Toplu gönderim bitti', `${ok} gönderildi${skip ? ` · ${skip} atlandı (telefon yok)` : ''}`, skip ? 'warn' : 'success', 6000);
    });
  };

  /* --- Toplu Gönderim · bağımsız yüzen pencere ---
     Sidebar'da yalnızca başlık kalır; tıklayınca kart ayrı bir panel (pencere) olarak açılır. */
  const sendPop = { el: null, open: false };
  function sendPopRender() {
    if (!sendPop.el) {
      sendPop.el = document.createElement('div');
      sendPop.el.id = 'sendPop';
      document.body.appendChild(sendPop.el);
    }
    sendPop.el.innerHTML = sendPop.open
      ? `<div class="send-pop" role="dialog" aria-label="Toplu Gönderim">
           <div class="send-pop-bar">
             <span class="send-pop-title">${icon('whatsapp')} Toplu Gönderim</span>
             <span class="send-count ${sendUI.teachers.size + sendUI.oto.size ? 'on' : ''}" data-send-pop-count>${sendUI.teachers.size + sendUI.oto.size} seçili</span>
             <button class="send-pop-close" data-send-pop-close title="Kapat">${icon('x')}</button>
           </div>
           <div class="send-pop-body">${multiSendCard()}</div>
         </div>`
      : '';
    if (!sendPop.open) return;
    const closeBtn = sendPop.el.querySelector('[data-send-pop-close]');
    if (closeBtn) closeBtn.addEventListener('click', () => N.sendPop.close());
    N.bindSendCard(sendPop.el);
    /* Dışarı tıklayınca kapansın */
    setTimeout(() => {
      if (sendPop.away) document.removeEventListener('mousedown', sendPop.away);
      sendPop.away = (e) => {
        if (!sendPop.open || !sendPop.el) return;
        if (sendPop.el.contains(e.target)) return;
        if (e.target.closest && e.target.closest('[data-send-pop-toggle]')) return;
        N.sendPop.close();
      };
      document.addEventListener('mousedown', sendPop.away);
    }, 0);
  }
  N.sendPop = {
    isOpen: () => sendPop.open,
    toggle() { sendPop.open = !sendPop.open; sendPopRender(); N.app.refreshChrome(); },
    open() { if (!sendPop.open) { sendPop.open = true; sendPopRender(); N.app.refreshChrome(); } },
    close() {
      if (!sendPop.open) return;
      sendPop.open = false;
      if (sendPop.away) { document.removeEventListener('mousedown', sendPop.away); sendPop.away = null; }
      sendPopRender();
      N.app.refreshChrome();
    },
    count: () => sendUI.teachers.size + sendUI.oto.size
  };

  N.views.reports = {
    render() {
      const entity = reportEntity();
      const types = REPORT_TYPES.map((t) => `<button class="report-type ${reportUI.type === t.id ? 'active' : ''}" data-type="${t.id}">
        <span class="rt-icon">${icon(t.ic)}</span>
        <span><b>${t.name}</b><small>${t.sub}</small></span>
      </button>`).join('');

      let paper = '';
      if (['class', 'teacher', 'room'].includes(reportUI.type)) {
        paper = entity ? paperSchedule(reportUI.type, entity) : ui.empty({ ic: 'printer', title: 'Yazdırılacak kayıt yok', text: 'Bu rapor için önce ilgili tanımı ekleyin.' });
      } else if (reportUI.type === 'sheet') paper = paperSheet();
      else if (reportUI.type === 'teacherSummary') paper = paperTeacherSummary();
      else if (reportUI.type === 'extra') paper = paperExtra();
      else paper = paperSummary();

      const selectable = ['class', 'teacher', 'room'].includes(reportUI.type);
      return `<section class="view" data-view="reports">
        <div class="report-types report-types-row">${types}</div>
        <div class="rep-section"><span class="rep-eyebrow">Önizleme</span><span class="rep-line"></span><span class="rep-count">A4 · yazdırmaya hazır</span><button class="btn btn-primary btn-sm" data-print>${icon('printer')} Yazdır</button></div>
            <div class="paper-wrap">
            ${selectable ? `<div class="paper-toolbar">
              <span class="pill"><span class="dot"></span>${reportUI.type === 'class' ? 'Sınıf' : reportUI.type === 'teacher' ? 'Öğretmen' : 'Derslik'}</span>
              <select class="select" data-report-entity>${reportEntityList().map((x) => `<option value="${x.id}" ${entity && x.id === entity.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
              ${!reportEntityList().length ? '<span class="faint" style="font-size:11px">Kayıt yok</span>' : ''}
              ${entity && reportUI.type !== 'room' ? `<button class="btn btn-ghost btn-sm" data-wa-report title="${reportUI.type === 'class' ? 'Sınıf programını WhatsApp grubuna gönder' : 'Öğretmen programını WhatsApp\'tan gönder'}">${icon('whatsapp')} WhatsApp</button>` : ''}
            </div>` : reportUI.type === 'teacherSummary' ? `<div class="paper-toolbar">
              <span class="pill"><span class="dot"></span>Tarih Aralığı</span>
              <input class="input" type="date" data-range-from value="${esc(reportUI.range.from)}" style="height:34px;width:auto" />
              <span class="faint">–</span>
              <input class="input" type="date" data-range-to value="${esc(reportUI.range.to)}" style="height:34px;width:auto" />
              <button class="btn btn-ghost btn-sm" data-range-clear>${icon('refresh')} Tümü</button>
            </div>` : ''}
            <div data-paper>${paper}</div>
            </div>
      </section>`;
    },
    bind(root) {
      root.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => {
        reportUI.type = b.dataset.type;
        N.app.renderCurrent();
      }));
      root.querySelectorAll('[data-fold]').forEach((b) => b.addEventListener('click', () => {
        foldUI[b.dataset.fold] = !foldUI[b.dataset.fold];
        N.app.renderCurrent();
      }));
      const sel = root.querySelector('[data-report-entity]');
      if (sel) sel.addEventListener('change', () => {
        reportUI.entity[reportUI.type] = sel.value;
        N.app.renderCurrent();
      });
      const waRep = root.querySelector('[data-wa-report]');
      if (waRep) waRep.addEventListener('click', async () => {
        const ent = reportEntity();
        if (!ent) return;
        waRep.disabled = true;
        try {
          if (reportUI.type === 'teacher') {
            if (!ent.phone) return ui.toast('Telefon numarası yok', 'Öğretmeni düzenleyip telefon ekleyin', 'warn');
            await sendPdfTo(ent.phone, paperSchedule('teacher', ent), `ogretmen-${normTr(ent.name)}.pdf`, `${ent.name} ders programı`);
          } else if (reportUI.type === 'class') {
            await sendClassToGroup(ent);
          }
        } finally {
          waRep.disabled = false;
        }
      });
      const rf = root.querySelector('[data-range-from]');
      const rt = root.querySelector('[data-range-to]');
      if (rf) rf.addEventListener('change', () => { reportUI.range.from = rf.value; N.app.renderCurrent(); });
      if (rt) rt.addEventListener('change', () => { reportUI.range.to = rt.value; N.app.renderCurrent(); });
      const rc = root.querySelector('[data-range-clear]');
      if (rc) rc.addEventListener('click', () => { reportUI.range = { from: '', to: '' }; N.app.renderCurrent(); });
      /* Birebir bölümü: PDF ve WhatsApp gönder */
      root.querySelectorAll('[data-rb-pdf]').forEach((b) => b.addEventListener('click', async () => {
        if (!(window.noctis && window.noctis.exportPdf)) return ui.toast('PDF yalnızca masaüstü uygulamada', '', 'warn');
        b.disabled = true;
        const res = await window.noctis.exportPdf({ html: N.oto.cards(b.dataset.name, b.dataset.lesson), landscape: false, filename: `birebir-${normTr(b.dataset.name).slice(0, 24)}-${normTr(b.dataset.lesson)}.pdf` });
        b.disabled = false;
        pdfDone(res, 'Birebir kartı hazır');
      }));
      root.querySelectorAll('[data-rb-wa]').forEach((b) => b.addEventListener('click', async () => {
        const phone = b.dataset.phone || '';
        if (!phone) return ui.toast('Telefon numarası yok', 'Öğrenciyi düzenleyip telefon ekleyin', 'warn');
        b.disabled = true;
        try {
          await sendPdfTo(phone, N.oto.cards(b.dataset.name, b.dataset.lesson), `birebir-${normTr(b.dataset.name).slice(0, 24)}-${normTr(b.dataset.lesson)}.pdf`, `${b.dataset.name} · ${b.dataset.lesson} birebir kartı`);
        } finally {
          b.disabled = false;
        }
      }));
      /* Toplu gönderim kartı artık sol panelde (sidebar) — N.bindSendCard bağlar */

      root.querySelector('[data-print]').addEventListener('click', () => {
        const paper = root.querySelector('.paper');
        if (!paper) return ui.toast('Yazdırılacak içerik yok', '', 'warn');
        let area = document.getElementById('print-area');
        if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
        area.innerHTML = paper.outerHTML;
        fitSheetPrint(area);
        let st = document.getElementById('page-orient');
        if (!st) { st = document.createElement('style'); st.id = 'page-orient'; document.head.appendChild(st); }
        const landscape = reportUI.type === 'sheet';
        st.textContent = `@media print { @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: ${landscape ? '8mm' : '12mm'}; } }`;
        window.print();
        setTimeout(() => { area.innerHTML = ''; }, 400);
      });
    }
  };

  N.reportsFocus = (type, id) => {
    if (!['class', 'teacher', 'room'].includes(type)) return;
    reportUI.type = type;
    reportUI.entity[type] = id;
  };

  /* =====================================================
     AYARLAR
     ===================================================== */
  const ACCENTS = [
    { id: 'aurora', name: 'Aurora', c: 'linear-gradient(135deg,#22d3ee,#8b5cf6,#e879f9)' },
    { id: 'magma', name: 'Magma', c: 'linear-gradient(135deg,#fb7185,#f59e0b,#e879f9)' },
    { id: 'emerald', name: 'Zümrüt', c: 'linear-gradient(135deg,#a3e635,#22d3ee,#34d399)' },
    { id: 'sapphire', name: 'Safir', c: 'linear-gradient(135deg,#60a5fa,#22d3ee,#818cf8)' }
  ];
  const settingsUI = { tab: 'genel' };
  const monthUI = { from: '', to: '' };

  /* ---------- Toplu Atama (profesyonel): Kaynak → Hedef ---------- */
  const BULK_OPS = [
    { id: 'student-class', ic: 'user', label: 'Öğrenci → Sınıf', src: 'students', srcLabel: 'Öğrenciler', tgt: 'classes', tgtLabel: 'Hedef Sınıf' },
    { id: 'class-room', ic: 'door', label: 'Sınıf → Derslik', src: 'classes', srcLabel: 'Sınıflar', tgt: 'rooms', tgtLabel: 'Hedef Derslik' },
    { id: 'lesson-teacher', ic: 'book', label: 'Derse Öğretmen Ata', src: 'lessons', srcLabel: 'Dersler', tgt: 'teachers', tgtLabel: 'Hedef Öğretmen', ctx: 'class', ctxLabel: 'Sınıf' },
    { id: 'student-teacher', ic: 'link', label: 'Öğrenci → Öğretmen (Birebir)', src: 'students', srcLabel: 'Öğrenciler', tgt: 'teachers', tgtLabel: 'Hedef Öğretmen', ctx: 'lesson', ctxLabel: 'Ders' }
  ];
  const bulkUI = { op: 'student-class', target: '', ctx: '', q: '', sel: [] };

  function bulkOp() { return BULK_OPS.find((o) => o.id === bulkUI.op) || BULK_OPS[0]; }

  function bulkList(op) {
    const s = store.state;
    const arr = s[op.src] || [];
    return arr.map((x) => {
      let sub = '';
      if (op.src === 'students') { const c = store.klass(x.classId); sub = c ? c.name : 'sınıfsız'; if (x.number) sub += ` · No ${x.number}`; }
      else if (op.src === 'classes') sub = x.level || 'seviye yok';
      else if (op.src === 'lessons') sub = `${x.weeklyHours || 1} saat/hafta`;
      return { id: x.id, name: x.name, sub };
    });
  }

  function bulkVisible(op) {
    const q = (bulkUI.q || '').toLocaleLowerCase('tr').trim();
    const all = bulkList(op);
    if (!q) return all;
    return all.filter((i) => i.name.toLocaleLowerCase('tr').includes(q) || (i.sub || '').toLocaleLowerCase('tr').includes(q));
  }

  function bulkCard() {
    const s = store.state;
    const op = bulkOp();
    const targets = s[op.tgt] || [];
    if (!targets.some((t) => t.id === bulkUI.target)) bulkUI.target = targets[0] ? targets[0].id : '';
    const ctxList = op.ctx === 'class' ? (s.classes || []) : op.ctx === 'lesson' ? (s.lessons || []) : [];
    if (op.ctx && !ctxList.some((c) => c.id === bulkUI.ctx)) bulkUI.ctx = ctxList[0] ? ctxList[0].id : '';
    const items = bulkVisible(op);
    const nSel = bulkUI.sel.length;
    const allOn = items.length > 0 && items.every((i) => bulkUI.sel.includes(i.id));

    return `
      <div class="panel-head"><div class="panel-title">${icon('layers')} Toplu Atama</div></div>
      <div class="setting-info" style="margin-bottom:10px"><b>Kaynak → Hedef</b><small>İşlemi seçin · kayıtları işaretleyin · hedefi seçin · uygulayın.</small></div>

      <div class="bulk-ops">${BULK_OPS.map((o) => `<button type="button" class="bulk-op ${o.id === bulkUI.op ? 'active' : ''}" data-bulk-op="${o.id}">${icon(o.ic)}<span>${esc(o.label)}</span></button>`).join('')}</div>

      ${op.ctx ? `<div class="field" style="margin:0"><label>${op.ctxLabel}</label>
        <select class="select" data-bulk-ctx>${ctxList.map((c) => `<option value="${c.id}" ${c.id === bulkUI.ctx ? 'selected' : ''}>${esc(c.name)}</option>`).join('') || '<option value="">Kayıt yok</option>'}</select></div>` : ''}

      <div class="field" style="margin:0"><label>${op.tgtLabel}</label>
        <select class="select" data-bulk-target>${targets.map((t) => `<option value="${t.id}" ${t.id === bulkUI.target ? 'selected' : ''}>${esc(t.name)}</option>`).join('') || '<option value="">Kayıt yok</option>'}</select></div>

      <div class="bulk-src">
        <div class="bulk-src-head">
          <input class="input" data-bulk-q placeholder="${esc(op.srcLabel)} içinde ara…" value="${esc(bulkUI.q)}" />
          <span class="bulk-count" data-bulk-count>${nSel}/${(s[op.src] || []).length}</span>
        </div>
        <div class="bulk-tools">
          <button type="button" class="bulk-tool ${allOn ? 'on' : ''}" data-bulk-all>${icon('check')} Tümünü seç</button>
          <button type="button" class="bulk-tool" data-bulk-none>${icon('x')} Temizle</button>
        </div>
        <div class="bulk-items" data-bulk-items>
          ${items.map((i) => `<label class="bulk-item ${bulkUI.sel.includes(i.id) ? 'on' : ''}">
            <input type="checkbox" data-bulk-item="${i.id}" ${bulkUI.sel.includes(i.id) ? 'checked' : ''} />
            <span class="bulk-item-txt"><b>${esc(i.name)}</b><small>${esc(i.sub)}</small></span>
          </label>`).join('') || `<div class="bulk-empty">Eşleşen kayıt yok.</div>`}
        </div>
      </div>

      <button type="button" class="btn btn-primary" data-bulk-run ${nSel ? '' : 'disabled'}>${icon('check')} <span data-bulk-run-label>${nSel ? `${nSel} kayda uygula` : 'Kayıt seçin'}</span></button>`;
  }

  const SETTING_TABS = [
    { id: 'genel', name: 'Genel', ic: 'cap' },
    { id: 'zaman', name: 'Zaman', ic: 'clock' },
    { id: 'gorunum', name: 'Görünüm', ic: 'palette' },
    { id: 'islemler', name: 'İşlemler', ic: 'layers' },
    { id: 'veri', name: 'Veri', ic: 'db' }
  ];

  function scheduleNote(st) {
    try {
      const day = N.schedule.day(st);
      const labels = N.schedule.labels(st);
      const first = labels[0] ? labels[0].start : '—';
      const last = labels[labels.length - 1] ? labels[labels.length - 1].end : '—';
      const lunch = day.flow.find((x) => x.kind === 'lunch');
      const evx = day.flow.find((x) => x.kind === 'evening');
      const parts = [`${labels.length} seans · ${first}–${last}`, `Ders ${day.lesson} dk`];
      if (day.brk > 0) parts.push(`Mola ${day.brk} dk`);
      if (lunch) parts.push(`Öğle ${N.schedule.fmt(lunch.start)}–${N.schedule.fmt(lunch.end)}`);
      if (evx) parts.push(`Akşam ${N.schedule.fmt(evx.start)}–${N.schedule.fmt(evx.end)}`);
      parts.push(day.manual ? 'manuel saatler' : 'otomatik yerleşim');
      return parts.join(' · ');
    } catch { return ''; }
  }

  N.views.settings = {
    render() {
      const s = store.state;
      const days = N.DAYS;
      const g = s.settings.guidance || {};
      const cfg = s.settings;
      const manual = N.schedule.validSlots(cfg);
      const hours = Number(cfg.hoursPerDay) || 8;
      const ev = cfg.evening || {};
      const evOn = (Number(ev.after) || 0) > 0;
      const evPos = Number(ev.after) || Number(ev.pos) || 5;
      const lunchAfter = Number(cfg.lunchAfter) || 0;
      const slotOpts = (sel, zeroLabel) =>
        (zeroLabel ? `<option value="0" ${sel === 0 ? 'selected' : ''}>${zeroLabel}</option>` : '') +
        Array.from({ length: hours }, (_, i) => `<option value="${i + 1}" ${sel === i + 1 ? 'selected' : ''}>${i + 1}. seansın ardından</option>`).join('');
      const timeline = N.schedule.day(cfg).flow.map((f) => {
        const dur = f.end - f.start;
        if (f.kind === 'lesson') {
          return `<div class="tl-node">
            <span class="tl-dot">${f.hour + 1}</span>
            <div class="tl-card">
              <div class="tl-meta"><b>${f.hour + 1}. Seans</b><small>${dur} dk</small><span class="tl-chip ${manual ? 'man' : 'auto'}">${manual ? 'manuel' : 'otomatik'}</span></div>
              <div class="tl-times">
                <label class="tl-time"><span>Başlangıç</span><input type="time" data-slot="${f.hour}" data-part="start" value="${N.schedule.fmt(f.start)}" /></label>
                <span class="tl-arrow">${icon('arrow')}</span>
                <label class="tl-time"><span>Bitiş</span><input type="time" data-slot="${f.hour}" data-part="end" value="${N.schedule.fmt(f.end)}" /></label>
              </div>
            </div>
          </div>`;
        }
        if (f.kind === 'lunch' || f.kind === 'evening') {
          const isEv = f.kind === 'evening';
          return `<div class="tl-gap ${isEv ? 'evening' : 'lunch'}">
            <span class="tl-gap-dot">${icon(isEv ? 'moon' : 'sun')}</span>
            <div class="tl-gap-card">
              <b>${isEv ? 'Akşam Arası' : 'Öğle Arası'}</b>
              <span class="tl-gap-time">${N.schedule.fmt(f.start)} – ${N.schedule.fmt(f.end)}</span>
              <span class="gap-dur">${dur} dk</span>
            </div>
          </div>`;
        }
        if (dur <= 0) return '';
        return `<div class="tl-gap"><span class="tl-gap-dot"></span><div class="tl-gap-card thin"><span>${dur} dk mola</span></div></div>`;
      }).join('');
      /* Öğretmen aylık ders toplamı · yazılan haftalardan, 2 tarih arası */
      const monthNames = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
      const pad2 = (n) => String(n).padStart(2, '0');
      if (!monthUI.from || !monthUI.to) {
        const t0 = new Date();
        monthUI.from = `${t0.getFullYear()}-${pad2(t0.getMonth() + 1)}-01`;
        const t1 = new Date(t0.getFullYear(), t0.getMonth() + 2, 0);
        monthUI.to = `${t1.getFullYear()}-${pad2(t1.getMonth() + 1)}-${pad2(t1.getDate())}`;
      }
      const rangeFrom = new Date(monthUI.from + 'T00:00:00');
      const rangeTo = new Date(monthUI.to + 'T00:00:00');
      const monthCols = [];
      if (!isNaN(rangeFrom) && !isNaN(rangeTo) && rangeTo >= rangeFrom) {
        for (let d = new Date(rangeFrom.getFullYear(), rangeFrom.getMonth(), 1); d <= rangeTo; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
          monthCols.push({ key: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`, label: monthNames[d.getMonth()].slice(0, 3) + ' ' + String(d.getFullYear()).slice(2) });
        }
      }
      /* Haftalar: geçmiş + gelecek kopyalar + bu hafta (canlı) */
      const weekMap = new Map();
      (s.weekHistory || []).forEach((h) => weekMap.set(h.weekStart, h.placements || []));
      weekMap.set(N.util.weekKey(new Date()), s.placements || []);
      const written = new Map();
      weekMap.forEach((plc, wk) => {
        const mk = wk.slice(0, 7);
        plc.forEach((p) => {
          const a = store.assignment(p.assignmentId);
          if (!a || !a.teacherId) return;
          const row = written.get(a.teacherId) || {};
          row[mk] = (row[mk] || 0) + 1;
          written.set(a.teacherId, row);
        });
      });
      const monthRows = (s.teachers || []).map((t) => {
        const w = written.get(t.id) || {};
        const vals = monthCols.map((c) => w[c.key] || 0);
        return { t, vals, total: vals.reduce((m, x) => m + x, 0) };
      }).sort((a, b) => b.total - a.total);
      const monthTotals = monthCols.map((c, i) => monthRows.reduce((m, x) => m + x.vals[i], 0));
      const grandTotal = monthTotals.reduce((m, x) => m + x, 0);
      const monthlyCard = `<div class="card panel" data-stab="veri">
        <div class="panel-head"><div class="panel-title">${icon('chart')} Öğretmen Aylık Ders Toplamı</div><span class="pill accent">${monthCols.length} ay</span></div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px">
          <input class="input" type="date" data-month-from value="${monthUI.from}" style="height:34px;width:auto" />
          <span class="faint">–</span>
          <input class="input" type="date" data-month-to value="${monthUI.to}" style="height:34px;width:auto" />
        </div>
        <div class="table-wrap"><table class="data-table mini">
          <thead><tr><th>Öğretmen</th>${monthCols.map((c) => `<th style="text-align:center">${c.label}</th>`).join('')}<th style="text-align:center">Toplam</th></tr></thead>
          <tbody>${monthRows.map((x) => `<tr><td>${esc(N.util.tname(x.t))}</td>${x.vals.map((v) => `<td class="mono" style="text-align:center"><b>${v}</b></td>`).join('')}<td class="mono" style="text-align:center">${x.total}</td></tr>`).join('') || '<tr><td colspan="2" class="faint">Öğretmen yok</td></tr>'}
            <tr><td><b>Toplam</b></td>${monthTotals.map((v) => `<td class="mono" style="text-align:center"><b>${v}</b></td>`).join('')}<td class="mono" style="text-align:center"><b>${grandTotal}</b></td></tr>
          </tbody>
        </table></div>
        <div class="form-note" style="margin-top:8px">Yazılan haftalardan toplanır: her haftanın dersleri kendi ayına eklenir (2 hafta yazıldıysa 2 hafta; 3. hafta girilince o da eklenir).</div>
      </div>`;

      return `<section class="view" data-view="settings">
        ${head('Ayarlar', 'Kurum bilgileri, zaman yapısı, görünüm ve veri yönetimi', '', 'Sistem')}
        <div class="settings-tabs">${SETTING_TABS.map((t) => `<button class="settings-tab ${settingsUI.tab === t.id ? 'active' : ''}" data-stab-btn="${t.id}">${icon(t.ic)} ${t.name}</button>`).join('')}</div>
        <div class="settings-grid" data-active="${settingsUI.tab}">
          <div class="card panel" data-stab="genel">
            <div class="panel-head"><div class="panel-title">${icon('cap')} Kurum Bilgileri</div></div>
            <div class="field" style="margin-bottom:14px"><label>Kurum Adı</label><input class="input" data-setting="school" value="${esc(s.settings.school)}" /></div>
            <div class="field" style="margin-bottom:14px"><label>Eğitim Öğretim Yılı</label><input class="input" data-setting="year" value="${esc(s.settings.year)}" /></div>
            <div class="field" style="margin-bottom:14px"><label>Müdür Adı</label><input class="input" data-setting="principalName" value="${esc(s.settings.principalName || '')}" placeholder="örn. Ahmet Yılmaz" /></div>
            <div class="field"><label>Müdür Telefonu</label><input class="input" data-setting="principalPhone" data-phone-input value="${esc(s.settings.principalPhone || '')}" placeholder="0555 000 00 00" /></div>
          </div>

          <div class="card panel panel-zaman" data-stab="zaman">
            <div class="panel-head">
              <div class="panel-title">${icon('clock')} Zaman Yapısı</div>
              <span class="mode-badge ${manual ? 'man' : 'auto'}">${manual ? 'MANUEL' : 'OTOMATİK'}</span>
            </div>

            <div class="rhythm-card">
              <div class="rhythm-item main">
                <span class="rhythm-label">Gün başlangıcı</span>
                <input class="time-big" type="time" data-setting="dayStart" value="${esc(cfg.dayStart || '08:30')}" />
              </div>
              <div class="rhythm-item">
                <span class="rhythm-label">Ders süresi</span>
                <div class="num-unit"><input class="input" type="number" min="10" max="120" step="5" data-setting="lessonMin" value="${Number(cfg.lessonMin) || 40}" /><span>dk</span></div>
              </div>
              <div class="rhythm-item">
                <span class="rhythm-label">Mola</span>
                <div class="num-unit"><input class="input" type="number" min="0" max="60" step="5" data-setting="breakMin" value="${Number(cfg.breakMin) || 0}" /><span>dk</span></div>
              </div>
            </div>

            <div class="aralar">
              <div class="aralar-row">
                <span class="ar-icon sun">${icon('sun')}</span>
                <div class="ar-info"><b>Öğle arası</b><small>Seansları öğle molasıyla böler</small></div>
                <select class="select sel-sm" data-setting="lunchAfter">${slotOpts(lunchAfter, 'Yok')}</select>
                <div class="num-unit"><input class="input" type="number" min="0" max="180" step="5" data-setting="lunchMin" value="${Number(cfg.lunchMin) || 30}" ${lunchAfter ? '' : 'disabled'} /><span>dk</span></div>
              </div>
              <div class="aralar-row">
                <span class="ar-icon moon">${icon('moon')}</span>
                <div class="ar-info"><b>Akşam arası</b><small>Akşam programında seansları bölen mola</small></div>
                <label class="switch"><input type="checkbox" data-ev ${evOn ? 'checked' : ''} /><span></span></label>
                <select class="select sel-sm" data-setting="eveningAfter" ${evOn ? '' : 'disabled'}>${slotOpts(evPos, null)}</select>
                <div class="num-unit"><input class="input" type="number" min="0" max="180" step="5" data-setting="eveningMin" value="${Number(ev.min) || 20}" ${evOn ? '' : 'disabled'} /><span>dk</span></div>
              </div>
            </div>

            <div class="tl-head"><span>SEANS SAATLERİ</span><small>${manual ? 'elle düzenlendi' : 'ilk saati girin — diğerleri otomatik yerleşir'}</small></div>
            <div class="timeline">${timeline}</div>
            <div class="tl-actions">
              <button class="btn btn-ghost btn-sm" data-auto-calc>${icon('refresh')} Otomatik Hesapla</button>
              <span class="tl-hint">${manual ? 'Ritmi değiştirip yeniden hesaplamak için Otomatik Hesapla’ya basın.' : 'Bir seansın saatini değiştirin — sonrakiler kendiliğinden yerleşir.'}</span>
            </div>

            <div class="setting-row">
              <div class="setting-info"><b>Günlük ders saati</b><small>Programın bir günde kaç saat süreceğini belirler.</small></div>
              <div class="stepper" data-stepper="hoursPerDay"><button data-step="-1">−</button><span class="val">${s.settings.hoursPerDay}</span><button data-step="1">+</button></div>
            </div>
            <div class="setting-row">
              <div class="setting-info"><b>Sınıf günlük limiti</b><small>Yeni sınıflar için varsayılan günlük ders sınırı.</small></div>
              <div class="stepper" data-stepper="classDailyMax"><button data-step="-1">−</button><span class="val">${s.settings.classDailyMax}</span><button data-step="1">+</button></div>
            </div>
            <div class="setting-row" style="align-items:flex-start">
              <div class="setting-info"><b>Aktif günler</b><small>Program ${s.settings.activeDays} gün üzerine kurulu. Gün eklemek için tıklayın.</small></div>
              <div class="day-chips">${days.map((d, i) => `<button class="day-chip ${i < s.settings.activeDays ? 'on' : ''}" data-day="${i}">${esc(N.DAYS_SHORT[i] || d.slice(0, 3))}</button>`).join('')}</div>
            </div>
            <div class="form-note" id="schedulePreview">${scheduleNote(s.settings)}</div>
          </div>

          <div class="card panel" data-stab="genel">
            <div class="panel-head"><div class="panel-title">${icon('users')} Rehberlik Dersi</div></div>
            <div class="setting-row">
              <div class="setting-info"><b>Rehberlik aktif</b><small>Belirlenen saat tüm sınıflarda rehberlik olarak ayrılır; otomatik planlama ve elle yerleştirme o saate ders koymaz.</small></div>
              <span class="switch"><input type="checkbox" data-guidance="enabled" ${g.enabled ? 'checked' : ''}><span></span></span>
            </div>
            <div class="setting-row">
              <div class="setting-info"><b>Dersin adı</b><small>Program tablosunda görünecek başlık.</small></div>
              <input class="input" data-guidance="name" value="${esc(g.name || 'Rehberlik')}" ${g.enabled ? '' : 'disabled'} />
            </div>
            <div class="setting-row">
              <div class="setting-info"><b>Gün</b><small>Rehberliğin yapılacağı gün.</small></div>
              <select class="select" data-guidance="day" ${g.enabled ? '' : 'disabled'}>
                ${days.slice(0, s.settings.activeDays).map((d, i) => `<option value="${i}" ${Number(g.day) === i ? 'selected' : ''}>${esc(d)}</option>`).join('')}
              </select>
            </div>
            <div class="setting-row">
              <div class="setting-info"><b>Saat</b><small>Hangi ders saati (1 = ilk saat).</small></div>
              <select class="select" data-guidance="hour" ${g.enabled ? '' : 'disabled'}>
                ${Array.from({ length: s.settings.hoursPerDay }, (_, i) => `<option value="${i}" ${Number(g.hour) === i ? 'selected' : ''}>${i + 1}. saat</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="card panel" data-stab="gorunum">
            <div class="panel-head"><div class="panel-title">${icon('palette')} Görünüm</div></div>
            <div class="setting-row" style="padding-top:0">
              <div class="setting-info"><b>Tema</b><small>Açık gündüz teması ya da neon gece.</small></div>
              <div class="choice-row">
                <button class="choice ${s.settings.theme === 'dark' ? 'active' : ''}" data-theme-opt="dark">${icon('moon')} Gece</button>
                <button class="choice ${s.settings.theme !== 'dark' ? 'active' : ''}" data-theme-opt="light">${icon('sun')} Gündüz</button>
              </div>
            </div>
            <div class="setting-info" style="margin:14px 0 12px"><b>Vurgu paleti</b><small>Arayüzün ışıltı rengi.</small></div>
            <div class="swatches">
              ${ACCENTS.map((a) => `<button class="swatch ${s.settings.accent === a.id ? 'active' : ''}" data-accent="${a.id}" title="${a.name}" style="background:${a.c};color:${a.c};width:38px;height:38px;border-radius:11px"></button>`).join('')}
            </div>
            <div class="form-note" style="margin-top:10px">${ACCENTS.find((a) => a.id === s.settings.accent)?.name || 'Aurora'} paleti aktif.</div>

            <div class="setting-row">
              <div class="setting-info"><b>Öğretmen adlarını kısalt</b><small>Programda ve raporlarda öğretmenin kısa adı görünür.</small></div>
              <label class="switch"><input type="checkbox" data-teacher-short ${s.settings.teacherShort !== false ? 'checked' : ''}><span></span></label>
            </div>
            <div class="setting-row">
              <div class="setting-info"><b>Öğretmen ders tablosu</b><small>Ders programının altında öğretmen · ders · saat tablosu görünür.</small></div>
              <label class="switch"><input type="checkbox" data-teacher-table ${s.settings.teacherHoursTable ? 'checked' : ''}><span></span></label>
            </div>

            <div class="setting-info" style="margin:18px 0 10px"><b>Logo</b><small>Sol panelde yuvarlak olarak gösterilir; tıklayınca panel açılır / kapanır.</small></div>
            <div class="logo-row">
              <div class="logo-preview shape-${s.settings.logoShape === 'rect' ? 'rect' : 'circle'}">
                ${s.settings.logo ? `<img src="${s.settings.logo}" alt="Logo ön izleme" />` : icon('logo')}
              </div>
              <div class="logo-actions">
                <button class="btn btn-ghost btn-sm" data-logo-pick>${icon('upload')} Dosya Seç</button>
                ${s.settings.logo ? `<button class="btn btn-ghost btn-sm" data-logo-clear>${icon('trash')} Kaldır</button>` : ''}
                <input type="file" accept="image/*" data-logo-file hidden />
              </div>
            </div>
            <div class="choice-row" style="margin-top:10px">
              <button class="choice ${s.settings.logoShape !== 'rect' ? 'active' : ''}" data-logo-shape="circle">Daire</button>
              <button class="choice ${s.settings.logoShape === 'rect' ? 'active' : ''}" data-logo-shape="rect">Dikdörtgen</button>
            </div>
            <div class="form-note" style="margin-top:8px">PNG, JPG veya SVG yükleyebilirsiniz · Önerilen: 512×512</div>
          </div>

          <div class="card panel" data-stab="islemler">
            ${bulkCard()}
          </div>

          <div class="card panel" data-stab="islemler">
            <div class="panel-head"><div class="panel-title">${icon('whatsapp')} WhatsApp Gönderim</div></div>
            <div class="setting-info" style="margin-bottom:10px"><b>Mesaj ve PDF gönderimi</b><small>Öğretmen, sınıf ve birebir kartlarını WhatsApp üzerinden gönderin.</small></div>
            <button class="btn btn-ghost btn-sm" data-open-wa>${icon('whatsapp')} WhatsApp Panelini Aç</button>
          </div>

          <div class="card panel" data-stab="islemler">
            <div class="panel-head"><div class="panel-title">${icon('target')} Birebir Kredi</div></div>
            <div class="setting-info" style="margin-bottom:10px"><b>Tüm Öğrencilere Kredi</b><small>Buraya yazdığınız kredi, kayıtlı tüm öğrencilere otomatik yazılır. Her 30 dk birebir 1, 60 dk 2 kredi düşer.</small></div>
            <div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap">
              <div class="field" style="flex:1;min-width:150px;margin:0"><label>Kredi</label><input class="input" type="number" min="0" max="9999" data-bulk-credit-input value="${Number(s.settings.birebirCreditDefault) || 0}" /></div>
              <button class="btn btn-ghost btn-sm" data-bulk-credit>${icon('check')} Tümüne Uygula</button>
            </div>
            <div class="form-note" style="margin-top:8px">Yeni öğrenci kayıtlarında da bu değer varsayılan gelir.</div>
          </div>

          <div class="card panel" data-stab="veri">
            <div class="panel-head"><div class="panel-title">${icon('db')} Veri Yönetimi</div></div>
            <div class="setting-row">
              <div class="setting-info"><b>Yedek al</b><small>Tüm verileri JSON dosyası olarak dışa aktarır.</small></div>
              <button class="btn btn-ghost btn-sm" data-export>${icon('download')} Dışa Aktar</button>
            </div>
            <div class="setting-row">
              <div class="setting-info"><b>Yedekten yükle</b><small>Daha önce alınan bir yedeği geri yükler.</small></div>
              <button class="btn btn-ghost btn-sm" data-import>${icon('upload')} İçe Aktar</button>
            </div>
            <div class="setting-row">
              <div class="setting-info"><b>Otomatik kayıt</b><small>Her değişiklik anında yerel diske yazılır.</small></div>
              <span class="pill lime"><span class="dot"></span>Aktif</span>
            </div>
          </div>

          ${monthlyCard}

          <div class="card panel danger-zone span-2" data-stab="veri">
            <div class="panel-head"><div class="panel-title">${icon('alert')} Tehlikeli Bölge</div></div>
            <div class="setting-row" style="padding-top:0">
              <div class="setting-info"><b>Çalışma alanını sıfırla</b><small>Tüm ders, öğretmen, sınıf, derslik ve program verileri silinir; örnek veri yeniden yüklenir.</small></div>
              <button class="btn btn-danger btn-sm" data-reset>${icon('refresh')} Sıfırla</button>
            </div>
          </div>

          <div class="card panel span-2" data-stab="genel">
            <div class="about-card">
              <div class="about-mark">${s.settings.logo ? `<img src="${s.settings.logo}" alt="Logo" />` : icon('logo')}</div>
              <div><h4>AKS MENTÖRLÜK</h4><p>Haftalık ders dağıtım stüdyosu · v1.0.0 · Electron üzerinde yerel çalışır.</p></div>
              <div class="spacer"></div>
              <span class="pill accent"><span class="dot"></span>Ultra Edition</span>
            </div>
          </div>
        </div>
      </section>`;
    },
    bind(root) {
      root.querySelectorAll('[data-stab-btn]').forEach((b) => b.addEventListener('click', () => {
        settingsUI.tab = b.dataset.stabBtn;
        root.querySelectorAll('[data-stab-btn]').forEach((x) => x.classList.toggle('active', x === b));
        const grid = root.querySelector('.settings-grid');
        if (grid) grid.dataset.active = settingsUI.tab;
      }));
      const s = store.state;
      const SCHED_KEYS = ['dayStart', 'lessonMin', 'breakMin', 'lunchAfter', 'lunchMin', 'eveningAfter', 'eveningMin'];
      root.querySelectorAll('[data-setting]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const key = inp.dataset.setting;
          const isNum = ['lessonMin', 'breakMin', 'lunchAfter', 'lunchMin', 'eveningAfter', 'eveningMin'].includes(key);
          let val;
          if (isNum) {
            const min = key === 'lessonMin' ? 10 : 0;
            const max = key === 'lessonMin' ? 120 : key === 'breakMin' ? 60 : key === 'lunchAfter' || key === 'eveningAfter' ? 14 : 180;
            val = N.util.clamp(parseInt(inp.value, 10) || 0, min, max);
            inp.value = val;
          } else if (key === 'dayStart') {
            val = /^\d{1,2}:\d{2}$/.test(inp.value.trim()) ? inp.value.trim() : '08:30';
            inp.value = val;
          } else if (key === 'principalPhone') {
            val = N.util.fmtPhone(inp.value);
            inp.value = val;
          } else {
            val = inp.value.trim() || (key === 'school' ? 'Kurumum' : '');
          }
          const hadManual = !!store.state.settings.slots;
          store.mutate((st) => {
            if (key === 'eveningAfter') {
              st.settings.evening = Object.assign({ after: 0, min: 20, pos: 5 }, st.settings.evening || {});
              st.settings.evening.after = val;
              st.settings.evening.pos = val;
            } else if (key === 'eveningMin') {
              st.settings.evening = Object.assign({ after: 0, min: 20, pos: 5 }, st.settings.evening || {});
              st.settings.evening.min = val;
            } else {
              st.settings[key] = val;
            }
          }, { silent: true });
          if (SCHED_KEYS.includes(key)) {
            N.app.renderCurrent();
            if (hadManual) ui.toast('Ritim güncellendi', 'Manuel seans saatleri korunuyor — Otomatik Hesapla’ya basın.', 'info');
            else ui.toast('Zaman yapısı güncellendi', scheduleNote(store.state.settings), 'success');
          } else {
            const note = root.querySelector('#schedulePreview');
            if (note) note.textContent = scheduleNote(store.state.settings);
            N.app.refreshChrome();
            ui.toast('Ayar kaydedildi', key === 'school' ? val : '', 'success');
          }
        });
      });

      /* Öğretmen adı kısaltma + ders tablosu anahtarları */
      const tShort = root.querySelector('[data-teacher-short]');
      if (tShort) tShort.addEventListener('change', () => {
        store.mutate((st) => { st.settings.teacherShort = tShort.checked; }, { silent: true });
        N.app.renderCurrent();
        ui.toast(tShort.checked ? 'Kısa adlar açık' : 'Tam adlar açık', '', 'success');
      });
      const tTable = root.querySelector('[data-teacher-table]');
      if (tTable) tTable.addEventListener('change', () => {
        store.mutate((st) => { st.settings.teacherHoursTable = tTable.checked; }, { silent: true });
        N.app.renderCurrent();
        ui.toast(tTable.checked ? 'Öğretmen ders tablosu açık' : 'Öğretmen ders tablosu kapalı', '', 'success');
      });

      /* Birebir kredi: ayarlarda yazılan değeri tüm öğrencilere uygula */
      const openWaBtn = root.querySelector('[data-open-wa]');
      if (openWaBtn) openWaBtn.addEventListener('click', () => { if (N.wa) N.wa.open(); });
      const bulkInp = root.querySelector('[data-bulk-credit-input]');      const bulkApply = () => {
        if (!bulkInp) return;
        const val = N.util.clamp(parseInt(bulkInp.value, 10) || 0, 0, 9999);
        bulkInp.value = val;
        const n = (store.state.students || []).length;
        store.mutate((st) => {
          st.settings.birebirCreditDefault = val;
          (st.students || []).forEach((x) => { x.birebirCredit = val; });
          store.log('Tüm öğrencilere birebir kredi yazıldı: ' + val, 'target');
        });
        ui.toast('Kredi güncellendi', n + ' öğrenci · ' + val + ' kredi', 'success');
      };
      const bulkBtn = root.querySelector('[data-bulk-credit]');
      if (bulkBtn) bulkBtn.addEventListener('click', bulkApply);
      if (bulkInp) bulkInp.addEventListener('change', bulkApply);

      /* Toplu değişiklikler: öğrenci · derslik · sınıf · öğretmen */
      const bulkStudents = root.querySelector('[data-bulk-students]');
      const bsBtn = root.querySelector('[data-bulk-students-apply]');
      if (bsBtn) bsBtn.addEventListener('click', () => {
        const cid = bulkStudents ? bulkStudents.value : '';
        if (!cid) return ui.toast('Sınıf seçin', '', 'warn');
        const cls = store.klass(cid);
        const n = (store.state.students || []).length;
        if (!n) return ui.toast('Öğrenci yok', '', 'warn');
        store.mutate((st) => {
          (st.students || []).forEach((x) => { x.classId = cid; });
          store.log(`Toplu değişiklik: ${n} öğrenci → ${cls ? cls.name : ''}`, 'users');
        });
        ui.toast('Öğrenciler güncellendi', `${n} öğrenci → ${cls ? cls.name : ''}`, 'success');
      });
      const bulkRoom = root.querySelector('[data-bulk-room-cap]');
      const brBtn = root.querySelector('[data-bulk-room-apply]');
      if (brBtn) brBtn.addEventListener('click', () => {
        const cap = N.util.clamp(parseInt(bulkRoom.value, 10) || 0, 0, 999);
        const n = (store.state.rooms || []).length;
        if (!n) return ui.toast('Derslik yok', '', 'warn');
        store.mutate((st) => {
          (st.rooms || []).forEach((x) => { x.capacity = cap; });
          store.log(`Toplu değişiklik: ${n} derslik kapasitesi → ${cap}`, 'door');
        });
        ui.toast('Derslikler güncellendi', `${n} derslik · kapasite ${cap}`, 'success');
      });
      const bulkClass = root.querySelector('[data-bulk-class-max]');
      const bcBtn = root.querySelector('[data-bulk-class-apply]');
      if (bcBtn) bcBtn.addEventListener('click', () => {
        const mx = N.util.clamp(parseInt(bulkClass.value, 10) || 0, 0, 20);
        const n = (store.state.classes || []).length;
        if (!n) return ui.toast('Sınıf yok', '', 'warn');
        store.mutate((st) => {
          (st.classes || []).forEach((x) => { x.dailyMax = mx; });
          store.log(`Toplu değişiklik: ${n} sınıf günlük sınırı → ${mx}`, 'cap');
        });
        ui.toast('Sınıflar güncellendi', `${n} sınıf · günlük sınır ${mx}`, 'success');
      });
      const bulkTeacher = root.querySelector('[data-bulk-teacher-max]');
      const btBtn = root.querySelector('[data-bulk-teacher-apply]');
      if (btBtn) btBtn.addEventListener('click', () => {
        const mx = N.util.clamp(parseInt(bulkTeacher.value, 10) || 0, 0, 60);
        const n = (store.state.teachers || []).length;
        if (!n) return ui.toast('Öğretmen yok', '', 'warn');
        store.mutate((st) => {
          (st.teachers || []).forEach((x) => { x.maxHours = mx; });
          store.log(`Toplu değişiklik: ${n} öğretmen haftalık sınırı → ${mx}`, 'users');
        });
        ui.toast('Öğretmenler güncellendi', `${n} öğretmen · haftalık sınır ${mx}`, 'success');
      });
      if (bulkInp) bulkInp.addEventListener('change', bulkApply);

      /* ---- Toplu Atama: kaynak seç → hedef seç → uygula ---- */
      const bulkSync = () => {
        const op = bulkOp();
        const total = (store.state[op.src] || []).length;
        const n = bulkUI.sel.length;
        const cnt = root.querySelector('[data-bulk-count]');
        if (cnt) cnt.textContent = `${n}/${total}`;
        const run = root.querySelector('[data-bulk-run]');
        if (run) {
          run.disabled = !n;
          const lbl = run.querySelector('[data-bulk-run-label]');
          if (lbl) lbl.textContent = n ? `${n} kayda uygula` : 'Kayıt seçin';
        }
      };
      const bulkRender = () => N.app.renderCurrent();

      root.querySelectorAll('[data-bulk-op]').forEach((b) => b.addEventListener('click', () => {
        if (bulkUI.op === b.dataset.bulkOp) return;
        bulkUI.op = b.dataset.bulkOp;
        bulkUI.sel = [];
        bulkUI.q = '';
        bulkUI.target = '';
        bulkUI.ctx = '';
        bulkRender();
      }));
      const bulkTgt = root.querySelector('[data-bulk-target]');
      if (bulkTgt) bulkTgt.addEventListener('change', () => { bulkUI.target = bulkTgt.value; });
      const bulkCtx = root.querySelector('[data-bulk-ctx]');
      if (bulkCtx) bulkCtx.addEventListener('change', () => { bulkUI.ctx = bulkCtx.value; });

      const bulkQ = root.querySelector('[data-bulk-q]');
      if (bulkQ) bulkQ.addEventListener('input', () => {
        bulkUI.q = bulkQ.value;
        const box = root.querySelector('[data-bulk-items]');
        if (!box) return;
        const q = bulkUI.q.toLocaleLowerCase('tr').trim();
        const op = bulkOp();
        const infos = bulkList(op);
        let shown = 0;
        box.querySelectorAll('.bulk-item').forEach((el) => {
          const cb = el.querySelector('[data-bulk-item]');
          const info = cb ? infos.find((i) => i.id === cb.dataset.bulkItem) : null;
          const hit = !q || (info && (info.name.toLocaleLowerCase('tr').includes(q) || (info.sub || '').toLocaleLowerCase('tr').includes(q)));
          el.style.display = hit ? '' : 'none';
          if (hit) shown++;
        });
        let empty = box.querySelector('.bulk-empty');
        if (!shown) {
          if (!empty) { empty = document.createElement('div'); empty.className = 'bulk-empty'; empty.textContent = 'Eşleşen kayıt yok.'; box.appendChild(empty); }
        } else if (empty) empty.remove();
      });

      const bulkSelToggle = (id, on) => {
        const i = bulkUI.sel.indexOf(id);
        if (on && i < 0) bulkUI.sel.push(id);
        if (!on && i >= 0) bulkUI.sel.splice(i, 1);
        bulkSync();
      };
      root.querySelectorAll('[data-bulk-item]').forEach((cb) => cb.addEventListener('change', () => {
        bulkSelToggle(cb.dataset.bulkItem, cb.checked);
        const lab = cb.closest('.bulk-item');
        if (lab) lab.classList.toggle('on', cb.checked);
      }));
      const bulkAll = root.querySelector('[data-bulk-all]');
      if (bulkAll) bulkAll.addEventListener('click', () => {
        const ids = bulkVisible(bulkOp()).map((i) => i.id);
        const allOn = ids.length > 0 && ids.every((id) => bulkUI.sel.includes(id));
        bulkUI.sel = allOn ? bulkUI.sel.filter((id) => !ids.includes(id)) : Array.from(new Set(bulkUI.sel.concat(ids)));
        root.querySelectorAll('[data-bulk-item]').forEach((cb) => {
          cb.checked = bulkUI.sel.includes(cb.dataset.bulkItem);
          const lab = cb.closest('.bulk-item'); if (lab) lab.classList.toggle('on', cb.checked);
        });
        bulkAll.classList.toggle('on', !allOn);
        bulkSync();
      });
      const bulkNone = root.querySelector('[data-bulk-none]');
      if (bulkNone) bulkNone.addEventListener('click', () => {
        bulkUI.sel = [];
        root.querySelectorAll('[data-bulk-item]').forEach((cb) => {
          cb.checked = false;
          const lab = cb.closest('.bulk-item'); if (lab) lab.classList.remove('on');
        });
        const ba = root.querySelector('[data-bulk-all]'); if (ba) ba.classList.remove('on');
        bulkSync();
      });

      const bulkRunBtn = root.querySelector('[data-bulk-run]');
      if (bulkRunBtn) bulkRunBtn.addEventListener('click', () => {
        const op = bulkOp();
        const ids = bulkUI.sel.slice();
        if (!ids.length) return ui.toast('Kayıt seçin', 'Listeden en az bir kayıt işaretleyin.', 'warn');
        if (!bulkUI.target) return ui.toast('Hedef seçin', '', 'warn');
        if (op.ctx && !bulkUI.ctx) return ui.toast(op.ctxLabel + ' seçin', '', 'warn');
        const tgt = (store.state[op.tgt] || []).find((x) => x.id === bulkUI.target);
        const tgtName = tgt ? tgt.name : '';
        let n = 0;
        store.mutate((st) => {
          if (op.id === 'student-class') {
            ids.forEach((id) => { const x = (st.students || []).find((y) => y.id === id); if (x && x.classId !== bulkUI.target) { x.classId = bulkUI.target; n++; } });
            store.log(`Toplu atama: ${n} öğrenci → ${tgtName}`, 'users');
          } else if (op.id === 'class-room') {
            ids.forEach((id) => { const x = (st.classes || []).find((y) => y.id === id); if (x) { x.roomId = bulkUI.target; n++; } });
            store.log(`Toplu atama: ${n} sınıf → derslik ${tgtName}`, 'door');
          } else if (op.id === 'lesson-teacher') {
            const cls = (st.classes || []).find((c) => c.id === bulkUI.ctx);
            ids.forEach((lid) => {
              const a = (st.assignments || []).find((x) => x.lessonId === lid && (x.classIds || []).length === 1 && x.classIds[0] === bulkUI.ctx);
              if (a) { a.teacherId = bulkUI.target; n++; } else {
                const les = (st.lessons || []).find((l) => l.id === lid);
                st.assignments.push({ id: uid('asg'), classIds: [bulkUI.ctx], lessonId: lid, teacherId: bulkUI.target, roomId: (cls && cls.roomId) || '', weeklyHours: (les && les.weeklyHours) || 1 });
                n++;
              }
            });
            store.log(`Toplu atama: ${n} ders → ${tgtName} (${cls ? cls.name : ''})`, 'cap');
          } else if (op.id === 'student-teacher') {
            const lesId = bulkUI.ctx;
            ids.forEach((sid) => {
              const e = (st.oneToOne || []).find((x) => x.studentId === sid && x.lessonId === lesId);
              if (e) { e.teacherId = bulkUI.target; n++; } else { st.oneToOne.push({ id: uid('oto'), studentId: sid, lessonId: lesId, teacherId: bulkUI.target, hours: 1, note: 'Toplu atama' }); n++; }
            });
            store.log(`Toplu atama: ${n} öğrenci → öğretmen ${tgtName}`, 'link');
          }
        });
        bulkUI.sel = [];
        bulkRender();
        ui.toast('Toplu atama uygulandı', `${n} kayıt → ${tgtName}`, 'success');
      });

      /* Aylık ders toplamı: tarih aralığı */
      const mFrom = root.querySelector('[data-month-from]');
      if (mFrom) mFrom.addEventListener('change', () => { monthUI.from = mFrom.value; N.app.renderCurrent(); });
      const mTo = root.querySelector('[data-month-to]');
      if (mTo) mTo.addEventListener('change', () => { monthUI.to = mTo.value; N.app.renderCurrent(); });

      const evSw = root.querySelector('[data-ev]');      if (evSw) evSw.addEventListener('change', () => {
        const on = evSw.checked;
        store.mutate((st) => {
          const e2 = Object.assign({ after: 0, min: 20, pos: 5 }, st.settings.evening || {});
          e2.after = on ? N.util.clamp(e2.pos || 5, 1, Number(st.settings.hoursPerDay) || 8) : 0;
          st.settings.evening = e2;
        }, { silent: true });
        N.app.renderCurrent();
        const e2 = store.state.settings.evening || {};
        ui.toast(on ? 'Akşam arası eklendi' : 'Akşam arası kaldırıldı',
          on ? `${e2.after}. seansın ardından · ${e2.min} dk` : '', 'success');
      });

      const autoBtn = root.querySelector('[data-auto-calc]');
      if (autoBtn) autoBtn.addEventListener('click', () => {
        const had = !!store.state.settings.slots;
        store.mutate((st) => { st.settings.slots = null; }, { silent: true });
        N.app.renderCurrent();
        ui.toast('Seans saatleri otomatik hesaplandı',
          had ? 'Manuel saatler kaldırıldı, ritimden yeniden türetildi' : scheduleNote(store.state.settings), 'success');
      });

      root.querySelectorAll('[data-slot]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const h = parseInt(inp.dataset.slot, 10);
          const part = inp.dataset.part;
          const base = store.state.settings;
          const hours = Number(base.hoursPerDay) || 8;
          const val = String(inp.value || '').trim();
          if (!/^\d{1,2}:\d{2}$/.test(val)) { N.app.renderCurrent(); return; }
          const sl = N.schedule.validSlots(base)
            ? JSON.parse(JSON.stringify(base.slots))
            : N.schedule.autoSlots(base);
          if (h < 0 || h >= sl.length) return;
          const lesson = N.util.clamp(Number(base.lessonMin) || 40, 10, 120);
          let msg;
          if (part === 'start') {
            const prevEnd = h > 0 ? N.schedule.toMin(sl[h - 1].end) : 0;
            const s0 = Math.max(N.schedule.toMin(val), prevEnd);
            sl[h] = { start: N.schedule.fmt(s0), end: N.schedule.fmt(s0 + lesson) };
            let cur = s0 + lesson;
            for (let i = h + 1; i < hours; i++) {
              const gap = N.schedule.rhythmGap(base, i - 1);
              sl[i] = { start: N.schedule.fmt(cur + gap), end: N.schedule.fmt(cur + gap + lesson) };
              cur = cur + gap + lesson;
            }
            msg = h === 0 ? 'Gün başlangıcı güncellendi — tüm seanslar yerleşti' : `${h + 1}. seans güncellendi — sonrakiler yerleşti`;
          } else {
            const s0 = N.schedule.toMin(sl[h].start);
            let e0 = N.schedule.toMin(val);
            if (e0 <= s0 + 4) e0 = s0 + 10;
            if (h < hours - 1) e0 = Math.min(e0, N.schedule.toMin(sl[h + 1].start));
            sl[h] = { start: N.schedule.fmt(s0), end: N.schedule.fmt(e0) };
            msg = `${h + 1}. seans ${sl[h].start} – ${sl[h].end}`;
          }
          if (!N.schedule.validSlots(Object.assign({}, base, { slots: sl }))) {
            N.app.renderCurrent();
            return ui.toast('Saat reddedildi', 'Seanslar birbiriyle çakışamaz.', 'warn');
          }
          store.mutate((st) => {
            st.settings.slots = sl;
            if (part === 'start' && h === 0) st.settings.dayStart = sl[0].start;
          }, { silent: true });
          N.app.renderCurrent();
          ui.toast('Seans saati güncellendi', msg, 'success');
        });
      });

      root.querySelectorAll('[data-guidance]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const key = inp.dataset.guidance;
          let val;
          if (key === 'enabled') val = inp.checked;
          else if (key === 'name') val = (inp.value || '').trim() || 'Rehberlik';
          else if (key === 'day') val = N.util.clamp(parseInt(inp.value, 10) || 0, 0, store.state.settings.activeDays - 1);
          else val = N.util.clamp(parseInt(inp.value, 10) || 0, 0, store.state.settings.hoursPerDay - 1);
          store.mutate((st) => {
            st.settings.guidance = Object.assign({ enabled: false, name: 'Rehberlik', day: 4, hour: 7 }, st.settings.guidance || {});
            st.settings.guidance[key] = val;
          }, { silent: true });
          if (key === 'enabled') {
            N.app.renderCurrent();
            ui.toast(val ? 'Rehberlik aktif' : 'Rehberlik kapatıldı', val ? `${(store.state.settings.guidance || {}).name} · ${N.DAYS[store.state.settings.guidance.day] || ''} ${store.state.settings.guidance.hour + 1}. saat` : '', 'success');
          } else {
            ui.toast('Rehberlik ayarı kaydedildi', '', 'success');
          }
        });
      });

      root.querySelectorAll('[data-stepper]').forEach((box) => {
        const key = box.dataset.stepper;
        box.querySelectorAll('[data-step]').forEach((btn) => btn.addEventListener('click', () => {
          const delta = parseInt(btn.dataset.step, 10);
          const cur = store.state.settings[key];
          const next = N.util.clamp(cur + delta, key === 'hoursPerDay' ? 4 : 4, key === 'hoursPerDay' ? 14 : 14);
          if (next === cur) return;
          if (key === 'hoursPerDay' && delta < 0) {
            const maxHour = store.state.placements.reduce((m, p) => Math.max(m, p.hour), -1);
            if (next <= maxHour) return ui.toast('Önce yerleşimleri azaltın', `${maxHour + 1}. saatte dersler var.`, 'warn');
          }
          box.querySelector('.val').textContent = next;
          store.mutate((st) => {
            st.settings[key] = next;
            if (key === 'hoursPerDay') st.settings.slots = null;
          }, { silent: true });
          if (key === 'hoursPerDay') N.app.renderCurrent();
        }));
      });

      root.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => {
        const idx = parseInt(b.dataset.day, 10);
        const count = idx + 1;
        if (count === store.state.settings.activeDays) return;
        if (count < store.state.settings.activeDays) {
          const maxDay = store.state.placements.reduce((m, p) => Math.max(m, p.day), -1);
          if (count <= maxDay) return ui.toast('Önce yerleşimleri azaltın', `${maxDay + 1}. günde dersler var.`, 'warn');
        }
        store.mutate((st) => { st.settings.activeDays = count; }, { silent: true });
        N.app.renderCurrent();
        ui.toast('Gün ayarı güncellendi', `${count} aktif gün`, 'success');
      }));

      root.querySelectorAll('[data-accent]').forEach((b) => b.addEventListener('click', () => {
        const id = b.dataset.accent;
        document.body.dataset.accent = id;
        store.mutate((st) => { st.settings.accent = id; }, { silent: true });
        root.querySelectorAll('[data-accent]').forEach((x) => x.classList.toggle('active', x === b));
        ui.toast('Palet değişti', b.title, 'success');
      }));

      root.querySelectorAll('[data-theme-opt]').forEach((b) => b.addEventListener('click', () => {
        const val = b.dataset.themeOpt;
        document.body.dataset.theme = val;
        store.mutate((st) => { st.settings.theme = val; }, { silent: true });
        root.querySelectorAll('[data-theme-opt]').forEach((x) => x.classList.toggle('active', x === b));
        ui.toast('Tema değişti', val === 'light' ? 'Gündüz' : 'Gece', 'success');
      }));

      /* --- Logo --- */
      const logoFile = root.querySelector('[data-logo-file]');
      const logoPick = root.querySelector('[data-logo-pick]');
      if (logoPick && logoFile) {
        logoPick.addEventListener('click', () => logoFile.click());
        logoFile.addEventListener('change', () => {
          const f = logoFile.files && logoFile.files[0];
          if (!f) return;
          if (!/^image\//.test(f.type)) return ui.toast('Geçersiz dosya', 'Bir görsel dosyası seçin.', 'warn');
          const rd = new FileReader();
          rd.onload = () => {
            const img = new Image();
            img.onload = () => {
              /* 256px kareye sığdır — JSON küçük kalsın */
              const size = 256;
              const cv = document.createElement('canvas');
              cv.width = size; cv.height = size;
              const ctx = cv.getContext('2d');
              const scale = Math.max(size / img.width, size / img.height);
              const w = img.width * scale, h = img.height * scale;
              ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
              const data = cv.toDataURL('image/png');
              store.mutate((st) => { st.settings.logo = data; }, { silent: true });
              N.app.renderAll();
              ui.toast('Logo güncellendi', 'Sol panelde görünüyor.', 'success');
            };
            img.onerror = () => ui.toast('Logo okunamadı', 'Dosya bozuk olabilir.', 'error');
            img.src = rd.result;
          };
          rd.readAsDataURL(f);
        });
      }
      const logoClear = root.querySelector('[data-logo-clear]');
      if (logoClear) logoClear.addEventListener('click', () => {
        store.mutate((st) => { st.settings.logo = ''; }, { silent: true });
        N.app.renderAll();
        ui.toast('Logo kaldırıldı', '', 'success');
      });
      root.querySelectorAll('[data-logo-shape]').forEach((b) => b.addEventListener('click', () => {
        const shape = b.dataset.logoShape;
        store.mutate((st) => { st.settings.logoShape = shape; }, { silent: true });
        root.querySelectorAll('[data-logo-shape]').forEach((x) => x.classList.toggle('active', x === b));
        root.querySelectorAll('.logo-preview').forEach((el) => {
          el.className = `logo-preview shape-${shape === 'rect' ? 'rect' : 'circle'}`;
        });
        N.app.refreshChrome();
        ui.toast('Logo şekli değişti', shape === 'rect' ? 'Dikdörtgen' : 'Daire', 'success');
      }));

      root.querySelector('[data-export]').addEventListener('click', async () => {
        const data = JSON.parse(JSON.stringify(store.state));
        if (window.noctis) {
          const ok = await window.noctis.exportBackup(data);
          if (ok) ui.toast('Yedek kaydedildi', '', 'success');
        } else {
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'noctis-yedek.json';
          a.click();
          URL.revokeObjectURL(a.href);
          ui.toast('Yedek indirildi', '', 'success');
        }
      });

      root.querySelector('[data-import]').addEventListener('click', async () => {
        if (!window.noctis) return ui.toast('Bu özellik masaüstü uygulamasında kullanılabilir', '', 'warn');
        const data = await window.noctis.importBackup();
        if (!data) return;
        if (data.__error) return ui.toast('Yedek okunamadı', data.__error, 'error');
        if (!data.meta || !Array.isArray(data.lessons)) return ui.toast('Geçersiz yedek', 'Dosya AKS yedeği gibi görünmüyor.', 'error');
        const ok = await ui.confirm({ title: 'Yedek geri yüklensin mi?', html: 'Mevcut veriler yedekteki verilerle değiştirilecek.', confirmText: 'Geri Yükle' });
        if (!ok) return;
        store.state = Object.assign(N.seed(), data);
        store.state.settings = Object.assign(N.seed().settings, data.settings || {});
        document.body.dataset.accent = store.state.settings.accent || 'aurora';
        store.saveSoon();
        store.notify();
        N.app.refreshChrome();
        ui.toast('Yedek geri yüklendi', '', 'success');
      });

      root.querySelector('[data-reset]').addEventListener('click', async () => {
        const ok = await ui.confirm({
          title: 'Her şey sıfırlansın mı?',
          html: 'Tüm <b>ders, öğretmen, sınıf, derslik, atama ve yerleşimler</b> silinip örnek veri yeniden yüklenecek.<br><br><span class="warn">Bu işlem geri alınamaz.</span>',
          confirmText: 'Sıfırla'
        });
        if (!ok) return;
        store.reset(true);
        document.body.dataset.accent = store.state.settings.accent || 'aurora';
        N.app.refreshChrome();
        ui.toast('Çalışma alanı sıfırlandı', '', 'success');
      });
    }
  };
})();
