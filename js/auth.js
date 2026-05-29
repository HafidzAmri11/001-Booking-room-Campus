// ============================================================
// UNPERBA — AUTH (Login) Script
// ============================================================

// Demo accounts (will be replaced by Supabase auth later)
const DEMO_USERS = [
  { nama: 'Admin Sistem', nim: 'ADM001', role: 'admin',     wa: '6281234560001', password: 'admin123' },
  { nama: 'Bagian Umum',  nim: 'VAL001', role: 'validator', wa: '6281234560002', password: 'validator123' },
  { nama: 'Dr. Budi Santoso', nim: 'NIP001', role: 'dosen', wa: '6281234560003', password: 'dosen123' },
  { nama: 'Andi Mahasiswa', nim: 'NIM001', role: 'mahasiswa', wa: '6281234560004', password: 'mhs123' },
];

function toggleNimField() {
  const role = document.getElementById('role').value;
  const nimGroup = document.getElementById('nimGroup');
  const nimLabel = document.getElementById('nimLabel');
  const nimInput = document.getElementById('nim');

  if (role === 'dosen') {
    nimLabel.textContent = 'NIP (Nomor Induk Pegawai)';
    nimInput.placeholder = 'Masukkan NIP...';
  } else if (role === 'mahasiswa') {
    nimLabel.textContent = 'NIM (Nomor Induk Mahasiswa)';
    nimInput.placeholder = 'Masukkan NIM...';
  } else {
    nimLabel.textContent = 'NIM / NIP (opsional)';
    nimInput.placeholder = 'Masukkan NIM atau NIP...';
  }
}

function togglePass() {
  const inp = document.getElementById('password');
  inp.type = inp.type === 'password' ? 'text' : 'password';
}

document.getElementById('loginForm').addEventListener('submit', function(e) {
  e.preventDefault();

  const nama    = document.getElementById('nama').value.trim();
  const role    = document.getElementById('role').value;
  const nim     = document.getElementById('nim').value.trim();
  const wa      = document.getElementById('whatsapp').value.trim();
  const pass    = document.getElementById('password').value;

  if (!nama || !role || !wa || !pass) {
    showAlert('Harap isi semua field yang wajib diisi.', 'error');
    return;
  }

  // Basic demo auth — match by password + role
  // In production: replace with Supabase auth
  const found = DEMO_USERS.find(u =>
    u.role === role &&
    u.password === pass
  );

  const session = {
    nama: nama,
    nim: nim,
    role: role,
    wa: '62' + wa.replace(/^0/, ''),
    loginTime: new Date().toISOString()
  };

  // Store session
  localStorage.setItem('unperba_session', JSON.stringify(session));

  // Redirect to dashboard
  window.location.href = 'pages/dashboard.html';
});

function showAlert(msg, type = 'info') {
  let el = document.querySelector('.login-alert');
  if (!el) {
    el = document.createElement('div');
    el.className = 'login-alert';
    el.style.cssText = `
      padding: 10px 14px;
      border-radius: 8px;
      font-size: 0.85rem;
      margin-top: -8px;
      animation: toastIn 0.3s ease;
    `;
    document.querySelector('.login-form').prepend(el);
  }
  if (type === 'error') {
    el.style.background = 'rgba(239,68,68,0.12)';
    el.style.color = '#ef4444';
    el.style.border = '1px solid rgba(239,68,68,0.3)';
  }
  el.textContent = msg;
}

// Guard: if already logged in, go to dashboard
if (localStorage.getItem('unperba_session')) {
  window.location.href = 'pages/dashboard.html';
}
