/* =========================================================
   NOCTIS · Çekirdek katman
   ========================================================= */
(function () {
  const N = (window.N = window.N || {});
  const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  const DAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  const COLORS = ['#22d3ee', '#8b5cf6', '#e879f9', '#a3e635', '#fbbf24', '#fb7185', '#34d399', '#60a5fa', '#f472b6', '#c084fc', '#2dd4bf', '#facc15'];

  /* ---------------- Yardımcılar ---------------- */
  const util = {
    DAYS,
    DAYS_SHORT,
    COLORS,
    uid(prefix = 'id') {
      return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    },
    esc(v) {
      return String(v == null ? '' : v)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    clamp(v, min, max) {
      return Math.min(max, Math.max(min, v));
    },
    initials(name) {
      return String(name || '?')
        .trim().split(/\s+/).slice(0, 2)
        .map((w) => w[0] || '')
        .join('')
        .toUpperCase();
    },
    todayLabel() {
      return new Date().toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' });
    },
    weekStart(date) {
      const x = new Date(date || Date.now());
      const day = (x.getDay() + 6) % 7; // Pazartesi = 0
      x.setDate(x.getDate() - day);
      x.setHours(0, 0, 0, 0);
      return x;
    },
    weekKey(date) {
      const x = this.weekStart(date);
      return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    },
    addDays(date, n) {
      const x = new Date(date);
      x.setDate(x.getDate() + n);
      return x;
    },
    fmtDate(d) {
      const x = new Date(d);
      return `${String(x.getDate()).padStart(2, '0')}.${String(x.getMonth() + 1).padStart(2, '0')}.${x.getFullYear()}`;
    },
    fmtDateShort(d) {
      const x = new Date(d);
      return `${String(x.getDate()).padStart(2, '0')}.${String(x.getMonth() + 1).padStart(2, '0')}`;
    },
    timeAgo(ts) {
      const diff = Math.max(0, Date.now() - ts);
      const m = Math.floor(diff / 60000);
      if (m < 1) return 'az önce';
      if (m < 60) return m + ' dk önce';
      const h = Math.floor(m / 60);
      if (h < 24) return h + ' sa önce';
      const d = Math.floor(h / 24);
      return d + ' gün önce';
    },
    /* Telefon: her yerde 0544 000 00 00 biçimi */
    fmtPhone(v) {
      let d = String(v == null ? '' : v).replace(/\D/g, '');
      if (!d) return '';
      if (d.startsWith('0090')) d = d.slice(4);
      else if (d.startsWith('90') && d.length >= 12) d = d.slice(2);
      if (d.length === 10 && d.startsWith('5')) d = '0' + d;
      if (d.length === 11 && d.startsWith('0')) return d.slice(0, 4) + ' ' + d.slice(4, 7) + ' ' + d.slice(7, 9) + ' ' + d.slice(9, 11);
      return d;
    },
    debounce(fn, wait) {
      let t = null;
      return function (...args) {
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), wait);
      };
    },
    /* ---- İsim eşleştirme: ad-soyad parça uyumu + harf benzerliği ---- */
    nameKey(v) {
      return String(v == null ? '' : v).trim().toLocaleLowerCase('tr')
        .replace(/[\u0307]/g, '')
        .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
        .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
        .replace(/[^a-z0-9]+/g, ' ').trim();
    },
    lev(a, b) {
      const m = a.length, n = b.length;
      if (!m) return n;
      if (!n) return m;
      let prev = [];
      for (let j = 0; j <= n; j++) prev[j] = j;
      for (let i = 1; i <= m; i++) {
        const cur = [i];
        for (let j = 1; j <= n; j++) {
          cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        prev = cur;
      }
      return prev[n];
    },
    nameSim(a, b) {
      const x = this.nameKey(a), y = this.nameKey(b);
      if (!x || !y) return 0;
      if (x === y) return 1;
      const base = Math.max(x.length, y.length) || 1;
      let score = 1 - this.lev(x, y) / base;
      const xt = x.split(' '), yt = y.split(' ');
      const covered = xt.filter((w) => yt.some((v) => v === w || (w.length > 2 && v.startsWith(w)) || (v.length > 2 && w.startsWith(v)))).length;
      score = Math.max(score, (covered / Math.max(xt.length, yt.length)) * 0.92);
      return score;
    },
    samePerson(a, b) { return this.nameSim(a, b) >= 0.72; },
    /* Öğretmen adı: kısa ad varsa ve ayar açıksa kısa ad döner */
    tname(t) {
      if (!t) return 'Öğretmen atanmadı';
      const cfg = (typeof store !== 'undefined' && store && store.state) ? store.state.settings : null;
      const on = !cfg || cfg.teacherShort !== false;
      return on && t.short ? t.short : t.name;
    },
    matchName(query, list, get) {
      if (!this.nameKey(query)) return null;
      const key = get || ((x) => x.name);
      let best = null, bestS = 0;
      for (const item of list || []) {
        const sc = this.nameSim(query, key(item));
        if (sc > bestS) { bestS = sc; best = item; }
      }
      return bestS >= 0.72 ? best : null;
    },
    hash(str) {
      let h = 0;
      for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) | 0;
      return Math.abs(h);
    },
    lessonColor(lesson) {
      return (lesson && lesson.color) || COLORS[0];
    }
  };

  /* ---------------- İkonlar ---------------- */
  const P = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    cap: '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>',
    door: '<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h3"/><path d="M13 20h9"/><path d="M10 12v.01"/><path d="M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.562Z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    chart: '<path d="M3 3v18h18"/><rect x="7" y="10" width="3" height="7"/><rect x="12" y="6" width="3" height="11"/><rect x="17" y="13" width="3" height="4"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    pencil: '<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    minus: '<path d="M5 12h14"/>',
    square: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
    restore: '<rect x="7" y="7" width="13" height="13" rx="2"/><path d="M4 16V5a1 1 0 0 1 1-1h11"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    sparkles: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z"/>',
    wand: '<path d="m15 4 5 5"/><path d="M3 21 17.5 6.5a2.1 2.1 0 0 1 3 3L6 24Z" transform="translate(0 -3)"/><path d="M6 3v3M4.5 4.5h3M18 15v3M16.5 16.5h3"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    whatsapp: '<path fill="currentColor" stroke="none" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/>',
    db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
    palette: '<circle cx="13.5" cy="6.5" r="1.2"/><circle cx="17.5" cy="10.5" r="1.2"/><circle cx="8.5" cy="7.5" r="1.2"/><circle cx="6.5" cy="12.5" r="1.2"/><path d="M12 2a10 10 0 1 0 0 20c1 0 2-.8 2-2 0-.6-.2-1-.5-1.4-.3-.4-.5-.8-.5-1.4 0-1.1.9-2 2-2h2A5 5 0 0 0 22 10c0-4.4-4.5-8-10-8Z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 10v10M15 10v10"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.4 1.8.6 2.7.7a2 2 0 0 1 1.9 2.1Z"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 6 10-6"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    logo: '<path d="M5 19V5l14 14V5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'
  };

  function icon(name, cls = '') {
    const body = P[name] || P.info;
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  /* ---------------- Örnek veri ---------------- */
  function seed() {
    const lessons = [
      ['Matematik', 'MAT', 6, 'normal', 2],
      ['Türkçe', 'TÜR', 5, 'normal', 2],
      ['Fizik', 'FİZ', 4, 'normal', 2],
      ['Kimya', 'KİM', 3, 'normal', 2],
      ['Biyoloji', 'BİO', 3, 'normal', 2],
      ['İngilizce', 'İNG', 4, 'normal', 2],
      ['Tarih', 'TAR', 2, 'normal', 1],
      ['Coğrafya', 'COĞ', 2, 'normal', 1]
    ].map((l, i) => ({
      id: 'les_' + (i + 1),
      name: l[0], short: l[1], weeklyHours: l[2], placement: l[3], maxPerDay: l[4],
      color: COLORS[i % COLORS.length]
    }));

    const teachers = [
      ['Elif Sude Yılmaz', 'Matematik', '0555 101 20 30', 26],
      ['Zeynep Demir', 'Türkçe', '0555 102 20 31', 24],
      ['Mert Kaya', 'Fizik', '0555 103 20 32', 22],
      ['Selin Arslan', 'Kimya', '0555 104 20 33', 20],
      ['Baran Çetin', 'Biyoloji', '0555 105 20 34', 20],
      ['Kerem Aydın', 'İngilizce', '0555 106 20 35', 22],
      ['Nazlı Er', 'Tarih / Coğrafya', '0555 107 20 36', 18]
    ].map((t, i) => ({
      id: 'tea_' + (i + 1),
      name: t[0], branch: t[1], phone: t[2], maxHours: t[3]
    }));

    const classes = [
      ['9-A', '9. Sınıf'], ['9-B', '9. Sınıf'], ['10-A', '10. Sınıf'], ['11-A', '11. Sınıf']
    ].map((c, i) => ({ id: 'cls_' + (i + 1), name: c[0], level: c[1], dailyMax: 8 }));

    const rooms = [
      ['A-101', 'Derslik', 28], ['A-102', 'Derslik', 28], ['B-201', 'Derslik', 30],
      ['C-301', 'Derslik', 26], ['Fen Lab.', 'Laboratuvar', 24]
    ].map((r, i) => ({ id: 'rom_' + (i + 1), name: r[0], type: r[1], capacity: r[2] }));

    const assignments = [];
    let aid = 1;
    classes.forEach((cls, ci) => {
      lessons.forEach((les, li) => {
        const teacher = teachers[li === 6 ? 6 : li % 6];
        const room = rooms[ci % 4];
        assignments.push({
          id: 'asg_' + aid++,
          classIds: [cls.id],
          lessonId: les.id,
          teacherId: teacher.id,
          roomId: room.id,
          weeklyHours: les.weeklyHours
        });
      });
    });

    const studentNames = [
      'Ada Yılmaz', 'Mert Demir', 'Zeynep Kaya', 'Emir Çelik',
      'Elif Şahin', 'Kerem Aydın', 'Nisa Arslan', 'Baran Koç',
      'Defne Yıldız', 'Alp Öztürk', 'Sude Aksoy', 'Can Erdem',
      'İpek Doğan', 'Yiğit Polat', 'Ece Korkmaz', 'Aras Tunç'
    ];
    const students = studentNames.map((name, i) => ({
      id: 'std_' + (i + 1),
      name,
      classId: classes[i % classes.length].id,
      number: 100 + i,
      phone: ''
    }));

    return {
      meta: { app: 'AKS', version: 1, createdAt: Date.now(), demo: true },
      settings: {
        school: 'Meridyen Özel Öğretim Kursu',
        year: '2025 – 2026',
        days: DAYS.slice(),
        activeDays: 5,
        hoursPerDay: 8,
        classDailyMax: 8,
        dayStart: '08:30',
        lessonMin: 40,
        breakMin: 10,
        lunchAfter: 4,
        lunchMin: 30,
        evening: { after: 0, min: 20, pos: 5 },
        slots: null,
        guidance: { enabled: false, name: 'Rehberlik', day: 4, hour: 7 },
        logo: '',
        logoShape: 'circle',
        principalName: '',
        principalPhone: '',
        accent: 'aurora',
        theme: 'light'
      },
      planRules: {
        allowGaps: true,
        maxGaps: 6,
        maxGapBetween: 2,
        teacherDailyMax: 0,
        diffHours: true,
        minDayGap: true,
        merge11: true,
        split2: true,
        tolerance: 1,
        level: 4
      },
      programs: [],
      activeProgramId: null,
      lessons, teachers, classes, rooms, students, assignments,
      oneToOne: [],
      weekHistory: [],
      placements: [],
      activity: [
        { id: util.uid('act'), ts: Date.now() - 1000 * 60 * 3, kind: 'sparkles', text: 'AKS çalışma alanı hazırlandı' },
        { id: util.uid('act'), ts: Date.now() - 1000 * 60 * 26, kind: 'book', text: 'Örnek ders müfredatı yüklendi' },
        { id: util.uid('act'), ts: Date.now() - 1000 * 60 * 60, kind: 'users', text: 'Öğretmen kadrosu tanımlandı' }
      ]
    };
  }

  /* ---------------- Depo ---------------- */
  const store = {
    state: null,
    listeners: [],
    _saveTimer: null,

    async init() {
      let data = null;
      try {
        data = window.noctis ? await window.noctis.load() : JSON.parse(localStorage.getItem('noctis-data'));
      } catch {
        data = null;
      }
      if (data && data.meta && Array.isArray(data.lessons)) {
        this.state = Object.assign(seed(), data);
        this.state.settings = Object.assign(seed().settings, data.settings || {});
        this.state.settings.guidance = Object.assign(seed().settings.guidance, (data.settings || {}).guidance || {});
        this.state.settings.evening = Object.assign(seed().settings.evening, (data.settings || {}).evening || {});
        if (!Array.isArray(this.state.settings.slots)) this.state.settings.slots = null;
        this.state.planRules = Object.assign(seed().planRules, data.planRules || {});
        this.state.programs = Array.isArray(data.programs) ? data.programs : [];
        this.state.activeProgramId = data.activeProgramId || null;
        this.state.students = Array.isArray(data.students) ? data.students : [];
        this.state.oneToOne = Array.isArray(data.oneToOne) ? data.oneToOne : [];
        this.state.weekHistory = Array.isArray(data.weekHistory) ? data.weekHistory : [];
      } else {
        this.state = seed();
      }
      document.body.dataset.accent = this.state.settings.accent || 'aurora';
      document.body.dataset.theme = this.state.settings.theme || 'light';
    },

    onChange(fn) { this.listeners.push(fn); },
    notify() { this.listeners.forEach((fn) => fn(this.state)); },

    saveSoon() {
      clearTimeout(this._saveTimer);
      this._saveTimer = setTimeout(() => this.save(), 350);
    },

    /* Açık programın yerleşimlerini kendi kaydına yaz (veri kaybı önlenir) */
    syncActiveProgram() {
      const s = this.state;
      if (!s || !s.activeProgramId || !Array.isArray(s.programs)) return;
      const p = s.programs.find((x) => x.id === s.activeProgramId);
      if (p) {
        p.placements = JSON.parse(JSON.stringify(s.placements || []));
        p.updatedAt = Date.now();
      }
    },

    async save() {
      this.syncActiveProgram();
      const data = JSON.parse(JSON.stringify(this.state));
      try {
        if (window.noctis) await window.noctis.save(data);
        else localStorage.setItem('noctis-data', JSON.stringify(data));
      } catch { /* sessiz */ }
    },

    mutate(fn, opts = {}) {
      fn(this.state);
      this.saveSoon();
      if (!opts.silent) this.notify();
    },

    log(text, kind = 'sparkles') {
      this.state.activity.unshift({ id: util.uid('act'), ts: Date.now(), kind, text });
      this.state.activity = this.state.activity.slice(0, 40);
    },

    byId(collection, id) {
      return (this.state[collection] || []).find((x) => x.id === id) || null;
    },

    /* Bu haftanın programını geçmişe kaydet (her hafta için son hâli tutulur) */
    snapshotWeek() {
      const s = this.state;
      if (!s) return;
      const key = util.weekKey(new Date());
      if (!Array.isArray(s.weekHistory)) s.weekHistory = [];
      let e = s.weekHistory.find((x) => x.weekStart === key);
      const snapshot = JSON.parse(JSON.stringify(s.placements || []));
      if (e && JSON.stringify(e.placements) === JSON.stringify(snapshot)) return;
      if (!e) { e = { weekStart: key, placements: [] }; s.weekHistory.push(e); }
      e.placements = snapshot;
      e.savedAt = Date.now();
      s.weekHistory.sort((a, b) => a.weekStart.localeCompare(b.weekStart));
      if (s.weekHistory.length > 40) s.weekHistory = s.weekHistory.slice(-40);
      this.saveSoon();
    },

    lesson(id) { return this.byId('lessons', id); },
    teacher(id) { return this.byId('teachers', id); },
    klass(id) { return this.byId('classes', id); },
    room(id) { return this.byId('rooms', id); },
    assignment(id) { return this.byId('assignments', id); },

    add(collection, item, activityText) {
      this.mutate((s) => {
        s[collection].push(item);
        if (activityText) this.log(activityText, collection === 'lessons' ? 'book' : collection === 'teachers' ? 'users' : collection === 'classes' ? 'cap' : collection === 'rooms' ? 'door' : 'link');
      });
    },

    patch(collection, id, changes, activityText) {
      this.mutate((s) => {
        const item = s[collection].find((x) => x.id === id);
        if (item) Object.assign(item, changes);
        if (activityText) this.log(activityText, 'pencil');
      });
    },

    remove(collection, id, activityText) {
      this.mutate((s) => {
        s[collection] = s[collection].filter((x) => x.id !== id);
        if (activityText) this.log(activityText, 'trash');
      });
    },

    stats() {
      const s = this.state;
      const totalHours = s.assignments.reduce((sum, a) => sum + (Number(a.weeklyHours) || 0), 0);
      const placed = s.placements.length;
      const pct = totalHours ? Math.round((placed / totalHours) * 100) : 0;
      return {
        lessons: s.lessons.length,
        teachers: s.teachers.length,
        classes: s.classes.length,
        rooms: s.rooms.length,
        students: (s.students || []).length,
        assignments: s.assignments.length,
        totalHours,
        placed,
        pct: Math.min(100, pct)
      };
    },

    reset(keepSettings = true) {
      const settings = keepSettings ? this.state.settings : seed().settings;
      this.state = seed();
      this.state.settings = settings;
      this.state.placements = [];
      this.state.activity = [];
      this.log('Çalışma alanı sıfırlandı', 'refresh');
      this.saveSoon();
      this.notify();
    }
  };
  N.store = store; // test/debug erişimi

  /* ---------------- Arayüz yardımcıları ---------------- */
  const ui = {
    esc: util.esc,
    icon,

    toast(title, message = '', type = 'info', ttl = 3600) {
      const root = document.getElementById('toast-root');
      if (!root) return;
      const el = document.createElement('div');
      el.className = 'toast ' + type;
      const ic = type === 'success' ? 'check' : type === 'error' ? 'alert' : type === 'warn' ? 'alert' : 'info';
      el.innerHTML = `<div class="t-icon">${icon(ic)}</div>
        <div><b>${util.esc(title)}</b>${message ? `<small>${util.esc(message)}</small>` : ''}</div>`;
      root.appendChild(el);
      setTimeout(() => {
        el.classList.add('out');
        setTimeout(() => el.remove(), 260);
      }, ttl);
    },

    modal({ title, sub = '', body, foot = '', width = '', onMount }) {
      const root = document.getElementById('modal-root');
      const wrap = document.createElement('div');
      wrap.className = 'modal-backdrop';
      wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true" style="${width ? `width:${width}` : ''}">
        <div class="modal-head">
          <div><h3>${util.esc(title)}</h3>${sub ? `<div class="sub">${util.esc(sub)}</div>` : ''}</div>
          <button class="btn-icon" data-close aria-label="Kapat">${icon('x')}</button>
        </div>
        <div class="modal-body">${body}</div>
        ${foot ? `<div class="modal-foot">${foot}</div>` : ''}
      </div>`;
      root.appendChild(wrap);

      const close = () => {
        wrap.remove();
        document.removeEventListener('keydown', onKey);
      };
      const onKey = (e) => { if (e.key === 'Escape') close(); };
      document.addEventListener('keydown', onKey);
      wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
      wrap.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
      const first = wrap.querySelector('input, select, textarea, button');
      if (first) setTimeout(() => first.focus(), 60);
      if (onMount) onMount(wrap, close);
      return { el: wrap, close };
    },

    confirm({ title = 'Emin misiniz?', html, confirmText = 'Sil', danger = true }) {
      return new Promise((resolve) => {
        const m = ui.modal({
          title,
          body: `<div class="confirm-text">${html}</div>`,
          foot: `<button class="btn btn-ghost" data-no>Vazgeç</button>
                 <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes>${util.esc(confirmText)}</button>`,
          onMount(wrap, close) {
            wrap.querySelector('[data-no]').addEventListener('click', () => { close(); resolve(false); });
            wrap.querySelector('[data-yes]').addEventListener('click', () => { close(); resolve(true); });
          }
        });
        m.el.addEventListener('mousedown', (e) => {
          if (e.target === m.el) resolve(false);
        });
      });
    },

    empty({ ic = 'sparkles', title, text, action = '' }) {
      return `<div class="empty">
        <div class="empty-icon">${icon(ic)}</div>
        <h4>${util.esc(title)}</h4>
        <p>${util.esc(text)}</p>
        ${action}
      </div>`;
    },

    avatar(name, color) {
      return `<span class="avatar" style="background:${color || 'var(--grad)'}">${util.esc(util.initials(name))}</span>`;
    }
  };

  N.util = util;
  N.icon = icon;
  N.ui = ui;
  N.store = store;
  N.seed = seed;
  N.DAYS = DAYS;
  N.DAYS_SHORT = DAYS_SHORT;
  N.COLORS = COLORS;

  /* Saat çizelgesi: gün başlangıcı + ders süresi + mola + öğle arası */
  N.schedule = {
    toMin(hhmm) {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
      if (!m) return 8 * 60 + 30;
      return N.util.clamp(parseInt(m[1], 10), 0, 23) * 60 + N.util.clamp(parseInt(m[2], 10), 0, 59);
    },
    fmt(min) {
      const m = ((Math.round(min) % 1440) + 1440) % 1440;
      return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    },
    /* Günün akışını kurar: [{kind:'lesson'|'break'|'lunch'|'evening', hour?, start, end}] */
    /* Ritim boşluğu: idx. ders saatinin ardından kaç dakika (öğle > akşam > mola) */
    rhythmGap(st, afterIdx) {
      const lunchAfter = Number(st.lunchAfter) || 0;
      const lunch = N.util.clamp(Number(st.lunchMin) || 30, 0, 180);
      const ev = st.evening || {};
      const evAfter = Number(ev.after) || 0;
      const evMin = N.util.clamp(Number(ev.min) || 0, 0, 180);
      if (lunchAfter > 0 && afterIdx + 1 === lunchAfter && lunch > 0) return lunch;
      if (evAfter > 0 && afterIdx + 1 === evAfter && evMin > 0) return evMin;
      return N.util.clamp(Number(st.breakMin) || 0, 0, 60);
    },
    /* Manuel seans saatleri geçerli mi? (uzunluk, sıralı, çakışmasız) */
    validSlots(st) {
      const hours = Number(st.hoursPerDay) || 8;
      const sl = st.slots;
      if (!Array.isArray(sl) || sl.length !== hours) return false;
      let prevEnd = -1;
      for (const x of sl) {
        if (!x || !/^\d{1,2}:\d{2}$/.test(String(x.start)) || !/^\d{1,2}:\d{2}$/.test(String(x.end))) return false;
        const a = this.toMin(x.start);
        const b = this.toMin(x.end);
        if (b <= a || a < prevEnd) return false;
        prevEnd = b;
      }
      return true;
    },
    /* Ritimden seans saatleri türet (otomatik yerleşim) */
    autoSlots(settings) {
      const st = settings || store.state.settings;
      const hours = Number(st.hoursPerDay) || 8;
      const lesson = N.util.clamp(Number(st.lessonMin) || 40, 10, 120);
      let cur = this.toMin(st.dayStart);
      const out = [];
      for (let h = 0; h < hours; h++) {
        out.push({ start: this.fmt(cur), end: this.fmt(cur + lesson) });
        cur += lesson;
        if (h < hours - 1) cur += this.rhythmGap(st, h);
      }
      return out;
    },
    day(settings) {
      const st = settings || store.state.settings;
      const hours = Number(st.hoursPerDay) || 8;
      const lesson = N.util.clamp(Number(st.lessonMin) || 40, 10, 120);
      const brk = N.util.clamp(Number(st.breakMin) || 0, 0, 60);
      const lunchAfter = N.util.clamp(Number(st.lunchAfter) || 0, 0, hours);
      const lunch = N.util.clamp(Number(st.lunchMin) || 30, 0, 180);
      const ev = st.evening || {};
      const evAfter = N.util.clamp(Number(ev.after) || 0, 0, hours);
      const evMin = N.util.clamp(Number(ev.min) || 0, 0, 180);
      const flow = [];

      /* Manuel seans saatleri varsa onlardan kur */
      if (this.validSlots(st)) {
        const mins = st.slots.map((x) => ({ a: this.toMin(x.start), b: this.toMin(x.end) }));
        for (let h = 0; h < hours; h++) flow.push({ kind: 'lesson', hour: h, start: mins[h].a, end: mins[h].b });
        for (let h = 0; h < hours - 1; h++) {
          const gapStart = mins[h].b;
          const gapEnd = mins[h + 1].a;
          if (gapEnd <= gapStart) continue;
          let kind = 'break';
          if (lunchAfter > 0 && h + 1 === lunchAfter) kind = 'lunch';
          else if (evAfter > 0 && h + 1 === evAfter) kind = 'evening';
          flow.push({ kind, start: gapStart, end: gapEnd });
        }
        return { flow, end: mins[hours - 1].b, lesson, brk, lunch, lunchAfter, evening: evAfter, eveningMin: evMin, start: mins[0].a, manual: true };
      }

      /* Otomatik ritim: gün başlangıcı + ders + (öğle | akşam | mola) */
      const start = this.toMin(st.dayStart);
      let cur = start;
      for (let h = 0; h < hours; h++) {
        flow.push({ kind: 'lesson', hour: h, start: cur, end: cur + lesson });
        cur += lesson;
        if (h < hours - 1) {
          if (lunchAfter > 0 && h + 1 === lunchAfter && lunch > 0) {
            flow.push({ kind: 'lunch', start: cur, end: cur + lunch });
            cur += lunch;
          } else if (evAfter > 0 && h + 1 === evAfter && evMin > 0) {
            flow.push({ kind: 'evening', start: cur, end: cur + evMin });
            cur += evMin;
          } else if (brk > 0) {
            flow.push({ kind: 'break', start: cur, end: cur + brk });
            cur += brk;
          }
        }
      }
      return { flow, end: cur, lesson, brk, lunch, lunchAfter, evening: evAfter, eveningMin: evMin, start, manual: false };
    },
    /* Saat başlangıç/bitiş etiketleri: ['08:30','09:10',...] (ders saatleri için) */
    labels(settings) {
      return this.day(settings).flow.filter((x) => x.kind === 'lesson').map((x) => ({ start: this.fmt(x.start), end: this.fmt(x.end) }));
    }
  };
})();
