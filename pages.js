/* Template asli, tanpa data operasional. */
const APP_VERSION = '1.1.1 GitHub';
function buildPageHtml_(page) {
  switch (page) {
    case 'login': return buildLoginPage_();
    case 'dashboard': return buildDashboardPage_();
    case 'data': return buildDataPage_();
    case 'ranking': return buildRankingPage_();
    case 'upload': return buildUploadPage_();
    case 'masters': return buildMastersPage_();
    case 'settings': return buildSettingsPage_();
    default: return '<div class="empty-state">Halaman tidak ditemukan.</div>';
  }
}

function buildLoginPage_() {
  return `
    <section class="auth-page">
      <div class="auth-art">
        <div class="auth-art-inner">
          <div class="sapa-mark"><span class="sapa-symbol">S</span><span>SAPA / IKTS</span></div>
          <h1>Dashboard IKTS</h1>
          <p class="auth-description">Monitoring Insentif Kinerja Toko SAPA</p>
          <div class="retail-hero-art" aria-hidden="true"></div>
        </div>
      </div>
      <div class="auth-form-panel">
        <div class="auth-form-wrap">
          <div class="auth-mobile-brand" aria-label="SAPA IKTS">
            <span class="auth-mobile-brand-mark">S</span>
            <span class="auth-mobile-brand-copy"><strong>SAPA / IKTS</strong><small>PERFORMANCE SYSTEM</small></span>
          </div>
          <div class="login-heading"><span class="login-heading-icon"><i class="bi bi-person-lock"></i></span><div><h2>Masuk</h2><p class="muted">Gunakan akun Admin aplikasi Anda.</p></div></div>
          <form id="loginForm" onsubmit="handleLogin(event)" autocomplete="on">
            <label class="field-label" for="username">Username</label>
            <div class="input-icon-wrap"><i class="bi bi-person"></i><input id="username" name="username" autocomplete="username" required placeholder="Masukkan username"></div>
            <label class="field-label" for="password">Password</label>
            <div class="input-icon-wrap"><i class="bi bi-lock"></i><input id="password" name="password" type="password" autocomplete="current-password" required placeholder="Masukkan password"><button class="password-toggle" type="button" onclick="togglePassword('password',this)" aria-label="Tampilkan password"><i class="bi bi-eye"></i></button></div>
            <div id="loginError" class="inline-error" role="alert"></div><div id="githubConnection" class="github-connection" hidden><span id="githubConnectionText"></span> <button type="button" id="githubEndpointButton" class="btn-outline" onclick="IKTSConnection.configure()">Atur URL GAS</button></div>
            <button class="btn-primary-wide" type="submit"><span>Masuk ke Dashboard</span><i class="bi bi-arrow-up-right"></i></button>
          </form>
          <div class="auth-security"><i class="bi bi-shield-lock"></i><span>Akses terbatas untuk satu akun Admin.</span></div>
          <small class="auth-footer">SAPA / IKTS · v${APP_VERSION}</small>
        </div>
      </div>
    </section>`;
}

function buildDashboardPage_() {
  return `
    <section class="page-shell" id="dashboardPage">
      <header class="dashboard-welcome">
        <div class="welcome-copy">
          <div class="welcome-product"><span class="welcome-brand-mark">S</span> SAPA / IKTS</div>
          <h1>Halo, <span id="dashboardUserName">Admin</span>!</h1>
          <span class="welcome-role"><i class="bi bi-shield-check"></i> Administrator</span>
          <p>Monitoring kinerja toko SAPA</p>
          <div class="welcome-context"><i class="bi bi-calendar3"></i><span id="periodLabel">Memuat periode data...</span></div>
        </div>
        <div class="welcome-art" aria-hidden="true"></div>
        <button type="button" class="welcome-profile" onclick="navigateTo('settings')" aria-label="Pengaturan akun"><i class="bi bi-person-fill"></i></button>
      </header>
      <details class="dashboard-filters" id="dashboardFilters">
        <summary><span><i class="bi bi-sliders"></i> Filter dashboard</span><span class="filter-context" id="filterContext">Semua cabang</span><i class="bi bi-chevron-down"></i></summary>
      <div class="filter-bar">
        <label><span>Periode</span><select id="periodSelect" onchange="applyDashboardFilters()"><option value="ALL">Seluruh Periode</option></select></label>
        <label><span>Cabang</span><select id="branchFilter" onchange="applyDashboardFilters()"><option value="">Semua Cabang</option></select></label>
        <label><span>AC</span><select id="acFilter" onchange="applyDashboardFilters()"><option value="">Semua AC</option></select></label>
        <label><span>AM</span><select id="amFilter" onchange="applyDashboardFilters()"><option value="">Semua AM</option></select></label>
        <label><span>Status IKTS</span><select id="statusFilter" onchange="applyDashboardFilters()"><option value="">Semua Status</option><option value="WINNER">WINNER</option><option value="LOSER">LOSER</option></select></label>
        <label class="search-filter"><span>Cari toko</span><div class="search-field"><i class="bi bi-search"></i><input id="globalSearch" placeholder="Kode atau nama toko" oninput="debouncedDashboardSearch()"></div></label>
        <button class="btn-filter-reset" onclick="resetDashboardFilters()" title="Reset filter"><i class="bi bi-arrow-counterclockwise"></i></button>
      </div>
      </details>
      <div id="dashboardCapture" class="dashboard-capture">
        <section class="surface-card performance-summary">
          <div class="summary-heading">
            <div class="summary-heading-title"><span class="feature-icon red-icon"><i class="bi bi-bar-chart-fill"></i></span><div><h2>Ringkasan IKTS</h2><p id="orderSubtext">Menunggu data toko</p></div></div>
            <button class="btn-text summary-link" onclick="openDashboardStores()">Data toko <i class="bi bi-chevron-right"></i></button>
          </div>
          <div class="summary-primary">
            <article class="summary-tile"><span class="feature-icon blue-icon"><i class="bi bi-bag-check-fill"></i></span><strong id="totalOrderValue">–</strong><span>Total Order</span></article>
            <article class="summary-tile"><span class="feature-icon green-icon"><i class="bi bi-check-circle-fill"></i></span><strong id="onTimeValue">–</strong><span>On Time</span></article>
            <article class="summary-tile"><span class="feature-icon amber-icon"><i class="bi bi-clock-history"></i></span><strong id="lateValue">–</strong><span>Late</span></article>
          </div>
          <div class="summary-secondary">
            <button class="summary-tile summary-action" onclick="openDashboardStores('top')"><span class="feature-icon amber-icon"><i class="bi bi-trophy-fill"></i></span><strong id="winnerCount">–</strong><span>Toko Winner</span><small id="winnerShare">Menunggu data</small></button>
            <button class="summary-tile summary-action" onclick="openDashboardStores('priority')"><span class="feature-icon red-icon"><i class="bi bi-flag-fill"></i></span><strong id="loserCount">–</strong><span>Toko Loser</span><small id="loserShare">Menunggu data</small></button>
            <article class="summary-tile"><span class="feature-icon red-icon"><i class="bi bi-chat-square-dots-fill"></i></span><strong id="complaintCount">–</strong><span>Komplain</span><small id="complaintNote">Total komplain</small></article>
            <article class="summary-tile"><span class="feature-icon blue-icon"><i class="bi bi-graph-up-arrow"></i></span><strong id="spdValue">–</strong><span>SPD rata-rata</span><small>Nilai Excel</small></article>
            <article class="summary-tile"><span class="feature-icon violet-icon"><i class="bi bi-receipt-cutoff"></i></span><strong id="stdValue">–</strong><span>STD rata-rata</span><small>Nilai Excel</small></article>
          </div>
          <div class="summary-period"><i class="bi bi-calendar-check"></i> Tanggal data aktif: <strong id="winnerPeriod">Belum tersedia</strong></div>
        </section>
        <section class="dashboard-shortcuts" aria-label="Akses cepat" data-html2canvas-ignore="true">
          <button class="shortcut-button" onclick="navigateTo('data')"><span class="feature-icon blue-icon"><i class="bi bi-shop"></i></span><span>Data Toko</span></button>
          <button class="shortcut-button" onclick="navigateTo('ranking')"><span class="feature-icon amber-icon"><i class="bi bi-trophy-fill"></i></span><span>Ranking Toko</span></button>
          <button class="shortcut-button" onclick="navigateTo('upload')"><span class="feature-icon green-icon"><i class="bi bi-file-earmark-spreadsheet-fill"></i></span><span>Upload Excel</span></button>
          <button class="shortcut-button" onclick="navigateTo('masters')"><span class="feature-icon violet-icon"><i class="bi bi-database-fill-gear"></i></span><span>Master Data</span></button>
          <button class="shortcut-button" onclick="navigateTo('settings')"><span class="feature-icon red-icon"><i class="bi bi-gear-fill"></i></span><span>Pengaturan</span></button>
        </section>
        <section id="dashboardStoreExport" class="store-export-shell">
          <div class="section-heading table-heading"><div><h2>Ringkasan performa toko</h2><p class="muted" id="dashboardTablePeriodLabel">Pilih kategori untuk melihat toko.</p></div>
            <div class="table-export-toolbar" data-html2canvas-ignore="true">
              <button class="btn-outline btn-export-image" onclick="exportSectionImage('dashboardStoreExport','png','RINGKASAN_PERFORMA_TOKO')"><i class="bi bi-image"></i> PNG</button>
              <button class="btn-outline btn-export-image" onclick="exportSectionImage('dashboardStoreExport','jpg','RINGKASAN_PERFORMA_TOKO')"><i class="bi bi-image"></i> JPG</button>
              <button class="btn-text" onclick="openDashboardStores()">Lihat semua data <i class="bi bi-arrow-up-right"></i></button>
            </div>
          </div>
          <div id="dashboardStoreTable" class="surface-card table-card store-monitor">
            <div class="store-monitor-toolbar">
              <div class="store-segments" aria-label="Kategori ringkasan">
                <button type="button" class="store-segment active" data-store-mode="priority" aria-pressed="true" onclick="setStoreMode('priority')"><i class="bi bi-flag-fill"></i> Prioritas <b id="priorityStoreCount">0</b></button>
                <button type="button" class="store-segment" data-store-mode="top" aria-pressed="false" onclick="setStoreMode('top')"><i class="bi bi-trophy-fill"></i> Winner <b id="topStoreCount">0</b></button>
                <button type="button" class="store-segment" data-store-mode="all" aria-pressed="false" onclick="setStoreMode('all')">Semua <b id="allStoreCount">0</b></button>
              </div>
              <div class="search-field store-quick-search" data-html2canvas-ignore="true"><i class="bi bi-search"></i><input id="dashboardStoreSearch" aria-label="Cari toko dalam ringkasan" placeholder="Cari kode atau nama toko" oninput="searchDashboardStores(this.value)"></div>
            </div>
            <div id="dashboardStoreRows"><div class="table-empty">Memuat data toko...</div></div>
          </div>
        </section>
        <div class="section-heading"><div><h2>Rasio kinerja</h2></div></div>
        <div class="gauge-grid dashboard-gauges">
          <article class="gauge-card surface-card"><div class="gauge-heading"><span>On Time Delivery</span><i class="bi bi-truck"></i></div><div class="gauge-wrap"><canvas id="gaugeOnTime"></canvas><strong id="gaugeOnTimeValue">–</strong></div><small class="gauge-caption">Rasio terhadap Total Order</small></article>
          <article class="gauge-card surface-card"><div class="gauge-heading"><span>Late Order</span><i class="bi bi-clock-history"></i></div><div class="gauge-wrap"><canvas id="gaugeLate"></canvas><strong id="gaugeLateValue">–</strong></div><small class="gauge-caption">Rasio terhadap Total Order</small></article>
          <article class="gauge-card surface-card"><div class="gauge-heading"><span>Fulfillment</span><i class="bi bi-box-seam"></i></div><div class="gauge-wrap"><canvas id="gaugeFulfillment"></canvas><strong id="gaugeFulfillmentValue">–</strong></div><small class="gauge-caption" id="fulfillmentCaption">Nilai sumber, satuan belum dikonfirmasi</small></article>
        </div>
        <div class="section-heading"><div><p class="eyebrow">PERFORMANCE OVERVIEW</p><h2>Pergerakan indikator</h2></div><span class="section-note" id="trendCaption">Riwayat tanggal data</span></div>
        <div class="chart-grid">
          <article class="chart-card surface-card"><div class="card-heading"><div><h3>Tren On Time Delivery</h3><p>Persentase berdasarkan total order</p></div><span class="chart-tag">%</span></div><div class="chart-area"><canvas id="trendOnTimeChart"></canvas></div></article>
          <article class="chart-card surface-card"><div class="card-heading"><div><h3>Volume Order</h3><p>On Time dibandingkan Late</p></div><span class="chart-tag">ORDER</span></div><div class="chart-area"><canvas id="orderChart"></canvas></div></article>
          <article class="chart-card surface-card"><div class="card-heading"><div><h3>Distribusi IKTS</h3><p>Jumlah toko berdasarkan kategori sumber</p></div><span class="chart-tag">TOKO</span></div><div class="chart-area chart-area-short"><canvas id="iktsChart"></canvas></div></article>
          <article class="chart-card surface-card"><div class="card-heading"><div><h3>Komplain per Periode</h3><p>Perubahan jumlah komplain</p></div><span class="chart-tag">KASUS</span></div><div class="chart-area"><canvas id="complaintChart"></canvas></div></article>
        </div>
        <div class="insight-estimate-grid">
          <article class="insight-card surface-card"><div class="card-heading"><div><p class="eyebrow">AUTOMATED OBSERVATION</p><h3>Insight Otomatis</h3></div><i class="bi bi-lightbulb"></i></div><div id="insightList" class="insight-list"><div class="empty-inline">Insight akan muncul setelah data tersedia.</div></div></article>
          <article class="estimate-card surface-card"><div class="card-heading"><div><p class="eyebrow">FORECAST</p><h3>Best Estimate</h3></div><span class="estimate-method">WMA · 7 tanggal data</span></div><div id="estimateList" class="estimate-list"><div class="empty-inline">Estimasi memerlukan minimal dua snapshot valid.</div></div></article>
        </div>
      </div>

    </section>`;
}

function buildDataPage_() {
  return `
    <section class="page-shell" id="dataPage">
      <section id="dataTableExport" class="store-export-shell">
        <div class="page-heading">
          <div><p class="eyebrow">DATA MANAGEMENT</p><h1>Data Toko</h1><p class="muted">Cari, urutkan, dan analisis indikator per toko.</p></div>
          <div class="heading-actions data-export-actions" data-html2canvas-ignore="true">
            <label class="data-export-scope" data-html2canvas-ignore="true"><span>Isi gambar</span><select id="dataExportScope" aria-label="Cakupan ekspor gambar"><option value="all">Semua toko dalam periode</option><option value="filtered">Sesuai filter aktif</option></select></label>
            <button class="btn-outline btn-export-image" onclick="exportDataTableImage('png')"><i class="bi bi-image"></i> PNG Lengkap</button>
            <button class="btn-outline btn-export-image" onclick="exportDataTableImage('jpg')"><i class="bi bi-image"></i> JPG Lengkap</button>
            <button class="btn-primary" onclick="navigateTo('upload')"><i class="bi bi-cloud-arrow-up"></i> Upload data</button>
          </div>
        </div>
        <div class="surface-card data-search-panel">
          <div class="data-search-main">
            <div class="search-field"><i class="bi bi-search"></i><input id="dataSearch" aria-label="Cari kode atau nama toko" placeholder="Cari kode atau nama toko" oninput="debouncedDataSearch()"></div>
            <label class="store-sort"><span>Urutkan</span><select id="dataSort" onchange="loadDataPage()">
              <option value="ontime_desc">On Time tertinggi</option>
              <option value="ontime_asc">On Time terendah</option>
              <option value="late_desc">Late terbanyak</option>
              <option value="complaint_desc">Komplain terbanyak</option>
              <option value="order_desc">Total Order terbanyak</option>
              <option value="name_asc">Nama A-Z</option>
            </select></label>
          </div>
          <div class="data-filter-main">
            <div class="store-segments data-status-segments" aria-label="Filter status IKTS">
              <button class="store-segment active" type="button" data-data-status="" aria-pressed="true" onclick="setDataStatus('')">Semua</button>
              <button class="store-segment" type="button" data-data-status="WINNER" aria-pressed="false" onclick="setDataStatus('WINNER')"><i class="bi bi-trophy-fill"></i> Winner</button>
              <button class="store-segment" type="button" data-data-status="LOSER" aria-pressed="false" onclick="setDataStatus('LOSER')"><i class="bi bi-flag-fill"></i> Loser</button>
            </div>
            <input type="hidden" id="dataStatus" value="">
            <button class="btn-text data-reset" onclick="resetDataFilters()"><i class="bi bi-arrow-counterclockwise"></i> Reset</button>
          </div>
          <details class="data-advanced" id="dataAdvancedFilters">
            <summary><i class="bi bi-sliders"></i> Filter periode, cabang, AC &amp; AM <i class="bi bi-chevron-down"></i></summary>
            <div class="filter-bar compact-filter">
              <label><span>Periode</span><select id="dataPeriod" onchange="loadDataPage()"><option value="ALL">Snapshot terbaru</option></select></label>
              <label><span>Cabang</span><select id="dataBranch" onchange="loadDataPage()"><option value="">Semua Cabang</option></select></label>
              <label><span>AC</span><select id="dataAC" onchange="loadDataPage()"><option value="">Semua AC</option></select></label>
              <label><span>AM</span><select id="dataAM" onchange="loadDataPage()"><option value="">Semua AM</option></select></label>
            </div>
          </details>
          <div class="data-active-filters" id="dataActiveFilters"></div>
        </div>
        <div class="table-meta store-meta"><span id="dataCount">0 toko</span><span><i class="bi bi-hand-index"></i> Ketuk toko untuk detail</span></div>
        <div id="dataTableContainer" class="surface-card table-card"><div class="table-empty">Memuat data...</div></div>
      </section>
    </section>`;
}

function buildRankingPage_() {
  return `
    <section class="page-shell" id="rankingPage">
      <div class="page-heading"><div><p class="eyebrow">STORE LEADERBOARD</p><h1>Ranking Toko</h1><p class="muted">Urutan awal menggunakan %Ontime. Pilih indikator lain sesuai kebutuhan analisis.</p></div></div>
      <div class="filter-bar compact-filter">
        <label><span>Periode</span><select id="rankingPeriod" onchange="loadRankingPage()"><option value="ALL">Snapshot terbaru</option></select></label>
        <label><span>Indikator ranking</span><select id="rankingMetric" onchange="loadRankingPage()"><option value="pct_ontime">%Ontime</option><option value="total_order">Total Order</option><option value="late">Late</option><option value="komplain">Komplain</option><option value="spd">SPD</option><option value="std">STD</option></select></label>
      </div>
      <div class="ranking-grid">
        <article class="ranking-panel surface-card"><div class="ranking-title winner-title"><span class="rank-icon"><i class="bi bi-trophy"></i></span><div><h2>Top 10 Toko</h2><p>Pencapaian terbaik sesuai arah indikator</p></div></div><div id="topRanking" class="ranking-list"></div></article>
        <article class="ranking-panel surface-card"><div class="ranking-title loser-title"><span class="rank-icon"><i class="bi bi-flag"></i></span><div><h2>Bottom 10 Toko</h2><p>Pencapaian terendah sesuai arah indikator</p></div></div><div id="bottomRanking" class="ranking-list"></div></article>
      </div>
    </section>`;
}

function buildUploadPage_() {
  return `
    <section class="page-shell" id="uploadPage">
      <div class="page-heading"><div><p class="eyebrow">DATA INGESTION</p><h1>Upload Excel</h1><p class="muted">Unggah workbook .xlsx, periksa hasil pembacaan, lalu konfirmasi penggunaan workbook sebagai sumber data.</p></div></div>
      <div class="upload-layout">
        <article class="surface-card upload-form-card">
          <div class="upload-step"><span>01</span><div><b>Pilih tanggal laporan</b><small>Tanggal dapat dipilih manual. Tanggal ini ditentukan manual dan dapat digunakan ulang tanpa penguncian.</small></div></div>
          <label class="field-label" for="reportDate">Tanggal laporan</label><input class="form-control-dark" type="date" id="reportDate" required>
          <div class="upload-step"><span>02</span><div><b>Pilih file Excel</b><small>Gunakan workbook .xlsx dengan sheet Data.</small></div></div>
          <label class="drop-zone" for="excelFile"><i class="bi bi-file-earmark-spreadsheet"></i><strong id="fileNameLabel">Pilih atau jatuhkan file Excel di sini</strong><small>Format .xlsx · Maksimal 8 MB</small><input type="file" id="excelFile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onchange="onExcelSelected(event)"></label>
          <div id="uploadFileMeta" class="file-meta"></div>
          <button class="btn-primary-wide" id="previewUploadBtn" onclick="previewSelectedExcel()" disabled><i class="bi bi-search"></i> Periksa dan Pratinjau</button>
          <div class="upload-note"><i class="bi bi-shield-check"></i><span>Excel dibaca sementara saat upload. Data permanen disimpan dalam satu tab DATA_REFERENSI di Database Spreadsheet.</span></div>
        </article>
        <article class="surface-card upload-guide-card"><p class="eyebrow">FORMAT YANG DIDUKUNG</p><h3>Struktur workbook</h3><ul class="check-list"><li><i class="bi bi-check-circle"></i> Sheet bernama <b>Data</b></li><li><i class="bi bi-check-circle"></i> 15 kolom indikator sesuai workbook sumber</li><li><i class="bi bi-check-circle"></i> Kode toko unik dalam satu periode</li><li><i class="bi bi-check-circle"></i> Total Order = On Time + Late</li><li><i class="bi bi-check-circle"></i> Kolom persentase dapat dibaca sebagai angka atau format persen</li></ul><div class="guide-warning"><i class="bi bi-info-circle"></i><span>Jika tanggal laporan sudah pernah diunggah, data pada tanggal tersebut langsung diperbarui. Tidak ada penguncian tanggal atau tab arsip baru.</span></div></article>
      </div>
      <div id="uploadPreview" class="surface-card preview-card hidden"><div class="card-heading"><div><p class="eyebrow">IMPORT VALIDATION</p><h3>Pratinjau hasil pembacaan</h3></div><span id="previewStatus" class="status-pill">Menunggu</span></div><div id="previewSummary"></div><div id="previewTable"></div><div id="previewErrors" class="validation-list"></div><div class="preview-actions"><button class="btn-outline" onclick="resetUploadPreview()">Batal</button><button class="btn-primary" id="commitUploadBtn" onclick="commitSelectedExcel()" disabled>Simpan / Perbarui Data</button></div></div>
    </section>`;
}

function buildMastersPage_() {
  return `
    <section class="page-shell" id="mastersPage">
      <div class="page-heading"><div><p class="eyebrow">REFERENCE DATA</p><h1>Master Data</h1><p class="muted">Referensi toko berasal dari sheet Data workbook terbaru. Konfigurasi indikator disimpan terpisah dari data toko.</p></div></div>
      <div class="tabs-line"><button class="tab-button active" data-master-tab="stores" onclick="switchMasterTab('stores')">Master Toko</button><button class="tab-button" data-master-tab="metrics" onclick="switchMasterTab('metrics')">Master Indikator</button></div>
      <div id="masterStoresPanel" class="master-panel surface-card"><div class="master-toolbar"><div><h3>Referensi Toko</h3><p>Hanya baca. Perbarui toko melalui Upload Excel.</p></div><button class="btn-primary" onclick="navigateTo('upload')"><i class="bi bi-cloud-arrow-up"></i> Perbarui Excel</button></div><div id="masterStoresTable"></div></div>
      <div id="masterMetricsPanel" class="master-panel surface-card hidden"><div class="master-toolbar"><div><h3>Konfigurasi Indikator</h3><p>Atur satuan, arah performa, target, dan metode agregasi.</p></div><button class="btn-primary" onclick="openIndicatorEditor()"><i class="bi bi-plus-lg"></i> Tambah Indikator</button></div><div id="masterMetricsTable"></div></div>
    </section>`;
}

function buildSettingsPage_() {
  return `
    <section class="page-shell" id="settingsPage">
      <div class="page-heading"><div><p class="eyebrow">APPLICATION CONTROL</p><h1>Pengaturan</h1><p class="muted">Kelola akses Admin dan preferensi tampilan aplikasi.</p></div></div>
      <div class="settings-grid">
        <article class="surface-card settings-card"><div class="settings-card-heading"><i class="bi bi-shield-lock"></i><div><h3>Keamanan Akun</h3><p>Ubah username dan password Admin.</p></div></div><form id="passwordForm" onsubmit="submitPasswordChange(event)"><label class="field-label" for="adminUsername">Username baru</label><input class="form-control-dark" type="text" id="adminUsername" autocomplete="username" minlength="6" pattern="[A-Za-z0-9]{6,}" required><small class="field-help">Minimal 6 karakter. Gunakan huruf dan angka tanpa spasi.</small><label class="field-label" for="currentPassword">Password saat ini untuk verifikasi</label><input class="form-control-dark" type="password" id="currentPassword" autocomplete="current-password" required><label class="field-label" for="newPassword">Password baru (opsional)</label><input class="form-control-dark" type="password" id="newPassword" autocomplete="new-password" minlength="6" pattern="[A-Za-z0-9]{6,}" placeholder="Kosongkan jika tidak ingin mengubah password"><small class="field-help">Jika diubah, minimal 6 karakter dan gunakan huruf serta angka tanpa spasi.</small><label class="field-label" for="confirmPassword">Ulangi password baru</label><input class="form-control-dark" type="password" id="confirmPassword" autocomplete="new-password" minlength="6" pattern="[A-Za-z0-9]{6,}" placeholder="Ulangi password baru"><button class="btn-primary" type="submit">Simpan perubahan akun</button></form></article>
        <article class="surface-card settings-card"><div class="settings-card-heading"><i class="bi bi-palette2"></i><div><h3>Tampilan</h3><p>Pilih tema yang nyaman digunakan.</p></div></div><div class="theme-choice"><div><b>Graphite Dark</b><small>Tema utama DASHBOARD IKTS.</small></div><button class="switch-control" id="themeSwitch" onclick="toggleTheme()" aria-label="Ganti tema"><span></span></button></div><div class="settings-info"><i class="bi bi-info-circle"></i><span>Preferensi tema tersimpan pada perangkat yang digunakan.</span></div></article>
        <article class="surface-card settings-card"><div class="settings-card-heading"><i class="bi bi-database-check"></i><div><h3>Status Sistem</h3><p>Informasi penyimpanan aplikasi.</p></div></div><div id="systemStatus" class="system-status">Memeriksa sumber Excel...</div></article>
      </div>
    </section>`;
}

