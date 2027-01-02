
'use strict';

const AppState = {
  currentPage: null,
  sessionToken: null,
  userName: 'Admin',
  adminUsername: 'admin',
  dashboardData: null,
  currentFilters: { periodId: 'ALL', branch: '', ac: '', am: '', status: '', search: '', metric: 'pct_ontime' },
  selectedFile: null,
  selectedFileBase64: null,
  previewData: null,
  editorType: null,
  editorModal: null,
  dashboardSearchTimer: null,
  dataSearchTimer: null,
  pendingImageExport: null,
  imageExportBusy:false,
  loadedDashboardRequestId:0,
  tableData: {},
  tablePages: {},
  tableTotals: {},
  lastExportImage: null,
  pendingDataFilters: null,
  dataRequestId: 0,
  dashboardRequestId: 0
};

const PAGE_TITLES = {
  dashboard: 'Dashboard Monitoring IKTS',
  data: 'Data Toko',
  ranking: 'Ranking Toko',
  upload: 'Upload Excel',
  masters: 'Master Data',
  settings: 'Pengaturan'
};

const SOURCE_LABELS = {
  kode_toko: 'Kode Toko', nama_toko: 'Nama Toko', nama_cabang: 'Cabang',
  ac: 'AC', am: 'AM', ikts: 'IKTS', spd: 'SPD', std: 'STD',
  total_order: 'Total Order', on_time: 'On Time', late: 'Late',
  pct_ontime: '%Ontime', pct_late: '%late', komplain: 'Komplain', fulfillment: 'Fulfillment'
};

document.addEventListener('DOMContentLoaded', function () {
  let savedTheme = 'light';
  try { savedTheme = localStorage.getItem('ikts-theme') || 'light'; } catch (_) {}
  document.documentElement.setAttribute('data-theme', savedTheme);
  if (typeof bootstrap !== 'undefined') {
    const modalEl = document.getElementById('editorModal');
    if (modalEl) AppState.editorModal = new bootstrap.Modal(modalEl);
  }
  navigateTo('login', { noHistory: true });

});

function navigateTo(pageName, options) {
  options = options || {};
  if (pageName !== 'login' && !AppState.sessionToken) {
    pageName = 'login';
  }
  setLoading(true);
  google.script.run
    .withSuccessHandler(function (res) {
      setLoading(false);
      if (!res || !res.success) {
        if (pageName !== 'login') {
          AppState.sessionToken = null;
          renderNavigation(false);
          navigateTo('login', { noHistory: true });
          showToast('Sesi berakhir', (res && res.message) || 'Silakan login kembali.', 'warning');
          return;
        }
        showToast('Gagal memuat halaman', (res && res.message) || 'Periksa koneksi aplikasi.', 'error');
        return;
      }
      injectPage(pageName, res.html);
    })
    .withFailureHandler(function (err) {
      setLoading(false);
      showToast('Koneksi gagal', err && err.message ? err.message : 'Tidak dapat menghubungi server.', 'error');
    })
    .getPageContent(pageName, { sessionToken: AppState.sessionToken });
}

function injectPage(pageName, html) {
  window.clearTimeout(AppState.dataSearchTimer);
  window.clearTimeout(AppState.dashboardSearchTimer);
  const container = document.getElementById('app-container');
  container.innerHTML = html;
  AppState.currentPage = pageName;

  const root = document.getElementById('appRoot');
  root.classList.toggle('auth-mode', pageName === 'login');
  root.classList.toggle('ikts-dashboard-mode', pageName === 'dashboard');
  document.getElementById('topbar').classList.toggle('hidden', pageName === 'login');
  document.getElementById('sidebar').classList.toggle('hidden', pageName === 'login' || !AppState.sessionToken);
  document.getElementById('topbarPageTitle').textContent = PAGE_TITLES[pageName] || 'DASHBOARD IKTS';
  const bottomNav = document.getElementById('bottomNav');
  if (bottomNav) bottomNav.classList.toggle('hidden', pageName === 'login' || !AppState.sessionToken);
  const welcomeName = document.getElementById('dashboardUserName');
  if (welcomeName) welcomeName.textContent = AppState.userName || 'Admin';
  const topName = document.querySelector('.admin-label b');
  if (topName) topName.textContent = AppState.userName || 'Admin';
  const avatar = document.querySelector('.admin-avatar');
  if (avatar) avatar.textContent = (AppState.userName || 'A').trim().charAt(0).toUpperCase() || 'A';
  if (pageName === 'login') IKTSConnection.updateLogin();
  updateActiveNav(pageName);
  closeMobileMenu();

  if (pageName === 'dashboard') {
    AppState.tablePages.dashboardStoreRows = 1;
    loadDashboardData(AppState.currentFilters);
  }
  if (pageName === 'data') loadDataPage();
  if (pageName === 'ranking') loadRankingPage();
  if (pageName === 'masters') loadMasterPage();
  if (pageName === 'settings') {
    const usernameField = document.getElementById('adminUsername');
    if (usernameField) usernameField.value = AppState.adminUsername || 'admin';
    loadSettingsPage();
  }
  if (pageName === 'upload') initUploadPage();
}

function renderNavigation(show) {
  const sidebar = document.getElementById('sidebar');
  const topbar = document.getElementById('topbar');
  sidebar.classList.toggle('hidden', !show);
  topbar.classList.toggle('hidden', !show);
  const bottomNav = document.getElementById('bottomNav');
  if (bottomNav) bottomNav.classList.toggle('hidden', !show);
  if (!show) closeMobileMenu();
}

function updateActiveNav(pageName) {
  document.querySelectorAll('.nav-item').forEach(function (item) {
    const active = item.dataset.page === pageName || (item.classList.contains('more-tab') && ['masters','settings'].includes(pageName));
    item.classList.toggle('active', active);
    if (active) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
  });
}

function handleLogin(event) {
  event.preventDefault();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  const button = event.target.querySelector('button[type="submit"]');
  const errorBox = document.getElementById('loginError');
  errorBox.classList.remove('show');
  if (!username || !password) {
    errorBox.textContent = 'Username dan password wajib diisi.';
    errorBox.classList.add('show');
    return;
  }
  button.disabled = true;
  setLoading(true);
  button.innerHTML = '<span class="loader-inline"></span> Memeriksa...';
  google.script.run
    .withSuccessHandler(function (res) {
      setLoading(false);
      button.disabled = false;
      button.innerHTML = '<span>Masuk ke Dashboard</span><i class="bi bi-arrow-up-right"></i>';
      if (!res || !res.success) {
        errorBox.textContent = (res && res.message) || 'Username atau password tidak sesuai.';
        errorBox.classList.add('show');
        return;
      }
      AppState.sessionToken = res.data.token;
      AppState.userName = res.data.nama || 'Admin';
      AppState.adminUsername = res.data.username || username;
      renderNavigation(true);
      showToast('Login berhasil', 'Selamat datang kembali, Admin.', 'success');
      if (res.data.mustChangePassword) {
        navigateTo('settings', { noHistory: true });
        showToast('Keamanan akun', 'Ganti password sementara melalui menu Pengaturan.', 'warning');
      } else {
        navigateTo('dashboard', { noHistory: true });
      }
    })
    .withFailureHandler(function (err) {
      setLoading(false);
      button.disabled = false;
      button.innerHTML = '<span>Masuk ke Dashboard</span><i class="bi bi-arrow-up-right"></i>';
      errorBox.textContent = err && err.message ? err.message : 'Terjadi gangguan koneksi.';
      errorBox.classList.add('show');
    })
    .doLogin(username, password);
}

function handleLogout() {
  const token = AppState.sessionToken;
  setLoading(true);
  google.script.run
    .withSuccessHandler(function () {
      setLoading(false);
      AppState.sessionToken = null;
      AppState.dashboardData = null;
      AppState.currentFilters = { periodId: 'ALL', branch: '', ac: '', am: '', status: '', search: '', metric: 'pct_ontime' };
      renderNavigation(false);
      navigateTo('login', { noHistory: true });
      showToast('Anda telah keluar', 'Sesi Admin ditutup.', 'success');
    })
    .withFailureHandler(function () {
      setLoading(false);
      AppState.sessionToken = null;
      renderNavigation(false);
      navigateTo('login', { noHistory: true });
    })
    .doLogout(token);
}

function togglePassword(id, button) {
  const input = document.getElementById(id);
  if (!input) return;
  input.type = input.type === 'password' ? 'text' : 'password';
  button.innerHTML = input.type === 'password' ? '<i class="bi bi-eye"></i>' : '<i class="bi bi-eye-slash"></i>';
}

function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('ikts-theme', next); } catch (_) {}
  if (AppState.dashboardData && AppState.currentPage === 'dashboard') renderDashboard(AppState.dashboardData);
  showToast('Tema diperbarui', next === 'dark' ? 'Graphite Dark aktif.' : 'Warm Light aktif.', 'success');
}

function toggleMobileMenu() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const button = document.getElementById('menuToggle');
  sidebar.classList.toggle('sidebar-open');
  backdrop.classList.toggle('show');
  button.setAttribute('aria-expanded', sidebar.classList.contains('sidebar-open') ? 'true' : 'false');
}
function closeMobileMenu() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const button = document.getElementById('menuToggle');
  if (sidebar) sidebar.classList.remove('sidebar-open');
  if (backdrop) backdrop.classList.remove('show');
  if (button) button.setAttribute('aria-expanded', 'false');
}

let loadingDelayTimer = null;
function setLoading(show, message) {
  const el = document.getElementById('globalLoading');
  if (!el) return;
  window.clearTimeout(loadingDelayTimer);
  if (show) {
    const label = el.querySelector('[data-loading-label]');
    if (label && message) label.textContent = message;
    el.classList.remove('hidden');
    el.setAttribute('aria-busy', 'true');
  } else {
    el.classList.add('hidden');
    el.setAttribute('aria-busy', 'false');
    const label = el.querySelector('[data-loading-label]');
    if (label) label.textContent = 'Memproses data...';
  }
}
function showToast(title, message, type) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'toast-custom ' + (type || 'info');
  const icon = type === 'success' ? 'bi-check-circle' : type === 'error' ? 'bi-exclamation-circle' : type === 'warning' ? 'bi-exclamation-triangle' : 'bi-info-circle';
  toast.innerHTML = '<i class="bi ' + icon + '"></i><span><b>' + escapeHtml(title) + '</b><br>' + escapeHtml(message || '') + '</span>';
  container.appendChild(toast);
  window.setTimeout(function () { toast.remove(); }, 4300);
}
function escapeHtml(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function numberFormat(value, digits) {
  if (value === null || value === undefined || value === '') return '–';
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return n.toLocaleString('id-ID', { maximumFractionDigits: digits === undefined ? 0 : digits, minimumFractionDigits: 0 });
}
function percentFormat(value) {
  if (value === null || value === undefined || value === '') return '–';
  let n = Number(value);
  if (!Number.isFinite(n)) return '–';
  if (Math.abs(n) <= 1) n *= 100;
  return n.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + '%';
}
function rawPercentFormat(value) {
  if (value === null || value === undefined || value === '') return '–';
  if (typeof value === 'string' && value.indexOf('%') >= 0) return value;
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return (Math.abs(n) <= 1 ? n * 100 : n).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '%';
}
function dateLabel(value) {
  if (!value) return '–';
  const s = String(value);
  const parts = s.slice(0, 10).split('-');
  if (parts.length === 3) return parts[2] + '/' + parts[1] + '/' + parts[0];
  return s;
}
function displayMetric(row, key) {
  if (key === 'pct_ontime' || key === 'pct_late') return rawPercentFormat(row[key]);
  if (key === 'total_order' || key === 'on_time' || key === 'late' || key === 'komplain') return numberFormat(row[key]);
  if (key === 'spd' || key === 'std' || key === 'fulfillment') return typeof row[key] === 'number' ? numberFormat(row[key], 2) : (row[key] || '–');
  return row[key] === null || row[key] === undefined || row[key] === '' ? '–' : String(row[key]);
}

function getDashboardFilters() {
  return {
    periodId: (document.getElementById('periodSelect') && document.getElementById('periodSelect').value) || AppState.currentFilters.periodId || 'ALL',
    branch: (document.getElementById('branchFilter') && document.getElementById('branchFilter').value) || '',
    ac: (document.getElementById('acFilter') && document.getElementById('acFilter').value) || '',
    am: (document.getElementById('amFilter') && document.getElementById('amFilter').value) || '',
    status: (document.getElementById('statusFilter') && document.getElementById('statusFilter').value) || '',
    search: (document.getElementById('globalSearch') && document.getElementById('globalSearch').value) || '',
    metric: AppState.currentFilters.metric || 'pct_ontime'
  };
}
function applyDashboardFilters() {
  AppState.currentFilters = getDashboardFilters();
  loadDashboardData();
}
function resetDashboardFilters() {
  AppState.currentFilters = { periodId: 'ALL', branch: '', ac: '', am: '', status: '', search: '', metric: 'pct_ontime' };
  loadDashboardData(AppState.currentFilters);
}
function debouncedDashboardSearch() {
  window.clearTimeout(AppState.dashboardSearchTimer);
  AppState.dashboardSearchTimer = window.setTimeout(applyDashboardFilters, 280);
}

function loadDashboardData(override) {
  if (!AppState.sessionToken) return;
  const requestId = ++AppState.dashboardRequestId;
  const filters = override || getDashboardFilters();
  AppState.currentFilters = filters;
  setLoading(true);
  google.script.run
    .withSuccessHandler(function (res) {
      if (requestId !== AppState.dashboardRequestId || AppState.currentPage !== 'dashboard') return;
      setLoading(false);
      if (!res || !res.success) { showToast('Gagal memuat dashboard', (res && res.message) || 'Periksa koneksi.', 'error'); return; }
      AppState.dashboardData = res.data;
      AppState.loadedDashboardRequestId=requestId;
      renderDashboard(res.data);
      if (AppState.pendingImageExport) {
        const format = AppState.pendingImageExport;
        AppState.pendingImageExport = null;
        window.setTimeout(function () { captureDashboardImage(format); }, 650);
      }
    })
    .withFailureHandler(function (err) { if (requestId !== AppState.dashboardRequestId || AppState.currentPage !== 'dashboard') return; setLoading(false); showToast('Gagal memuat dashboard', err.message || 'Kesalahan server.', 'error'); })
    .getDashboardData(AppState.sessionToken, filters);
}

function setOptions(selectId, values, selected, firstLabel) {
  const select = document.getElementById(selectId);
  if (!select) return;
  const current = selected !== undefined ? selected : select.value;
  const options = ['<option value="">' + escapeHtml(firstLabel || 'Semua') + '</option>'];
  (values || []).forEach(function (value) {
    options.push('<option value="' + escapeHtml(value) + '">' + escapeHtml(value) + '</option>');
  });
  select.innerHTML = options.join('');
  if ((values || []).indexOf(current) >= 0) select.value = current;
}
function populateDashboardControls(data) {
  const periodSelect = document.getElementById('periodSelect');
  if (periodSelect) {
    const current = AppState.currentFilters.periodId || 'ALL';
    const availablePeriods = data.periods || [];
    const latestPeriod = availablePeriods.length ? availablePeriods[availablePeriods.length - 1] : null;
    const latestDateLabel = latestPeriod ? dateLabel(latestPeriod.tanggal_laporan) : 'belum tersedia';
    periodSelect.innerHTML = '<option value="ALL">Seluruh Periode · tanggal data terbaru · ' + escapeHtml(latestDateLabel) + '</option>' +
      availablePeriods.map(function (p) {
        return '<option value="' + escapeHtml(p.periode_id) + '">' + escapeHtml(dateLabel(p.tanggal_laporan)) + ' · ' + numberFormat(p.jumlah_toko) + ' toko</option>';
      }).join('');
    periodSelect.value = current === 'ALL' || (data.periods || []).some(p => p.periode_id === current) ? current : 'ALL';
  }
  const options = data.filterOptions || {};
  if (periodSelect) AppState.currentFilters.periodId = periodSelect.value;
  setOptions('branchFilter', options.branches, AppState.currentFilters.branch, 'Semua Cabang');
  setOptions('acFilter', options.acs, AppState.currentFilters.ac, 'Semua AC');
  setOptions('amFilter', options.ams, AppState.currentFilters.am, 'Semua AM');
  const status = document.getElementById('statusFilter');
  if (status) status.value = AppState.currentFilters.status || '';
  const search = document.getElementById('globalSearch');
  if (search) search.value = AppState.currentFilters.search || '';
}

function renderDashboard(data) {
  populateDashboardControls(data);
  const filterContext = document.getElementById('filterContext');
  if (filterContext) {
    const f = AppState.currentFilters;
    const other = [f.ac, f.am, f.status, f.search, f.periodId !== 'ALL' && f.periodId].filter(Boolean).length;
    filterContext.textContent = (f.branch || 'Semua cabang') + (other ? ' · ' + other + ' filter' : '');
  }
  if (data.empty) {
    document.getElementById('periodLabel').textContent = 'Belum ada periode data';
    document.getElementById('winnerCount').textContent = '0';
    document.getElementById('loserCount').textContent = '0';
    document.getElementById('complaintCount').textContent = '0';
    document.getElementById('totalOrderValue').textContent = '0';
    document.getElementById('onTimeValue').textContent = '0';
    document.getElementById('lateValue').textContent = '0';
    document.getElementById('spdValue').textContent = '–';
    document.getElementById('ontimeRateValue').textContent = '–';
    document.getElementById('winnerShare').textContent = 'Belum ada data';
    document.getElementById('loserShare').textContent = 'Belum ada data';
    document.getElementById('winnerPeriod').textContent = 'Belum tersedia';
    document.getElementById('orderSubtext').textContent = 'Belum ada data toko';
    document.getElementById('complaintNote').textContent = 'Total komplain';
    document.getElementById('dashboardTablePeriodLabel').textContent = 'Belum ada periode data';
    renderDashboardStores(data);
    return;
  }

  const s = data.summary || {};
  const p = data.selectedPeriod || {};
  document.getElementById('periodLabel').textContent = 'Periode data: ' + dateLabel(p.tanggal_laporan) + ' · ' + numberFormat(s.totalStores) + ' toko';
  const tablePeriodLabel = document.getElementById('dashboardTablePeriodLabel');
  if (tablePeriodLabel) tablePeriodLabel.textContent = 'Periode ' + dateLabel(p.tanggal_laporan) + ' · ' + numberFormat(s.totalStores) + ' toko';
  document.getElementById('winnerCount').textContent = numberFormat(s.winnerCount);
  document.getElementById('loserCount').textContent = numberFormat(s.loserCount);
  document.getElementById('winnerShare').textContent = s.winnerShare === null ? '–' : percentFormat(s.winnerShare) + ' dari toko terfilter';
  document.getElementById('loserShare').textContent = s.loserShare === null ? '–' : percentFormat(s.loserShare) + ' dari toko terfilter';
  document.getElementById('winnerPeriod').textContent = dateLabel(p.tanggal_laporan);
  document.getElementById('complaintCount').textContent = numberFormat(s.complaints);
  document.getElementById('complaintNote').textContent = 'Dari ' + numberFormat(s.totalStores) + ' toko terpilih';
  document.getElementById('spdValue').textContent = numberFormat(s.spdAverage, 2);
  // Rasio total On Time terhadap total order pada pilihan filter aktif.
  const orderTotal = Number(s.totalOrder);
  const orderOnTime = Number(s.onTime);
  document.getElementById('ontimeRateValue').textContent =
    Number.isFinite(orderTotal) && orderTotal > 0 && s.onTime != null && Number.isFinite(orderOnTime)
      ? (orderOnTime / orderTotal * 100).toLocaleString('id-ID', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + '%'
      : '–';
  document.getElementById('totalOrderValue').textContent = numberFormat(s.totalOrder);
  document.getElementById('onTimeValue').textContent = numberFormat(s.onTime);
  document.getElementById('lateValue').textContent = numberFormat(s.late);
  document.getElementById('orderSubtext').textContent = numberFormat(s.totalStores) + ' toko pada tanggal data';
  AppState.tablePages.dashboardStoreRows = 1;
  renderDashboardStores(data);
}

function sourcePercent(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const raw = String(value).trim();
  const n = Number(raw.replace('%', '').replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  return raw.indexOf('%') >= 0 ? n : Math.abs(n) <= 1 ? n * 100 : n;
}
function sourcePercentLabel(value) {
  const n = sourcePercent(value);
  return n === null ? '–' : numberFormat(n, 2) + '%';
}
function storeMetricCell(label, value, css) {
  return '<div class="store-metric ' + (css || '') + '"><span>' + escapeHtml(label) + '</span><strong>' + escapeHtml(value) + '</strong></div>';
}
function renderStoreRow(r) {
  const percent = sourcePercent(r.pct_ontime);
  const barWidth = percent === null ? 0 : Math.min(100, Math.max(0, percent));
  const status = String(r.ikts || '').toUpperCase();
  const tone = status === 'WINNER' ? 'winner-tone' : status === 'LOSER' ? 'loser-tone' : 'neutral-tone';
  const metric = key => key === 'pct_ontime' || key === 'pct_late' ? sourcePercentLabel(r[key]) : displayMetric(r, key);
  return '<details class="store-list-item ' + tone + '">' +
    '<summary class="store-list-summary">' +
      '<div class="store-identity"><strong>' + escapeHtml(r.nama_toko || r.kode_toko || '–') + '</strong><small>' + escapeHtml(r.kode_toko || '–') + ' · ' + escapeHtml(r.nama_cabang || '–') + '</small></div>' +
      '<div class="store-status">' + statusBadge(r.ikts) + '</div>' +
      '<div class="store-ontime"><span>On Time</span><strong>' + escapeHtml(sourcePercentLabel(r.pct_ontime)) + '</strong><div class="store-progress" aria-hidden="true"><span style="width:' + barWidth + '%"></span></div></div>' +
      storeMetricCell('Order', numberFormat(r.total_order), 'store-order') +
      storeMetricCell('Late', numberFormat(r.late), 'store-late' + (Number(r.late) > 0 ? ' alert-metric' : '')) +
      storeMetricCell('Komplain', numberFormat(r.komplain), 'store-complaints' + (Number(r.komplain) > 0 ? ' alert-metric' : '')) +
      '<span class="store-expand" aria-hidden="true"><i class="bi bi-chevron-down"></i></span>' +
    '</summary>' +
    '<div class="store-detail-panel">' +
      '<div class="store-detail-team">' + storeMetricCell('AC', r.ac || '–') + storeMetricCell('AM', r.am || '–') + '</div>' +
      '<div class="store-detail-grid">' + [
        ['Total Order','total_order'], ['On Time (order)','on_time'], ['Late (order)','late'],
        ['%Ontime','pct_ontime'], ['%Late','pct_late'], ['Komplain','komplain'],
        ['SPD','spd'], ['STD','std'], ['Fulfillment','fulfillment']
      ].map(x => storeMetricCell(x[0], metric(x[1]))).join('') + '</div>' +
      '<small class="store-detail-note">Nilai sesuai sumber Excel.</small>' +
    '</div></details>';
}
function renderDashboardStores(data) {
  const target = document.getElementById('dashboardStoreRows');
  if (!target || !data) return;
  if (data.empty) {
    AppState.tableData.dashboardStoreRows = [];
    AppState.tableTotals.dashboardStoreRows = 0;
    target.innerHTML = '<div class="table-empty">Belum ada data toko. <button class="btn-text" onclick="navigateTo(&quot;upload&quot;)">Upload Excel pertama</button></div>';
    return;
  }
  // Tabel mengikuti filter aktif dan urutan %Ontime tertinggi seperti Data Toko.
  const rows = (data.rows || []).slice().sort((a,b) => {
    const av = sourcePercent(a.pct_ontime), bv = sourcePercent(b.pct_ontime);
    if (av === null && bv !== null) return 1;
    if (bv === null && av !== null) return -1;
    return (bv ?? 0) - (av ?? 0) || String(a.nama_toko || a.kode_toko || '').localeCompare(String(b.nama_toko || b.kode_toko || ''), 'id');
  });
  renderStoreTable('dashboardStoreRows', rows, data.totalRows ?? rows.length);
}
function openDashboardStores(mode) {
  const f = {...AppState.currentFilters};
  if (mode === 'priority') { f.status = 'LOSER'; f.sort = 'ontime_asc'; }
  else if (mode === 'top') { f.status = 'WINNER'; f.sort = 'ontime_desc'; }
  else { f.sort = 'ontime_desc'; }
  AppState.pendingDataFilters = f;
  navigateTo('data');
}
function storePageSize(targetId) { return targetId === 'dashboardStoreRows' ? 20 : 15; }
function renderStoreTable(targetId, rows, totalCount) {
  AppState.tableData[targetId] = rows || [];
  AppState.tableTotals[targetId] = totalCount === undefined ? (rows || []).length : Number(totalCount) || 0;
  renderStoreTablePage(targetId);
}
function changeTablePage(targetId, nextPage) {
  const rows = AppState.tableData[targetId] || [];
  const maxPage = Math.max(1, Math.ceil(rows.length / storePageSize(targetId)));
  AppState.tablePages[targetId] = Math.min(Math.max(1, Number(nextPage || 1)), maxPage);
  renderStoreTablePage(targetId);
  const target = document.getElementById(targetId);
  if (target) target.scrollIntoView({block:'start', behavior: 'auto'});
}
function renderStoreTablePage(targetId) {
  const target = document.getElementById(targetId);
  if (!target) return;
  const rows = AppState.tableData[targetId] || [];
  if (!rows.length) {
    target.innerHTML = '<div class="table-empty">Tidak ada toko untuk filter ini.</div>';
    return;
  }
  const pageSize = storePageSize(targetId);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(Math.max(1, Number(AppState.tablePages[targetId] || 1)), totalPages);
  AppState.tablePages[targetId] = page;
  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);
  const startNumber = (page - 1) * pageSize + 1;
  const totalCount = Number(AppState.tableTotals[targetId] || rows.length);
  const note = totalCount > rows.length ? ' · ' + numberFormat(totalCount) + ' hasil, gunakan filter untuk mempersempit' : '';
  const pagination = '<div class="table-pagination store-list-pagination"><span>' + numberFormat(startNumber) + '–' + numberFormat(Math.min(page * pageSize, rows.length)) + ' dari ' + numberFormat(rows.length) + ' toko' + note + '</span><div class="pagination-actions" data-html2canvas-ignore="true"><button class="page-control" data-target="' + targetId + '" data-next="' + (page - 1) + '" onclick="changeTablePage(this.dataset.target,this.dataset.next)" ' + (page <= 1 ? 'disabled' : '') + ' aria-label="Halaman sebelumnya"><i class="bi bi-chevron-left"></i></button><span>Halaman ' + page + ' / ' + totalPages + '</span><button class="page-control" data-target="' + targetId + '" data-next="' + (page + 1) + '" onclick="changeTablePage(this.dataset.target,this.dataset.next)" ' + (page >= totalPages ? 'disabled' : '') + ' aria-label="Halaman berikutnya"><i class="bi bi-chevron-right"></i></button></div></div>';
  if (targetId === 'dataTableContainer' || targetId === 'dashboardStoreRows') {
    const cols = [
      ['Kode Toko', r => r.kode_toko], ['Nama Toko', r => r.nama_toko], ['Cabang', r => r.nama_cabang],
      ['AC', r => r.ac], ['AM', r => r.am], ['IKTS', r => statusBadge(r.ikts)],
      ['SPD', r => displayMetric(r,'spd')], ['STD', r => displayMetric(r,'std')],
      ['Total Order', r => numberFormat(r.total_order)], ['On Time', r => numberFormat(r.on_time)],
      ['Late', r => numberFormat(r.late)], ['%Ontime', r => sourcePercentLabel(r.pct_ontime)],
      ['%Late', r => sourcePercentLabel(r.pct_late)], ['Komplain', r => numberFormat(r.komplain)],
      ['Fulfillment', r => displayMetric(r,'fulfillment')]
    ];
    target.innerHTML = '<div class="excel-table-wrap" tabindex="0" role="region" aria-label="Tabel data toko, geser untuk kolom lainnya"><table class="excel-store-table"><thead><tr><th>No.</th>' + cols.map(c => '<th>'+c[0]+'</th>').join('') + '</tr></thead><tbody>' +
      pageRows.map((r,i) => '<tr><td class="excel-rownum">'+(startNumber+i)+'</td>' + cols.map(c => '<td>'+ (c[0] === 'IKTS' ? c[1](r) : escapeHtml(String(c[1](r) ?? '–'))) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div>' + (targetId === 'dashboardStoreRows' && totalPages === 1 && !note ? '' : pagination);
  } else {
    target.innerHTML = '<div class="store-list">' + pageRows.map(renderStoreRow).join('') + '</div>' + pagination;
  }
}
function statusBadge(status) {
  const s = String(status || '').toUpperCase();
  const cls = s === 'WINNER' ? 'status-winner' : s === 'LOSER' ? 'status-loser' : '';
  return '<span class="status-pill ' + cls + '">' + escapeHtml(s || '–') + '</span>';
}

function syncDataStatus(status) {
  const input = document.getElementById('dataStatus');
  if (input) input.value = status || '';
  document.querySelectorAll('[data-data-status]').forEach(b => {
    const active = b.dataset.dataStatus === (status || '');
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
}
function setDataStatus(status) {
  syncDataStatus(status);
  loadDataPage();
}
function resetDataFilters() {
  ['dataBranch','dataAC','dataAM','dataSearch'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('dataPeriod').value = 'ALL';
  document.getElementById('dataSort').value = 'ontime_desc';
  syncDataStatus('');
  loadDataPage();
}
function loadDataPage() {
  if (!AppState.sessionToken || AppState.currentPage !== 'data') return;
  const requestId = ++AppState.dataRequestId;
  let filters = {
    periodId: document.getElementById('dataPeriod').value || 'ALL',
    status: document.getElementById('dataStatus').value || '',
    branch: document.getElementById('dataBranch').value || '',
    ac: document.getElementById('dataAC').value || '',
    am: document.getElementById('dataAM').value || '',
    sort: document.getElementById('dataSort').value || 'ontime_desc',
    search: document.getElementById('dataSearch').value || ''
  };
  if (AppState.pendingDataFilters) {
    filters = {...filters, ...AppState.pendingDataFilters};
    AppState.pendingDataFilters = null;
    document.getElementById('dataSearch').value = filters.search || '';
    document.getElementById('dataSort').value = filters.sort || 'ontime_desc';
  }
  syncDataStatus(filters.status);
  setLoading(true);
  google.script.run.withSuccessHandler(function (res) {
    if (requestId !== AppState.dataRequestId || AppState.currentPage !== 'data') return;
    setLoading(false);
    if (!res || !res.success) { showToast('Gagal memuat data', res && res.message, 'error'); return; }
    const d = res.data;
    const period = document.getElementById('dataPeriod');
    if (period && d.periods) {
      const current = filters.periodId;
      period.innerHTML = '<option value="ALL">Tanggal terbaru</option>' + d.periods.map(p => '<option value="' + escapeHtml(p.periode_id) + '">' + escapeHtml(dateLabel(p.tanggal_laporan)) + '</option>').join('');
      period.value = current === 'ALL' || d.periods.some(p => p.periode_id === current) ? current : 'ALL';
    }
    setOptions('dataBranch', (d.filterOptions && d.filterOptions.branches) || [], filters.branch, 'Semua Cabang');
    setOptions('dataAC', (d.filterOptions && d.filterOptions.acs) || [], filters.ac, 'Semua AC');
    setOptions('dataAM', (d.filterOptions && d.filterOptions.ams) || [], filters.am, 'Semua AM');
    const applied = [];
    if (period.value !== 'ALL' && d.period) applied.push(dateLabel(d.period.tanggal_laporan));
    if (filters.branch) applied.push(filters.branch);
    if (filters.ac) applied.push('AC: ' + filters.ac);
    if (filters.am) applied.push('AM: ' + filters.am);
    document.getElementById('dataActiveFilters').innerHTML = applied.map(x => '<span>' + escapeHtml(x) + '</span>').join('');
    const loadedCount = (d.rows || []).length;
    const totalCount = Number(d.total || 0);
    document.getElementById('dataCount').textContent = (totalCount > loadedCount ? numberFormat(loadedCount) + ' dari ' + numberFormat(totalCount) + ' toko' : numberFormat(totalCount) + ' toko') + ' · ' + (d.period ? dateLabel(d.period.tanggal_laporan) : 'Belum ada periode');
    AppState.tablePages.dataTableContainer = 1;
    renderStoreTable('dataTableContainer', d.rows || [], d.total || 0);
  }).withFailureHandler(function (err) {
    if (requestId !== AppState.dataRequestId || AppState.currentPage !== 'data') return;
    setLoading(false); showToast('Kesalahan server', err.message, 'error');
  }).getDataRows(AppState.sessionToken, filters);
}
function debouncedDataSearch() {
  window.clearTimeout(AppState.dataSearchTimer);
  AppState.dataSearchTimer = window.setTimeout(loadDataPage, 280);
}

function loadRankingPage() {
  if (!AppState.sessionToken) return;
  const filters = {
    periodId: (document.getElementById('rankingPeriod') && document.getElementById('rankingPeriod').value) || 'ALL',
    metric: (document.getElementById('rankingMetric') && document.getElementById('rankingMetric').value) || 'pct_ontime'
  };
  setLoading(true);
  google.script.run.withSuccessHandler(function (res) {
    setLoading(false);
    if (!res || !res.success) { showToast('Gagal memuat ranking', res && res.message, 'error'); return; }
    const d = res.data;
    const period = document.getElementById('rankingPeriod');
    if (period && d.periods) {
      const current = filters.periodId;
      period.innerHTML = '<option value="ALL">Tanggal terbaru</option>' + d.periods.map(p => '<option value="' + escapeHtml(p.periode_id) + '">' + escapeHtml(dateLabel(p.tanggal_laporan)) + '</option>').join('');
      period.value = current === 'ALL' || d.periods.some(p => p.periode_id === current) ? current : 'ALL';
    }
    renderRankingList('topRanking', d.ranking ? d.ranking.top : [], filters.metric, 1);
    renderRankingList('bottomRanking', d.ranking ? d.ranking.bottom : [], filters.metric, 1);
  }).withFailureHandler(function (err) { setLoading(false); showToast('Kesalahan server', err.message, 'error'); })
    .getDashboardData(AppState.sessionToken, filters);
}
function renderRankingList(targetId, rows, metric, start) {
  const el = document.getElementById(targetId);
  if (!el) return;
  if (!rows || !rows.length) { el.innerHTML = '<div class="empty-inline">Belum ada data ranking.</div>'; return; }
  el.innerHTML = rows.map(function (r, i) {
    const value = metric === 'pct_ontime' ? rawPercentFormat(r.pct_ontime) : displayMetric(r, metric);
    return '<div class="ranking-row"><span class="ranking-number">' + (i + start) + '</span><div class="ranking-name"><b>' + escapeHtml(r.nama_toko || r.kode_toko) + '</b><small>' + escapeHtml(r.kode_toko) + ' · ' + escapeHtml(r.ikts || '–') + '</small></div><strong class="ranking-value">' + escapeHtml(value) + '</strong></div>';
  }).join('');
}

let selectedExcelFile = null;
function initUploadPage() {
  selectedExcelFile = null;
  AppState.selectedFileBase64 = null;
  AppState.previewData = null;
  const dateInput = document.getElementById('reportDate');
  if (dateInput) {
    const now = new Date();
    dateInput.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    dateInput.addEventListener('change', resetUploadPreview);
  }
}
function onExcelSelected(event) {
  const file = event.target.files && event.target.files[0];
  selectedExcelFile = file || null;
  resetUploadPreview();
  const label = document.getElementById('fileNameLabel');
  const meta = document.getElementById('uploadFileMeta');
  const button = document.getElementById('previewUploadBtn');
  if (!file) { label.textContent = 'Pilih atau jatuhkan file Excel di sini'; button.disabled = true; return; }
  label.textContent = file.name;
  meta.textContent = numberFormat(file.size / 1024, 1) + ' KB';
  if (!/\.xlsx$/i.test(file.name)) {
    showToast('Format tidak sesuai', 'Gunakan file .xlsx.', 'warning'); button.disabled = true; return;
  }
  if (file.size > 8 * 1024 * 1024) {
    showToast('File terlalu besar', 'Ukuran maksimal file adalah 8 MB.', 'warning'); button.disabled = true; return;
  }
  button.disabled = false;
}
function readFileAsBase64(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = function () { resolve(String(reader.result).split(',')[1]); };
    reader.onerror = function () { reject(new Error('File tidak dapat dibaca oleh browser.')); };
    reader.readAsDataURL(file);
  });
}
async function previewSelectedExcel() {
  if (!selectedExcelFile) { showToast('Pilih file', 'Pilih file Excel terlebih dahulu.', 'warning'); return; }
  const date = document.getElementById('reportDate').value;
  if (!date) { showToast('Tanggal wajib diisi', 'Tentukan tanggal laporan terlebih dahulu.', 'warning'); return; }
  try {
    setLoading(true);
    const file = selectedExcelFile;
    AppState.selectedFileBase64 = await readFileAsBase64(file);
    google.script.run.withSuccessHandler(function (res) {
      setLoading(false);
      if (!res || (!res.success && !res.data)) { showToast('Pembacaan gagal', res && res.message, 'error'); return; }
      if (selectedExcelFile !== file || document.getElementById('reportDate').value !== date) return;
      AppState.previewData = res.data;
      renderUploadPreview(res);
    }).withFailureHandler(function (err) {
      setLoading(false); showToast('Pembacaan gagal', err.message || 'Tidak dapat membaca Excel.', 'error');
    }).previewExcel(AppState.sessionToken, AppState.selectedFileBase64, file.name, date);
  } catch (err) { setLoading(false); showToast('File gagal dibaca', err.message, 'error'); }
}
function renderUploadPreview(res) {
  const box = document.getElementById('uploadPreview');
  const data = res.data || {};
  box.classList.remove('hidden');
  const valid = !!res.success && !(data.errors || []).length;
  document.getElementById('previewStatus').textContent = valid ? 'VALID' : 'PERLU PERBAIKAN';
  document.getElementById('previewStatus').className = 'status-pill ' + (valid ? 'status-winner' : 'status-loser');
  document.getElementById('previewSummary').innerHTML = '<div class="validation-summary"><span class="validation-chip ' + (valid ? 'ok' : 'error') + '">' + numberFormat(data.rowCount || 0) + ' baris data</span><span class="validation-chip ' + (valid ? 'ok' : 'error') + '">' + (valid ? 'Struktur kolom terbaca' : (data.errors || []).length + ' kesalahan') + '</span><span class="validation-chip">' + (data.warnings || []).length + ' peringatan</span>' + (data.duplicateDate ? '<span class="validation-chip error">Tanggal sudah ada dan data akan diperbarui</span>' : '') + '</div>';
  const preview = data.preview || [];
  const cols = ['kode_toko', 'nama_toko', 'nama_cabang', 'ikts', 'total_order', 'on_time', 'late', 'pct_ontime'];
  document.getElementById('previewTable').innerHTML = preview.length ? '<div class="preview-table-wrap"><table class="preview-table"><thead><tr>' + cols.map(k => '<th>' + escapeHtml(SOURCE_LABELS[k]) + '</th>').join('') + '</tr></thead><tbody>' + preview.map(r => '<tr>' + cols.map(k => '<td>' + escapeHtml(k === 'pct_ontime' ? rawPercentFormat(r[k]) : displayMetric(r, k)) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div><small class="muted">Menampilkan maksimal 20 baris pertama.</small>' : '<div class="empty-inline">Tidak ada baris pratinjau.</div>';
  const messages = (data.errors || []).map(x => '<div class="validation-item error">' + escapeHtml(x) + '</div>').concat((data.warnings || []).map(x => '<div class="validation-item">' + escapeHtml(x) + '</div>'));
  document.getElementById('previewErrors').innerHTML = messages.slice(0, 20).join('');
  document.getElementById('commitUploadBtn').disabled = !valid;
  document.getElementById('commitUploadBtn').textContent = 'Simpan / Perbarui Data';
}
function resetUploadPreview() {
  AppState.previewData = null;
  AppState.selectedFileBase64 = null;
  const box = document.getElementById('uploadPreview');
  if (box) box.classList.add('hidden');
}
function commitSelectedExcel() {
  if (!selectedExcelFile || !AppState.selectedFileBase64 || !AppState.previewData) return;
  const commitButton = document.getElementById('commitUploadBtn');
  if (commitButton && commitButton.disabled) return;
  const date = document.getElementById('reportDate').value;
  const proceed = window.confirm('Simpan data Excel dengan tanggal laporan ' + dateLabel(date) + '? Jika tanggal tersebut sudah ada, datanya akan diperbarui.');
  if (!proceed) return;
  setLoading(true, 'Menyimpan data referensi...');
  if (commitButton) { commitButton.disabled = true; commitButton.textContent = 'Menyimpan...'; }
  const uploadFile = selectedExcelFile;
  const uploadBase64 = AppState.selectedFileBase64;
  const preview = AppState.previewData;
  let settled = false;
  const finish = function () {
    if (settled) return;
    settled = true;
    setLoading(false);
    if (commitButton) { commitButton.disabled = false; commitButton.textContent = 'Simpan / Perbarui Data'; }
  };
  try {
    // Handler dan fungsi server harus berada pada google.script.run chain yang sama.
    google.script.run
      .withSuccessHandler(function (res) {
        finish();
        if (!res || !res.success) {
          showToast('Penyimpanan gagal', (res && res.message) || 'Database tidak mengonfirmasi penyimpanan.', 'error');
          return;
        }
        showToast('Referensi Excel aktif', res.message + ' ' + numberFormat(res.data.rowCount) + ' toko.', 'success');
        AppState.currentFilters.periodId = res.data.periodeId;
        AppState.previewData = null;
        AppState.selectedFileBase64 = null;
        selectedExcelFile = null;
        navigateTo('dashboard', { noHistory: true });
      })
      .withFailureHandler(function (err) {
        finish();
        showToast('Penyimpanan gagal', err && err.message ? err.message : 'Server Apps Script tidak merespons.', 'error');
      })
      .commitExcelImport(
        AppState.sessionToken,
        uploadBase64,
        uploadFile.name,
        date,
        false,
        preview.importToken
      );
  } catch (err) {
    finish();
    showToast('Penyimpanan gagal', err && err.message ? err.message : 'Gagal memulai proses penyimpanan.', 'error');
  }
}

function exportReportFile(format) {
  setLoading(true);
  google.script.run.withSuccessHandler(function (res) {
    setLoading(false);
    if (!res || !res.success) {
      if (res && res.data && res.data.temporarySpreadsheetUrl) {
        document.getElementById('exportResult').innerHTML = '<div class="surface-card" style="padding:14px"><b>Konversi file gagal, spreadsheet sementara tersedia</b><p class="muted" style="font-size:10px;margin:5px 0 10px">' + escapeHtml(res.message || 'Periksa izin Google Drive.') + '</p><a href="' + escapeHtml(res.data.temporarySpreadsheetUrl) + '" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right"></i> Buka spreadsheet sementara</a></div>';
      }
      showToast('Export gagal', (res && res.message) || 'Periksa koneksi dan izin Drive.', 'error');
      return;
    }
    const d = res.data;
    document.getElementById('exportResult').innerHTML = '<div class="surface-card" style="padding:14px"><b>File berhasil dibuat</b><p class="muted" style="font-size:10px;margin:5px 0 10px">' + escapeHtml(d.name) + '</p><a href="' + escapeHtml(d.url) + '" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right"></i> Buka hasil ekspor di Google Drive</a></div>';
    showToast('Export berhasil', res.message, 'success');
  }).withFailureHandler(function (err) { setLoading(false); showToast('Export gagal', err.message || 'Kesalahan server.', 'error'); })
    .exportReport(AppState.sessionToken, AppState.currentFilters, format);
}
async function exportSectionImage(targetId, format, exportLabel) {
  const target = document.getElementById(targetId);
  if (!target || typeof html2canvas === 'undefined') {
    showToast('Export gambar tidak tersedia', 'Bagian yang akan diekspor atau pustaka gambar belum tersedia.', 'error');
    return;
  }
  try {
    setLoading(true);
    const canvas = await html2canvas(target, {
      scale: 2,
      backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() || '#ffffff',
      useCORS: true,
      logging: false,
      windowWidth: Math.max(document.documentElement.clientWidth, target.scrollWidth),
      ignoreElements: function (element) { return element.hasAttribute && element.hasAttribute('data-html2canvas-ignore'); }
    });
    const mime = format === 'jpg' || format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const dataUrl = canvas.toDataURL(mime, .94);
    google.script.run.withSuccessHandler(function (res) {
      setLoading(false);
      if (!res || !res.success) { showToast('Gambar gagal disimpan', res && res.message, 'error'); return; }
      AppState.lastExportImage = res.data;
      showToast('Export ' + String(format).toUpperCase() + ' berhasil', res.message + ' ' + res.data.name, 'success');
    }).withFailureHandler(function (err) {
      setLoading(false);
      showToast('Export gambar gagal', err && err.message ? err.message : 'Kesalahan server.', 'error');
    }).exportDashboardImage(AppState.sessionToken, dataUrl, format, exportLabel || targetId);
  } catch (err) {
    setLoading(false);
    showToast('Export gambar gagal', err && err.message ? err.message : 'Tidak dapat membuat gambar.', 'error');
  }
}


function buildDataExportTableMarkup(rows) {
  const cols = [
    ['Kode Toko', r => r.kode_toko],
    ['Nama Toko', r => r.nama_toko],
    ['Cabang', r => r.nama_cabang],
    ['AC', r => r.ac],
    ['AM', r => r.am],
    ['IKTS', r => statusBadge(r.ikts)],
    ['SPD', r => displayMetric(r, 'spd')],
    ['STD', r => displayMetric(r, 'std')],
    ['Total Order', r => numberFormat(r.total_order)],
    ['On Time', r => numberFormat(r.on_time)],
    ['Late', r => numberFormat(r.late)],
    ['%Ontime', r => sourcePercentLabel(r.pct_ontime)],
    ['%Late', r => sourcePercentLabel(r.pct_late)],
    ['Komplain', r => numberFormat(r.komplain)],
    ['Fulfillment', r => displayMetric(r, 'fulfillment')]
  ];
  return '<div class="export-full-table-wrap"><table class="export-full-table"><colgroup>' + [3,5.7,11.7,8.3,12.3,8.5,6,6.5,3.3,6.5,5,4.2,5.2,4.5,4.8,4.5].map(w=>'<col style="width:'+w+'%">').join('') + '</colgroup><thead><tr><th class="export-row-number">No.</th>' +
    cols.map(c => '<th>' + c[0] + '</th>').join('') + '</tr></thead><tbody>' +
    (rows || []).map((r, i) => '<tr><td class="export-row-number">' + (i + 1) + '</td>' +
      cols.map(c => '<td>' + (c[0] === 'IKTS' ? c[1](r) : escapeHtml(String(c[1](r) ?? '–'))) + '</td>').join('') +
    '</tr>').join('') + '</tbody></table></div>';
}

// Membuat area ekspor khusus: selalu lebar desktop, isi lengkap, tanpa posisi sticky.
function exportSheetHeader(title, subtitle) {
  return '<header class="image-sheet-header"><div class="image-sheet-brand"><b>S</b><div><small>SAPA PERFORMANCE SYSTEM</small><h1>' + escapeHtml(title) + '</h1></div></div><span>' + escapeHtml(subtitle || '') + '</span></header>';
}
function exportFilterCaption(filters) {
  const f = filters || {};
  const parts = [f.branch && 'Cabang: ' + f.branch, f.ac && 'AC: ' + f.ac, f.am && 'AM: ' + f.am, f.status && 'IKTS: ' + f.status, f.search && 'Pencarian: ' + f.search].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Semua toko sesuai periode';
}
function exportDataSection(rows, date, caption) {
  return '<section class="image-sheet-data"><div class="image-sheet-data-heading"><div><h2>Data Toko</h2><p>' + escapeHtml(numberFormat(rows.length) + ' toko · ' + (date || '–')) + '</p></div><p>' + escapeHtml(caption || '') + '</p></div>' + (rows.length ? buildDataExportTableMarkup(rows) : '<p class="export-empty">Tidak ada toko untuk filter ini.</p>') + '</section>';
}
function makeImageSheet(kind) {
  const sheet = document.createElement('section');
  sheet.className = 'ikts-image-sheet ' + (kind === 'dashboard' ? 'ikts-image-dashboard' : 'ikts-image-data');
  sheet.setAttribute('aria-hidden','true');
  // Gaya tema ditentukan secara eksplisit agar gambar tetap terbaca dalam mode gelap.
  sheet.setAttribute('data-theme','light');
  return sheet;
}
function appendExportOverview(sheet, source) {
  const overview = source.querySelector('.ikts-overview').cloneNode(true);
  overview.querySelectorAll('.dashboard-filters, .ikts-inline-nav, .welcome-profile, .summary-link').forEach(el => el.remove());
  // Tombol KPI WINNER/LOSER tetap tampak di ringkasan, tetapi tidak aktif di gambar.
  overview.querySelectorAll('button').forEach(el => {
    const replacement = document.createElement('article');
    replacement.className = el.className;
    replacement.innerHTML = el.innerHTML;
    el.replaceWith(replacement);
  });
  const exportTones = {winnerCount:'export-kpi-winner', loserCount:'export-kpi-loser', lateValue:'export-kpi-loser'};
  Object.keys(exportTones).forEach(id=>{const el=overview.querySelector('#'+id);if(el)el.classList.add(exportTones[id]);});
  overview.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
  sheet.appendChild(overview);
}
function assertFullExportRows(rows, total) {
  if (!Array.isArray(rows)) throw new Error('Data toko tidak tersedia.');
  if (Number(total ?? rows.length) > rows.length) throw new Error('Data melebihi batas muat 1.000 toko. Persempit filter agar seluruh hasil dapat diekspor.');
}
async function renderImageSheet(sheet, format, prefix) {
  if (typeof html2canvas === 'undefined') throw new Error('Pustaka gambar belum dimuat.');
  const host = document.createElement('div');
  host.className = 'ikts-image-export-host';
  host.setAttribute('aria-hidden','true');
  host.appendChild(sheet);
  document.body.appendChild(host);
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const width = Math.ceil(sheet.getBoundingClientRect().width);
    const height = Math.ceil(Math.max(sheet.scrollHeight, sheet.getBoundingClientRect().height));
    // Batasi ukuran kanvas untuk HP; jangan mengunduh hasil yang diam-diam terpotong.
    const scale = Math.min(1.6, 8192 / Math.max(width,height), Math.sqrt(12500000/(width*height)));
    if (!Number.isFinite(scale) || scale < 0.46) throw new Error('Gambar terlalu panjang untuk memori perangkat. Persempit filter toko/periode.');
    const canvas = await html2canvas(sheet, {
      scale, width, height, windowWidth:width, windowHeight:height,
      backgroundColor:'#ffffff', useCORS:true, logging:false, scrollX:0, scrollY:0,
      onclone: doc => {
        const clone=doc.querySelector('.ikts-image-sheet');
        // Jangan izinkan posisi sticky dari tabel layar atau animasi 3D terbawa.
        if(clone) clone.querySelectorAll('th,td').forEach(el=>{
          el.style.setProperty('position','static','important');
          el.style.setProperty('left','auto','important');
          el.style.setProperty('right','auto','important');
          el.style.setProperty('top','auto','important');
        });
      }
    });
    if (!canvas || canvas.width < 1 || canvas.height < 1) throw new Error('Kanvas gambar tidak terbentuk.');
    return await downloadCanvasImage(canvas, format, prefix);
  } finally { host.remove(); }
}
function showImageExportResult(filename, description) {
  const result = document.getElementById('exportResult');
  if (result) result.innerHTML = '<div class="surface-card" style="padding:14px"><b>Gambar berhasil dibuat</b><p class="muted" style="font-size:10px">' + escapeHtml(filename) + '</p><span class="muted">Periksa unduhan perangkat.</span></div>';
  showToast('Export gambar berhasil', description, 'success');
}
async function exportDataTableImage(format, fromDashboard = false) {
  if (fromDashboard) return exportDashboardImage(format);
  if (!AppState.sessionToken) { showToast('Sesi berakhir', 'Silakan login kembali sebelum mengekspor data.', 'warning'); return; }
  if (AppState.imageExportBusy) return;
  const scope = (document.getElementById('dataExportScope') || {}).value || 'all';
  const filters = {
    periodId: (document.getElementById('dataPeriod') || {}).value || 'ALL',
    sort: (document.getElementById('dataSort') || {}).value || 'ontime_desc'
  };
  if (scope === 'filtered') {
    filters.status = (document.getElementById('dataStatus') || {}).value || '';
    filters.branch = (document.getElementById('dataBranch') || {}).value || '';
    filters.ac = (document.getElementById('dataAC') || {}).value || '';
    filters.am = (document.getElementById('dataAM') || {}).value || '';
    filters.search = (document.getElementById('dataSearch') || {}).value || '';
  } else Object.assign(filters,{status:'',branch:'',ac:'',am:'',search:'',sort:'ontime_desc'});
  AppState.imageExportBusy = true; setLoading(true,'Menyiapkan seluruh tabel...');
  try {
    const result = await new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).getDataRows(AppState.sessionToken,filters));
    if (!result || !result.success || !result.data) throw new Error((result && result.message) || 'Data toko tidak berhasil dimuat.');
    const rows = result.data.rows || [];
    assertFullExportRows(rows,result.data.total);
    if (!rows.length) throw new Error('Tidak ada data toko untuk cakupan ekspor ini.');
    const date = result.data.period ? dateLabel(result.data.period.tanggal_laporan) : '–';
    const sheet=makeImageSheet('data');
    sheet.innerHTML=exportSheetHeader('Data Toko IKTS',date)+exportDataSection(rows,date,scope==='all'?'Seluruh toko dalam periode':exportFilterCaption(filters));
    const filename=await renderImageSheet(sheet,format,'DATA_TOKO_LENGKAP');
    showImageExportResult(filename,numberFormat(rows.length)+' toko, seluruh kolom.');
  } catch(err) { showToast('Export gambar gagal',err.message||'Tidak dapat membuat gambar.', 'error'); }
  finally { AppState.imageExportBusy=false; setLoading(false); }
}
function exportDashboardImage(format) {
  if (!AppState.sessionToken) {showToast('Sesi berakhir','Silakan login kembali.','warning');return;}
  if (!document.getElementById('dashboardPage')) {
    AppState.pendingImageExport = format;
    navigateTo('dashboard', { noHistory: true });
    return;
  }
  return captureDashboardImage(format);
}
function downloadCanvasImage(canvas, format, prefix) {
  const normalized = String(format || 'png').toLowerCase();
  const isJpg = normalized === 'jpg' || normalized === 'jpeg';
  const mime = isJpg ? 'image/jpeg' : 'image/png';
  const extension = isJpg ? 'jpg' : 'png';
  const filename = (prefix || 'DASHBOARD_IKTS') + '_' + new Date().toISOString().replace(/[-:]/g,'').replace('T','_').slice(0,15) + '.' + extension;
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    if (!blob) {reject(new Error('Browser tidak dapat membuat file gambar.'));return;}
    let url;
    try {
      url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;link.download=filename;link.style.display='none';
      document.body.appendChild(link);link.click();link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(url),30000);
      resolve(filename);
    } catch(err){if(url)URL.revokeObjectURL(url);reject(err);}
  },mime,0.94));
}
async function captureDashboardImage(format) {
  const source=document.getElementById('dashboardPage');
  if(!source||!AppState.dashboardData||AppState.loadedDashboardRequestId!==AppState.dashboardRequestId){showToast('Dashboard belum siap','Tunggu data selesai dimuat.','warning');return;}
  if(AppState.imageExportBusy)return;
  AppState.imageExportBusy=true;setLoading(true,'Menyiapkan dashboard dan seluruh toko...');
  try {
    // Gunakan snapshot yang sama dengan kartu KPI. Seluruh hasil filter, bukan hanya halaman tabel saat ini.
    const data=AppState.dashboardData;
    const rows=(AppState.tableData.dashboardStoreRows || []).slice();
    assertFullExportRows(rows,data.totalRows ?? (data.summary||{}).totalStores);
    const date=dateLabel((data.selectedPeriod||{}).tanggal_laporan);
    const sheet=makeImageSheet('dashboard');
    sheet.innerHTML=exportSheetHeader('Dashboard Monitoring IKTS',date);
    appendExportOverview(sheet,source);
    const filter=document.createElement('div');
    filter.className='image-sheet-filter';
    filter.textContent=exportFilterCaption(AppState.currentFilters);
    sheet.appendChild(filter);
    sheet.insertAdjacentHTML('beforeend',exportDataSection(rows,date,'Sesuai filter aktif'));
    const filename=await renderImageSheet(sheet,format,'DASHBOARD_IKTS_LENGKAP');
    showImageExportResult(filename,'Dashboard, 8 KPI, '+numberFormat(rows.length)+' toko dan semua kolom.');
  } catch(err) {showToast('Export gambar gagal',err.message||'Tidak dapat membuat gambar.', 'error');}
  finally {AppState.imageExportBusy=false;setLoading(false);}
}
function loadMasterPage() {
  setLoading(true);
  google.script.run.withSuccessHandler(function (res) {
    setLoading(false);
    if (!res || !res.success) { showToast('Master data gagal dimuat', res && res.message, 'error'); return; }
    renderMasterData(res.data);
  }).withFailureHandler(function (err) { setLoading(false); showToast('Kesalahan server', err.message, 'error'); }).getMasterData(AppState.sessionToken);
}
function renderMasterData(data) {
  const stores = (data.stores || []).filter(s => s.status_aktif === true || String(s.status_aktif).toLowerCase() === 'true');
  const metrics = (data.indicators || []).filter(m => m.status_aktif === true || String(m.status_aktif).toLowerCase() === 'true');
  document.getElementById('masterStoresTable').innerHTML = stores.length ? '<table class="master-table"><thead><tr><th>Kode</th><th>Nama Toko</th><th>Cabang</th><th>AC</th><th>AM</th></tr></thead><tbody>' + stores.map(s => '<tr><td>' + escapeHtml(s.kode_toko) + '</td><td>' + escapeHtml(s.nama_toko) + '</td><td>' + escapeHtml(s.nama_cabang) + '</td><td>' + escapeHtml(s.ac) + '</td><td>' + escapeHtml(s.am) + '</td></tr>').join('') + '</tbody></table>' : '<div class="table-empty">Unggah Excel referensi pertama untuk menampilkan daftar toko.</div>';
  document.getElementById('masterMetricsTable').innerHTML = metrics.length ? '<table class="master-table"><thead><tr><th>Kode</th><th>Indikator</th><th>Satuan</th><th>Arah</th><th>Target min.</th><th>Target maks.</th><th>Aksi</th></tr></thead><tbody>' + metrics.map(m => '<tr><td>' + escapeHtml(m.metric_code) + '</td><td>' + escapeHtml(m.nama_indikator) + '</td><td>' + escapeHtml(m.satuan) + '</td><td>' + escapeHtml(m.arah_performa) + '</td><td>' + escapeHtml(m.target_minimum) + '</td><td>' + escapeHtml(m.target_maksimum) + '</td><td><div class="table-actions"><button onclick="openIndicatorEditor(\'' + escapeHtml(m.metric_code) + '\')" aria-label="Edit indikator"><i class="bi bi-pencil"></i></button><button onclick="archiveIndicatorConfirm(\'' + escapeHtml(m.metric_code) + '\')" aria-label="Nonaktifkan indikator"><i class="bi bi-toggle-off"></i></button></div></td></tr>').join('') + '</tbody></table>' : '<div class="table-empty">Belum ada definisi indikator.</div>';
  AppState.masterData = data;
}
function switchMasterTab(tab) {
  document.querySelectorAll('[data-master-tab]').forEach(b => b.classList.toggle('active', b.dataset.masterTab === tab));
  document.getElementById('masterStoresPanel').classList.toggle('hidden', tab !== 'stores');
  document.getElementById('masterMetricsPanel').classList.toggle('hidden', tab !== 'metrics');
}
function openIndicatorEditor(code) {
  const found = (AppState.masterData && AppState.masterData.indicators || []).find(m => String(m.metric_code) === String(code)) || {};
  AppState.editorType = 'indicator';
  document.getElementById('editorModalTitle').textContent = code ? 'Edit Indikator' : 'Tambah Indikator';
  document.getElementById('editorModalBody').innerHTML = '<div class="row g-3"><div class="col-md-4"><label class="field-label">Kode Indikator</label><input id="edMetricCode" class="form-control-dark" value="' + escapeHtml(found.metric_code || '') + '" ' + (code ? 'readonly' : '') + '></div><div class="col-md-8"><label class="field-label">Nama Indikator</label><input id="edMetricName" class="form-control-dark" value="' + escapeHtml(found.nama_indikator || '') + '"></div><div class="col-md-4"><label class="field-label">Kolom Sumber</label><input id="edSource" class="form-control-dark" value="' + escapeHtml(found.kolom_sumber || '') + '"></div><div class="col-md-4"><label class="field-label">Tipe Data</label><select id="edType" class="form-control-dark"><option>angka</option><option>persentase</option><option>kategori</option></select></div><div class="col-md-4"><label class="field-label">Satuan</label><input id="edUnit" class="form-control-dark" value="' + escapeHtml(found.satuan || '') + '"></div><div class="col-md-4"><label class="field-label">Arah Performa</label><select id="edDirection" class="form-control-dark"><option value="lebih_tinggi">Lebih tinggi lebih baik</option><option value="lebih_rendah">Lebih rendah lebih baik</option><option value="belum ditentukan">Belum ditentukan</option><option value="kategori">Kategori</option></select></div><div class="col-md-4"><label class="field-label">Metode Agregasi</label><select id="edAggregation" class="form-control-dark"><option value="jumlah">Jumlah</option><option value="rata_rata">Rata-rata</option><option value="rasio_berbobot">Rasio berbobot</option><option value="distribusi">Distribusi</option></select></div><div class="col-md-4"><label class="field-label">Target Minimum</label><input id="edTargetMin" type="number" step="any" class="form-control-dark" value="' + escapeHtml(found.target_minimum || '') + '"></div><div class="col-md-4"><label class="field-label">Target Maksimum</label><input id="edTargetMax" type="number" step="any" class="form-control-dark" value="' + escapeHtml(found.target_maksimum || '') + '"></div></div>';
  document.getElementById('edType').value = found.tipe_data || 'angka';
  document.getElementById('edDirection').value = found.arah_performa || 'belum ditentukan';
  document.getElementById('edAggregation').value = found.metode_agregasi || 'rata_rata';
  AppState.editorModal.show();
}
function saveEditorForm() {
  setLoading(true);
    const payload = {
      metric_code: document.getElementById('edMetricCode').value,
      nama_indikator: document.getElementById('edMetricName').value,
      kolom_sumber: document.getElementById('edSource').value,
      tipe_data: document.getElementById('edType').value,
      satuan: document.getElementById('edUnit').value,
      arah_performa: document.getElementById('edDirection').value,
      metode_agregasi: document.getElementById('edAggregation').value,
      target_minimum: document.getElementById('edTargetMin').value,
      target_maksimum: document.getElementById('edTargetMax').value
    };
    google.script.run.withSuccessHandler(function (res) {
      setLoading(false); if (!res || !res.success) { showToast('Gagal menyimpan', res && res.message, 'error'); return; }
      AppState.editorModal.hide(); showToast('Indikator disimpan', res.message, 'success'); loadMasterPage();
    }).withFailureHandler(function (err) { setLoading(false); showToast('Kesalahan server', err.message, 'error'); }).saveIndicator(AppState.sessionToken, payload);
}
function archiveIndicatorConfirm(code) {
  if (!window.confirm('Nonaktifkan indikator ' + code + '? Nilai sumber dan riwayat tetap dipertahankan.')) return;
  setLoading(true);
  google.script.run.withSuccessHandler(function (res) { setLoading(false); showToast(res.message, '', res.success ? 'success' : 'error'); if (res.success) loadMasterPage(); })
    .withFailureHandler(function (err) { setLoading(false); showToast('Gagal menonaktifkan', err.message, 'error'); }).archiveIndicator(AppState.sessionToken, code);
}

function loadSettingsPage() {
  setLoading(true);
  google.script.run.withSuccessHandler(function (res) {
    setLoading(false);
    const el = document.getElementById('systemStatus');
    if (!res || !res.success) { el.textContent = (res && res.message) || 'Sumber Excel tidak dapat dibaca.'; return; }
    const d = res.data;
    el.innerHTML = '<span><i class="bi bi-file-earmark-spreadsheet" style="color:var(--green)"></i> ' + (d.sourceName ? 'Referensi Excel aktif' : 'Belum ada referensi aktif') + '</span><span>Sumber: ' + escapeHtml(d.sourceName || 'Belum diunggah') + '</span><span>Periode aktif: ' + numberFormat(d.periods) + '</span><span>Jumlah toko terbaru: ' + numberFormat(d.rowCount) + '</span><span>Versi aplikasi: ' + escapeHtml(d.appVersion) + '</span>' + (!d.sourceName ? '<button class="btn-primary" onclick="navigateTo(\'upload\')">Upload Excel referensi</button>' : '') + (d.databaseUrl ? '<a href="' + escapeHtml(d.databaseUrl) + '" target="_blank" rel="noopener">Buka Database Utama <i class="bi bi-box-arrow-up-right"></i></a>' : '') + (!d.configured ? '<span>Jalankan setupExcelReferenceEnvironment_ dari editor Apps Script terlebih dahulu.</span>' : '');
  }).withFailureHandler(function (err) { setLoading(false); document.getElementById('systemStatus').textContent = err.message || 'Koneksi gagal.'; }).getSystemStatus(AppState.sessionToken);
  const theme = document.getElementById('themeSwitch');
  if (theme) theme.setAttribute('aria-pressed', document.documentElement.getAttribute('data-theme') === 'dark' ? 'true' : 'false');
}
function submitPasswordChange(event) {
  event.preventDefault();
  const username = (document.getElementById('adminUsername').value || '').trim();
  const current = document.getElementById('currentPassword').value;
  const next = document.getElementById('newPassword').value;
  const confirm = document.getElementById('confirmPassword').value;
  if (!/^[a-zA-Z0-9]{6,}$/.test(username)) {
    showToast('Username tidak valid', 'Gunakan minimal 6 karakter berupa huruf dan angka tanpa spasi.', 'warning'); return;
  }
  if (!current) { showToast('Password saat ini wajib diisi', 'Masukkan password saat ini untuk verifikasi.', 'warning'); return; }
  if (next && !/^[a-zA-Z0-9]{6,}$/.test(next)) {
    showToast('Password baru tidak valid', 'Gunakan minimal 6 karakter berupa huruf dan angka tanpa spasi.', 'warning'); return;
  }
  if (next !== confirm) { showToast('Konfirmasi tidak sama', 'Ulangi password baru dengan benar.', 'warning'); return; }
  setLoading(true, 'Menyimpan perubahan akun...');
  google.script.run.withSuccessHandler(function (res) {
    setLoading(false);
    if (!res || !res.success) { showToast('Akun gagal diperbarui', res && res.message, 'error'); return; }
    AppState.adminUsername = res.data.username;
    const topLabel = document.querySelector('.admin-label small');
    if (topLabel) topLabel.textContent = AppState.adminUsername;
    document.getElementById('passwordForm').reset();
    document.getElementById('adminUsername').value = AppState.adminUsername;
    showToast('Akun diperbarui', res.message, 'success');
  }).withFailureHandler(function (err) { setLoading(false); showToast('Kesalahan server', err.message, 'error'); })
    .changeAdminCredentials(AppState.sessionToken, current, username, next);
}

