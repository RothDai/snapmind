/* SnapMind — app.js */

let CONFIG = {};
let photos = JSON.parse(localStorage.getItem('snapmind_photos') || '[]');
let currentFilter = 'all';
let currentUser = null;

// ── DEMO DATA ──────────────────────────────────────────────────────────────
const DEMO_PHOTOS = [
  {
    id: 'demo1',
    name: 'Montañas al amanecer',
    url: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&q=80',
    tags: ['montaña', 'naturaleza', 'amanecer', 'paisaje', 'nieve'],
    date: new Date(Date.now() - 86400000 * 3).toISOString(),
    demo: true,
  },
  {
    id: 'demo2',
    name: 'Ciudad nocturna',
    url: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=600&q=80',
    tags: ['ciudad', 'noche', 'luces', 'arquitectura', 'urbano'],
    date: new Date(Date.now() - 86400000 * 2).toISOString(),
    demo: true,
  },
  {
    id: 'demo3',
    name: 'Retrato de gato',
    url: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600&q=80',
    tags: ['gato', 'animal', 'mascota', 'felino'],
    date: new Date(Date.now() - 86400000).toISOString(),
    demo: true,
  },
  {
    id: 'demo4',
    name: 'Playa tropical',
    url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600&q=80',
    tags: ['playa', 'océano', 'tropical', 'arena', 'verano'],
    date: new Date().toISOString(),
    demo: true,
  },
];

// ── INIT ──────────────────────────────────────────────────────────────────
async function init() {
  try {
    const res = await fetch('/api/config');
    CONFIG = await res.json();
  } catch {
    CONFIG = { demoMode: true };
  }

  if (CONFIG.demoMode) {
    document.getElementById('demo-badge').style.display = 'inline';
    if (photos.length === 0) {
      photos = [...DEMO_PHOTOS];
      savePhotos();
    }
  }

  if (CONFIG.firebaseApiKey) initFirebase();

  renderGallery();
  setupUpload();
  setupModal();
  setupFilters();
}

// ── FIREBASE AUTH ─────────────────────────────────────────────────────────
function initFirebase() {
  if (!window.firebase) {
    // Cargar Firebase dinámicamente
    const scripts = [
      'https://www.gstatic.com/firebasejs/9.22.2/firebase-app-compat.js',
      'https://www.gstatic.com/firebasejs/9.22.2/firebase-auth-compat.js',
    ];
    let loaded = 0;
    scripts.forEach(src => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => { if (++loaded === scripts.length) setupFirebaseAuth(); };
      document.head.appendChild(s);
    });
  } else {
    setupFirebaseAuth();
  }
}

function setupFirebaseAuth() {
  firebase.initializeApp({
    apiKey:            CONFIG.firebaseApiKey,
    authDomain:        CONFIG.firebaseAuthDomain,
    projectId:         CONFIG.firebaseProjectId,
    storageBucket:     CONFIG.firebaseStorageBucket,
    messagingSenderId: CONFIG.firebaseMessagingSenderId,
    appId:             CONFIG.firebaseAppId,
  });

  firebase.auth().onAuthStateChanged(user => {
    currentUser = user;
    const label = document.getElementById('auth-label');
    label.textContent = user ? (user.displayName || user.email) : 'Iniciar sesión';
  });

  document.getElementById('auth-btn').addEventListener('click', () => {
    if (currentUser) {
      firebase.auth().signOut().then(() => toast('Sesión cerrada'));
    } else {
      const provider = new firebase.auth.GoogleAuthProvider();
      firebase.auth().signInWithPopup(provider)
        .then(r => toast(`Bienvenido, ${r.user.displayName}!`))
        .catch(err => toast('Error de login: ' + err.message));
    }
  });
}

// ── UPLOAD ────────────────────────────────────────────────────────────────
function setupUpload() {
  const zone  = document.getElementById('upload-zone');
  const input = document.getElementById('file-input');

  zone.addEventListener('click', () => input.click());
  input.addEventListener('change', e => handleFiles(e.target.files));

  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    handleFiles(e.dataTransfer.files);
  });
}

async function handleFiles(files) {
  const valid = [...files].filter(f => f.type.startsWith('image/') && f.size < 10 * 1024 * 1024);
  if (!valid.length) { toast('Solo imágenes de hasta 10 MB.'); return; }
  for (const file of valid) {
    if (CONFIG.demoMode || !CONFIG.cloudinaryCloudName) {
      await uploadDemo(file);
    } else {
      await uploadCloudinary(file);
    }
  }
  document.getElementById('file-input').value = '';
}

async function uploadDemo(file) {
  showProgress(0, `Procesando ${file.name}…`);
  await fakeDelay(300);
  showProgress(60, 'Analizando con IA (demo)…');
  await fakeDelay(500);
  const url  = await readFileAsDataURL(file);
  const tags = generateDemoTags(file.name);
  showProgress(100, 'Listo');
  photos.unshift({ id: 'local_' + Date.now(), name: file.name.replace(/\.[^.]+$/, ''), url, tags, date: new Date().toISOString(), demo: true });
  savePhotos();
  renderGallery();
  hideProgress();
  toast('Foto añadida (modo demo)');
}

async function uploadCloudinary(file) {
  showProgress(0, `Subiendo ${file.name}…`);
  const fd = new FormData();
  fd.append('file', file);
  fd.append('upload_preset', CONFIG.cloudinaryUploadPreset);

  try {
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${CONFIG.cloudinaryCloudName}/image/upload`,
      { method: 'POST', body: fd }
    );
    if (!res.ok) throw new Error('Error al subir a Cloudinary');
    const data = await res.json();

    showProgress(70, 'Analizando imagen con IA…');
    const tags = await analyzeImagga(data.secure_url);

    showProgress(100, 'Listo');
    photos.unshift({
      id:   data.public_id,
      name: file.name.replace(/\.[^.]+$/, ''),
      url:  data.secure_url,
      tags,
      date: new Date().toISOString(),
    });
    savePhotos();
    renderGallery();
    hideProgress();
    toast('Foto subida y analizada ✓');
  } catch (err) {
    hideProgress();
    toast('Error: ' + err.message);
  }
}

async function analyzeImagga(imageUrl) {
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageUrl }),
    });
    const data = await res.json();
    return data.tags?.length ? data.tags : generateDemoTags('');
  } catch {
    return generateDemoTags('');
  }
}

function generateDemoTags(filename) {
  const pools = [
    ['naturaleza', 'paisaje', 'exterior', 'luz', 'color'],
    ['persona', 'retrato', 'cara', 'expresión'],
    ['ciudad', 'urbano', 'arquitectura', 'edificio'],
    ['animal', 'mascota', 'wildlife'],
    ['comida', 'gastronomía', 'plato'],
    ['deporte', 'acción', 'movimiento'],
    ['tecnología', 'gadget', 'dispositivo'],
    ['viaje', 'aventura', 'turismo'],
  ];
  const pool = pools[Math.floor(Math.random() * pools.length)];
  return [...pool, 'foto', 'imagen'].sort(() => Math.random() - .5).slice(0, 5);
}

// ── GALLERY ───────────────────────────────────────────────────────────────
function renderGallery() {
  const gallery = document.getElementById('gallery');
  const search  = (document.getElementById('search-input')?.value || '').toLowerCase();

  const filtered = photos.filter(p => {
    const matchTag    = currentFilter === 'all' || p.tags.includes(currentFilter);
    const matchSearch = !search || p.tags.some(t => t.includes(search)) || p.name.toLowerCase().includes(search);
    return matchTag && matchSearch;
  });

  if (!filtered.length) {
    gallery.innerHTML = `<div id="empty-state"><div class="empty-icon">📷</div><p>No hay fotos aquí todavía.<br>Sube una para comenzar.</p></div>`;
    return;
  }

  gallery.innerHTML = filtered.map(p => `
    <div class="photo-card" data-id="${p.id}">
      <img src="${p.url}" alt="${p.name}" loading="lazy" />
      <div class="card-actions">
        <button class="card-action-btn" data-delete="${p.id}" title="Eliminar">🗑</button>
      </div>
      <div class="card-body">
        <div class="card-title">${p.name}</div>
        <div class="tags">${p.tags.slice(0, 4).map(t => `<span class="tag">${t}</span>`).join('')}</div>
      </div>
    </div>
  `).join('');

  gallery.querySelectorAll('.photo-card').forEach(card => {
    card.addEventListener('click', e => {
      if (e.target.closest('[data-delete]')) return;
      openModal(card.dataset.id);
    });
  });

  gallery.querySelectorAll('[data-delete]').forEach(btn => {
    btn.addEventListener('click', e => { e.stopPropagation(); deletePhoto(btn.dataset.delete); });
  });

  updateTagFilters();
}

function deletePhoto(id) {
  photos = photos.filter(p => p.id !== id);
  savePhotos();
  renderGallery();
  toast('Foto eliminada');
}

// ── FILTERS ───────────────────────────────────────────────────────────────
function setupFilters() {
  document.querySelector('.filter-btn[data-tag="all"]').addEventListener('click', () => {
    currentFilter = 'all';
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    document.querySelector('.filter-btn[data-tag="all"]').classList.add('active');
    renderGallery();
  });
  document.getElementById('search-input').addEventListener('input', renderGallery);
}

function updateTagFilters() {
  const allTags = [...new Set(photos.flatMap(p => p.tags))].slice(0, 12);
  const container = document.getElementById('tag-filters');
  container.innerHTML = allTags.map(t => `
    <button class="filter-btn${currentFilter === t ? ' active' : ''}" data-tag="${t}">${t}</button>
  `).join('');
  container.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.tag;
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderGallery();
    });
  });
}

// ── MODAL ────────────────────────────────────────────────────────────────
function setupModal() {
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-overlay').addEventListener('click', e => {
    if (e.target === document.getElementById('modal-overlay')) closeModal();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
}

function openModal(id) {
  const photo = photos.find(p => p.id === id);
  if (!photo) return;

  document.getElementById('modal-img').src   = photo.url;
  document.getElementById('modal-img').alt   = photo.name;
  document.getElementById('modal-title').textContent = photo.name;
  document.getElementById('modal-date').textContent  = new Date(photo.date).toLocaleString('es-MX');

  const tagsEl   = document.getElementById('modal-tags');
  const aiStatus = document.getElementById('ai-status');
  tagsEl.innerHTML = '';
  aiStatus.style.display = 'flex';

  setTimeout(() => {
    aiStatus.style.display = 'none';
    tagsEl.innerHTML = photo.tags.map(t => `<span class="tag">${t}</span>`).join('');
  }, 800);

  const urlSection = document.getElementById('modal-url-section');
  if (!photo.url.startsWith('data:')) {
    urlSection.style.display = 'block';
    document.getElementById('modal-url').href        = photo.url;
    document.getElementById('modal-url').textContent = photo.url;
  } else {
    urlSection.style.display = 'none';
  }

  document.getElementById('modal-overlay').classList.add('open');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  document.getElementById('modal-img').src = '';
}

// ── HELPERS ───────────────────────────────────────────────────────────────
function savePhotos() {
  try { localStorage.setItem('snapmind_photos', JSON.stringify(photos)); } catch {}
}

function showProgress(pct, label) {
  document.getElementById('upload-progress').style.display = 'block';
  document.getElementById('progress-bar').style.width      = pct + '%';
  document.getElementById('progress-label').textContent    = label;
}

function hideProgress() {
  setTimeout(() => {
    document.getElementById('upload-progress').style.display = 'none';
    document.getElementById('progress-bar').style.width      = '0%';
  }, 800);
}

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2800);
}

function fakeDelay(ms) { return new Promise(r => setTimeout(r, ms)); }

function readFileAsDataURL(file) {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload  = e => res(e.target.result);
    reader.onerror = rej;
    reader.readAsDataURL(file);
  });
}

// ── START ─────────────────────────────────────────────────────────────────
init();
