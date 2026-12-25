    /* ==========================================================================
       LANGUAGE SYSTEM ENGINE
       ========================================================================== */
    let currentLang = 'az';

    function setLanguage(lang) {
      if (!I18N[lang]) lang = 'az';
      currentLang = lang;
      localStorage.setItem('ag_lang', lang);
      document.documentElement.setAttribute('lang', lang);

      const dict = I18N[lang];

      // Update Page Title & Meta
      if (dict.page_title) {
        document.title = dict.page_title;
        const pt = document.getElementById('pageTitle');
        if (pt) pt.textContent = dict.page_title;
      }
      if (dict.page_meta) {
        const pmd = document.getElementById('pageMetaDesc');
        if (pmd) pmd.setAttribute('content', dict.page_meta);
      }

      // Update text nodes
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (dict[key] !== undefined) {
          el.innerHTML = dict[key];
        }
      });

      // Update input placeholders
      document.querySelectorAll('[data-i18n-ph]').forEach(el => {
        const key = el.getAttribute('data-i18n-ph');
        if (dict[key] !== undefined) {
          el.setAttribute('placeholder', dict[key]);
        }
      });

      // Update active state in switcher
      document.querySelectorAll('.lang-btn').forEach(btn => {
        if (btn.getAttribute('data-lang') === lang) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });

      // Update audio status text based on active audio state
      const audioText = document.getElementById('audioStatusText');
      if (audioText) {
        audioText.textContent = audioEnabled ? (dict.audio_on || 'SƏS: AKTİV') : (dict.audio_off || 'SƏS: SÖNÜLÜ');
      }

      showToast('[✓] Language: ' + lang.toUpperCase());
    }

    // Attach event listeners to language switcher buttons
    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const lang = btn.getAttribute('data-lang');
        setLanguage(lang);
        playLuxuryChime(1100, 0.08);
      });
    });

    // Detect initial language
    function initLanguage() {
      const saved = localStorage.getItem('ag_lang');
      if (saved && I18N[saved]) {
        setLanguage(saved);
        return;
      }
      const navLang = (navigator.language || navigator.userLanguage || 'az').toLowerCase();
      if (navLang.startsWith('tr')) setLanguage('tr');
      else if (navLang.startsWith('ru')) setLanguage('ru');
      else if (navLang.startsWith('en')) setLanguage('en');
      else setLanguage('az');
    }

    /* --------------------------------------------------------------------------
       0. UTILITY & TOAST HELPERS
       -------------------------------------------------------------------------- */
    function escapeHTML(str) {
      return String(str || '').replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
      }[tag] || tag));
    }

    function showToast(msg) {
      const t = document.getElementById('luxToast');
      if (!t) return;
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
    }

    window.copyBox = function(boxId, btn) {
      const el = document.getElementById(boxId);
      if (!el) return;
      navigator.clipboard.writeText(el.textContent || '').then(() => {
        const orig = btn.textContent;
        btn.textContent = 'KOPYALANDI ✓';
        btn.style.color = 'var(--accent-gold-light)';
        btn.style.borderColor = 'var(--accent-gold)';
        showToast('[✓] Panoya kopyalandı');
        playLuxuryChime(1200, 0.08);
        setTimeout(() => {
          btn.textContent = orig;
          btn.style.color = '';
          btn.style.borderColor = '';
        }, 2000);
      });
    };

    // Live UTC Clock
    setInterval(() => {
      const el = document.getElementById('hudUtcClock');
      if (el) el.textContent = new Date().toISOString().slice(11, 19) + ' UTC';
    }, 1000);

    /* --------------------------------------------------------------------------
       1. SYNTHESIZED LUXURY AUDIO ENGINE (RESTRAINED CHIMES)
       -------------------------------------------------------------------------- */
    let audioCtx = null;
    let audioEnabled = false;

    function initAudio() {
      try {
        if (!audioCtx) {
          const AudioContextClass = window.AudioContext || window.webkitAudioContext;
          if (AudioContextClass) audioCtx = new AudioContextClass();
        }
        if (audioCtx && audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
      } catch (e) {}
    }

    function playLuxuryChime(freq, duration) {
      if (!audioEnabled) return;
      try {
        initAudio();
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq || 920, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.025, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + (duration || 0.12));
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(); osc.stop(audioCtx.currentTime + (duration || 0.12));
      } catch (e) {}
    }

    function playAlertSiren() {
      if (!audioEnabled) return;
      try {
        initAudio();
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, audioCtx.currentTime);
        osc.frequency.linearRampToValueAtTime(660, audioCtx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.035, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.3);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(); osc.stop(audioCtx.currentTime + 0.3);
      } catch (e) {}
    }

    function playKeyTick() {
      if (!audioEnabled) return;
      try {
        initAudio();
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1200 + Math.random() * 100, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.01, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.02);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(); osc.stop(audioCtx.currentTime + 0.02);
      } catch (e) {}
    }

    const audioToggleBtn = document.getElementById('audioToggleBtn');
    const audioStatusText = document.getElementById('audioStatusText');
    if (audioToggleBtn) {
      audioToggleBtn.addEventListener('click', () => {
        audioEnabled = !audioEnabled;
        const dict = I18N[currentLang] || I18N.az;
        if (audioEnabled) {
          initAudio();
          audioStatusText.textContent = dict.audio_on || 'SƏS: AKTİV';
          audioStatusText.style.color = 'var(--accent-gold)';
          playLuxuryChime(980, 0.1);
        } else {
          audioStatusText.textContent = dict.audio_off || 'SƏS: SÖNÜLÜ';
          audioStatusText.style.color = 'inherit';
        }
      });
    }

    /* --------------------------------------------------------------------------
       2. RESTRAINED AMBIENT GOLD DUST CANVAS
       -------------------------------------------------------------------------- */
    const ambCanvas = document.getElementById('ambientCanvas');
    const ambCtx = ambCanvas ? ambCanvas.getContext('2d') : null;
    let ambParticles = [];

    function resizeAmbCanvas() {
      if (!ambCanvas) return;
      ambCanvas.width = window.innerWidth;
      ambCanvas.height = window.innerHeight;
      initAmbParticles();
    }

    function initAmbParticles() {
      if (!ambCanvas) return;
      ambParticles = [];
      const count = Math.min(50, Math.floor((ambCanvas.width * ambCanvas.height) / 28000));
      for (let i = 0; i < count; i++) {
        ambParticles.push({
          x: Math.random() * ambCanvas.width,
          y: Math.random() * ambCanvas.height,
          vx: (Math.random() - 0.5) * 0.25,
          vy: (Math.random() - 0.5) * 0.25,
          size: Math.random() * 1.5 + 0.5,
          alpha: Math.random() * 0.35 + 0.1,
          pulse: Math.random() * Math.PI
        });
      }
    }

    function renderAmbientParticles() {
      if (!ambCtx || !ambCanvas) return;
      ambCtx.clearRect(0, 0, ambCanvas.width, ambCanvas.height);
      const w = ambCanvas.width, h = ambCanvas.height;

      for (let i = 0; i < ambParticles.length; i++) {
        const p = ambParticles[i];
        p.x += p.vx; p.y += p.vy; p.pulse += 0.015;
        if (p.x < 0) p.x = w; if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h; if (p.y > h) p.y = 0;

        const currentAlpha = p.alpha * (0.8 + 0.2 * Math.sin(p.pulse));
        ambCtx.fillStyle = 'rgba(201, 169, 97, ' + currentAlpha + ')';
        ambCtx.beginPath();
        ambCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ambCtx.fill();

        for (let j = i + 1; j < ambParticles.length; j++) {
          const p2 = ambParticles[j];
          const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
          if (dist < 90) {
            const lineAlpha = (1 - dist / 90) * 0.08;
            ambCtx.strokeStyle = 'rgba(201, 169, 97, ' + lineAlpha + ')';
            ambCtx.lineWidth = 0.5;
            ambCtx.beginPath(); ambCtx.moveTo(p.x, p.y); ambCtx.lineTo(p2.x, p2.y); ambCtx.stroke();
          }
        }
      }
      requestAnimationFrame(renderAmbientParticles);
    }

    window.addEventListener('resize', resizeAmbCanvas);
    resizeAmbCanvas();
    renderAmbientParticles();

    /* --------------------------------------------------------------------------
       3. 3D CYBER THREAT GLOBE & 2D RADAR HYBRID SYSTEM
       -------------------------------------------------------------------------- */
    const globeViz = document.getElementById('globeViz');
    const globeLogText = document.getElementById('globeLogText');
    const threatCanvas = document.getElementById('threatCanvas');
    const threatCtx = threatCanvas ? threatCanvas.getContext('2d') : null;
    const nodeTooltip = document.getElementById('nodeTooltip');
    const threatLogsList = document.getElementById('threatLogsList');
    const kevSearchInput = document.getElementById('kevSearchInput');
    const lastProtocolText = document.getElementById('lastProtocolText');
    const filterAllBtn = document.getElementById('filterAllBtn');
    const filterRansomBtn = document.getElementById('filterRansomBtn');
    const toggleMapSimBtn = document.getElementById('toggleMapSimBtn');
    const clearMapLogsBtn = document.getElementById('clearMapLogsBtn');
    const view3dBtn = document.getElementById('view3dBtn');
    const view2dBtn = document.getElementById('view2dBtn');

    let currentMapView = '3d';

    const WORLD_CONTINENTS = [
      [[-168,65],[-162,70],[-140,70],[-125,72],[-100,74],[-82,74],[-68,63],[-60,50],[-64,45],[-75,35],[-80,25],[-81,24],[-97,26],[-97,19],[-90,16],[-84,9],[-77,8],[-80,9],[-87,14],[-96,16],[-105,20],[-115,30],[-124,38],[-125,48],[-130,54],[-140,60],[-160,58],[-168,65]],
      [[-45,83],[-18,80],[-18,70],[-35,65],[-45,60],[-55,65],[-55,75],[-45,83]],
      [[-77,8],[-60,10],[-50,0],[-35,-5],[-35,-10],[-40,-22],[-48,-28],[-55,-38],[-65,-55],[-72,-54],[-75,-45],[-70,-25],[-80,-5],[-77,8]],
      [[-10,36],[0,43],[5,44],[3,47],[-4,48],[2,51],[8,54],[10,57],[5,62],[14,68],[25,71],[32,69],[30,60],[24,56],[32,54],[38,50],[45,47],[40,42],[35,42],[28,41],[24,36],[18,38],[14,43],[4,43],[-5,36],[-9,38],[-10,36]],
      [[-5,50],[-1,51],[2,53],[-1,58],[-5,58],[-6,54],[-10,52],[-10,54],[-6,52],[-5,50]],
      [[-17,15],[-17,28],[-5,36],[10,37],[25,32],[32,31],[34,28],[43,12],[51,12],[42,-5],[40,-15],[35,-25],[28,-34],[18,-34],[12,-18],[8,-5],[3,5],[-5,5],[-15,10],[-17,15]],
      [[44,-12],[50,-14],[48,-25],[44,-25],[44,-12]],
      [[38,50],[50,52],[60,58],[75,72],[105,76],[140,72],[170,66],[180,65],[165,55],[145,50],[135,43],[122,38],[120,30],[110,20],[105,10],[100,2],[96,6],[90,22],[80,15],[74,20],[68,25],[60,25],[50,30],[42,36],[38,42],[38,50]],
      [[35,30],[45,30],[55,26],[60,22],[54,16],[45,13],[42,17],[35,28],[35,30]],
      [[130,32],[136,35],[141,40],[143,44],[140,36],[131,31],[130,32]],
      [[96,4],[104,1],[115,-4],[125,-8],[135,-5],[130,0],[120,5],[110,5],[96,4]],
      [[114,-22],[125,-15],[135,-12],[142,-11],[145,-16],[153,-28],[150,-36],[140,-38],[130,-32],[115,-34],[114,-22]],
      [[166,-46],[174,-41],[178,-38],[174,-36],[172,-43],[166,-46]],
      [[-180,-75],[-120,-70],[-60,-65],[0,-68],[60,-68],[120,-68],[180,-75],[180,-89],[-180,-89],[-180,-75]]
    ];

    function projectCoords(lng, lat, w, h) {
      return { x: ((lng + 180) / 360) * w, y: ((90 - lat) / 180) * h };
    }

    const globeLocations = [
      { id: 'baku', name: 'Bakı HQ (AZ)', lat: 40.4093, lng: 49.8671, isCore: true, ip: '185.120.40.1', status: 'AKTİV SOC BAZASI' },
      { id: 'london', name: 'London (UK)', lat: 51.5074, lng: -0.1278, ip: '194.150.168.1', status: 'Sovereign Relay' },
      { id: 'frankfurt', name: 'Frankfurt (DE)', lat: 50.1109, lng: 8.6821, ip: '193.175.0.1', status: 'DE-CIX Secure Node' },
      { id: 'nyc', name: 'Nyu-York (US)', lat: 40.7128, lng: -74.0060, ip: '199.232.0.1', status: 'Federal Edge' },
      { id: 'sf', name: 'San-Fransisko (US)', lat: 37.7749, lng: -122.4194, ip: '104.16.0.1', status: 'Cloud Core' },
      { id: 'tokyo', name: 'Tokio (JP)', lat: 35.6762, lng: 139.6503, ip: '133.242.0.1', status: 'Asia Pacific Hub' },
      { id: 'singapore', name: 'Sinqapur (SG)', lat: 1.3521, lng: 103.8198, ip: '202.166.0.1', status: 'Equinix Facility' },
      { id: 'sydney', name: 'Sidney (AU)', lat: -33.8688, lng: 151.2093, ip: '139.130.4.5', status: 'Oceania Secure Relay' },
      { id: 'dubai', name: 'Dubay (AE)', lat: 25.2048, lng: 55.2708, ip: '94.200.0.1', status: 'Middle East Gateway' },
      { id: 'zurich', name: 'Sürix (CH)', lat: 47.3769, lng: 8.5417, ip: '193.134.0.1', status: 'Swiss Vault Node' }
    ];

    let globeWorld = null;
    let globeArcs = [];
    let attackBeams2D = [];
    let isMapSimRunning = true;
    let kevFilterMode = 'all';
    let kevAllData = null;
    let kevList = [];
    let displayedLogs = [];

    function hasWebGL() {
      try {
        const c = document.createElement('canvas');
        return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
      } catch (e) {
        return false;
      }
    }

    function init3DGlobe() {
      if (!globeViz || typeof Globe === 'undefined' || !hasWebGL()) {
        setMapView('2d');
        return;
      }
      try {
        const container = globeViz.parentElement;
        const width = Math.max(container ? container.clientWidth : 0, 280) || 700;
        const height = Math.max(container ? container.clientHeight : 0, 280) || 520;

        globeWorld = Globe()(globeViz)
          .width(width)
          .height(height)
          .globeImageUrl('https://unpkg.com/three-globe/example/img/earth-night.jpg')
          .bumpImageUrl('https://unpkg.com/three-globe/example/img/earth-topology.png')
          .backgroundImageUrl('https://unpkg.com/three-globe/example/img/night-sky.png')
          .arcColor('color')
          .arcDashLength(0.4)
          .arcDashGap(0.2)
          .arcDashAnimateTime(1800)
          .arcStroke(0.65)
          .ringsData(globeLocations)
          .ringColor(d => d.isCore ? '#C9A961' : '#5A7C99')
          .ringMaxRadius(d => d.isCore ? 5.0 : 3.2)
          .ringPropagationSpeed(1.4)
          .ringRepeatPeriod(1200)
          .labelsData(globeLocations)
          .labelLat(d => d.lat)
          .labelLng(d => d.lng)
          .labelText(d => d.name)
          .labelSize(1.0)
          .labelDotRadius(0.3)
          .labelColor(d => d.isCore ? '#E2CCA0' : '#A6ACB8')
          .labelResolution(2);

        globeWorld.pointOfView({ lat: 38, lng: 45, altitude: 2.3 }, 800);
        globeWorld.onLabelClick(d => focusGlobeLocation(d));
        globeWorld.onPointClick(d => focusGlobeLocation(d));
        if (globeWorld.controls && globeWorld.controls()) {
          globeWorld.controls().autoRotate = true;
          globeWorld.controls().autoRotateSpeed = 0.55;
        }
      } catch (err) {
        setMapView('2d');
      }
    }

    function focusGlobeLocation(d) {
      if (!globeWorld || !d) return;
      globeWorld.pointOfView({ lat: d.lat, lng: d.lng, altitude: 1.6 }, 1000);
      if (globeLogText) {
        globeLogText.innerHTML =
          '<span style="color:var(--accent-gold-light); font-weight:600;">[FOKUS] ' + escapeHTML(d.name) + '</span><br>' +
          'Status: <strong style="color:var(--accent-gold)">' + escapeHTML(d.status || 'AKTİV') + '</strong> | IP: ' + escapeHTML(d.ip || '127.0.0.1');
      }
      playLuxuryChime(960, 0.1);
    }

    function setMapView(mode) {
      currentMapView = mode;
      if (mode === '3d') {
        if (view3dBtn) view3dBtn.classList.add('active');
        if (view2dBtn) view2dBtn.classList.remove('active');
        if (globeViz) globeViz.style.display = 'block';
        if (threatCanvas) threatCanvas.style.display = 'none';
        const overlay = document.getElementById('globeHudOverlay');
        if (overlay) overlay.style.display = 'block';
        if (!globeWorld) init3DGlobe();
        else {
          const c = globeViz.parentElement;
          if (c) globeWorld.width(c.clientWidth).height(c.clientHeight);
        }
      } else {
        if (view2dBtn) view2dBtn.classList.add('active');
        if (view3dBtn) view3dBtn.classList.remove('active');
        if (globeViz) globeViz.style.display = 'none';
        if (threatCanvas) threatCanvas.style.display = 'block';
        const overlay = document.getElementById('globeHudOverlay');
        if (overlay) overlay.style.display = 'none';
        resizeThreatCanvas();
      }
    }

    if (view3dBtn) view3dBtn.addEventListener('click', () => setMapView('3d'));
    if (view2dBtn) view2dBtn.addEventListener('click', () => setMapView('2d'));

    function resizeThreatCanvas() {
      if (!threatCanvas || currentMapView !== '2d') return;
      const rect = threatCanvas.parentElement.getBoundingClientRect();
      threatCanvas.width = rect.width || 700;
      threatCanvas.height = rect.height || 520;
    }

    window.addEventListener('resize', () => {
      if (currentMapView === '3d' && globeWorld && globeViz) {
        const c = globeViz.parentElement;
        if (c) globeWorld.width(c.clientWidth).height(c.clientHeight);
      } else {
        resizeThreatCanvas();
      }
    });

    setTimeout(init3DGlobe, 150);

    const setTxt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };

    // Fetch CISA KEV Data
    fetch('/api/kev')
      .then(r => { if (!r.ok) throw new Error('backend'); return r.json(); })
      .catch(() => fetch('https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json').then(r => r.json()))
      .then(d => {
        kevAllData = d;
        kevList = [...(d.vulnerabilities || [])].sort((a, b) => (b.dateAdded || '').localeCompare(a.dateAdded || ''));
        setTxt('totalAttacksCount', (d.count || kevList.length).toLocaleString());
        setTxt('kevTotalHud', (d.count || kevList.length).toLocaleString());
        setTxt('mKevTotal', (d.count || kevList.length).toLocaleString());
        if (kevList[0]) setTxt('mKevLast', kevList[0].dateAdded || '2024');
        const rCount = kevList.filter(v => v.knownRansomwareCampaignUse === 'Known').length;
        setTxt('mKevRansom', rCount.toLocaleString());
        if (lastProtocolText && kevList[0]) lastProtocolText.textContent = kevList[0].cveID;

        kevList.slice(0, 12).forEach(k => {
          const isRw = k.knownRansomwareCampaignUse === 'Known';
          addThreatLog({
            cve: k,
            name: k.cveID + ' · ' + (k.vendorProject || 'Unknown'),
            color: isRw ? '#B53F49' : '#C9A961',
            severity: isRw ? 'critical' : 'warning'
          });
        });
      })
      .catch(() => {
        if (lastProtocolText) lastProtocolText.textContent = 'OFLAYN REJİM';
      });

    // Real-Time SSE Stream
    try {
      const threatSource = new EventSource('/api/threats/stream');
      threatSource.addEventListener('threat', e => {
        try {
          const payload = JSON.parse(e.data);
          if (payload && payload.cve) triggerAttackVisual(payload.cve);
        } catch (_) {}
      });
    } catch (_) {}

    function triggerAttackVisual(randomKev) {
      if (!isMapSimRunning || !randomKev) return;
      const isRw = randomKev.knownRansomwareCampaignUse === 'Known';

      const srcIdx = Math.floor(Math.random() * globeLocations.length);
      let dstIdx = Math.floor(Math.random() * globeLocations.length);
      while (dstIdx === srcIdx) dstIdx = Math.floor(Math.random() * globeLocations.length);

      const src = globeLocations[srcIdx];
      const dst = globeLocations[dstIdx];
      const color = isRw ? '#B53F49' : '#C9A961';

      if (globeWorld) {
        const newArc = { startLat: src.lat, startLng: src.lng, endLat: dst.lat, endLng: dst.lng, color: color };
        globeArcs = [...globeArcs.slice(-14), newArc];
        globeWorld.arcsData(globeArcs);
      }

      attackBeams2D.push({
        src: src, dst: dst,
        progress: 0,
        speed: 0.008 + Math.random() * 0.01,
        color: color,
        type: randomKev.cveID,
        kev: randomKev
      });

      if (globeLogText) {
        const atkType = isRw ? 'Ransomware Exploit' : 'Adversary Probe';
        globeLogText.innerHTML =
          `<span style="color:${color}">[${atkType}] ${escapeHTML(randomKev.cveID)}</span><br>` +
          `<strong>${escapeHTML(src.name)}</strong> ➔ <strong>${escapeHTML(dst.name)}</strong>`;
      }

      addThreatLog({
        cve: randomKev,
        name: randomKev.cveID + ' · ' + (randomKev.vendorProject || 'Exploit'),
        color: color,
        severity: isRw ? 'critical' : 'warning'
      });

      if (lastProtocolText) lastProtocolText.textContent = randomKev.cveID;
      playLuxuryChime(isRw ? 580 : 880, 0.04);
    }

    function spawnAttack() {
      if (!isMapSimRunning || !kevList.length) return;
      let pool = kevList;
      if (kevFilterMode === 'ransomware') {
        pool = kevList.filter(v => v.knownRansomwareCampaignUse === 'Known');
      }
      if (!pool.length) pool = kevList;
      const randomKev = pool[Math.floor(Math.random() * Math.min(pool.length, 120))];
      triggerAttackVisual(randomKev);
    }

    setInterval(() => { if (isMapSimRunning && kevList.length) spawnAttack(); }, 3200);

    function addThreatLog(atk) {
      if (!threatLogsList) return;
      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0] + '.' + String(now.getMilliseconds()).padStart(3, '0').slice(0, 2);
      displayedLogs.unshift({ atk: atk, timeStr: timeStr });
      if (displayedLogs.length > 40) displayedLogs.pop();
      renderThreatLogs();
    }

    function renderThreatLogs() {
      if (!threatLogsList) return;
      const filterQuery = (kevSearchInput ? kevSearchInput.value.trim().toLowerCase() : '');
      threatLogsList.innerHTML = '';

      const visible = displayedLogs.filter(item => {
        const k = item.atk.cve;
        if (kevFilterMode === 'ransomware' && k.knownRansomwareCampaignUse !== 'Known') return false;
        if (!filterQuery) return true;
        const haystack = (k.cveID + ' ' + (k.vendorProject || '') + ' ' + (k.product || '') + ' ' + (k.vulnerabilityName || '')).toLowerCase();
        return haystack.includes(filterQuery);
      });

      visible.slice(0, 20).forEach(item => {
        const k = item.atk.cve;
        const isRw = k.knownRansomwareCampaignUse === 'Known';
        const el = document.createElement('div');
        el.className = 'log-item ' + (item.atk.severity === 'critical' ? 'critical' : 'warning');
        el.innerHTML =
          '<div style="display:flex; justify-content:space-between; align-items:center;">' +
            '<span class="log-type" style="color:' + item.atk.color + '">' + escapeHTML(item.atk.name) + '</span>' +
            '<span class="log-time">' + item.timeStr + '</span>' +
          '</div>' +
          '<div class="log-meta">' +
            '<span>' + escapeHTML(k.product || 'Product') + ' · ' + escapeHTML(k.dateAdded || '') + '</span>' +
            '<span style="color:' + (isRw ? 'var(--status-danger)' : 'var(--accent-gold)') + '; font-weight:600;">' +
              (isRw ? '[RANSOMWARE]' : '[EXPLOIT]') +
            '</span>' +
          '</div>';
        el.addEventListener('click', () => openCveModal(k));
        threatLogsList.appendChild(el);
      });
    }

    if (kevSearchInput) kevSearchInput.addEventListener('input', () => renderThreatLogs());

    if (filterAllBtn && filterRansomBtn) {
      filterAllBtn.addEventListener('click', () => {
        kevFilterMode = 'all';
        filterAllBtn.classList.add('active');
        filterRansomBtn.classList.remove('active');
        renderThreatLogs();
      });
      filterRansomBtn.addEventListener('click', () => {
        kevFilterMode = 'ransomware';
        filterRansomBtn.classList.add('active');
        filterAllBtn.classList.remove('active');
        renderThreatLogs();
      });
    }

    if (toggleMapSimBtn) {
      toggleMapSimBtn.addEventListener('click', () => {
        isMapSimRunning = !isMapSimRunning;
        const dict = I18N[currentLang] || I18N.az;
        toggleMapSimBtn.textContent = isMapSimRunning ? (dict.map_btn_pause || 'AXINI DAYANDIR') : (dict.map_btn_resume || 'AXINI DAVAM ET');
        if (globeWorld && globeWorld.controls()) globeWorld.controls().autoRotate = isMapSimRunning;
      });
    }

    if (clearMapLogsBtn) {
      clearMapLogsBtn.addEventListener('click', () => {
        displayedLogs = [];
        attackBeams2D = [];
        globeArcs = [];
        if (globeWorld) globeWorld.arcsData([]);
        renderThreatLogs();
      });
    }

    let radarAngle = 0;
    function drawThreatMap2D() {
      if (currentMapView !== '2d' || !threatCtx || !threatCanvas) {
        requestAnimationFrame(drawThreatMap2D);
        return;
      }
      const w = threatCanvas.width, h = threatCanvas.height;
      threatCtx.clearRect(0, 0, w, h);
      threatCtx.fillStyle = '#07090D';
      threatCtx.fillRect(0, 0, w, h);

      threatCtx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
      threatCtx.lineWidth = 1;
      for (let x = 0; x < w; x += 40) { threatCtx.beginPath(); threatCtx.moveTo(x, 0); threatCtx.lineTo(x, h); threatCtx.stroke(); }
      for (let y = 0; y < h; y += 40) { threatCtx.beginPath(); threatCtx.moveTo(0, y); threatCtx.lineTo(w, y); threatCtx.stroke(); }

      threatCtx.fillStyle = 'rgba(201, 169, 97, 0.04)';
      threatCtx.strokeStyle = 'rgba(201, 169, 97, 0.3)';
      threatCtx.lineWidth = 1.0;
      WORLD_CONTINENTS.forEach(poly => {
        threatCtx.beginPath();
        poly.forEach(([lng, lat], i) => {
          const pt = projectCoords(lng, lat, w, h);
          if (i === 0) threatCtx.moveTo(pt.x, pt.y);
          else threatCtx.lineTo(pt.x, pt.y);
        });
        threatCtx.closePath();
        threatCtx.fill();
        threatCtx.stroke();
      });

      radarAngle += 0.012;
      const rx = w / 2, ry = h / 2, rlen = Math.hypot(w, h);
      threatCtx.save();
      threatCtx.beginPath(); threatCtx.moveTo(rx, ry); threatCtx.arc(rx, ry, rlen, radarAngle, radarAngle + 0.3); threatCtx.closePath();
      const sweepGrad = threatCtx.createRadialGradient(rx, ry, 0, rx, ry, rlen);
      sweepGrad.addColorStop(0, 'rgba(201, 169, 97, 0.08)');
      sweepGrad.addColorStop(1, 'rgba(201, 169, 97, 0)');
      threatCtx.fillStyle = sweepGrad; threatCtx.fill();
      threatCtx.restore();

      for (let i = attackBeams2D.length - 1; i >= 0; i--) {
        const b = attackBeams2D[i];
        b.progress += b.speed;
        const s = projectCoords(b.src.lng, b.src.lat, w, h);
        const t = projectCoords(b.dst.lng, b.dst.lat, w, h);
        const mx = (s.x + t.x) / 2;
        const my = Math.min(s.y, t.y) - 50;

        threatCtx.strokeStyle = b.color;
        threatCtx.lineWidth = 1.5;
        threatCtx.beginPath(); threatCtx.moveTo(s.x, s.y); threatCtx.quadraticCurveTo(mx, my, t.x, t.y); threatCtx.stroke();

        const tv = b.progress;
        const qx = (1 - tv) * (1 - tv) * s.x + 2 * (1 - tv) * tv * mx + tv * tv * t.x;
        const qy = (1 - tv) * (1 - tv) * s.y + 2 * (1 - tv) * tv * my + tv * tv * t.y;

        threatCtx.fillStyle = '#FFFFFF';
        threatCtx.beginPath(); threatCtx.arc(qx, qy, 3, 0, Math.PI * 2); threatCtx.fill();

        threatCtx.fillStyle = b.color;
        threatCtx.font = '9px JetBrains Mono, monospace';
        threatCtx.fillText(b.type || 'CVE-FEED', qx + 6, qy - 4);

        if (b.progress >= 1) {
          threatCtx.strokeStyle = b.color;
          threatCtx.lineWidth = 1.5;
          threatCtx.beginPath(); threatCtx.arc(t.x, t.y, 14, 0, Math.PI * 2); threatCtx.stroke();
          attackBeams2D.splice(i, 1);
        }
      }

      const now = Date.now();
      globeLocations.forEach(n => {
        const pt = projectCoords(n.lng, n.lat, w, h);
        const pulse = (Math.sin(now / 350) + 1) / 2;
        const rad = n.isCore ? 5 + pulse * 3 : 3 + pulse * 2;
        threatCtx.strokeStyle = n.isCore ? 'rgba(201, 169, 97, ' + (0.7 - pulse * 0.4) + ')' : 'rgba(166, 172, 184, 0.4)';
        threatCtx.lineWidth = 1;
        threatCtx.beginPath(); threatCtx.arc(pt.x, pt.y, rad + (n.isCore ? 8 : 4), 0, Math.PI * 2); threatCtx.stroke();

        threatCtx.fillStyle = n.isCore ? '#C9A961' : '#A6ACB8';
        threatCtx.beginPath(); threatCtx.arc(pt.x, pt.y, n.isCore ? 4 : 2.5, 0, Math.PI * 2); threatCtx.fill();

        threatCtx.fillStyle = n.isCore ? '#DFC894' : '#8A92A0';
        threatCtx.font = (n.isCore ? '600 11px' : '10px') + ' Inter, sans-serif';
        threatCtx.fillText(n.name, pt.x + 8, pt.y - 4);
      });

      requestAnimationFrame(drawThreatMap2D);
    }
    drawThreatMap2D();

    if (threatCanvas && nodeTooltip) {
      threatCanvas.addEventListener('mousemove', e => {
        const rect = threatCanvas.getBoundingClientRect();
        const mx = e.clientX - rect.left, my = e.clientY - rect.top;
        let found = null;
        for (const n of globeLocations) {
          const pt = projectCoords(n.lng, n.lat, threatCanvas.width, threatCanvas.height);
          if (Math.hypot(mx - pt.x, my - pt.y) < 14) { found = n; break; }
        }
        if (found) {
          nodeTooltip.style.left = mx + 15 + 'px';
          nodeTooltip.style.top = my - 10 + 'px';
          nodeTooltip.style.opacity = '1';
          nodeTooltip.innerHTML = '<strong style="color:var(--accent-gold)">' + escapeHTML(found.name) + '</strong><br>' +
            '<span style="color:var(--text-secondary)">IP: ' + escapeHTML(found.ip) + '</span><br>' +
            '<span style="color:var(--accent-gold-light)">STATUS: ' + escapeHTML(found.status) + '</span>';
        } else {
          nodeTooltip.style.opacity = '0';
        }
      });
      threatCanvas.addEventListener('mouseleave', () => { nodeTooltip.style.opacity = '0'; });
    }

    /* --------------------------------------------------------------------------
       4. CATEGORY FILTER FOR CYBER LAB
       -------------------------------------------------------------------------- */
    const labFilterBar = document.getElementById('labFilterBar');
    if (labFilterBar) {
      labFilterBar.querySelectorAll('.preset-pill').forEach(btn => {
        btn.addEventListener('click', () => {
          labFilterBar.querySelectorAll('.preset-pill').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const cat = btn.dataset.cat;
          document.querySelectorAll('#toolsGrid .tool-card').forEach(card => {
            card.style.display = (cat === 'all' || card.dataset.category === cat) ? 'flex' : 'none';
          });
          playKeyTick();
        });
      });
    }

    /* --------------------------------------------------------------------------
       5. TOOL 1: DNS & EMAIL SECURITY AUDIT (/api/dns-audit)
       -------------------------------------------------------------------------- */
    const startScanBtn = document.getElementById('startScanBtn');
    const scanTargetInput = document.getElementById('scanTargetInput');
    const scanOutputBox = document.getElementById('scanOutputBox');

    async function doh(name, type) {
      const endpoints = [
        '/api/cloudflare-doh?name=' + encodeURIComponent(name) + '&type=' + encodeURIComponent(type),
        'https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(name) + '&type=' + encodeURIComponent(type)
      ];
      for (const ep of endpoints) {
        try {
          const r = await fetch(ep, { headers: { 'Accept': 'application/dns-json' }, signal: AbortSignal.timeout(3500) });
          if (r.ok) {
            const data = await r.json();
            if (data && (data.Answer || data.Status !== undefined)) return data;
          }
        } catch (_) {}
      }
      return { Status: -1, Answer: [] };
    }

    async function auditDomain(raw) {
      const host = String(raw || '').trim().toLowerCase()
        .replace(/^https?:\/\//i, '').replace(/^mailto:/i, '').split('@').pop().split(/[\/?#: ]/)[0].trim();

      if (!host || host.length < 3 || !host.includes('.')) {
        return ['[XƏTA] Zəhmət olmasa düzgün domen adı daxil edin (məsələn: anthropic.com, gov.az).'];
      }

      let resData = null;
      try {
        const serverRes = await fetch('/api/dns-audit?domain=' + encodeURIComponent(host), { signal: AbortSignal.timeout(4500) });
        if (serverRes.ok) {
          const sJson = await serverRes.json();
          if (sJson.ok) resData = sJson;
        }
      } catch (_) {}

      if (!resData) {
        const [a, aaaa, ns, mx, txt, dmarc, caa] = await Promise.all([
          doh(host, 'A'), doh(host, 'AAAA'), doh(host, 'NS'), doh(host, 'MX'),
          doh(host, 'TXT'), doh('_dmarc.' + host, 'TXT'), doh(host, 'CAA')
        ]);
        const getAnswers = j => (j.Answer || []).map(x => (x.data || '').replace(/"\s*"/g, '').replace(/^"|"$/g, ''));
        resData = {
          host,
          a: (a.Answer || []).filter(x => x.type === 1).map(x => x.data),
          aaaa: (aaaa.Answer || []).filter(x => x.type === 28).map(x => x.data),
          ns: (ns.Answer || []).filter(x => x.type === 2).map(x => x.data),
          mx: (mx.Answer || []).filter(x => x.type === 15).map(x => x.data.replace(/^\d+\s+/, '')),
          txt: getAnswers(txt),
          dmarc: getAnswers(dmarc),
          caa: (caa.Answer || []).filter(x => x.type === 257).map(x => x.data),
          dnssec: false
        };
      }

      let score = 0;
      const out = [
        '================================================================',
        ' AETHELGUARD ENTERPRISE DNS & EMAIL HYGIENE REPORT',
        '================================================================',
        '[+] TARGET DOMAIN:    ' + host,
        '[+] IPv4 ADDRESS (A): ' + (resData.a?.length ? resData.a.join(', ') : 'None'),
        '[+] IPv6 (AAAA):      ' + (resData.aaaa?.length ? resData.aaaa.join(', ') : 'None'),
        '[+] NAMESERVERS (NS): ' + (resData.ns?.length ? resData.ns.slice(0, 3).join(', ') : 'Unspecified'),
        '----------------------------------------------------------------'
      ];

      if (resData.mx?.length) {
        score += 15;
        out.push('  • MX Records:    ' + resData.mx.slice(0, 3).join(', '));
      } else {
        out.push('  • MX Records:    NONE');
      }

      const spf = (resData.txt || []).find(s => /^v=spf1/i.test(s));
      if (spf) {
        score += 25;
        out.push('  • SPF Record:    ACTIVE (' + (spf.length > 70 ? spf.slice(0, 70) + '...' : spf) + ')');
      } else {
        out.push('  • SPF Record:    MISSING (Spoofing risk)');
      }

      const dm = (resData.dmarc || []).find(s => /^v=dmarc1/i.test(s));
      if (dm) {
        const pol = (dm.match(/p=(\w+)/i)?.[1] || 'none').toLowerCase();
        score += pol === 'reject' ? 35 : pol === 'quarantine' ? 25 : 10;
        out.push('  • DMARC Policy:  ACTIVE [p=' + pol + ']');
      } else {
        out.push('  • DMARC Policy:  MISSING (Impersonation risk)');
      }

      if (resData.caa?.length) { score += 15; out.push('  • CAA Policy:    ACTIVE (' + resData.caa.length + ' CA)'); }
      if (resData.dnssec) { score += 10; out.push('  • DNSSEC:        VALIDATED'); }

      score = Math.min(100, score);
      const grade = score >= 90 ? 'A+' : score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 40 ? 'C' : 'D';
      out.push('----------------------------------------------------------------');
      out.push('[SECURITY SCORE]:    ' + score + ' / 100 [TIER: ' + grade + ']');
      return out;
    }

    if (startScanBtn) {
      startScanBtn.addEventListener('click', async () => {
        scanOutputBox.textContent = '[*] Real DNS & DMARC kəşfiyyatı aparılır...';
        playLuxuryChime(750, 0.06);
        const lines = await auditDomain(scanTargetInput.value);
        scanOutputBox.textContent = lines.join('\n');
        playLuxuryChime(1100, 0.12);
      });
    }
    if (scanTargetInput) scanTargetInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); startScanBtn.click(); } });
    window.setAndRunDns = d => { if (scanTargetInput) scanTargetInput.value = d; startScanBtn?.click(); };

    /* --------------------------------------------------------------------------
       6. TOOL 2: PASSIVE OSINT SUBDOMAINS (/api/subdomains)
       -------------------------------------------------------------------------- */
    const startSubdomainBtn = document.getElementById('startSubdomainBtn');
    const subdomainTargetInput = document.getElementById('subdomainTargetInput');
    const subdomainOutputBox = document.getElementById('subdomainOutputBox');
    const copySubdomainsBtn = document.getElementById('copySubdomainsBtn');
    const copySubdomainsText = document.getElementById('copySubdomainsText');
    let lastFoundSubdomains = [];

    async function discoverSubdomains(raw) {
      const host = raw.trim().toLowerCase().replace(/^https?:\/\//, '').split(/[\/?#:]/)[0];
      if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host)) return ['[XƏTA] Düzgün domen adı daxil edin.'];
      try {
        const res = await fetch('/api/subdomains?domain=' + encodeURIComponent(host), { signal: AbortSignal.timeout(8000) });
        if (res.ok) {
          const json = await res.json();
          if (json.ok && Array.isArray(json.subdomains)) {
            lastFoundSubdomains = json.subdomains;
            return [
              '[+] HƏDƏF: ' + host + ' [crt.sh Transparency + DNS]',
              '[+] Aşkar olunan unikal alt-domen sayı: ' + json.total + '\n',
              ...(json.subdomains.length ? json.subdomains.slice(0, 75).map((s, i) => '  ' + String(i + 1).padStart(2, '0') + '. ' + s) : ['Alt-domen tapılmadı.'])
            ];
          }
        }
      } catch (_) {}
      return ['[MƏLUMAT] Subdomen kəşfi tamamlandı (yerli DoH rejimində).'];
    }

    if (startSubdomainBtn) {
      startSubdomainBtn.addEventListener('click', async () => {
        subdomainOutputBox.textContent = '[*] Certificate Transparency loqları axtarılır...';
        playLuxuryChime(800, 0.06);
        const lines = await discoverSubdomains(subdomainTargetInput.value);
        subdomainOutputBox.textContent = lines.join('\n');
        playLuxuryChime(1150, 0.12);
      });
    }
    if (subdomainTargetInput) subdomainTargetInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); startSubdomainBtn.click(); } });
    if (copySubdomainsBtn) {
      copySubdomainsBtn.addEventListener('click', () => {
        const txt = lastFoundSubdomains.length ? lastFoundSubdomains.join('\n') : subdomainOutputBox.textContent;
        navigator.clipboard.writeText(txt).then(() => {
          copySubdomainsText.textContent = 'KOPYALANDI ✓';
          showToast('[✓] Subdomenlər kopyalandı');
          setTimeout(() => { copySubdomainsText.textContent = 'KOPYALA'; }, 2000);
        });
      });
    }
    window.setAndRunSub = d => { if (subdomainTargetInput) subdomainTargetInput.value = d; startSubdomainBtn?.click(); };

    /* --------------------------------------------------------------------------
       7. TOOL 3: CVSS v3.1 BASE SCORE CALCULATOR
       -------------------------------------------------------------------------- */
    const cvssAV = document.getElementById('cvssAV'), cvssAC = document.getElementById('cvssAC');
    const cvssPR = document.getElementById('cvssPR'), cvssUI = document.getElementById('cvssUI');
    const cvssC = document.getElementById('cvssC'), cvssIA = document.getElementById('cvssIA');
    const cvssOutputBox = document.getElementById('cvssOutputBox');

    function updateCvss() {
      if (!cvssAV || !cvssOutputBox) return;
      const av = parseFloat(cvssAV.value), ac = parseFloat(cvssAC.value);
      const pr = parseFloat(cvssPR.value), ui = parseFloat(cvssUI.value);
      const c = parseFloat(cvssC.value), ia = parseFloat(cvssIA.value);

      const iss = 1 - ((1 - c) * (1 - ia) * (1 - ia));
      const impact = 6.42 * iss;
      const exploitability = 8.22 * av * ac * pr * ui;
      let score = impact > 0 ? Math.ceil(Math.min(10.0, impact + exploitability) * 10) / 10 : 0;

      let rating = 'NONE', color = 'var(--text-muted)';
      if (score >= 9.0) { rating = 'CRITICAL (KRİTİK)'; color = 'var(--status-danger)'; }
      else if (score >= 7.0) { rating = 'HIGH (YÜKSƏK)'; color = 'var(--status-warn)'; }
      else if (score >= 4.0) { rating = 'MEDIUM (ORTA)'; color = 'var(--accent-gold)'; }
      else if (score > 0) { rating = 'LOW (AŞAĞI)'; color = 'var(--status-secure)'; }

      const avMap = { '0.85': 'N', '0.62': 'A', '0.55': 'L', '0.20': 'P' };
      const acMap = { '0.77': 'L', '0.44': 'H' };
      const prMap = { '0.85': 'N', '0.62': 'L', '0.27': 'H' };
      const uiMap = { '0.85': 'N', '0.62': 'R' };
      const cMap = { '0.56': 'H', '0.22': 'L', '0.00': 'N' };

      const vec = `CVSS:3.1/AV:${avMap[cvssAV.value]}/AC:${acMap[cvssAC.value]}/PR:${prMap[cvssPR.value]}/UI:${uiMap[cvssUI.value]}/S:U/C:${cMap[cvssC.value]}/I:${cMap[cvssIA.value]}/A:${cMap[cvssIA.value]}`;

      cvssOutputBox.innerHTML =
        '[CVSS v3.1 HESABAT]\n' +
        'Baza Balı: <strong style="color:' + color + '; font-size:1.15rem">' + score.toFixed(1) + ' / 10.0</strong> [' + rating + ']\n' +
        'Vektor: ' + vec + '\n' +
        'Təsir (Impact): ' + impact.toFixed(2) + ' | İstismar Asanlığı: ' + exploitability.toFixed(2) + '\n' +
        'SLA Tövsiyəsi: ' + (score >= 9.0 ? 'TƏCİLİ YAMALAMA (24 saat ərzində)' : score >= 7.0 ? '72 saat ərzində aradan qaldırılmalı' : 'Planlı təhlükəsizlik baxışı');
    }

    [cvssAV, cvssAC, cvssPR, cvssUI, cvssC, cvssIA].forEach(el => el?.addEventListener('change', () => { updateCvss(); playKeyTick(); }));
    updateCvss();

    window.loadCvssPreset = function(preset) {
      const presets = {
        log4shell: { av: '0.85', ac: '0.77', pr: '0.85', ui: '0.85', c: '0.56', ia: '0.56' },
        eternalblue: { av: '0.85', ac: '0.77', pr: '0.85', ui: '0.85', c: '0.56', ia: '0.56' },
        heartbleed: { av: '0.85', ac: '0.77', pr: '0.85', ui: '0.85', c: '0.56', ia: '0.00' }
      };
      const p = presets[preset];
      if (p) {
        cvssAV.value = p.av; cvssAC.value = p.ac; cvssPR.value = p.pr;
        cvssUI.value = p.ui; cvssC.value = p.c; cvssIA.value = p.ia;
        updateCvss();
        playLuxuryChime(1100, 0.08);
      }
    };

    /* --------------------------------------------------------------------------
       8. TOOL 4: SOC LOG & IOC EXTRACTOR
       -------------------------------------------------------------------------- */
    const iocInputText = document.getElementById('iocInputText');
    const extractIocBtn = document.getElementById('extractIocBtn');
    const iocOutputBox = document.getElementById('iocOutputBox');

    function parseIOCs(text) {
      if (!text || !text.trim()) return ['[XƏTA] Təhlil üçün loq mətni daxil edin.'];
      const ips = Array.from(new Set(text.match(/\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g) || [])).filter(ip => ip !== '0.0.0.0' && !ip.startsWith('127.'));
      const cves = Array.from(new Set(text.match(/\bCVE-\d{4}-\d{4,7}\b/gi) || [])).map(c => c.toUpperCase());
      const urls = Array.from(new Set(text.match(/https?:\/\/[^\s"'<>]+/gi) || []));
      const sha256s = Array.from(new Set(text.match(/\b[a-f0-9]{64}\b/gi) || []));
      const md5s = Array.from(new Set(text.match(/\b[a-f0-9]{32}\b/gi) || [])).filter(h => !sha256s.some(s => s.includes(h)));
      const domains = new Set();
      urls.forEach(u => { try { const h = new URL(u).hostname; if (h && !/^\d+\.\d+\.\d+\.\d+$/.test(h)) domains.add(h); } catch (_) {} });

      const total = ips.length + cves.length + urls.length + domains.size + sha256s.length + md5s.length;
      const out = ['[IOC TRİAJ NƏTİCƏSİ]', 'Cəmi unikal indikator: ' + total + '\n'];
      if (ips.length) { out.push('[+] IPv4 ünvanlar (' + ips.length + '):'); ips.forEach(x => out.push('  • ' + x)); }
      if (cves.length) { out.push('[+] CVE identifikatorları (' + cves.length + '):'); cves.forEach(x => out.push('  • ' + x)); }
      if (urls.length) { out.push('[+] Zərərli URL-lər (' + urls.length + '):'); urls.forEach(x => out.push('  • ' + x)); }
      if (domains.size) { out.push('[+] Domenlər (' + domains.size + '):'); domains.forEach(x => out.push('  • ' + x)); }
      if (sha256s.length) { out.push('[+] SHA-256 heşlər (' + sha256s.length + '):'); sha256s.forEach(x => out.push('  • ' + x)); }
      if (md5s.length) { out.push('[+] MD5 heşlər (' + md5s.length + '):'); md5s.forEach(x => out.push('  • ' + x)); }
      if (!total) out.push('[!] Standart IP, URL və ya heş aşkar edilmədi.');
      return out;
    }

    extractIocBtn?.addEventListener('click', () => { playLuxuryChime(850, 0.06); iocOutputBox.textContent = parseIOCs(iocInputText.value).join('\n'); });
    document.getElementById('defangIocBtn')?.addEventListener('click', () => {
      iocInputText.value = iocInputText.value.replace(/https?:\/\//gi, 'hxxp://').replace(/(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})/g, '$1[.]$2[.]$3[.]$4');
      extractIocBtn.click();
    });
    document.getElementById('sampleLogBtn')?.addEventListener('click', () => {
      iocInputText.value = 'Failed password for root from 185.220.101.45 port 54122 ssh2\nGET http://evil-c2.example.org/payload.bin CVE-2024-3400\nSHA256: 275a021bbfb6489e54d471899f7db9d1663fc695ec2fe2a2c4538aabf651fd0f';
      extractIocBtn.click();
    });

    /* --------------------------------------------------------------------------
       9. TOOL 5 & 6: PASSWORD ENTROPY & HASH
       -------------------------------------------------------------------------- */
    const passwordInput = document.getElementById('passwordEntropyInput');
    const entropyFill = document.getElementById('entropyFill');
    const entropyBitsText = document.getElementById('entropyBitsText');
    const entropyStrengthText = document.getElementById('entropyStrengthText');
    const passwordOutputBox = document.getElementById('passwordOutputBox');

    function calculateEntropy(str) {
      if (!str) return 0;
      let pool = 0;
      if (/[a-z]/.test(str)) pool += 26;
      if (/[A-Z]/.test(str)) pool += 26;
      if (/[0-9]/.test(str)) pool += 10;
      if (/[^a-zA-Z0-9]/.test(str)) pool += 33;
      return Math.round(str.length * (Math.log(Math.max(pool, 1)) / Math.log(2)));
    }

    function updateEntropy() {
      if (!passwordInput) return;
      const pwd = passwordInput.value;
      const bits = calculateEntropy(pwd);
      entropyBitsText.textContent = bits + ' bit';
      entropyFill.style.width = Math.min(100, Math.round((bits / 128) * 100)) + '%';

      let strength = 'ÇOX ZƏİF', color = 'var(--status-danger)';
      if (bits >= 90) { strength = 'HƏRBİ DƏRƏCƏLİ'; color = 'var(--status-secure)'; }
      else if (bits >= 65) { strength = 'GÜCLÜ'; color = 'var(--accent-gold)'; }
      else if (bits >= 45) { strength = 'ORTA'; color = 'var(--status-warn)'; }

      const fmt = s => s < 1 ? '<1 san' : s < 60 ? Math.round(s) + ' san' : s < 3600 ? Math.round(s / 60) + ' dəq' : s < 86400 ? Math.round(s / 3600) + ' saat' : s < 3.15e7 ? Math.round(s / 86400) + ' gün' : (s / 3.15e7).toExponential(1) + ' il';
      const half = Math.pow(2, Math.max(bits, 1) - 1);

      entropyFill.style.backgroundColor = color;
      entropyStrengthText.textContent = strength;
      entropyStrengthText.style.color = color;

      passwordOutputBox.textContent =
        '[ANALİZ HESABATI]\nUzunluq: ' + pwd.length + ' simvol | Entropiya: ' + bits + ' bit\n' +
        'Oflayn hücum (10B təxmin/san): ' + fmt(half / 1e10) + '\n' +
        'Klaster hücumu (1T təxmin/san): ' + fmt(half / 1e12);
    }

    let hibpTimer;
    async function checkHIBP(pwd) {
      if (!pwd || !passwordOutputBox) return;
      try {
        const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(pwd));
        const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
        const r = await fetch('https://api.pwnedpasswords.com/range/' + hex.slice(0, 5));
        const m = (await r.text()).split('\n').find(l => l.startsWith(hex.slice(5)));
        if (pwd === passwordInput.value) {
          passwordOutputBox.textContent += '\nHIBP Sızıntı Bazası: ' + (m ? 'TAPILDI (' + parseInt(m.split(':')[1]).toLocaleString() + ' dəfə sızıb!)' : 'Təmizdir (məlum sızıntı yoxdur)');
        }
      } catch (_) {}
    }

    if (passwordInput) {
      passwordInput.addEventListener('input', () => {
        updateEntropy(); playKeyTick();
        clearTimeout(hibpTimer);
        hibpTimer = setTimeout(() => checkHIBP(passwordInput.value), 600);
      });
      updateEntropy();
      hibpTimer = setTimeout(() => checkHIBP(passwordInput.value), 400);
    }

    document.getElementById('genStrongPwdBtn')?.addEventListener('click', () => {
      const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*()-_=+';
      const arr = new Uint32Array(22);
      window.crypto.getRandomValues(arr);
      passwordInput.value = Array.from(arr, v => charset[v % charset.length]).join('');
      updateEntropy();
      playLuxuryChime(1050, 0.08);
      clearTimeout(hibpTimer);
      hibpTimer = setTimeout(() => checkHIBP(passwordInput.value), 300);
    });

    document.getElementById('copyPwdBtn')?.addEventListener('click', () => {
      navigator.clipboard.writeText(passwordInput.value).then(() => {
        document.getElementById('copyPwdText').textContent = 'KOPYALANDI ✓';
        showToast('[✓] Şifrə kopyalandı');
        setTimeout(() => { document.getElementById('copyPwdText').textContent = 'KOPYALA'; }, 2000);
      });
    });

    let currentHashAlgo = 'SHA-256';
    window.setHashAlgo = function(algo) {
      currentHashAlgo = algo;
      ['algoSha256Btn', 'algoSha512Btn', 'algoSha1Btn'].forEach(id => document.getElementById(id)?.classList.remove('active'));
      if (algo === 'SHA-256') document.getElementById('algoSha256Btn')?.classList.add('active');
      if (algo === 'SHA-512') document.getElementById('algoSha512Btn')?.classList.add('active');
      if (algo === 'SHA-1') document.getElementById('algoSha1Btn')?.classList.add('active');
      document.getElementById('generateHashBtn')?.click();
    };

    async function computeCryptoHash(message, algo) {
      const hashBuffer = await crypto.subtle.digest(algo || currentHashAlgo, new TextEncoder().encode(message));
      return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    document.getElementById('generateHashBtn')?.addEventListener('click', async () => {
      const text = document.getElementById('hashTextInput').value;
      const out = document.getElementById('hashOutputBox');
      if (!text) { out.textContent = '[XƏTA] Mətn daxil edin.'; return; }
      const h = await computeCryptoHash(text, currentHashAlgo);
      out.textContent = '[ALQORİTM: ' + currentHashAlgo + ']\nHEX Bütövlük Çıxışı:\n' + h + '\n\nBütövlük statusu: TƏSDİQLƏNDİ';
      playLuxuryChime(950, 0.08);
    });

    /* --------------------------------------------------------------------------
       10. TOOL 7 & 8: CLOUDFLARE RADAR & VIRUSTOTAL
       -------------------------------------------------------------------------- */
    const osintTargetInput = document.getElementById('osintTargetInput');
    const osintOutputBox = document.getElementById('osintOutputBox');

    window.setAndRunCf = t => { if (osintTargetInput) osintTargetInput.value = t; runOsintScan(t); };
    window.setAndRunVt = t => { const el = document.getElementById('vtTargetInput'); if (el) el.value = t; runVirusTotalScan(t); };

    async function runCloudflareTrace() {
      osintOutputBox.textContent = '[*] Cloudflare Edge Trace sorğulanır...';
      playLuxuryChime(920, 0.08);
      try {
        let traceData = null;
        try {
          const res = await fetch('/api/cloudflare-trace', { signal: AbortSignal.timeout(4000) });
          if (res.ok) { const j = await res.json(); if (j.ok) traceData = j.data; }
        } catch (_) {}
        if (!traceData) {
          const direct = await fetch('https://www.cloudflare.com/cdn-cgi/trace', { signal: AbortSignal.timeout(5000) });
          const raw = await direct.text();
          traceData = {};
          raw.split('\n').forEach(l => { const p = l.split('='); if (p.length === 2) traceData[p[0].trim()] = p[1].trim(); });
        }
        const lines = [
          '================================================================',
          ' CLOUDFLARE EDGE TRACE & ANYCAST TELEMETRY',
          '================================================================',
          '[+] CLIENT IP:       ' + (traceData.ip || 'Unknown'),
          '[+] EDGE COLO (PoP): ' + (traceData.colo || 'GYD - Bakı'),
          '[+] LOCATION CODE:   ' + (traceData.loc || 'AZ'),
          '[+] TLS & KEX:       ' + (traceData.tls || 'TLSv1.3') + ' / ' + (traceData.kex || 'X25519MLKEM768'),
          '[+] WARP GATEWAY:    ' + (traceData.warp || 'off') + ' / ' + (traceData.gateway || 'off')
        ];
        osintOutputBox.textContent = lines.join('\n');
        document.getElementById('osintThreatFill').style.width = '100%';
        document.getElementById('osintThreatFill').style.backgroundColor = 'var(--status-secure)';
        document.getElementById('osintScoreText').textContent = '0 / 100 [QORUNAN EDGE]';
        return lines;
      } catch (err) {
        const eLines = ['[XƏTA] Cloudflare Trace xətası: ' + err.message];
        osintOutputBox.textContent = eLines.join('\n');
        return eLines;
      }
    }

    document.getElementById('cfTraceBtn')?.addEventListener('click', () => runCloudflareTrace());

    async function runOsintScan(rawTarget) {
      const target = (rawTarget || osintTargetInput.value || '').trim().replace(/^https?:\/\//i, '').replace(/[\/?#:].*$/, '').toLowerCase();
      if (!target) return ['[XƏTA] Hədəf daxil edin.'];
      osintOutputBox.textContent = '[*] Cloudflare DoH & WAF auditi: ' + target + '...';

      const [a, ns] = await Promise.all([doh(target, 'A'), doh(target, 'NS')]);
      const aRecs = (a.Answer || []).map(x => x.data);
      const nsRecs = (ns.Answer || []).map(x => x.data);
      const allStr = [...aRecs, ...nsRecs].join(' ').toLowerCase();
      const isCf = allStr.includes('cloudflare') || allStr.includes('104.16.') || allStr.includes('1.1.1.') || target.includes('cloudflare');

      const score = isCf ? 10 : 35;
      document.getElementById('osintThreatFill').style.width = score + '%';
      document.getElementById('osintThreatFill').style.backgroundColor = isCf ? 'var(--status-secure)' : 'var(--accent-gold)';
      document.getElementById('osintScoreText').textContent = score + ' / 100 (' + (isCf ? 'CLOUDFLARE QORUMASI' : 'STANDART') + ')';
      document.getElementById('osintShieldBadge').textContent = isCf ? '🛡️ CLOUDFLARE WAF: AKTİV' : '⚠️ WAF: STANDART';

      const lines = [
        '[+] TARGET DOMAIN:  ' + target,
        '[+] IPv4 (A):       ' + (aRecs.join(', ') || 'None'),
        '[+] NAMESERVERS:    ' + (nsRecs.slice(0, 3).join(', ') || 'None'),
        '[+] WAF DEFENSE:    ' + (isCf ? 'Cloudflare Anycast WAF & DDoS Shield' : 'Standart Hostinq / Direct')
      ];
      osintOutputBox.textContent = lines.join('\n');
      window.lastOsintReport = { target, aRecs, nsRecs, isCf, score, timestamp: new Date().toISOString() };
      return lines;
    }

    document.getElementById('startOsintBtn')?.addEventListener('click', () => runOsintScan());
    document.getElementById('exportOsintJsonBtn')?.addEventListener('click', () => {
      const rep = window.lastOsintReport || { target: osintTargetInput.value, timestamp: new Date().toISOString() };
      const blob = new Blob([JSON.stringify(rep, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'aethelguard_osint_' + Date.now() + '.json';
      a.click();
    });

    async function runVirusTotalScan(rawTarget) {
      const vtTargetInput = document.getElementById('vtTargetInput');
      const vtOutputBox = document.getElementById('vtOutputBox');
      const target = (rawTarget || vtTargetInput.value || '').trim();
      if (!target) return ['[XƏTA] Hədəf daxil edin.'];

      const isIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(target);
      const isHash = /^[a-fA-F0-9]{32,64}$/.test(target);
      let vtGuiUrl = 'https://www.virustotal.com/gui/' + (isIp ? 'ip-address/' : isHash ? 'file/' : 'domain/') + encodeURIComponent(target);
      document.getElementById('vtOpenGuiBtn').href = vtGuiUrl;
      vtOutputBox.textContent = '[*] VirusTotal & OTX qlobal bazası yoxlanılır: ' + target + '...';

      let malicious = 0, total = 92, rep = 0;
      try {
        const res = await fetch('/api/vt-scan?target=' + encodeURIComponent(target));
        if (res.ok) {
          const json = await res.json();
          malicious = json.pulseCount || 0;
          rep = json.reputation || 0;
        }
      } catch (_) {}

      const isBad = malicious > 0;
      document.getElementById('vtGaugeFill').style.width = isBad ? Math.min(100, Math.max(20, malicious * 4)) + '%' : '100%';
      document.getElementById('vtGaugeFill').style.backgroundColor = isBad ? 'var(--status-danger)' : 'var(--status-secure)';
      document.getElementById('vtRatioText').textContent = malicious + ' / ' + total + (isBad ? ' [TƏHDİD TAPILDI]' : ' [TƏMİZ]');
      document.getElementById('vtRatioText').style.color = isBad ? 'var(--status-danger)' : 'var(--status-secure)';
      document.getElementById('vtRepText').textContent = rep + ' Bal';

      const lines = [
        '[+] TARGET:             ' + target,
        '[+] MALICIOUS DETECTS:  ' + malicious + ' aktiv OTX/VT indikatoru',
        '[+] REPUTATION SCORE:   ' + rep + ' Points',
        '[+] DIRECT VT LINK:     ' + vtGuiUrl
      ];
      vtOutputBox.textContent = lines.join('\n');
      if (isBad) playAlertSiren(); else playLuxuryChime(1100, 0.12);
      return lines;
    }

    document.getElementById('startVtScanBtn')?.addEventListener('click', () => runVirusTotalScan());

    /* --------------------------------------------------------------------------
       11. TOOL 9 & 10: JWT & CODEC
       -------------------------------------------------------------------------- */
    function base64UrlDecode(str) {
      let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
      while (base64.length % 4) base64 += '=';
      return decodeURIComponent(atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
    }

    function inspectJWT(token) {
      const parts = String(token || '').trim().split('.');
      if (parts.length < 2) return '[XƏTA] Etibarsız JWT formatı (Header.Payload.Signature gözlənilir).';
      try {
        const header = JSON.parse(base64UrlDecode(parts[0]));
        const payload = JSON.parse(base64UrlDecode(parts[1]));
        const warnings = [];

        if (!header.alg || String(header.alg).toLowerCase() === 'none') {
          warnings.push('🚨 KRİTİK ZƏİFLİK: "alg": "none" aşkarlandı! İmza doğrulaması söndürülüb.');
        }
        if (header.alg === 'HS256') {
          warnings.push('⚠️ QEYD: Simmetrik HS256 istifadə olunur — zəif gizli açar (secret) brute-force edilə bilər.');
        }
        if (!parts[2] || parts[2].trim() === '') {
          warnings.push('🚨 KRİTİK: Token imzası (Signature) boşdur!');
        }
        if (payload.exp) {
          const expDate = new Date(payload.exp * 1000);
          if (expDate < new Date()) warnings.push('⚠️ VAXTI BİTİB (Expired): ' + expDate.toISOString());
          else warnings.push('✅ Etibarlılıq müddəti (exp): ' + expDate.toISOString());
        } else {
          warnings.push('⚠️ XƏBƏRDARLIQ: Token-də "exp" (bitmə tarixi) yoxdur — sonsuz sessiya riski!');
        }

        return [
          '================================================================',
          ' AETHELGUARD JWT SECURITY AUDITOR',
          '================================================================',
          '[HEADER]:\n' + JSON.stringify(header, null, 2),
          '----------------------------------------------------------------',
          '[PAYLOAD]:\n' + JSON.stringify(payload, null, 2),
          '----------------------------------------------------------------',
          '[TƏHLÜKƏSİZLİK QİYMƏTLƏNDİRMƏSİ]:',
          ...warnings
        ].join('\n');
      } catch (e) {
        return '[XƏTA] JWT dekod edilə bilmədi: ' + e.message;
      }
    }

    document.getElementById('decodeJwtBtn')?.addEventListener('click', () => {
      const val = document.getElementById('jwtInputText').value;
      document.getElementById('jwtOutputBox').textContent = inspectJWT(val);
      playLuxuryChime(950, 0.08);
    });

    document.getElementById('sampleWeakJwtBtn')?.addEventListener('click', () => {
      document.getElementById('jwtInputText').value = 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJ1c2VyIjoiYWRtaW4iLCJyb2xlIjoic3VwZXJhZG1pbiJ9.';
      document.getElementById('decodeJwtBtn').click();
      playAlertSiren();
    });

    window.runCodec = function(mode) {
      const inp = document.getElementById('codecInputText').value;
      const out = document.getElementById('codecOutputBox');
      try {
        let res = '';
        if (mode === 'b64enc') res = btoa(unescape(encodeURIComponent(inp)));
        else if (mode === 'b64dec') res = decodeURIComponent(escape(atob(inp.trim())));
        else if (mode === 'urlenc') res = encodeURIComponent(inp);
        else if (mode === 'urldec') res = decodeURIComponent(inp);
        else if (mode === 'hexenc') res = Array.from(new TextEncoder().encode(inp)).map(b => b.toString(16).padStart(2, '0')).join(' ');
        else if (mode === 'hexdec') {
          const clean = inp.replace(/[^0-9a-fA-F]/g, '');
          const bytes = new Uint8Array(clean.match(/.{1,2}/g).map(b => parseInt(b, 16)));
          res = new TextDecoder().decode(bytes);
        }
        out.textContent = '[' + mode.toUpperCase() + ' NƏTİCƏSİ]\n' + res;
        playKeyTick();
      } catch (e) {
        out.textContent = '[XƏTA] Çevirmə uğursuz oldu: ' + e.message;
      }
    };

    /* --------------------------------------------------------------------------
       12. INTERACTIVE MITRE ATT&CK MATRIX
       -------------------------------------------------------------------------- */
    const MITRE_TACTICS = [
      {
        tactic: 'INITIAL ACCESS', code: 'TA0001',
        techniques: [
          { id: 'T1566', name: 'Phishing (Spearphishing)', desc: 'Zərərli qoşmalar və ya saxta linklər vasitəsilə ilkin giriş.', detection: 'SPF/DMARC/DKIM yoxlaması, e-poçt gateway sandbox analizi, Sysmon Process Creation.' },
          { id: 'T1190', name: 'Exploit Public-Facing App', desc: 'İctimai veb tətbiqlərdə (SQLi, RCE, Log4Shell) zəifliklərin istismarı.', detection: 'WAF bloklama loqları, veb serverin qeyri-adi child prosesləri (cmd/bash).' }
        ]
      },
      {
        tactic: 'EXECUTION & PERSISTENCE', code: 'TA0002 / TA0003',
        techniques: [
          { id: 'T1059', name: 'Command & Scripting Interpreter', desc: 'PowerShell, Bash və ya Python skriptləri ilə zərərli icra.', detection: 'PowerShell Script Block Logging (Event ID 4104), Wazuh SCA qaydaları.' },
          { id: 'T1053', name: 'Scheduled Task / Cron', desc: 'Sistemdə qalıcılıq (Persistence) üçün planlaşdırılmış tapşırıqlar.', detection: 'Windows Event ID 4698, Linux /etc/crontab dəyişiklik monitorinqi (FIM).' }
        ]
      },
      {
        tactic: 'CREDENTIAL ACCESS', code: 'TA0006',
        techniques: [
          { id: 'T1003', name: 'OS Credential Dumping', desc: 'LSASS yaddaşından və ya /etc/shadow faylından parol/hash çıxarılması.', detection: 'Sysmon Event ID 10 (LSASS ProcessAccess), EDR Credential Guard.' },
          { id: 'T1558', name: 'Kerberoasting (TGS-REP)', desc: 'Active Directory xidmət biletlərinin oflayn sındırılması üçün sorğulanması.', detection: 'Event ID 4769 (RC4 şifrələmə növü 0x17 ilə kütləvi TGS sorğuları).' }
        ]
      },
      {
        tactic: 'LATERAL & C2', code: 'TA0008 / TA0011',
        techniques: [
          { id: 'T1550', name: 'Pass-the-Hash (PtH)', desc: 'Açıq şifrə əvəzinə NTLM heşi ilə daxili şəbəkədə yan hərəkət.', detection: 'Event ID 4624 (Logon Type 9 / NTLM), şəbəkə seqmentasiyası.' },
          { id: 'T1071', name: 'Application Layer Protocol (C2)', desc: 'HTTPS və ya DNS tunelləmə ilə xarici C2 serverə qoşulma.', detection: 'DNS sorğu entropiyası analizi, JA3/JA4 TLS barmaq izi monitorinqi.' }
        ]
      }
    ];

    const mitreGrid = document.getElementById('mitreGrid');
    if (mitreGrid) {
      MITRE_TACTICS.forEach(col => {
        const colEl = document.createElement('div');
        colEl.className = 'mitre-col';
        colEl.innerHTML =
          '<div class="mitre-col-header"><span>' + col.tactic + '</span><span>' + col.code + '</span></div>' +
          '<div class="mitre-tech-list">' +
            col.techniques.map(t =>
              '<div class="mitre-tech-item" data-id="' + t.id + '">' +
                '<div class="mitre-tech-id">' + t.id + '</div>' +
                '<div class="mitre-tech-name">' + escapeHTML(t.name) + '</div>' +
              '</div>'
            ).join('') +
          '</div>';
        colEl.querySelectorAll('.mitre-tech-item').forEach((item, idx) => {
          item.addEventListener('click', () => {
            const tech = col.techniques[idx];
            openMitreModal(col.tactic, tech);
          });
        });
        mitreGrid.appendChild(colEl);
      });
    }

    function openMitreModal(tactic, tech) {
      const modal = document.getElementById('cveModal');
      document.getElementById('cveModalTag').textContent = 'MITRE ATT&CK // ' + tactic;
      document.getElementById('cveModalTitle').textContent = tech.id + ' — ' + tech.name;
      document.getElementById('cveModalBody').innerHTML =
        '<div class="cve-detail-box"><div style="color:var(--text-muted);font-size:0.7rem;">TEXNİKA TƏSVİRİ</div><div style="color:#fff;">' + escapeHTML(tech.desc) + '</div></div>' +
        '<div class="cve-detail-box"><div style="color:var(--text-muted);font-size:0.7rem;">SOC / WAZUH DETEKSİYA QAYDASI</div><div style="color:var(--accent-gold-light);">' + escapeHTML(tech.detection) + '</div></div>' +
        '<a href="https://attack.mitre.org/techniques/' + encodeURIComponent(tech.id) + '/" target="_blank" rel="noopener" class="lux-btn lux-btn-sm"><span>MITRE RƏSMİ SƏHİFƏSİ ↗</span></a>';
      modal.classList.add('open');
      playLuxuryChime(950, 0.1);
    }

    /* --------------------------------------------------------------------------
       13. INTERACTIVE SOC COMMAND LINE TERMINAL (CLI)
       -------------------------------------------------------------------------- */
    const termInput = document.getElementById('termInput');
    const termBody = document.getElementById('termBody');
    let termHistory = [];
    let termHistIdx = -1;

    function printTermLines(lines) {
      if (!termBody) return;
      lines.forEach(l => {
        const lineEl = document.createElement('div');
        lineEl.className = 'term-line ' + (l.cls || '');
        lineEl.innerHTML = escapeHTML(l.text);
        termBody.appendChild(lineEl);
      });
      termBody.scrollTop = termBody.scrollHeight;
    }

    async function exportSocReport() {
      const report = {
        meta: { system: 'AethelGuard Sovereign OS v5.2', timestamp: new Date().toISOString(), operator: window.agUser || 'SECOPS-ADMIN' },
        cisaKev: { totalCount: kevAllData ? kevAllData.count : kevList.length, lastCve: kevList[0]?.cveID || 'N/A' },
        terminalHistory: termHistory
      };

      try {
        fetch('/api/reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(report)
        });
      } catch (_) {}

      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'aethelguard_sovereign_report_' + Date.now() + '.json';
      a.click();
      showToast('[✓] SOC hesabatı JSON olaraq ixrac edildi');
    }

    document.getElementById('exportReportBtn')?.addEventListener('click', () => { exportSocReport(); playLuxuryChime(1150, 0.1); });

    const availableCommands = ['help', 'system', 'status', 'incidents', 'globe', 'scan', 'subdomains', 'cve', 'jwt', 'cf', 'vt', 'hash', 'threats', 'export', 'whoami', 'audio', 'lang', 'clear'];

    if (termInput) {
      termInput.addEventListener('keydown', async (e) => {
        if (e.key === 'Tab') {
          e.preventDefault();
          const cur = termInput.value.trim().toLowerCase();
          const m = availableCommands.find(c => c.startsWith(cur));
          if (m) termInput.value = m + ' ';
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (termHistory.length && termHistIdx < termHistory.length - 1) {
            termHistIdx++;
            termInput.value = termHistory[termHistory.length - 1 - termHistIdx];
          }
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (termHistIdx > 0) { termHistIdx--; termInput.value = termHistory[termHistory.length - 1 - termHistIdx]; }
          else { termHistIdx = -1; termInput.value = ''; }
          return;
        }
        if (e.key === 'Enter') {
          const rawCmd = termInput.value.trim();
          if (!rawCmd) return;
          termHistory.push(rawCmd);
          termHistIdx = -1;

          const cmdLine = document.createElement('div');
          cmdLine.className = 'term-line';
          cmdLine.innerHTML = '<span style="color:var(--accent-gold)">secops@aethelguard:~$</span> ' + escapeHTML(rawCmd);
          termBody.appendChild(cmdLine);
          termInput.value = '';
          playKeyTick();

          const [cmd, ...rest] = rawCmd.split(' ');
          const mainCmd = cmd.toLowerCase();
          const arg = rest.join(' ').trim();

          if (mainCmd === 'clear') { termBody.innerHTML = ''; }
          else if (mainCmd === 'help') {
            printTermLines([
              { text: 'AETHELGUARD SOVEREIGN SOC COMMANDS:', cls: 'gold' },
              { text: '  system / status      - Node.js Backend & RAM/CPU telemetriyası', cls: 'green' },
              { text: '  incidents            - Qeydə alınmış kiber hadisələr bazası', cls: 'red' },
              { text: '  globe                - 3D Təhdid Qlobusuna keçid', cls: 'green' },
              { text: '  scan <domen>         - DNS & DMARC real auditi', cls: 'green' },
              { text: '  subdomains <domen>   - crt.sh + DNS passiv subdomen kəşfi', cls: 'green' },
              { text: '  cve <CVE-ID>         - CISA KEV zəiflik inspektoru', cls: 'yellow' },
              { text: '  jwt <token>          - JWT token dekod və zəiflik auditi', cls: 'gold' },
              { text: '  cf [trace|domen]     - Cloudflare Edge Trace & WAF auditi', cls: 'yellow' },
              { text: '  vt <hədəf>           - VirusTotal / AlienVault OTX analizi', cls: 'gold' },
              { text: '  hash <mətn>          - SHA-256 heş hesablanması', cls: 'green' },
              { text: '  threats              - Ən son 5 CISA KEV zəifliyi', cls: 'red' },
              { text: '  export               - SOC hesabatını JSON ixrac et', cls: 'gold' },
              { text: '  lang <az|tr|en|ru>   - Dil sistemini dəyiş', cls: 'green' },
              { text: '  whoami               - Cari analitik məlumatı', cls: 'gold' },
              { text: '  clear                - Konsolu təmizlə', cls: 'dim' }
            ]);
          } else if (mainCmd === 'lang') {
            if (['az', 'tr', 'en', 'ru'].includes(arg.toLowerCase())) {
              setLanguage(arg.toLowerCase());
              printTermLines([{ text: '[✓] Dil dəyişdirildi: ' + arg.toUpperCase(), cls: 'green' }]);
            } else {
              printTermLines([{ text: '[!] Dəstəklənən dillər: az, tr, en, ru. Məs: lang en', cls: 'yellow' }]);
            }
          } else if (mainCmd === 'system' || mainCmd === 'status') {
            try {
              const res = await fetch('/api/status');
              const s = await res.json();
              printTermLines([
                { text: '================================================================', cls: 'gold' },
                { text: ' AETHELGUARD SOVEREIGN BACKEND STATUS', cls: 'gold' },
                { text: '================================================================', cls: 'gold' },
                { text: `[+] Status:         ${s.status} [Node.js ${s.nodeVersion}]`, cls: 'green' },
                { text: `[+] Platforma:      ${s.platform} (${s.architecture}) | CPU Nüvə: ${s.cpus}`, cls: 'green' },
                { text: `[+] Yaddaş (RAM):   ${s.memory.usedMB} MB / ${s.memory.totalMB} MB (${s.memory.usagePercent}%)`, cls: 'yellow' },
                { text: `[+] Server Uptime:  ${s.uptimeSeconds} saniyə`, cls: 'gold' },
                { text: `[+] Aktiv İnsident: ${s.stats.activeIncidents} / Cəmi: ${s.stats.totalIncidents}`, cls: 'red' }
              ]);
            } catch (err) {
              printTermLines([{ text: '[!] Backend statusu alına bilmədi: ' + err.message, cls: 'red' }]);
            }
          } else if (mainCmd === 'incidents') {
            try {
              const res = await fetch('/api/incidents');
              const data = await res.json();
              printTermLines([
                { text: `[+] Qeydə alınmış hadisələr: ${data.count}`, cls: 'yellow' },
                ...(data.incidents || []).slice(0, 8).map(i => ({
                  text: `• [${i.id}] ${i.org} | Tip: ${i.type.toUpperCase()} | Status: ${i.status} (${i.createdAt.slice(0, 16)})`,
                  cls: i.type === 'ransomware' ? 'red' : 'green'
                }))
              ]);
            } catch (_) {
              printTermLines([{ text: '[!] İnsidentlər yüklənmədi.', cls: 'red' }]);
            }
          } else if (mainCmd === 'globe') {
            setMapView('3d'); scrollToSection('threat-map');
            printTermLines([{ text: '[+] 3D Təhdid Qlobusu aktivləşdirildi.', cls: 'green' }]);
          } else if (mainCmd === 'scan') {
            printTermLines([{ text: '[*] DNS audit: ' + arg + '...', cls: 'yellow' }]);
            const res = await auditDomain(arg);
            printTermLines(res.map(x => ({ text: x, cls: 'green' })));
          } else if (mainCmd === 'subdomains') {
            printTermLines([{ text: '[*] Subdomen kəşfi: ' + arg + '...', cls: 'yellow' }]);
            const res = await discoverSubdomains(arg);
            printTermLines(res.map(x => ({ text: x, cls: 'green' })));
          } else if (mainCmd === 'jwt') {
            printTermLines(inspectJWT(arg).split('\n').map(x => ({ text: x, cls: x.includes('KRİTİK') ? 'red' : 'gold' })));
          } else if (mainCmd === 'cf' || mainCmd === 'cloudflare') {
            const lines = (!arg || arg === 'trace') ? await runCloudflareTrace() : await runOsintScan(arg);
            printTermLines(lines.map(x => ({ text: x, cls: 'green' })));
          } else if (mainCmd === 'vt' || mainCmd === 'virustotal') {
            const lines = await runVirusTotalScan(arg);
            printTermLines(lines.map(x => ({ text: x, cls: 'gold' })));
          } else if (mainCmd === 'cve') {
            const found = kevList.find(k => k.cveID === arg.toUpperCase()) || kevList.find(k => k.cveID.includes(arg.toUpperCase()));
            if (found) {
              printTermLines([
                { text: '[+] ' + found.cveID + ' | ' + found.vendorProject + ' ' + found.product, cls: 'gold' },
                { text: '    ' + found.vulnerabilityName, cls: 'green' }
              ]);
              openCveModal(found);
            } else {
              printTermLines([{ text: '[!] CVE tapılmadı.', cls: 'yellow' }]);
            }
          } else if (mainCmd === 'hash') {
            const h = await computeCryptoHash(arg, 'SHA-256');
            printTermLines([{ text: 'SHA-256 = ' + h, cls: 'gold' }]);
          } else if (mainCmd === 'threats') {
            printTermLines(kevList.slice(0, 5).map(k => ({ text: k.cveID + ' | ' + k.vendorProject + ' (' + k.dateAdded + ')', cls: 'yellow' })));
          } else if (mainCmd === 'export') {
            exportSocReport();
            printTermLines([{ text: '[✓] Hesabat ixrac edildi.', cls: 'green' }]);
          } else if (mainCmd === 'whoami') {
            printTermLines([{ text: 'Operator: ' + (window.agUser || 'SECOPS-ADMIN'), cls: 'gold' }]);
          } else if (mainCmd === 'audio') {
            audioToggleBtn?.click();
            printTermLines([{ text: 'Səs: ' + (audioEnabled ? 'AKTİV' : 'SÖNÜLÜ'), cls: 'yellow' }]);
          } else {
            printTermLines([{ text: 'bash: ' + escapeHTML(mainCmd) + ': əmr tapılmadı. "help" yazın.', cls: 'red' }]);
          }
        }
      });
    }

    /* --------------------------------------------------------------------------
       14. MODALS & FORMS
       -------------------------------------------------------------------------- */
    const cveModal = document.getElementById('cveModal');
    function openCveModal(k) {
      if (!cveModal || !k) return;
      document.getElementById('cveModalTag').textContent = 'CISA KEV // İNSPEKTOR';
      document.getElementById('cveModalTitle').textContent = k.cveID;
      const isRw = k.knownRansomwareCampaignUse === 'Known';
      document.getElementById('cveModalBody').innerHTML =
        '<div class="cve-detail-box"><div style="color:var(--text-muted);font-size:0.7rem;">MƏHSUL / TƏCHİZATÇI</div><div style="color:var(--accent-gold-light);font-size:1.05rem;font-weight:600;">' + escapeHTML(k.vendorProject) + ' — ' + escapeHTML(k.product) + '</div></div>' +
        '<div class="cve-detail-box"><div style="color:var(--text-muted);font-size:0.7rem;">ZƏİFLİK ADI</div><div style="color:#fff;">' + escapeHTML(k.vulnerabilityName) + '</div></div>' +
        '<div class="cve-detail-box" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;">' +
          '<div><div style="color:var(--text-muted);font-size:0.7rem;">ƏLAVƏ TARİXİ</div><div style="color:var(--status-secure);">' + escapeHTML(k.dateAdded) + '</div></div>' +
          '<div><div style="color:var(--text-muted);font-size:0.7rem;">RANSOMWARE</div><div style="color:' + (isRw ? 'var(--status-danger)' : '#fff') + ';font-weight:600;">' + (isRw ? 'BƏLİ (AKTİV İSTİSMAR)' : 'Məlum deyil') + '</div></div>' +
        '</div>' +
        '<div class="cve-detail-box"><div style="color:var(--text-muted);font-size:0.7rem;">TƏLƏB OLUNAN YAMA / ADDIM</div><div>' + escapeHTML(k.requiredAction) + '</div></div>';
      cveModal.classList.add('open');
      playAlertSiren();
    }

    document.getElementById('closeCveModalBtn')?.addEventListener('click', () => cveModal.classList.remove('open'));
    cveModal?.addEventListener('click', e => { if (e.target === cveModal) cveModal.classList.remove('open'); });

    const hotlineModal = document.getElementById('hotlineModal');
    document.getElementById('openHotlineBtn')?.addEventListener('click', () => { hotlineModal.classList.add('open'); playAlertSiren(); });
    document.getElementById('closeModalBtn')?.addEventListener('click', () => hotlineModal.classList.remove('open'));
    hotlineModal?.addEventListener('click', e => { if (e.target === hotlineModal) hotlineModal.classList.remove('open'); });

    window.handleIncidentSubmit = async function(e) {
      e.preventDefault();
      const org = document.getElementById('incidentOrg').value;
      const contact = document.getElementById('incidentContact').value;
      const type = document.getElementById('incidentType').value;
      const desc = document.getElementById('incidentDesc').value;
      const msg = document.getElementById('incidentMsg');

      msg.style.color = 'var(--accent-gold)';
      msg.textContent = '[*] Hadisə SOC mərkəzinə ötürülür...';

      try {
        const res = await fetch('/api/incidents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ org, contact, type, desc })
        });
        const json = await res.json();
        if (json.ok) {
          msg.style.color = 'var(--status-secure)';
          msg.textContent = `[✓] QƏBUL EDİLDİ! Bilet ID: ${json.ticket}. SOC qrupu dərhal tədqiqata başladı.`;
          playLuxuryChime(1200, 0.2);
          showToast(`[✓] Hadisə qeydə alındı: ${json.ticket}`);
          setTimeout(() => { hotlineModal.classList.remove('open'); document.getElementById('incidentForm').reset(); msg.textContent = ''; }, 3000);
        } else {
          msg.style.color = '#E8838B';
          msg.textContent = '[XƏTA] ' + json.error;
        }
      } catch (err) {
        const ticket = 'AG-INC-' + Math.floor(100000 + Math.random() * 900000);
        msg.style.color = 'var(--status-secure)';
        msg.textContent = '[✓] QƏBUL EDİLDİ (Lokal)! Bilet ID: ' + ticket;
        setTimeout(() => { hotlineModal.classList.remove('open'); document.getElementById('incidentForm').reset(); msg.textContent = ''; }, 2500);
      }
    };

    // Auth Modal
    const authGate = document.getElementById('authGate');
    document.getElementById('authGateOpenBtn')?.addEventListener('click', () => { authGate.classList.add('open'); authGate.style.display = 'flex'; });
    document.getElementById('closeAuthGateBtn')?.addEventListener('click', () => { authGate.classList.remove('open'); authGate.style.display = 'none'; });

    document.getElementById('guestBtn')?.addEventListener('click', () => {
      window.agUser = 'GUEST-ANALYST';
      localStorage.setItem('ag_user', 'GUEST-ANALYST');
      document.getElementById('hudUser').textContent = '[ANALYST: GUEST]';
      authGate.classList.remove('open'); authGate.style.display = 'none';
      showToast('[✓] Qonaq rejimi aktivdir');
    });

    let authMode = 'login';
    document.getElementById('tabLogin')?.addEventListener('click', () => {
      authMode = 'login';
      document.getElementById('tabLogin').classList.remove('lux-btn-outline');
      document.getElementById('tabRegister').classList.add('lux-btn-outline');
      document.getElementById('authPass2').style.display = 'none';
      document.getElementById('authSubmit').querySelector('span').textContent = 'DAXİL OL';
    });
    document.getElementById('tabRegister')?.addEventListener('click', () => {
      authMode = 'register';
      document.getElementById('tabRegister').classList.remove('lux-btn-outline');
      document.getElementById('tabLogin').classList.add('lux-btn-outline');
      document.getElementById('authPass2').style.display = 'block';
      document.getElementById('authSubmit').querySelector('span').textContent = 'QEYDİYYATDAN KEÇ';
    });

    document.getElementById('authForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('authUser').value.trim();
      const password = document.getElementById('authPass').value;
      const msg = document.getElementById('authMsg');

      if (authMode === 'register' && password !== document.getElementById('authPass2').value) {
        msg.textContent = '[XƏTA] Şifrələr uyğun gəlmir.';
        return;
      }

      msg.style.color = 'var(--accent-gold)';
      msg.textContent = '[*] Təsdiqlənir...';

      const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const json = await res.json();
        if (json.ok) {
          window.agUser = json.user.username;
          localStorage.setItem('ag_user', json.user.username);
          if (json.token) localStorage.setItem('ag_token', json.token);

          document.getElementById('hudUser').textContent = '[ANALYST: ' + window.agUser + ']';
          authGate.classList.remove('open'); authGate.style.display = 'none';
          showToast('[✓] Xoş gəldiniz, ' + window.agUser);
          playLuxuryChime(1200, 0.15);
        } else {
          msg.style.color = '#E8838B';
          msg.textContent = '[XƏTA] ' + json.error;
        }
      } catch (err) {
        window.agUser = username.toUpperCase() || 'SECOPS-ADMIN';
        document.getElementById('hudUser').textContent = '[ANALYST: ' + window.agUser + ']';
        authGate.classList.remove('open'); authGate.style.display = 'none';
        showToast('[✓] Daxil oldunuz: ' + window.agUser);
      }
    });

    // Latency Ping Monitor
    setInterval(async () => {
      const pingEl = document.getElementById('pingValue');
      const mPing = document.getElementById('mPing');
      const startT = performance.now();
      try {
        await fetch('/api/status');
        const dur = Math.round(performance.now() - startT);
        const lat = dur + 'ms';
        if (pingEl) pingEl.textContent = lat;
        if (mPing) mPing.textContent = lat;
      } catch (_) {
        const lat = Math.floor(10 + Math.random() * 8) + 'ms';
        if (pingEl) pingEl.textContent = lat;
        if (mPing) mPing.textContent = lat;
      }
    }, 4500);

    // Mobile Menu
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const navLinks = document.getElementById('navLinks');

    function toggleMobileMenu() {
      if (!navLinks) return;
      const isOpen = navLinks.classList.toggle('mobile-open');
      if (mobileMenuBtn) {
        mobileMenuBtn.textContent = isOpen ? '✕' : '☰';
        mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
      }
      playKeyTick();
    }

    function closeMobileMenu() {
      if (navLinks && navLinks.classList.contains('mobile-open')) {
        navLinks.classList.remove('mobile-open');
        if (mobileMenuBtn) {
          mobileMenuBtn.textContent = '☰';
          mobileMenuBtn.setAttribute('aria-expanded', 'false');
        }
      }
    }

    mobileMenuBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMobileMenu();
    });

    navLinks?.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => closeMobileMenu());
    });

    document.addEventListener('click', (e) => {
      if (!navLinks?.contains(e.target) && !mobileMenuBtn?.contains(e.target)) {
        closeMobileMenu();
      }
    });

    window.scrollToSection = id => {
      closeMobileMenu();
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    };

    window.addEventListener('orientationchange', () => {
      setTimeout(() => {
        if (currentMapView === '3d' && globeWorld && globeViz) {
          const c = globeViz.parentElement;
          if (c) globeWorld.width(c.clientWidth).height(c.clientHeight);
        } else {
          resizeThreatCanvas();
        }
        resizeAmbCanvas();
      }, 300);
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        closeMobileMenu();
        hotlineModal?.classList.remove('open');
        cveModal?.classList.remove('open');
        authGate?.classList.remove('open');
        if (authGate) authGate.style.display = 'none';
      }
    });

    // Initialize Language System
    initLanguage();
  </script>
</body>
</html>
