// ============================================================
// UNPERBA — DATA STORE (LocalStorage-based, Supabase-ready)
// ============================================================

const DB = {

  // ─── Rooms Master Data ─────────────────────────────────────
  ROOMS_KEY: 'unperba_rooms',

  defaultRooms() {
    return [
      {
        id: 'room-101',
        nama: 'Ruang 101',
        lantai: 1,
        gedung: 'utama',
        kategori: 'terbatas',
        kapasitas: 40,
        status_fisik: 'aktif',
        fasilitas: ['AC', 'Proyektor', 'Papan Tulis', 'Kursi', 'Meja Dosen'],
        metadata: { proyektor: true, ac: true, monitor: false, pc: false },
        posisi: { x: 700, y: 220, w: 80, h: 50 }
      },
      {
        id: 'room-102',
        nama: 'Ruang 102',
        lantai: 1,
        gedung: 'utama',
        kategori: 'bebas',
        kapasitas: 25,
        status_fisik: 'aktif',
        fasilitas: ['AC', 'Monitor', 'Papan Tulis', 'Kursi', 'Meja Dosen'],
        metadata: { proyektor: false, ac: true, monitor: true, pc: false },
        posisi: { x: 590, y: 220, w: 80, h: 50 }
      },
      {
        id: 'room-lab',
        nama: 'Lab Komputer',
        lantai: 3,
        gedung: 'utama',
        kategori: 'terbatas',
        kapasitas: 50,
        status_fisik: 'aktif',
        fasilitas: ['AC', 'Proyektor', 'Papan Tulis', '21 PC', 'Kursi', 'Meja Dosen'],
        metadata: { proyektor: true, ac: true, monitor: false, pc: true, jumlah_pc: 21 },
        posisi: { x: 480, y: 50, w: 90, h: 60 }
      },
      {
        id: 'room-301',
        nama: 'Ruang 301',
        lantai: 3,
        gedung: 'utama',
        kategori: 'terbatas',
        kapasitas: 40,
        status_fisik: 'aktif',
        fasilitas: ['AC', 'Monitor', 'Papan Tulis', 'Kursi', 'Meja Dosen'],
        metadata: { proyektor: false, ac: true, monitor: true, pc: false },
        posisi: { x: 870, y: 50, w: 80, h: 60 }
      },
      {
        id: 'room-302a',
        nama: 'Ruang 302 A',
        lantai: 3,
        gedung: 'utama',
        kategori: 'bebas',
        kapasitas: 20,
        status_fisik: 'aktif',
        fasilitas: ['AC', 'Monitor', 'Papan Tulis', 'Kursi', 'Meja Dosen'],
        metadata: { proyektor: false, ac: true, monitor: true, pc: false },
        posisi: { x: 760, y: 50, w: 60, h: 60 }
      },
      {
        id: 'room-302b',
        nama: 'Ruang 302 B',
        lantai: 3,
        gedung: 'utama',
        kategori: 'bebas',
        kapasitas: 20,
        status_fisik: 'aktif',
        fasilitas: ['AC', 'Proyektor', 'Papan Tulis', 'Kursi', 'Meja Dosen'],
        metadata: { proyektor: true, ac: true, monitor: false, pc: false },
        posisi: { x: 688, y: 50, w: 60, h: 60 }
      },
      {
        id: 'room-303',
        nama: 'Ruang 303',
        lantai: 3,
        gedung: 'utama',
        kategori: 'terbatas',
        kapasitas: 50,
        status_fisik: 'aktif',
        fasilitas: ['AC', 'Proyektor', 'Papan Tulis', 'Kursi', 'Meja Dosen'],
        metadata: { proyektor: true, ac: true, monitor: false, pc: false },
        posisi: { x: 600, y: 50, w: 80, h: 60 }
      },
      {
        id: 'room-304',
        nama: 'Ruang 304',
        lantai: 3,
        gedung: 'utama',
        kategori: 'terbatas',
        kapasitas: 50,
        status_fisik: 'aktif',
        fasilitas: ['AC', 'Proyektor', 'Papan Tulis', 'Kursi', 'Meja Dosen'],
        metadata: { proyektor: true, ac: true, monitor: false, pc: false },
        posisi: { x: 512, y: 50, w: 80, h: 60 }
      },
      {
        id: 'room-305',
        nama: 'Ruang 305',
        lantai: 3,
        gedung: 'utama',
        kategori: 'terbatas',
        kapasitas: 50,
        status_fisik: 'aktif',
        fasilitas: ['AC', 'Proyektor', 'Papan Tulis', 'Kursi', 'Meja Dosen'],
        metadata: { proyektor: true, ac: true, monitor: false, pc: false },
        posisi: { x: 424, y: 50, w: 80, h: 60 }
      },
      {
        id: 'room-306',
        nama: 'Ruang 306',
        lantai: 3,
        gedung: 'utama',
        kategori: 'bebas',
        kapasitas: 20,
        status_fisik: 'aktif',
        fasilitas: ['AC', 'Proyektor', 'Papan Tulis', 'Kursi', 'Meja Dosen'],
        metadata: { proyektor: true, ac: true, monitor: false, pc: false },
        posisi: { x: 340, y: 50, w: 80, h: 60 }
      },
      {
        id: 'room-307',
        nama: 'Ruang 307',
        lantai: 3,
        gedung: 'utama',
        kategori: 'bebas',
        kapasitas: 20,
        status_fisik: 'aktif',
        fasilitas: ['AC', 'Proyektor', 'Papan Tulis', 'Kursi', 'Meja Dosen'],
        metadata: { proyektor: true, ac: true, monitor: false, pc: false },
        posisi: { x: 250, y: 50, w: 80, h: 60 }
      }
    ];
  },

  getRooms() {
    const data = localStorage.getItem(this.ROOMS_KEY);
    if (!data) {
      const defaults = this.defaultRooms();
      this.saveRooms(defaults);
      return defaults;
    }
    return JSON.parse(data);
  },

  saveRooms(rooms) {
    localStorage.setItem(this.ROOMS_KEY, JSON.stringify(rooms));
  },

  updateRoom(id, updates) {
    const rooms = this.getRooms();
    const idx = rooms.findIndex(r => r.id === id);
    if (idx !== -1) {
      rooms[idx] = { ...rooms[idx], ...updates };
      this.saveRooms(rooms);
      return rooms[idx];
    }
  },

  // ─── Bookings ────────────────────────────────────────────
  BOOKINGS_KEY: 'unperba_bookings',

  getBookings() {
    const data = localStorage.getItem(this.BOOKINGS_KEY);
    return data ? JSON.parse(data) : [];
  },

  saveBookings(bookings) {
    localStorage.setItem(this.BOOKINGS_KEY, JSON.stringify(bookings));
  },

  addBooking(booking) {
    const bookings = this.getBookings();
    const newBooking = {
      id: 'BK-' + Date.now(),
      created_at: new Date().toISOString(),
      status: 'pending',
      catatan_val: '',
      ...booking
    };
    bookings.push(newBooking);
    this.saveBookings(bookings);
    return newBooking;
  },

  updateBooking(id, updates) {
    const bookings = this.getBookings();
    const idx = bookings.findIndex(b => b.id === id);
    if (idx !== -1) {
      bookings[idx] = { ...bookings[idx], ...updates };
      this.saveBookings(bookings);
      return bookings[idx];
    }
  },

  // Get bookings for a room in a time range
  getConflicts(roomId, start, end, excludeId = null) {
    return this.getBookings().filter(b => {
      if (b.room_id !== roomId) return false;
      if (b.status === 'rejected' || b.status === 'cancelled') return false;
      if (excludeId && b.id === excludeId) return false;
      const bs = new Date(b.waktu_mulai);
      const be = new Date(b.waktu_selesai);
      const ns = new Date(start);
      const ne = new Date(end);
      return bs < ne && be > ns; // overlap
    });
  },

  // Compute room display status for a given time (default = now)
  getRoomStatus(roomId, at = new Date()) {
    const room = this.getRooms().find(r => r.id === roomId);
    if (!room) return 'unknown';
    if (room.status_fisik !== 'aktif') return 'maintenance';
    if (room.kategori === 'khusus') return 'classified';

    const now = at;
    const active = this.getBookings().find(b => {
      if (b.room_id !== roomId) return false;
      if (b.status !== 'approved') return false;
      return new Date(b.waktu_mulai) <= now && new Date(b.waktu_selesai) >= now;
    });
    if (active) return 'engaged';

    const pending = this.getBookings().find(b => {
      if (b.room_id !== roomId) return false;
      if (b.status !== 'pending') return false;
      return new Date(b.waktu_mulai) <= now && new Date(b.waktu_selesai) >= now;
    });
    if (pending) return 'pending';

    if (room.kategori === 'terbatas') return 'restricted';
    return 'available';
  },

  // ─── Users ───────────────────────────────────────────────
  USERS_KEY: 'unperba_users',

  getUsers() {
    const data = localStorage.getItem(this.USERS_KEY);
    if (!data) return [];
    return JSON.parse(data);
  },

  // ─── Session ─────────────────────────────────────────────
  getSession() {
    const data = localStorage.getItem('unperba_session');
    return data ? JSON.parse(data) : null;
  },

  clearSession() {
    localStorage.removeItem('unperba_session');
  }
};

// Status → color mappings
const STATUS_CONFIG = {
  available:   { color: '#22c55e', bg: 'rgba(34,197,94,0.15)',   label: 'Available',   pillClass: 'pill-green'  },
  restricted:  { color: '#3b82f6', bg: 'rgba(59,130,246,0.15)',  label: 'Terbatas',    pillClass: 'pill-blue'   },
  pending:     { color: '#eab308', bg: 'rgba(234,179,8,0.15)',   label: 'Pending',     pillClass: 'pill-yellow' },
  engaged:     { color: '#ef4444', bg: 'rgba(239,68,68,0.15)',   label: 'Digunakan',   pillClass: 'pill-red'    },
  classified:  { color: '#3f3f46', bg: 'rgba(28,28,30,0.5)',     label: 'Classified',  pillClass: 'pill-black'  },
  maintenance: { color: '#52525b', bg: 'rgba(82,82,91,0.25)',    label: 'Maintenance', pillClass: 'pill-gray'   },
  unknown:     { color: '#52525b', bg: 'rgba(82,82,91,0.15)',    label: 'Unknown',     pillClass: 'pill-gray'   },
};

// Utility functions
function formatDate(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function formatDateShort(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
}

function toast(msg, type = 'info') {
  const container = document.querySelector('.toast-container') || (() => {
    const c = document.createElement('div');
    c.className = 'toast-container';
    document.body.appendChild(c);
    return c;
  })();
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      ${type === 'success' ? '<polyline points="20 6 9 17 4 12"/>' :
        type === 'error'   ? '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>' :
        '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><circle cx="12" cy="16" r="1" fill="currentColor"/>'}
    </svg>
    ${msg}
  `;
  container.appendChild(el);
  setTimeout(() => { el.style.opacity='0'; el.style.transition='opacity 0.4s'; setTimeout(()=>el.remove(),400); }, 3500);
}
