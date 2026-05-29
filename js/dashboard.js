// ============================================================
// UNPERBA — DASHBOARD CONTROLLER
// ============================================================

let session = null;
let currentScale = 1;
let isDragging = false;
let dragStart = { x: 0, y: 0 };
let mapOffset = { x: 0, y: 0 };
let selectedRoomId = null;
let rejectTargetId = null;

// ─── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  session = DB.getSession();
  if (!session) { window.location.href = '../index.html'; return; }

  setupUser();
  setupNav();
  initMap();
  updatePendingBadge();
  showPage('map');
  initMapDrag();
});

function setupUser() {
  document.getElementById('userName').textContent = session.nama;
  document.getElementById('userAvatar').textContent = session.nama.charAt(0).toUpperCase();
  const roleLabels = { mahasiswa:'Mahasiswa', dosen:'Dosen/Staf', validator:'Validator', admin:'Admin' };
  document.getElementById('userRoleText').textContent = roleLabels[session.role] || session.role;
  const rb = document.getElementById('roleBadge');
  rb.textContent = roleLabels[session.role] || session.role;
  rb.className = `role-badge role-${session.role}`;
}

function setupNav() {
  if (session.role === 'validator' || session.role === 'admin') {
    document.getElementById('validatorNav').classList.remove('page-hidden');
  }
  if (session.role === 'admin') {
    document.getElementById('adminNav').classList.remove('page-hidden');
  }
}

function logout() {
  DB.clearSession();
  window.location.href = '../index.html';
}

// ─── Page Router ──────────────────────────────────────────────
function showPage(page) {
  ['map','bookings','validator','admin'].forEach(p => {
    document.getElementById(`page-${p}`).classList.toggle('page-hidden', p !== page);
  });
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(el => {
    if (el.getAttribute('onclick')?.includes(`'${page}'`)) el.classList.add('active');
  });
  const titles = { map:'Denah Kampus', bookings:'Peminjaman Saya', validator:'Resolusi Konflik', admin:'Kelola Ruangan' };
  document.getElementById('pageTitle').textContent = titles[page] || '';

  if (page === 'bookings') renderMyBookings();
  if (page === 'validator') renderValidatorPage();
  if (page === 'admin') renderAdminPage();
  closeRoomPanel();
}

// ─── MAP DRAG & ZOOM ──────────────────────────────────────────
function initMapDrag() {
  const canvas = document.getElementById('mapCanvas');
  canvas.addEventListener('mousedown', e => {
    isDragging = true;
    dragStart = { x: e.clientX - mapOffset.x, y: e.clientY - mapOffset.y };
    canvas.style.cursor = 'grabbing';
  });
  window.addEventListener('mousemove', e => {
    if (!isDragging) return;
    mapOffset.x = e.clientX - dragStart.x;
    mapOffset.y = e.clientY - dragStart.y;
    applyMapTransform();
  });
  window.addEventListener('mouseup', () => {
    isDragging = false;
    canvas.style.cursor = 'grab';
  });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    mapZoom(delta);
  }, { passive: false });

  // Touch support
  let lastTouchDist = 0;
  canvas.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
      isDragging = true;
      dragStart = { x: e.touches[0].clientX - mapOffset.x, y: e.touches[0].clientY - mapOffset.y };
    } else if (e.touches.length === 2) {
      isDragging = false;
      lastTouchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    }
  });
  canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    if (e.touches.length === 1 && isDragging) {
      mapOffset.x = e.touches[0].clientX - dragStart.x;
      mapOffset.y = e.touches[0].clientY - dragStart.y;
      applyMapTransform();
    } else if (e.touches.length === 2) {
      const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      mapZoom((dist - lastTouchDist) * 0.005);
      lastTouchDist = dist;
    }
  }, { passive: false });
  canvas.addEventListener('touchend', () => { isDragging = false; });
}

function applyMapTransform() {
  document.getElementById('mapInner').style.transform =
    `translate(${mapOffset.x}px, ${mapOffset.y}px) scale(${currentScale})`;
}

function mapZoom(delta) {
  currentScale = Math.min(3, Math.max(0.4, currentScale + delta));
  applyMapTransform();
}

function mapReset() {
  currentScale = 1;
  mapOffset = { x: 0, y: 0 };
  applyMapTransform();
}

// ─── CAMPUS MAP SVG ───────────────────────────────────────────
function initMap() {
  renderCampusSVG();
}

function getRoomColor(roomId) {
  const status = DB.getRoomStatus(roomId);
  return STATUS_CONFIG[status]?.color || '#52525b';
}

function renderCampusSVG() {
  const rooms = DB.getRooms();

  // Helper: get status color for a room
  const rc = id => getRoomColor(id);

  // Campus overview based on actual floor plan image
  // Left side: Kampus overview (yayasan, kantin, lapangan, sekre, parkir, masjid)
  // Right side: Gedung Utama (clickable → opens floor modal)

  const svg = `
<svg width="1100" height="600" viewBox="0 0 1100 600" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <defs>
    <filter id="glow">
      <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
      <feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>

  <!-- ═══════════════════════════════════════
       LEFT SIDE — CAMPUS OVERVIEW
  ═══════════════════════════════════════ -->

  <!-- Road label -->
  <text x="220" y="590" text-anchor="middle" fill="#7a8099" font-size="12" font-family="Plus Jakarta Sans">JL. Letjen S. Parman</text>
  <line x1="60" y1="578" x2="380" y2="578" stroke="#3a3f52" stroke-width="1.5" stroke-dasharray="6,3"/>

  <!-- Parkiran Mahasiswa -->
  <rect x="60" y="540" width="320" height="32" rx="4" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1.2"/>
  <text x="220" y="561" text-anchor="middle" fill="#9ca3af" font-size="11" font-family="Plus Jakarta Sans">Parkiran Mahasiswa</text>

  <!-- Gedung Utama (main building, clickable for floors) -->
  <rect id="gedungUtamaRect" class="building-outline" x="60" y="450" width="320" height="82"
    rx="6" fill="rgba(79,156,249,0.08)" stroke="#4f9cf9" stroke-width="1.5"
    onclick="openBuildingModal()" style="cursor:pointer;"/>
  <text x="220" y="496" text-anchor="middle" fill="#e8eaf0" font-size="14" font-weight="700" font-family="Plus Jakarta Sans" pointer-events="none">Gedung Utama Kampus</text>
  <text x="220" y="514" text-anchor="middle" fill="#4f9cf9" font-size="10" font-family="Plus Jakarta Sans" pointer-events="none">▶ Klik untuk lihat detail lantai</text>

  <!-- Parkiran Dosen (left strip) -->
  <rect x="60" y="350" width="68" height="95" rx="4" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1"/>
  <text x="94" y="393" text-anchor="middle" fill="#6b7280" font-size="9.5" font-family="Plus Jakarta Sans" transform="rotate(-90,94,393)">Parkiran Dosen</text>

  <!-- Sekre BEM -->
  <rect x="140" y="360" width="68" height="55" rx="4" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1"/>
  <text x="174" y="391" text-anchor="middle" fill="#9ca3af" font-size="10" font-family="Plus Jakarta Sans">Sekre</text>
  <text x="174" y="404" text-anchor="middle" fill="#9ca3af" font-size="10" font-family="Plus Jakarta Sans">BEM</text>

  <!-- Lapangan -->
  <rect x="220" y="348" width="160" height="97" rx="6" fill="rgba(34,197,94,0.05)" stroke="rgba(34,197,94,0.2)" stroke-width="1.2"/>
  <text x="300" y="400" text-anchor="middle" fill="#4ade80" font-size="14" font-weight="600" font-family="Plus Jakarta Sans">Lapangan</text>

  <!-- Masjid -->
  <rect x="390" y="350" width="60" height="60" rx="4" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1"/>
  <text x="420" y="383" text-anchor="middle" fill="#9ca3af" font-size="10" font-family="Plus Jakarta Sans">Masjid</text>

  <!-- Yayasan (top) -->
  <rect x="130" y="38" width="200" height="44" rx="4" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1.2"/>
  <text x="230" y="65" text-anchor="middle" fill="#9ca3af" font-size="12" font-family="Plus Jakarta Sans">Yayasan</text>

  <!-- Kantin 1 -->
  <rect x="60" y="110" width="50" height="120" rx="4" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1"/>
  <text x="85" y="172" text-anchor="middle" fill="#9ca3af" font-size="10" font-family="Plus Jakarta Sans" transform="rotate(-90,85,172)">Kantin 1</text>

  <!-- Sekre Hima -->
  <rect x="130" y="110" width="56" height="44" rx="4" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1"/>
  <text x="158" y="133" text-anchor="middle" fill="#9ca3af" font-size="9" font-family="Plus Jakarta Sans">Sekre</text>
  <text x="158" y="145" text-anchor="middle" fill="#9ca3af" font-size="9" font-family="Plus Jakarta Sans">Hima</text>

  <!-- Sekre Bersama -->
  <rect x="192" y="110" width="60" height="44" rx="4" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1"/>
  <text x="222" y="133" text-anchor="middle" fill="#9ca3af" font-size="9" font-family="Plus Jakarta Sans">Sekre</text>
  <text x="222" y="145" text-anchor="middle" fill="#9ca3af" font-size="9" font-family="Plus Jakarta Sans">Bersama</text>

  <!-- Sekre MPA -->
  <rect x="260" y="110" width="44" height="44" rx="4" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1"/>
  <text x="282" y="133" text-anchor="middle" fill="#9ca3af" font-size="9" font-family="Plus Jakarta Sans">Sekre</text>
  <text x="282" y="145" text-anchor="middle" fill="#9ca3af" font-size="9" font-family="Plus Jakarta Sans">MPA</text>

  <!-- Sekre Senbud -->
  <rect x="310" y="110" width="50" height="44" rx="4" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1"/>
  <text x="335" y="133" text-anchor="middle" fill="#9ca3af" font-size="9" font-family="Plus Jakarta Sans">Sekre</text>
  <text x="335" y="145" text-anchor="middle" fill="#9ca3af" font-size="9" font-family="Plus Jakarta Sans">Senbud</text>

  <!-- Sekre T.Mesin -->
  <rect x="366" y="110" width="52" height="44" rx="4" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1"/>
  <text x="392" y="130" text-anchor="middle" fill="#9ca3af" font-size="9" font-family="Plus Jakarta Sans">Sekre</text>
  <text x="392" y="141" text-anchor="middle" fill="#9ca3af" font-size="9" font-family="Plus Jakarta Sans">T.Mesin</text>

  <!-- Parkiran Rektor -->
  <rect x="260" y="162" width="100" height="48" rx="4" fill="rgba(255,255,255,0.03)" stroke="#2a3044" stroke-width="1"/>
  <text x="310" y="190" text-anchor="middle" fill="#6b7280" font-size="9.5" font-family="Plus Jakarta Sans">Parkiran Rektor</text>

  <!-- Parkiran T.Mesin -->
  <rect x="366" y="162" width="52" height="48" rx="4" fill="rgba(255,255,255,0.03)" stroke="#2a3044" stroke-width="1"/>
  <text x="392" y="181" text-anchor="middle" fill="#6b7280" font-size="8.5" font-family="Plus Jakarta Sans">Parkiran</text>
  <text x="392" y="193" text-anchor="middle" fill="#6b7280" font-size="8.5" font-family="Plus Jakarta Sans">T.Mesin</text>

  <!-- Kantin 2 -->
  <rect x="430" y="110" width="50" height="120" rx="4" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1"/>
  <text x="455" y="172" text-anchor="middle" fill="#9ca3af" font-size="10" font-family="Plus Jakarta Sans" transform="rotate(-90,455,172)">Kantin 2</text>

  <!-- Divider line between campus overview and building detail -->
  <line x1="510" y1="30" x2="510" y2="580" stroke="#2a3044" stroke-width="1.5" stroke-dasharray="8,4"/>
  <text x="520" y="25" fill="#3a3f52" font-size="10" font-family="Plus Jakarta Sans">─ Detail Gedung Utama →</text>

  <!-- ═══════════════════════════════════════
       RIGHT SIDE — BUILDING DETAIL PREVIEW
       (shows lantai 1 overview only; click main building for full)
  ═══════════════════════════════════════ -->

  <!-- Building shell -->
  <rect x="525" y="40" width="540" height="540" rx="8" fill="rgba(79,156,249,0.03)" stroke="#2a3044" stroke-width="1.5"/>
  <text x="795" y="25" text-anchor="middle" fill="#4f9cf9" font-size="11" font-family="Plus Jakarta Sans" font-weight="700">KLIK "GEDUNG UTAMA" UNTUK DETAIL PENUH PER LANTAI</text>

  <!-- LANTAI 1 PREVIEW -->
  ${renderFloorPreviewSVG(rooms, 1, 545, 430, 500, 100)}

  <!-- LANTAI 2 PREVIEW -->
  ${renderFloorPreviewSVG(rooms, 2, 545, 290, 500, 115)}

  <!-- LANTAI 3 PREVIEW -->
  ${renderFloorPreviewSVG(rooms, 3, 545, 140, 500, 115)}

  <!-- LANTAI 4 (Auditorium) -->
  <rect x="545" y="55" width="500" height="70" rx="4" fill="rgba(255,255,255,0.03)" stroke="#2a3044" stroke-width="1"/>
  <text x="795" y="87" text-anchor="middle" fill="#6b7280" font-size="11" font-family="Plus Jakarta Sans">Lantai 4 — Auditorium H.B. Soesasi</text>
  <text x="795" y="103" text-anchor="middle" fill="#4b5563" font-size="10" font-family="Plus Jakarta Sans">(Fasilitas Umum)</text>

  <!-- Lantai labels (right) -->
  <text x="532" y="497" fill="#4f9cf9" font-size="9" font-family="Space Mono">LANTAI 1</text>
  <text x="532" y="360" fill="#4f9cf9" font-size="9" font-family="Space Mono">LANTAI 2</text>
  <text x="532" y="210" fill="#4f9cf9" font-size="9" font-family="Space Mono">LANTAI 3</text>
  <text x="532" y="75" fill="#4f9cf9" font-size="9" font-family="Space Mono">LANTAI 4</text>
</svg>`;

  document.getElementById('campusSvgContainer').innerHTML = svg;
}

function renderFloorPreviewSVG(rooms, lantai, x, y, w, h) {
  const floorRooms = rooms.filter(r => r.lantai === lantai);
  const roomW = floorRooms.length > 0 ? Math.floor((w - 30) / Math.max(floorRooms.length, 1)) : 60;
  const nonClickable = [2]; // lantai 2 has no bookable rooms

  let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="rgba(255,255,255,0.02)" stroke="#2a3044" stroke-width="1"/>`;

  // Always show toilet on edges
  out += `<rect x="${x+5}" y="${y+20}" width="28" height="${h-30}" rx="2" fill="rgba(255,255,255,0.03)" stroke="#252c3e" stroke-width="0.8"/>
  <text x="${x+19}" y="${y+h/2+4}" text-anchor="middle" fill="#3a4255" font-size="8" font-family="Plus Jakarta Sans" transform="rotate(-90,${x+19},${y+h/2})">Toilet</text>`;

  let roomX = x + 40;
  floorRooms.forEach((room, i) => {
    const status = DB.getRoomStatus(room.id);
    const color = STATUS_CONFIG[status]?.color || '#52525b';
    const canClick = !nonClickable.includes(lantai);
    const rw = Math.min(roomW - 4, 72);
    const rh = h - 30;
    const rx2 = roomX;
    const ry = y + 20;

    if (canClick) {
      out += `<rect class="room-clickable" x="${rx2}" y="${ry}" width="${rw}" height="${rh}" rx="3"
        fill="${color}22" stroke="${color}" stroke-width="1.2"
        onclick="openRoomPanel('${room.id}')" />`;
    } else {
      out += `<rect x="${rx2}" y="${ry}" width="${rw}" height="${rh}" rx="3"
        fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="0.8"/>`;
    }

    // Short name
    const shortName = room.nama.replace('Ruang ', 'R.').replace('Lab Komputer', 'Lab');
    out += `<text x="${rx2 + rw/2}" y="${ry + rh/2 - 4}" text-anchor="middle" fill="${canClick ? '#e8eaf0' : '#6b7280'}"
      font-size="9" font-family="Plus Jakarta Sans" font-weight="600" pointer-events="none">${shortName}</text>`;
    out += `<text x="${rx2 + rw/2}" y="${ry + rh/2 + 10}" text-anchor="middle" fill="${canClick ? color : '#4b5563'}"
      font-size="8" font-family="Plus Jakarta Sans" pointer-events="none">${room.kapasitas} org</text>`;

    roomX += rw + 4;
  });

  // Toilet right
  out += `<rect x="${x+w-33}" y="${y+20}" width="28" height="${h-30}" rx="2" fill="rgba(255,255,255,0.03)" stroke="#252c3e" stroke-width="0.8"/>
  <text x="${x+w-19}" y="${y+h/2+4}" text-anchor="middle" fill="#3a4255" font-size="8" font-family="Plus Jakarta Sans" transform="rotate(-90,${x+w-19},${y+h/2})">Toilet</text>`;

  return out;
}

// ─── BUILDING MODAL (full floor plan) ─────────────────────────
function openBuildingModal() {
  const rooms = DB.getRooms();
  const body = document.getElementById('buildingModalBody');
  body.innerHTML = '';

  // Floors from bottom to top (scroll up = higher floor)
  const floors = [
    { num: 4, label: 'Lantai 4 — Auditorium H.B. Soesasi' },
    { num: 3, label: 'Lantai 3' },
    { num: 2, label: 'Lantai 2' },
    { num: 1, label: 'Lantai 1' },
  ];

  floors.forEach(f => {
    const section = document.createElement('div');
    section.className = 'floor-section';
    section.innerHTML = `<div class="floor-label">Lantai ${f.num}</div>
      <div class="floor-plan">
        ${buildFloorSVG(rooms, f.num)}
      </div>`;
    body.appendChild(section);
  });

  document.getElementById('buildingModal').classList.add('open');
}

function buildFloorSVG(rooms, lantai) {
  const floorRooms = rooms.filter(r => r.lantai === lantai);

  if (lantai === 4) {
    return `<svg class="floor-svg" viewBox="0 0 900 120" xmlns="http://www.w3.org/2000/svg" style="min-width:600px;height:120px;">
      <rect x="10" y="10" width="880" height="100" rx="6" fill="rgba(255,255,255,0.03)" stroke="#2a3044" stroke-width="1"/>
      <!-- Auditorium semicircle shape -->
      <path d="M350,15 L550,15 L550,50 Q450,110 350,50 Z" fill="rgba(79,156,249,0.06)" stroke="#2a3044" stroke-width="1"/>
      <rect x="380" y="55" width="140" height="45" rx="3" fill="rgba(255,255,255,0.04)" stroke="#2a3044" stroke-width="1"/>
      <text x="450" y="40" text-anchor="middle" fill="#6b7280" font-size="12" font-family="Plus Jakarta Sans">Auditorium H.B. Soesasi</text>
      <text x="450" y="83" text-anchor="middle" fill="#4b5563" font-size="10" font-family="Plus Jakarta Sans">(Aula Utama)</text>
    </svg>`;
  }

  if (lantai === 2) {
    // Lantai 2: UPT SI, R.302B, R.LAB, R.Biro, Rektorat, Fakultas FEB, Dekan FEB, Fakultas FST, Dekan FST
    return `<svg class="floor-svg" viewBox="0 0 900 130" xmlns="http://www.w3.org/2000/svg" style="min-width:700px;height:130px;">
      <rect x="5" y="5" width="890" height="120" rx="6" fill="rgba(255,255,255,0.02)" stroke="#2a3044" stroke-width="1"/>
      <!-- Toilet left -->
      ${svgRoom(15,20,35,90,'rgba(255,255,255,0.03)','#252c3e','Toilet',true)}
      <!-- UPT SI -->
      ${svgRoom(56,20,65,90,'rgba(255,255,255,0.04)','#2a3044','UPT SI',false)}
      <!-- R.302B -->
      ${svgRoom(127,20,65,90,'rgba(255,255,255,0.04)','#2a3044','R.302B',false)}
      <!-- R.LAB -->
      ${svgRoom(198,20,65,90,'rgba(255,255,255,0.04)','#2a3044','R.LAB',false)}
      <!-- R.Biro -->
      ${svgRoom(269,20,65,90,'rgba(255,255,255,0.04)','#2a3044','R.Biro',false)}
      <!-- Rektorat -->
      ${svgRoom(340,20,130,90,'rgba(255,255,255,0.04)','#2a3044','Rektorat',false)}
      <!-- Fakultas FEB -->
      ${svgRoom(476,20,100,42,'rgba(255,255,255,0.03)','#2a3044','Fakultas FEB',false)}
      <!-- R.Dekan FEB -->
      ${svgRoom(476,68,100,42,'rgba(255,255,255,0.03)','#2a3044','R.Dekan FEB',false)}
      <!-- Fakultas FST -->
      ${svgRoom(582,20,100,42,'rgba(255,255,255,0.03)','#2a3044','Fakultas FST',false)}
      <!-- R.Dekan FST -->
      ${svgRoom(688,20,85,90,'rgba(255,255,255,0.03)','#2a3044','R.Dekan FST',false)}
      <!-- Toilet right -->
      ${svgRoom(779,20,35,90,'rgba(255,255,255,0.03)','#252c3e','Toilet',true)}
      <!-- Door indicators -->
      ${doorArc(56+32,110)} ${doorArc(127+32,110)} ${doorArc(198+32,110)} ${doorArc(269+32,110)} ${doorArc(405,110)}
    </svg>`;
  }

  if (lantai === 3) {
    // Lantai 3: R.306B, R.306A, R.305, R.304, Lab.Kom, Perpustakaan, R.Baca, R.303, R.302B, R.302A, R.301
    const row = [
      { id:'room-307', label:'R.307', w:65 },
      { id:'room-306', label:'R.306', w:65 },
      { id:'room-305', label:'R.305', w:72 },
      { id:'room-304', label:'R.304', w:72 },
      { id:'room-lab',  label:'Lab.Kom', w:80 },
      { id:null, label:'Perpustakaan', w:90 },
      { id:null, label:'R.Baca', w:60 },
      { id:'room-303', label:'R.303', w:72 },
      { id:'room-302b',label:'R.302B', w:65 },
      { id:'room-302a',label:'R.302A', w:65 },
      { id:'room-301', label:'R.301', w:70 },
    ];
    let startX = 56;
    let roomsSVG = '';
    row.forEach(r => {
      const bookable = !!r.id;
      const status = bookable ? DB.getRoomStatus(r.id) : null;
      const color = bookable ? (STATUS_CONFIG[status]?.color || '#52525b') : '#3a4255';
      const fill = bookable ? `${color}22` : 'rgba(255,255,255,0.03)';
      const stroke = bookable ? color : '#2a3044';
      const onclick = bookable ? `onclick="openRoomPanel('${r.id}')"` : '';
      const clickClass = bookable ? 'class="room-clickable"' : '';
      roomsSVG += `<rect ${clickClass} x="${startX}" y="20" width="${r.w}" height="90" rx="3"
        fill="${fill}" stroke="${stroke}" stroke-width="${bookable?'1.4':'0.8'}" ${onclick}/>
        <text x="${startX+r.w/2}" y="63" text-anchor="middle" fill="${bookable?'#e8eaf0':'#6b7280'}"
          font-size="9" font-family="Plus Jakarta Sans" font-weight="${bookable?700:400}" pointer-events="none">${r.label}</text>`;
      if (bookable) {
        const rm = DB.getRooms().find(x=>x.id===r.id);
        roomsSVG += `<text x="${startX+r.w/2}" y="78" text-anchor="middle" fill="${color}"
          font-size="8" font-family="Plus Jakarta Sans" pointer-events="none">${rm?.kapasitas||0}org</text>`;
      }
      roomsSVG += doorArc(startX+r.w/2, 110);
      startX += r.w + 3;
    });

    return `<svg class="floor-svg" viewBox="0 0 900 130" xmlns="http://www.w3.org/2000/svg" style="min-width:700px;height:130px;">
      <rect x="5" y="5" width="890" height="120" rx="6" fill="rgba(255,255,255,0.02)" stroke="#2a3044" stroke-width="1"/>
      ${svgRoom(15,20,35,90,'rgba(255,255,255,0.03)','#252c3e','Toilet',true)}
      ${roomsSVG}
      ${svgRoom(847,20,35,90,'rgba(255,255,255,0.03)','#252c3e','Toilet',true)}
    </svg>`;
  }

  if (lantai === 1) {
    // L1: Bank Mini, R.LKK, R.Yayasan, R.Seminar, R.Dosen FEB, R.102, Lobi, Gudang, R.PMB, R.Dosen T.Mesin, R.Dosen Agribisnis, R.Dosen Informatika, R.101
    const row = [
      { id:null, label:'Bank Mini', w:55 },
      { id:null, label:'R.LKK', w:52 },
      { id:null, label:'R.Yayasan', w:62 },
      { id:null, label:'R.Seminar', w:62 },
      { id:null, label:'R.Dosen FEB', w:70 },
      { id:'room-102', label:'R.102', w:65 },
      { id:null, label:'Lobi', w:68 },
      { id:null, label:'Gudang', w:52 },
      { id:null, label:'R.PMB', w:52 },
      { id:null, label:'R.Dosen T.M', w:65 },
      { id:null, label:'R.Dosen Agr', w:65 },
      { id:null, label:'R.Dosen Inf', w:65 },
      { id:'room-101', label:'R.101', w:65 },
    ];
    let startX = 56;
    let roomsSVG = '';
    row.forEach(r => {
      const bookable = !!r.id;
      const status = bookable ? DB.getRoomStatus(r.id) : null;
      const color = bookable ? (STATUS_CONFIG[status]?.color || '#52525b') : '#3a4255';
      const fill = bookable ? `${color}22` : 'rgba(255,255,255,0.03)';
      const stroke = bookable ? color : '#2a3044';
      const onclick = bookable ? `onclick="openRoomPanel('${r.id}')"` : '';
      const clickClass = bookable ? 'class="room-clickable"' : '';
      roomsSVG += `<rect ${clickClass} x="${startX}" y="20" width="${r.w}" height="90" rx="3"
        fill="${fill}" stroke="${stroke}" stroke-width="${bookable?'1.4':'0.8'}" ${onclick}/>
        <text x="${startX+r.w/2}" y="63" text-anchor="middle" fill="${bookable?'#e8eaf0':'#6b7280'}"
          font-size="9" font-family="Plus Jakarta Sans" font-weight="${bookable?700:400}" pointer-events="none">${r.label}</text>`;
      if (bookable) {
        const rm = DB.getRooms().find(x=>x.id===r.id);
        roomsSVG += `<text x="${startX+r.w/2}" y="78" text-anchor="middle" fill="${color}"
          font-size="8" font-family="Plus Jakarta Sans" pointer-events="none">${rm?.kapasitas||0}org</text>`;
      }
      roomsSVG += doorArc(startX+r.w/2, 110);
      startX += r.w + 3;
    });

    // Dapur extra (bottom right corner from blueprint)
    return `<svg class="floor-svg" viewBox="0 0 900 160" xmlns="http://www.w3.org/2000/svg" style="min-width:700px;height:160px;">
      <rect x="5" y="5" width="890" height="145" rx="6" fill="rgba(255,255,255,0.02)" stroke="#2a3044" stroke-width="1"/>
      ${svgRoom(15,20,35,90,'rgba(255,255,255,0.03)','#252c3e','Toilet',true)}
      ${roomsSVG}
      ${svgRoom(847,20,35,115,'rgba(255,255,255,0.03)','#252c3e','Toilet',true)}
      <!-- Dapur -->
      <rect x="820" y="120" width="62" height="30" rx="2" fill="rgba(255,255,255,0.02)" stroke="#252c3e" stroke-width="0.8"/>
      <text x="851" y="139" text-anchor="middle" fill="#3a4255" font-size="9" font-family="Plus Jakarta Sans">Dapur</text>
    </svg>`;
  }

  return '<p style="color:var(--text-muted);padding:20px;">Tidak ada data lantai.</p>';
}

// SVG helper: draw a room rect with vertical text label
function svgRoom(x, y, w, h, fill, stroke, label, isToilet) {
  const mid = { x: x+w/2, y: y+h/2 };
  if (isToilet) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="0.8"/>
      <text x="${mid.x}" y="${mid.y+4}" text-anchor="middle" fill="#3a4255" font-size="8" font-family="Plus Jakarta Sans" transform="rotate(-90,${mid.x},${mid.y})">${label}</text>`;
  }
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="0.8"/>
    <text x="${mid.x}" y="${mid.y+4}" text-anchor="middle" fill="#6b7280" font-size="9" font-family="Plus Jakarta Sans">${label}</text>`;
}

// SVG helper: door arc at bottom of room
function doorArc(cx, y) {
  return `<path d="M ${cx-12} ${y} Q ${cx} ${y-14} ${cx+12} ${y}" fill="none" stroke="#2a3044" stroke-width="0.8"/>
    <line x1="${cx-12}" y1="${y}" x2="${cx+12}" y2="${y}" stroke="#2a3044" stroke-width="0.5"/>`;
}

function closeBuildingModal() {
  document.getElementById('buildingModal').classList.remove('open');
}

// ─── ROOM DETAIL PANEL ────────────────────────────────────────
function openRoomPanel(roomId) {
  const rooms = DB.getRooms();
  const room = rooms.find(r => r.id === roomId);
  if (!room) return;

  selectedRoomId = roomId;
  const status = DB.getRoomStatus(roomId);
  const cfg = STATUS_CONFIG[status];

  document.getElementById('rdpTitle').textContent = room.nama;

  const canBook = ['available','restricted','pending'].includes(status) && room.status_fisik === 'aktif';
  const disabledMsg = {
    engaged: 'Ruangan sedang digunakan',
    maintenance: 'Ruangan dalam perbaikan',
    classified: 'Ruangan tidak untuk umum',
  };

  document.getElementById('rdpBody').innerHTML = `
    <div>
      <span class="status-pill ${cfg.pillClass}">
        <span class="dot" style="background:${cfg.color};"></span>
        ${cfg.label}
      </span>
    </div>
    <div class="info-grid">
      <div class="info-card">
        <div class="ic-label">Kapasitas</div>
        <div class="ic-value">${room.kapasitas} orang</div>
      </div>
      <div class="info-card">
        <div class="ic-label">Kategori</div>
        <div class="ic-value" style="text-transform:capitalize;">${room.kategori}</div>
      </div>
      <div class="info-card">
        <div class="ic-label">Lantai</div>
        <div class="ic-value">Lantai ${room.lantai}</div>
      </div>
      <div class="info-card">
        <div class="ic-label">Gedung</div>
        <div class="ic-value" style="text-transform:capitalize;">${room.gedung}</div>
      </div>
    </div>
    <div>
      <div class="form-group" style="gap:8px;">
        <label style="font-size:0.72rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.06em;">Fasilitas</label>
        <div class="facility-tags">
          ${room.fasilitas.map(f => `<span class="facility-tag">${f}</span>`).join('')}
        </div>
      </div>
    </div>
    <div class="divider"></div>
    ${canBook
      ? `<button class="booking-btn" onclick="openBookingModal('${roomId}')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          Ajukan Peminjaman
        </button>`
      : `<button class="booking-btn" disabled>${disabledMsg[status] || 'Tidak dapat dipinjam'}</button>`
    }
  `;

  document.getElementById('roomDetailPanel').classList.add('open');
}

function closeRoomPanel() {
  document.getElementById('roomDetailPanel').classList.remove('open');
  selectedRoomId = null;
}

// ─── BOOKING MODAL ────────────────────────────────────────────
function openBookingModal(roomId) {
  const room = DB.getRooms().find(r => r.id === roomId);
  if (!room) return;

  document.getElementById('bRoomId').value = roomId;
  document.getElementById('bRoomName').value = room.nama;
  document.getElementById('bKapasitasHint').textContent = `Kapasitas maksimal: ${room.kapasitas} orang`;
  document.getElementById('bookingModalTitle').textContent = `Peminjaman — ${room.nama}`;
  document.getElementById('bWarning').style.display = 'none';

  // Set min datetime
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  const nowStr = now.toISOString().slice(0, 16);
  document.getElementById('bMulai').min = nowStr;
  document.getElementById('bSelesai').min = nowStr;
  document.getElementById('bMulai').value = '';
  document.getElementById('bSelesai').value = '';
  document.getElementById('bTujuan').value = '';
  document.getElementById('bPeserta').value = '';
  document.getElementById('bCatatan').value = '';

  document.getElementById('bookingModal').classList.add('open');
}

function closeBookingModal() {
  document.getElementById('bookingModal').classList.remove('open');
}

document.getElementById('bookingForm').addEventListener('submit', function(e) {
  e.preventDefault();

  const roomId   = document.getElementById('bRoomId').value;
  const tujuan   = document.getElementById('bTujuan').value.trim();
  const mulai    = document.getElementById('bMulai').value;
  const selesai  = document.getElementById('bSelesai').value;
  const peserta  = parseInt(document.getElementById('bPeserta').value);
  const catatan  = document.getElementById('bCatatan').value.trim();

  const room = DB.getRooms().find(r => r.id === roomId);
  const warn = document.getElementById('bWarning');

  // Validations
  if (new Date(selesai) <= new Date(mulai)) {
    warn.style.display = 'block';
    warn.textContent = 'Waktu selesai harus lebih dari waktu mulai.';
    return;
  }

  const now = new Date();
  const maxDays = session.role === 'dosen' ? 180 : 30;
  const diffDays = (new Date(mulai) - now) / (1000 * 60 * 60 * 24);
  if (diffDays > maxDays) {
    warn.style.display = 'block';
    warn.textContent = `Batas pengajuan maksimal ${maxDays} hari ke depan untuk role ${session.role}.`;
    return;
  }

  if (peserta > room.kapasitas) {
    warn.style.display = 'block';
    warn.textContent = `Jumlah peserta (${peserta}) melebihi kapasitas ruangan (${room.kapasitas}).`;
    return;
  }

  // Check conflicts
  const conflicts = DB.getConflicts(roomId, mulai, selesai);

  // Determine if auto-approve or pending
  const autoApprove = room.kategori === 'bebas' && conflicts.length === 0;

  const booking = DB.addBooking({
    room_id: roomId,
    room_nama: room.nama,
    user_nama: session.nama,
    user_wa: session.wa,
    user_role: session.role,
    tujuan_acara: tujuan,
    waktu_mulai: mulai,
    waktu_selesai: selesai,
    estimasi_peserta: peserta,
    catatan_tambahan: catatan,
    status: autoApprove ? 'approved' : 'pending',
  });

  closeBookingModal();
  closeRoomPanel();

  if (autoApprove) {
    toast(`✅ Booking ${room.nama} disetujui otomatis! Notifikasi akan dikirim ke WhatsApp Anda.`, 'success');
  } else {
    toast(`📋 Pengajuan untuk ${room.nama} telah dikirim. Menunggu persetujuan Validator.`, 'info');
  }

  // Refresh map colors
  renderCampusSVG();
  updatePendingBadge();
});

// ─── MY BOOKINGS ──────────────────────────────────────────────
function renderMyBookings() {
  const all = DB.getBookings().filter(b => b.user_wa === session.wa || b.user_nama === session.nama);
  const tbody = document.getElementById('myBookingsBody');

  if (all.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><p>Belum ada pengajuan peminjaman.</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = all.slice().reverse().map(b => {
    const cfg = STATUS_CONFIG[b.status] || STATUS_CONFIG.unknown;
    const statusPill = `<span class="status-pill ${cfg.pillClass}" style="font-size:0.72rem;padding:3px 10px;">
      <span class="dot" style="background:${cfg.color}"></span>${cfg.label}
    </span>`;
    const canCancel = b.status === 'pending';
    return `<tr>
      <td><span style="font-family:var(--font-mono);font-size:0.75rem;color:var(--text-muted);">${b.id}</span></td>
      <td style="font-weight:600;">${b.room_nama || '-'}</td>
      <td style="max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${b.tujuan_acara}</td>
      <td style="font-size:0.82rem;">${formatDate(b.waktu_mulai)}</td>
      <td style="font-size:0.82rem;">${formatDate(b.waktu_selesai)}</td>
      <td>${statusPill}</td>
      <td style="font-size:0.8rem;color:var(--text-muted);max-width:140px;">${b.catatan_val || '—'}</td>
      <td>${canCancel
        ? `<button class="btn-reject" style="font-size:0.75rem;padding:5px 10px;" onclick="cancelBooking('${b.id}')">Batalkan</button>`
        : '—'}
      </td>
    </tr>`;
  }).join('');
}

function cancelBooking(id) {
  DB.updateBooking(id, { status: 'cancelled' });
  renderMyBookings();
  renderCampusSVG();
  toast('Pengajuan berhasil dibatalkan.', 'info');
}

// ─── VALIDATOR ────────────────────────────────────────────────
function updatePendingBadge() {
  const count = DB.getBookings().filter(b => b.status === 'pending').length;
  document.getElementById('pendingBadge').textContent = count;
  document.getElementById('pendingBadge').style.display = count > 0 ? 'inline' : 'none';
}

function renderValidatorPage() {
  const all = DB.getBookings();
  const pending = all.filter(b => b.status === 'pending');
  const approved = all.filter(b => b.status === 'approved');
  const rejected = all.filter(b => b.status === 'rejected');

  document.getElementById('vPending').textContent  = pending.length;
  document.getElementById('vApproved').textContent = approved.length;
  document.getElementById('vRejected').textContent = rejected.length;

  const container = document.getElementById('conflictCardsContainer');

  if (pending.length === 0) {
    container.innerHTML = `<div class="empty-state section-card"><p>Tidak ada pengajuan pending saat ini. ✅</p></div>`;
    return;
  }

  container.innerHTML = pending.slice().reverse().map(b => {
    const conflicts = DB.getConflicts(b.room_id, b.waktu_mulai, b.waktu_selesai, b.id);
    const conflictNote = conflicts.length > 0
      ? `<span style="color:var(--yellow);font-size:0.78rem;">⚠ Ada ${conflicts.length} pengajuan lain beriris waktu</span>`
      : `<span style="color:var(--green);font-size:0.78rem;">Tidak ada konflik</span>`;

    return `<div class="conflict-card">
      <div class="cc-left">
        <div class="cc-room">${b.room_nama}</div>
        <div class="cc-meta">
          <span>👤 ${b.user_nama} (${b.user_role})</span>
          <span>📅 ${formatDate(b.waktu_mulai)}</span>
          <span>⏱ s/d ${formatDate(b.waktu_selesai)}</span>
          <span>👥 ${b.estimasi_peserta} orang</span>
        </div>
        <div class="cc-purpose">${b.tujuan_acara}</div>
        <div style="margin-top:6px;">${conflictNote}</div>
        <div style="font-size:0.75rem;color:var(--text-muted);margin-top:4px;">
          ID: <span style="font-family:var(--font-mono);">${b.id}</span>
          &nbsp;|&nbsp; Diajukan: ${formatDate(b.created_at)}
        </div>
      </div>
      <div class="cc-actions">
        <button class="btn-approve" onclick="approveBooking('${b.id}')">✓ ACC</button>
        <button class="btn-reject" onclick="openRejectModal('${b.id}')">✗ Tolak</button>
      </div>
    </div>`;
  }).join('');
}

function approveBooking(id) {
  const booking = DB.getBookings().find(b => b.id === id);
  if (!booking) return;

  // Auto-reject conflicting ones
  const conflicts = DB.getConflicts(booking.room_id, booking.waktu_mulai, booking.waktu_selesai, id);
  conflicts.forEach(c => {
    DB.updateBooking(c.id, {
      status: 'rejected',
      catatan_val: `Kalah antrean dengan ${booking.tujuan_acara} oleh ${booking.user_nama}`
    });
  });

  DB.updateBooking(id, { status: 'approved', catatan_val: 'Disetujui oleh Validator' });

  toast(`✅ Booking ${booking.room_nama} untuk ${booking.user_nama} disetujui. ${conflicts.length > 0 ? conflicts.length + ' pengajuan lain otomatis ditolak.' : ''}`, 'success');
  renderValidatorPage();
  renderCampusSVG();
  updatePendingBadge();
}

function openRejectModal(id) {
  rejectTargetId = id;
  document.getElementById('rejectReason').value = '';
  document.getElementById('rejectModal').classList.add('open');
}

function submitReject() {
  if (!rejectTargetId) return;
  const reason = document.getElementById('rejectReason').value.trim();
  const booking = DB.getBookings().find(b => b.id === rejectTargetId);

  DB.updateBooking(rejectTargetId, {
    status: 'rejected',
    catatan_val: reason || 'Ditolak oleh Validator'
  });

  document.getElementById('rejectModal').classList.remove('open');
  toast(`❌ Booking ${booking?.room_nama || ''} ditolak.`, 'error');
  rejectTargetId = null;
  renderValidatorPage();
  renderCampusSVG();
  updatePendingBadge();
}

// ─── ADMIN PAGE ───────────────────────────────────────────────
function renderAdminPage() {
  const rooms = DB.getRooms();
  const list = document.getElementById('roomManageList');

  list.innerHTML = rooms.map(r => {
    const status = DB.getRoomStatus(r.id);
    const cfg = STATUS_CONFIG[status];
    return `<div class="room-manage-row">
      <div class="rmr-left">
        <span class="rmr-name">${r.nama}</span>
        <span class="rmr-cap">Lantai ${r.lantai} · Kapasitas: ${r.kapasitas} orang</span>
      </div>
      <div class="rmr-actions">
        <span class="status-pill ${cfg.pillClass}" style="font-size:0.7rem;padding:3px 9px;">
          <span class="dot" style="background:${cfg.color};width:6px;height:6px;"></span>${cfg.label}
        </span>
        <select class="select-small" onchange="adminSetKategori('${r.id}', this.value)">
          <option value="bebas"    ${r.kategori==='bebas'?'selected':''}>Bebas</option>
          <option value="terbatas" ${r.kategori==='terbatas'?'selected':''}>Terbatas</option>
          <option value="khusus"   ${r.kategori==='khusus'?'selected':''}>Khusus</option>
        </select>
        <select class="select-small" onchange="adminSetStatus('${r.id}', this.value)">
          <option value="aktif"       ${r.status_fisik==='aktif'?'selected':''}>Aktif</option>
          <option value="maintenance" ${r.status_fisik==='maintenance'?'selected':''}>Maintenance</option>
        </select>
      </div>
    </div>`;
  }).join('');
}

function adminSetKategori(roomId, val) {
  DB.updateRoom(roomId, { kategori: val });
  renderCampusSVG();
  renderAdminPage();
  toast(`Kategori ${val} diterapkan.`, 'success');
}

function adminSetStatus(roomId, val) {
  DB.updateRoom(roomId, { status_fisik: val });
  renderCampusSVG();
  renderAdminPage();
  toast(`Status fisik ${val} diterapkan.`, 'success');
}

// Close modals on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) {
      overlay.classList.remove('open');
    }
  });
});
