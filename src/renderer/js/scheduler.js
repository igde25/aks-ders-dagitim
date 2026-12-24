/* =========================================================
   NOCTIS · Otomatik ders dağıtım motoru
   ========================================================= */
(function () {
  const N = (window.N = window.N || {});
  const { uid } = N.util;

  function key(...parts) { return parts.join('|'); }

  function bump(map, k, delta) {
    const v = (map.get(k) || 0) + delta;
    if (v <= 0) map.delete(k);
    else map.set(k, v);
  }

  function buildOccupancy(state, placements) {
    const occ = { cls: new Set(), tea: new Set(), rom: new Set(), assign: new Set(), perAssignDay: new Map(), perClassDay: new Map(), perTeacherDay: new Map() };
    const byId = new Map(state.assignments.map((a) => [a.id, a]));
    for (const p of placements) {
      const a = byId.get(p.assignmentId);
      if (!a) continue;
      occ.assign.add(key(a.id, p.day, p.hour));
      for (const cid of a.classIds) {
        occ.cls.add(key(cid, p.day, p.hour));
        bump(occ.perClassDay, key(cid, p.day), 1);
      }
      if (a.teacherId) {
        occ.tea.add(key(a.teacherId, p.day, p.hour));
        bump(occ.perTeacherDay, key(a.teacherId, p.day), 1);
      }
      if (a.roomId) occ.rom.add(key(a.roomId, p.day, p.hour));
      bump(occ.perAssignDay, key(a.id, p.day), 1);
    }
    return occ;
  }

  function apply(state, occ, a, day, hour, len, delta) {
    for (let k = 0; k < len; k++) {
      const h = hour + k;
      const ak = key(a.id, day, h);
      if (delta > 0) occ.assign.add(ak); else occ.assign.delete(ak);
      for (const cid of a.classIds) {
        const kk = key(cid, day, h);
        if (delta > 0) occ.cls.add(kk); else occ.cls.delete(kk);
        bump(occ.perClassDay, key(cid, day), delta);
      }
      if (a.teacherId) {
        const kk = key(a.teacherId, day, h);
        if (delta > 0) occ.tea.add(kk); else occ.tea.delete(kk);
        bump(occ.perTeacherDay, key(a.teacherId, day), delta);
      }
      if (a.roomId) {
        const kk = key(a.roomId, day, h);
        if (delta > 0) occ.rom.add(kk); else occ.rom.delete(kk);
      }
    }
    bump(occ.perAssignDay, key(a.id, day), delta * len);
  }

  function canPlace(state, occ, a, day, hour, len, opts = {}) {
    const s = state.settings;
    if (hour + len > s.hoursPerDay) return false;
    // Rehberlik dersi tüm sınıflarda aynı saatte ayrılır
    const g = s.guidance;
    if (g && g.enabled && day === Number(g.day)) {
      const gH = Number(g.hour);
      if (hour <= gH && hour + len > gH) return false;
    }
    const lesson = state.lessons.find((l) => l.id === a.lessonId);
    if (lesson) {
      const blocked = lesson.blockedDays || [];
      if (blocked.includes(day)) return false;
      const from = Number.isInteger(lesson.hourFrom) ? lesson.hourFrom : 0;
      const to = Number.isInteger(lesson.hourTo) ? lesson.hourTo : s.hoursPerDay - 1;
      if (hour < from || hour + len - 1 > to) return false;
    }
    const maxPerDay = Math.min(s.hoursPerDay, lesson && lesson.maxPerDay ? lesson.maxPerDay : s.hoursPerDay);
    if ((occ.perAssignDay.get(key(a.id, day)) || 0) + len > Math.max(maxPerDay, len)) return false;

    for (const cid of a.classIds) {
      const cls = state.classes.find((c) => c.id === cid);
      const dailyMax = (cls && cls.dailyMax) || s.classDailyMax || s.hoursPerDay;
      if ((occ.perClassDay.get(key(cid, day)) || 0) + len > dailyMax) return false;
      for (let k = 0; k < len; k++) {
        if (occ.cls.has(key(cid, day, hour + k))) return false;
      }
    }
    const teacher = a.teacherId ? state.teachers.find((t) => t.id === a.teacherId) : null;
    if (teacher) {
      let tDaily = teacher.dailyMax ? Math.min(teacher.dailyMax, s.hoursPerDay) : s.hoursPerDay;
      const optMax = Number(opts.teacherDailyMax) || 0;
      if (optMax > 0) tDaily = Math.min(tDaily, optMax);
      if ((occ.perTeacherDay.get(key(teacher.id, day)) || 0) + len > tDaily) return false;
    }
    for (let k = 0; k < len; k++) {
      const h = hour + k;
      if (a.teacherId) {
        if (occ.tea.has(key(a.teacherId, day, h))) return false;
        if (teacher && Array.isArray(teacher.unavailable) && teacher.unavailable.includes(day + '-' + h)) return false;
      }
      if (a.roomId && occ.rom.has(key(a.roomId, day, h))) return false;
    }
    return true;
  }

  function scoreSlot(state, occ, a, day, hour, len, opts = {}) {
    const lesson = state.lessons.find((l) => l.id === a.lessonId);
    let score = 0;
    if (opts.spread !== false) score -= (occ.perAssignDay.get(key(a.id, day)) || 0) * 14; // günlere yay
    let load = 0;
    for (const cid of a.classIds) load = Math.max(load, occ.perClassDay.get(key(cid, day)) || 0);
    score -= load * 0.35;
    if (opts.compact !== false) {
      let adj = 0;
      for (const cid of a.classIds) {
        if (hour > 0 && occ.cls.has(key(cid, day, hour - 1))) adj++;
        if (hour < state.settings.hoursPerDay - 1 && occ.cls.has(key(cid, day, hour + 1))) adj++;
      }
      if (a.teacherId) {
        if (hour > 0 && occ.tea.has(key(a.teacherId, day, hour - 1))) adj++;
        if (hour < state.settings.hoursPerDay - 1 && occ.tea.has(key(a.teacherId, day, hour + 1))) adj++;
      }
      score += adj * 1.8;
    }
    /* Boşluk kuralları (orijinal Progmatic Ayarlar) */
    const created = [];
    for (const cid of a.classIds) {
      let min = -1, max = -1, cnt = 0;
      for (let x = 0; x < state.settings.hoursPerDay; x++) {
        if (occ.cls.has(key(cid, day, x))) { if (min < 0) min = x; max = x; cnt++; }
      }
      if (min < 0) { created.push({ cid, g: 0, dayG: 0 }); continue; }
      const lo = Math.min(min, hour);
      const hi = Math.max(max, hour + len - 1);
      const g = Math.max(0, (hi - lo + 1) - (cnt + len));
      const dayG = Math.max(0, (Math.max(max, hour + len - 1) - Math.min(min, hour) + 1) - (cnt + len));
      created.push({ cid, g, dayG });
    }
    const gTotal = created.reduce((m, x) => m + x.g, 0);
    if (opts.allowGaps === false) score -= gTotal * 30;
    else score -= gTotal * 6;
    /* Haftada/günde en fazla boşluk sayısı */
    if (Number(opts.maxGaps) > 0) {
      const limit = Number(opts.maxGaps);
      for (const { cid, dayG } of created) {
        if (opts.gapDaily) {
          if (dayG > limit) score -= (dayG - limit) * 25;
        } else {
          let week = dayG;
          for (let od = 0; od < state.settings.activeDays; od++) {
            if (od === day) continue;
            let mn = -1, mx = -1, c2 = 0;
            for (let x = 0; x < state.settings.hoursPerDay; x++) {
              if (occ.cls.has(key(cid, od, x))) { if (mn < 0) mn = x; mx = x; c2++; }
            }
            if (mn >= 0) week += Math.max(0, (mx - mn + 1) - c2);
          }
          if (week > limit) score -= (week - limit) * 14;
        }
      }
    }
    if (opts.maxGapBetween > 0) {
      for (const { g } of created) {
        if (g > opts.maxGapBetween) score -= (g - opts.maxGapBetween) * 18;
      }
    }
    /* Günler arasında en az bir gün ara (yumuşak tercih) */
    if (opts.minDayGap && (occ.perAssignDay.get(key(a.id, day)) || 0) === 0) {
      const adj = (occ.perAssignDay.get(key(a.id, day - 1)) || 0) + (occ.perAssignDay.get(key(a.id, day + 1)) || 0);
      if (adj > 0) score -= 16;
    }
    /* Farklı günlere yerleşen ders farklı saatlerde olsun */
    if (opts.diffHours) {
      let sameHourOtherDay = 0;
      for (let od = 0; od < state.settings.activeDays; od++) {
        if (od === day) continue;
        if (occ.assign.has(key(a.id, od, hour))) sameHourOtherDay++;
      }
      score -= sameHourOtherDay * 12;
    }
    /* Aynı sınıfın farklı dersleri (grup) farklı günlere yayılıyor mu → dengeli gün */
    if (opts.spread !== false) {
      const dayLoad = [];
      for (let od = 0; od < state.settings.activeDays; od++) {
        let l = 0;
        for (const cid of a.classIds) l += occ.perClassDay.get(key(cid, od)) || 0;
        dayLoad.push(l);
      }
      const avg = dayLoad.reduce((m, x) => m + x, 0) / Math.max(1, dayLoad.length);
      score -= Math.max(0, (dayLoad[day] || 0) - avg) * 1.2;
    }
    if (opts.morning !== false && lesson && lesson.difficulty === 'zor') score -= hour * 2.2;
    let sameAdj = 0;
    if (occ.assign.has(key(a.id, day, hour - 1))) sameAdj++;
    if (occ.assign.has(key(a.id, day, hour + 1))) sameAdj++;
    if (opts.merge11 !== false && lesson && lesson.placement !== 'blok') score += sameAdj * 3; // (1+1)→(2) birleşsin
    if (opts.preferBlock) score += sameAdj * 5;
    if (opts.preferSplit) score -= sameAdj * 5;
    score -= Math.abs(hour - (state.settings.hoursPerDay - 1) / 2) * 0.2;
    const tol = Number(opts.tolerance);
    score += Math.random() * (Number.isFinite(tol) ? 0.8 + tol * 1.2 : 2.2);
    return score;
  }

  function buildTasks(state, fixed, opts = {}) {
    const fixedCount = new Map();
    for (const p of fixed) fixedCount.set(p.assignmentId, (fixedCount.get(p.assignmentId) || 0) + 1);

    const tasks = [];
    for (const a of state.assignments) {
      const lesson = state.lessons.find((l) => l.id === a.lessonId);
      let remaining = (Number(a.weeklyHours) || 0) - (fixedCount.get(a.id) || 0);
      if (remaining <= 0) continue;
      const block = lesson && lesson.placement === 'blok';
      if (block) {
        // split2 kapalıysa blok bütün; açıksa (1+1) biçiminde bölünebilir
        const canSplit = opts.split2 !== false;
        while (remaining > 0) {
          const size = canSplit ? Math.min(remaining, 2) : Math.min(remaining, state.settings.hoursPerDay);
          tasks.push({ a, len: size, block: true });
          remaining -= size;
        }
      } else {
        for (let i = 0; i < remaining; i++) tasks.push({ a, len: 1, block: false });
      }
    }

    // Zor görevler önce: bloklar, saat yükü fazla olanlar, öğretmeni yoğun olanlar
    const teacherLoad = new Map();
    for (const a of state.assignments) teacherLoad.set(a.teacherId, (teacherLoad.get(a.teacherId) || 0) + (Number(a.weeklyHours) || 0));
    tasks.sort((x, y) => {
      if (x.block !== y.block) return x.block ? -1 : 1;
      if (y.len !== x.len) return y.len - x.len;
      const lx = (teacherLoad.get(x.a.teacherId) || 0) + (Number(x.a.weeklyHours) || 0) * 2;
      const ly = (teacherLoad.get(y.a.teacherId) || 0) + (Number(y.a.weeklyHours) || 0) * 2;
      return ly - lx;
    });
    return tasks;
  }

  function attempt(state, fixed, tasks, stepLimit, opts) {
    const days = state.settings.activeDays;
    const hours = state.settings.hoursPerDay;
    const occ = buildOccupancy(state, fixed);
    const added = [];
    let steps = 0;
    let bestAdded = [];
    let bestHours = 0;

    const totalHours = (list) => list.reduce((m, x) => m + x.task.len, 0);
    function snapshot() {
      const h = totalHours(added);
      if (h > bestHours) { bestHours = h; bestAdded = added.slice(); }
    }

    function rec(i) {
      snapshot();
      if (i >= tasks.length) return true;
      if (steps > stepLimit) return false;
      const t = tasks[i];
      const cands = [];
      for (let d = 0; d < days; d++) {
        for (let h = 0; h + t.len <= hours; h++) {
          steps++;
          if (canPlace(state, occ, t.a, d, h, t.len, opts)) {
            cands.push({ d, h, score: scoreSlot(state, occ, t.a, d, h, t.len, opts) });
          }
        }
      }
      cands.sort((x, y) => y.score - x.score);
      const limit = Math.min(cands.length, 10);
      for (let ci = 0; ci < limit; ci++) {
        const c = cands[ci];
        apply(state, occ, t.a, c.d, c.h, t.len, 1);
        added.push({ task: t, d: c.d, h: c.h });
        if (rec(i + 1)) return true;
        added.pop();
        apply(state, occ, t.a, c.d, c.h, t.len, -1);
        if (steps > stepLimit) break;
      }
      return false;
    }

    const ok = rec(0);
    return { ok, added: bestAdded, hours: bestHours, steps };
  }

  function greedyAttempt(state, fixed, tasks, opts) {
    const days = state.settings.activeDays;
    const hours = state.settings.hoursPerDay;
    const occ = buildOccupancy(state, fixed);
    const added = [];
    let placedHours = 0;
    let total = 0;
    for (const t of tasks) total += t.len;

    for (const t of tasks) {
      let best = null;
      for (let d = 0; d < days; d++) {
        for (let h = 0; h + t.len <= hours; h++) {
          if (!canPlace(state, occ, t.a, d, h, t.len, opts)) continue;
          const score = scoreSlot(state, occ, t.a, d, h, t.len, opts);
          if (!best || score > best.score) best = { d, h, score };
        }
      }
      if (best) {
        apply(state, occ, t.a, best.d, best.h, t.len, 1);
        added.push({ task: t, d: best.d, h: best.h });
        placedHours += t.len;
      }
    }
    return { ok: placedHours === total, added, hours: placedHours, steps: 0 };
  }

  function auto(state, opts = {}) {
    const rules = state.planRules || {};
    opts = Object.assign({}, rules, opts);
    const keep = opts.keepExisting !== false;
    const bad = conflicts(state);
    const fixed = state.placements.filter((p) => !bad.has(p.id) && (keep || p.locked));
    const tasks = buildTasks(state, fixed, opts);
    const started = performance.now();
    const level = Math.min(12, Math.max(1, Number(opts.level) || 4));
    const budget = opts.budget || (opts.deep ? 5000 : 500 + level * 320);
    const attempts = opts.deep ? 60 : 12 + level * 6;
    const stepLimit = opts.deep ? 16000 : 1500 + level * 1400;
    let best = { added: [], hours: 0, ok: false };

    for (let i = 0; i < attempts; i++) {
      const shuffled = tasks.slice();
      // eşit zorluktaki görevler arasında hafif karıştırma
      for (let j = shuffled.length - 1; j > 0; j--) {
        if (Math.random() < 0.3) {
          const k = Math.max(0, j - 4);
          const r = k + Math.floor(Math.random() * (j - k + 1));
          [shuffled[j], shuffled[r]] = [shuffled[r], shuffled[j]];
        }
      }
      const res = i % 3 === 2 ? attempt(state, fixed, shuffled, stepLimit, opts) : greedyAttempt(state, fixed, shuffled, opts);
      if (res.hours > best.hours) best = res;
      if (res.ok) break;
      if (performance.now() - started > budget) break;
    }

    const placements = fixed.slice();
    for (const item of best.added) {
      const t = item.task;
      for (let k = 0; k < t.len; k++) {
        placements.push({
          id: uid('plc'),
          assignmentId: t.a.id,
          day: item.d,
          hour: item.h + k
        });
      }
    }

    const counts = new Map();
    for (const p of placements) counts.set(p.assignmentId, (counts.get(p.assignmentId) || 0) + 1);
    const unscheduled = state.assignments
      .map((a) => ({ assignmentId: a.id, remaining: (Number(a.weeklyHours) || 0) - (counts.get(a.id) || 0) }))
      .filter((x) => x.remaining > 0);

    return { placements, unscheduled, complete: unscheduled.length === 0, gaps: weekGaps(state, placements), ms: Math.round(performance.now() - started) };
  }

  function weekGaps(state, placements) {
    const days = state.settings.activeDays;
    const byId = new Map(state.assignments.map((a) => [a.id, a]));
    let total = 0;
    for (const c of state.classes) {
      for (let d = 0; d < days; d++) {
        const hs = new Set();
        for (const p of placements) {
          if (p.day !== d) continue;
          const a = byId.get(p.assignmentId);
          if (a && a.classIds.includes(c.id)) hs.add(p.hour);
        }
        if (hs.size > 1) {
          const arr = [...hs];
          total += Math.max(...arr) - Math.min(...arr) + 1 - hs.size;
        }
      }
    }
    return total;
  }

  /* ---------- Program değişiklikleri (orijinal · PROGRAMI DEĞİŞENLER) ---------- */
  function diff(state, before, after) {
    const byId = new Map(state.assignments.map((a) => [a.id, a]));
    const keyOf = (p) => key(p.assignmentId, p.day, p.hour);
    const bMap = new Map(before.map((p) => [keyOf(p), p]));
    const aMap = new Map(after.map((p) => [keyOf(p), p]));
    const addedPl = [...aMap].filter(([k]) => !bMap.has(k)).map(([, p]) => p);
    const removedPl = [...bMap].filter(([k]) => !aMap.has(k)).map(([, p]) => p);

    const count = (list) => {
      const m = { teacher: new Map(), class: new Map(), room: new Map() };
      for (const p of list) {
        const asg = byId.get(p.assignmentId);
        if (!asg) continue;
        if (asg.teacherId) m.teacher.set(asg.teacherId, (m.teacher.get(asg.teacherId) || 0) + 1);
        for (const cid of asg.classIds) m.class.set(cid, (m.class.get(cid) || 0) + 1);
        if (asg.roomId) m.room.set(asg.roomId, (m.room.get(asg.roomId) || 0) + 1);
      }
      return m;
    };
    const cb = count(before);
    const ca = count(after);

    const changed = { teacher: new Map(), class: new Map(), room: new Map() };
    const bump = (kind, id, field) => {
      if (!id) return;
      if (!changed[kind].has(id)) changed[kind].set(id, { added: 0, removed: 0 });
      changed[kind].get(id)[field]++;
    };
    const tally = (list, field) => {
      for (const p of list) {
        const asg = byId.get(p.assignmentId);
        if (!asg) continue;
        if (asg.teacherId) bump('teacher', asg.teacherId, field);
        for (const cid of asg.classIds) bump('class', cid, field);
        if (asg.roomId) bump('room', asg.roomId, field);
      }
    };
    tally(addedPl, 'added');
    tally(removedPl, 'removed');

    const nameOf = {
      teacher: (id) => (state.teachers.find((t) => t.id === id) || {}).name || '—',
      class: (id) => (state.classes.find((c) => c.id === id) || {}).name || '—',
      room: (id) => (state.rooms.find((r) => r.id === id) || {}).name || '—'
    };
    const rows = (kind) => {
      const out = [];
      for (const [id, ch] of changed[kind]) {
        out.push({
          id, name: nameOf[kind](id),
          before: cb[kind].get(id) || 0,
          after: ca[kind].get(id) || 0,
          added: ch.added, removed: ch.removed
        });
      }
      out.sort((x, y) => (y.added + y.removed) - (x.added + x.removed) || x.name.localeCompare(y.name, 'tr'));
      return out;
    };

    return {
      added: addedPl.length,
      removed: removedPl.length,
      kept: Math.max(0, before.length - removedPl.length),
      teacher: rows('teacher'),
      class: rows('class'),
      room: rows('room'),
      ts: Date.now()
    };
  }

  /* ---------- Manuel yerleştirme doğrulama ---------- */

  function validate(state, assignmentId, day, hour, ignoreIds = [], minutes = null) {
    const a = state.assignments.find((x) => x.id === assignmentId);
    if (!a) return ['Atama bulunamadı.'];
    const reasons = [];
    const ignore = new Set(ignoreIds);
    const lesson = state.lessons.find((l) => l.id === a.lessonId);
    const byId = new Map(state.assignments.map((x) => [x.id, x]));
    /* Hücre süresi: yarım saatlik birebir dersler aynı hücreyi paylaşabilir */
    const slot = N.schedule.day(state.settings).flow.find((x) => x.kind === 'lesson' && x.hour === hour);
    const slotLen = slot ? slot.end - slot.start : 60;
    /* Hücre kapasitesi: en az 60 dk (1 saat) → 30 + 30 dk aynı hücrede iki ders barınabilir */
    const cap = Math.max(slotLen, 60);
    const newMin = minutes && minutes > 0 ? Math.min(minutes, cap) : slotLen;

    let sameDay = 0, classDay = 0, teacherDay = 0;
    /* Hücre kapasitesi yalnızca BU sınıf için sayılır — başka sınıflar aynı saati kullanabilir */
    const cellUsed = state.placements.reduce((m, q) => {
      if (ignore.has(q.id) || q.day !== day || q.hour !== hour) return m;
      const qpa = byId.get(q.assignmentId);
      if (!qpa || !qpa.classIds.some((c) => a.classIds.includes(c))) return m;
      return m + (q.minutes && q.minutes > 0 ? Math.min(q.minutes, cap) : slotLen);
    }, 0);
    const shareOk = cellUsed + newMin <= cap;
    for (const p of state.placements) {
      if (ignore.has(p.id)) continue;
      const pa = byId.get(p.assignmentId);
      if (!pa) continue;
      if (p.day === day && p.hour === hour) {
        if (!shareOk && pa.classIds.some((c) => a.classIds.includes(c))) reasons.push('Sınıf bu saatte dolu.');
        if (a.teacherId && pa.teacherId === a.teacherId) reasons.push('Öğretmen bu saatte başka bir derste.');
        if (a.roomId && pa.roomId === a.roomId) reasons.push('Derslik bu saatte dolu.');
      }
      if (p.assignmentId === a.id && p.day === day) sameDay++;
      if (p.day === day && pa.classIds.some((c) => a.classIds.includes(c))) classDay++;
      if (p.day === day && a.teacherId && pa.teacherId === a.teacherId) teacherDay++;
    }
    if (lesson) {
      if ((lesson.blockedDays || []).includes(day)) reasons.push('Ders bu güne yerleştirilemiyor.');
      const from = Number.isInteger(lesson.hourFrom) ? lesson.hourFrom : 0;
      const to = Number.isInteger(lesson.hourTo) ? lesson.hourTo : state.settings.hoursPerDay - 1;
      if (hour < from || hour > to) reasons.push(`Ders yalnızca ${from + 1}–${to + 1}. saatler arasına yerleşebilir.`);
      if (lesson.maxPerDay && sameDay + 1 > lesson.maxPerDay) {
        reasons.push(`Bu dersin günlük limiti ${lesson.maxPerDay} saat.`);
      }
    }
    const g = state.settings.guidance;
    if (g && g.enabled && day === Number(g.day) && hour === Number(g.hour)) {
      reasons.push('Bu saat rehberlik dersi için ayrılmış.');
    }
    for (const cid of a.classIds) {
      const cls = state.classes.find((c) => c.id === cid);
      const dailyMax = (cls && cls.dailyMax) || state.settings.classDailyMax;
      if (classDay + 1 > dailyMax) reasons.push(`${cls ? cls.name : 'Sınıf'} için günlük ders limiti aşılıyor.`);
    }
    const teacher = a.teacherId ? state.teachers.find((t) => t.id === a.teacherId) : null;
    if (teacher) {
      const tDaily = teacher.dailyMax ? Math.min(teacher.dailyMax, state.settings.hoursPerDay) : state.settings.hoursPerDay;
      if (teacherDay + 1 > tDaily) reasons.push(`Öğretmenin günlük limiti ${tDaily} saat.`);
      if (Array.isArray(teacher.unavailable) && teacher.unavailable.includes(day + '-' + hour)) {
        reasons.push('Öğretmen bu saatte müsait değil.');
      }
    }
    return [...new Set(reasons)];
  }

  function conflicts(state) {
    const byId = new Map(state.assignments.map((a) => [a.id, a]));
    const maps = { cls: new Map(), tea: new Map(), rom: new Map() };
    const push = (map, k, id) => {
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(id);
    };
    for (const p of state.placements) {
      const a = byId.get(p.assignmentId);
      if (!a) continue;
      for (const cid of a.classIds) push(maps.cls, key(cid, p.day, p.hour), p.id);
      if (a.teacherId) push(maps.tea, key(a.teacherId, p.day, p.hour), p.id);
      if (a.roomId) push(maps.rom, key(a.roomId, p.day, p.hour), p.id);
    }
    const bad = new Set();
    Object.values(maps).forEach((map) => {
      map.forEach((ids) => { if (ids.length > 1) ids.forEach((id) => bad.add(id)); });
    });
    return bad;
  }

  function capacityWarnings(state) {
    const warnings = [];
    const s = state.settings;
    const hours = s.hoursPerDay;
    for (const c of state.classes) {
      const need = state.assignments.filter((a) => a.classIds.includes(c.id)).reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
      const daily = Math.min(c.dailyMax || hours, hours);
      const cap = s.activeDays * daily;
      if (need > cap) warnings.push(`${c.name}: ${need} ders saati var, günlük ${daily} saat limitiyle en fazla ${cap} saat yerleşebilir.`);
    }
    for (const t of state.teachers) {
      const need = state.assignments.filter((a) => a.teacherId === t.id).reduce((m, a) => m + (Number(a.weeklyHours) || 0), 0);
      const daily = Math.min(t.dailyMax || hours, hours);
      const blocked = (t.unavailable || []).length;
      const cap = Math.max(0, s.activeDays * daily - blocked);
      if (need > cap) warnings.push(`${t.name}: ${need} ders saati var, yaklaşık ${cap} saatlik müsait kapasite.`);
    }
    return warnings;
  }

  N.plan = { auto, validate, conflicts, buildOccupancy, capacityWarnings, weekGaps, diff, lastDiff: null };
})();
