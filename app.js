// ============ Galon Depot Demo - frontend logic ============

const DEPOT = { lat: -6.2000000, lng: 106.8166667, name: 'Depot Demo' };
const RADIUS_KM = 20;
const FREE_KM = 2;
const ONGKIR_FLAT = 1000;

// State
let token = localStorage.getItem('depotdemo_token') || null;
let user = JSON.parse(localStorage.getItem('depotdemo_user') || 'null');
let products = [];
let cart = { product_id: null, jumlah: 1 };
let pickedLoc = null;
let map, marker, depotMarker;

// ============ Init ============
document.addEventListener('DOMContentLoaded', async () => {
  initNav();
  await loadProducts();
  initMap();
  initOrderForm();
  initAuth();

  // Set default tanggal antar = besok
  const tomorrow = new Date(Date.now() + 86400000);
  const dateInput = document.getElementById('tanggalAntar');
  if (dateInput) {
    dateInput.value = tomorrow.toISOString().split('T')[0];
    dateInput.min = new Date().toISOString().split('T')[0];
  }
});

// ============ Auth ============
function initNav() {
  const nav = document.getElementById('navAuth');
  if (!nav) return;
  if (token && user) {
    nav.innerHTML = `
      <a href="/orders.html" class="text-sm text-slate-600 hover:text-blue-700">📦 Pesanan</a>
      <span class="text-sm text-slate-500">Hi, ${user.nama.split(' ')[0]}</span>
      <button onclick="logout()" class="px-3 py-1.5 text-sm border rounded-lg hover:bg-slate-50">Keluar</button>
    `;
  } else {
    nav.innerHTML = `
      <button onclick="showAuth('login')" class="px-3 py-1.5 text-sm text-blue-700 hover:bg-blue-50 rounded-lg">Masuk</button>
      <button onclick="showAuth('register')" class="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg">Daftar</button>
    `;
  }
}

let authMode = 'login';
function showAuth(mode) {
  authMode = mode;
  document.getElementById('authTitle').textContent = mode === 'login' ? 'Masuk' : 'Daftar Akun';
  document.getElementById('authBtnTxt').textContent = mode === 'login' ? 'Masuk' : 'Daftar';
  document.getElementById('registerFields').classList.toggle('hidden', mode !== 'register');
  document.getElementById('authToggleHint').textContent = mode === 'login' ? 'Belum punya akun? ' : 'Sudah punya akun? ';
  document.getElementById('authToggleBtn').textContent = mode === 'login' ? 'Daftar' : 'Masuk';
  document.getElementById('authError').classList.add('hidden');
  const modal = document.getElementById('authModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function hideAuth() {
  const modal = document.getElementById('authModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function toggleAuthMode() {
  showAuth(authMode === 'login' ? 'register' : 'login');
}

function initAuth() {
  const form = document.getElementById('authForm');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    data.action = authMode;
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal');
      token = json.token;
      user = json.user;
      localStorage.setItem('depotdemo_token', token);
      localStorage.setItem('depotdemo_user', JSON.stringify(user));
      hideAuth();
      initNav();
      if (user.role === 'admin') location.href = '/admin/';
    } catch (err) {
      const errEl = document.getElementById('authError');
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });
}

function logout() {
  localStorage.removeItem('depotdemo_token');
  localStorage.removeItem('depotdemo_user');
  token = null;
  user = null;
  location.reload();
}

// ============ Products ============
async function loadProducts() {
  const list = document.getElementById('productList');
  if (!list) return;
  try {
    const res = await fetch('/api/products');
    const json = await res.json();
    products = json.products || [];
    if (products.length === 0) {
      list.innerHTML = '<p class="text-sm text-slate-500">Belum ada produk</p>';
      return;
    }
    list.innerHTML = products.map((p, i) => `
      <div class="flex items-center gap-3 border rounded-xl p-3 ${i === 0 ? 'bg-blue-50 border-blue-300' : ''}" data-pid="${p.id}">
        <div class="w-14 h-14 bg-gradient-to-br from-blue-400 to-cyan-500 rounded-xl flex items-center justify-center text-2xl">💧</div>
        <div class="flex-1">
          <div class="font-semibold text-sm">${p.nama}</div>
          <div class="text-blue-700 font-bold text-sm">Rp ${p.harga.toLocaleString('id-ID')}</div>
          <div class="text-xs text-slate-500">Stok: ${p.stok}</div>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="changeQty(${p.id}, -1)" class="w-8 h-8 bg-slate-100 rounded-lg font-bold">−</button>
          <span id="qty-${p.id}" class="w-8 text-center font-semibold">${i === 0 ? 1 : 0}</span>
          <button onclick="changeQty(${p.id}, 1)" class="w-8 h-8 bg-slate-100 rounded-lg font-bold">+</button>
        </div>
      </div>
    `).join('');
    if (products[0]) cart = { product_id: products[0].id, jumlah: 1 };
    updateTotal();
  } catch (e) {
    list.innerHTML = '<p class="text-red-600 text-sm">Gagal load produk</p>';
  }
}

function changeQty(pid, delta) {
  // Single product mode for now (cuma 1 produk)
  const newQty = Math.max(0, cart.jumlah + delta);
  if (cart.product_id !== pid) cart.product_id = pid;
  cart.jumlah = newQty;
  document.getElementById(`qty-${pid}`).textContent = newQty;
  updateTotal();
}

// ============ Map & Location ============
function initMap() {
  if (!document.getElementById('map')) return;
  map = L.map('map').setView([DEPOT.lat, DEPOT.lng], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap', maxZoom: 19
  }).addTo(map);

  // Depot marker (biru)
  depotMarker = L.marker([DEPOT.lat, DEPOT.lng], {
    icon: L.divIcon({
      html: '<div style="background:#0066CC;color:white;padding:4px 8px;border-radius:8px;font-size:10px;font-weight:bold;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.2)">🏪 Depot</div>',
      className: '', iconSize: [60, 24], iconAnchor: [30, 12]
    })
  }).addTo(map);

  // Lingkaran radius
  L.circle([DEPOT.lat, DEPOT.lng], {
    radius: RADIUS_KM * 1000,
    color: '#0066CC', fillColor: '#0066CC', fillOpacity: 0.05, weight: 1
  }).addTo(map);

  // Click handler
  map.on('click', (e) => setMarker(e.latlng.lat, e.latlng.lng));
}

function setMarker(lat, lng) {
  pickedLoc = { lat, lng };
  if (marker) map.removeLayer(marker);
  marker = L.marker([lat, lng], {
    draggable: true,
    icon: L.divIcon({
      html: '<div style="font-size:32px;line-height:1">📍</div>',
      className: '', iconSize: [32, 32], iconAnchor: [16, 32]
    })
  }).addTo(map);
  marker.on('dragend', (e) => {
    const ll = e.target.getLatLng();
    pickedLoc = { lat: ll.lat, lng: ll.lng };
    updateOngkir();
    reverseGeocode(ll.lat, ll.lng);
  });
  updateOngkir();
  reverseGeocode(lat, lng);
}

async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18`, {
      headers: { 'Accept-Language': 'id' }
    });
    const json = await res.json();
    if (json.display_name) {
      const al = document.getElementById('alamat');
      if (al && !al.value.trim()) al.value = json.display_name;
    }
  } catch (e) { /* skip */ }
}

function useGeoloc() {
  if (!navigator.geolocation) {
    alert('Browser tidak support geolocation');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      map.setView([pos.coords.latitude, pos.coords.longitude], 16);
      setMarker(pos.coords.latitude, pos.coords.longitude);
    },
    (err) => alert('Gagal ambil lokasi: ' + err.message),
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

async function searchAddr() {
  const q = prompt('Cari alamat (mis: Jl. Sudirman Jakarta):');
  if (!q) return;
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`);
    const arr = await res.json();
    if (arr.length === 0) return alert('Tidak ditemukan');
    const r = arr[0];
    map.setView([r.lat, r.lon], 16);
    setMarker(parseFloat(r.lat), parseFloat(r.lon));
    document.getElementById('alamat').value = r.display_name;
  } catch (e) { alert('Error cari alamat'); }
}

function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => d * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function updateOngkir() {
  if (!pickedLoc) {
    document.getElementById('ongkirInfo').classList.add('hidden');
    return;
  }
  const jarak = haversine(DEPOT.lat, DEPOT.lng, pickedLoc.lat, pickedLoc.lng);
  const ongkir = jarak <= FREE_KM ? 0 : ONGKIR_FLAT;
  const out = document.getElementById('ongkirInfo');
  out.classList.remove('hidden');
  document.getElementById('jarakTxt').textContent = jarak.toFixed(2) + ' km';
  document.getElementById('ongkirTxt').textContent = ongkir === 0
    ? 'GRATIS 🎉'
    : `Rp ${ongkir.toLocaleString('id-ID')}`;

  if (jarak > RADIUS_KM) {
    out.innerHTML += `<div class="text-red-600 text-xs mt-1 font-semibold">⚠ Di luar jangkauan (max ${RADIUS_KM} km)</div>`;
  }
  updateTotal();
}

function updateTotal() {
  const product = products.find(p => p.id === cart.product_id);
  const subtotal = product ? product.harga * cart.jumlah : 0;
  let ongkir = 0;
  if (pickedLoc) {
    const jarak = haversine(DEPOT.lat, DEPOT.lng, pickedLoc.lat, pickedLoc.lng);
    ongkir = jarak <= FREE_KM ? 0 : ONGKIR_FLAT;
  }
  document.getElementById('subtotalTxt').textContent = `Rp ${subtotal.toLocaleString('id-ID')}`;
  document.getElementById('ongkirSummary').textContent = `Rp ${ongkir.toLocaleString('id-ID')}`;
  document.getElementById('totalTxt').textContent = `Rp ${(subtotal + ongkir).toLocaleString('id-ID')}`;
}

function initOrderForm() {
  document.querySelectorAll('input[name="bayar"]').forEach(el => {
    el.addEventListener('change', () => {
      document.getElementById('qrisBox').classList.toggle('hidden', el.value !== 'qris' || !el.checked);
    });
  });
}

async function submitOrder() {
  if (!token) {
    showAuth('login');
    return;
  }
  if (!cart.product_id || cart.jumlah < 1) return alert('Pilih produk dulu');
  if (!pickedLoc) return alert('Pin lokasi di map');
  const jarak = haversine(DEPOT.lat, DEPOT.lng, pickedLoc.lat, pickedLoc.lng);
  if (jarak > RADIUS_KM) return alert(`Lokasi di luar jangkauan (${jarak.toFixed(1)} km)`);

  const alamat = document.getElementById('alamat').value.trim();
  if (!alamat) return alert('Tulis alamat lengkap');
  const tanggal = document.getElementById('tanggalAntar').value;
  const jam = document.getElementById('jamAntar').value;
  if (!tanggal) return alert('Pilih tanggal antar');
  const jadwal = `${tanggal} ${jam}`;
  const metode = document.querySelector('input[name="bayar"]:checked').value;
  const catatan = document.getElementById('catatan').value.trim();

  // QRIS: bukti dikirim via WA setelah submit (no upload to backend)
  let bukti_url = null;

  const btn = document.getElementById('submitBtn');
  btn.disabled = true;
  btn.textContent = 'Mengirim...';

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
      body: JSON.stringify({
        product_id: cart.product_id,
        jumlah: cart.jumlah,
        alamat,
        lat: pickedLoc.lat, lng: pickedLoc.lng,
        jadwal_antar: jadwal,
        metode_bayar: metode,
        bukti_bayar_url: bukti_url,
        catatan
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Gagal');

    if (metode === 'qris') {
      const waMsg = encodeURIComponent(
        `Halo Admin Depot Demo 👋\n\n` +
        `Saya baru saja pesan via web:\n` +
        `Order ID: ${json.order_id.slice(0, 8)}\n` +
        `Total: Rp ${json.total.toLocaleString('id-ID')}\n\n` +
        `Mohon kirim QRIS DANA-nya, lalu saya kirim bukti transfer di sini. Terima kasih 🙏`
      );
      const ok = confirm(`✅ Pesanan berhasil!\n\nID: ${json.order_id.slice(0,8)}\nTotal: Rp ${json.total.toLocaleString('id-ID')}\n\nLanjut ke WhatsApp untuk minta QRIS DANA admin?`);
      if (ok) window.open(`https://wa.me/6281234567890?text=${waMsg}`, '_blank');
    } else {
      alert(`✅ Pesanan berhasil!\n\nID: ${json.order_id.slice(0,8)}\nTotal: Rp ${json.total.toLocaleString('id-ID')}\n\nAdmin akan hubungi via WhatsApp untuk konfirmasi.`);
    }
    location.href = '/orders.html';
  } catch (e) {
    alert('Error: ' + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Pesan Sekarang';
  }
}
