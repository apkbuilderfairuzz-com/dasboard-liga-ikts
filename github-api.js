/* Adapter GitHub Pages: antarmuka google.script.run tetap kompatibel dengan kode lama. */
'use strict';
const IKTSConnection = (() => {
  const config = window.IKTS_CONFIG || {};
  const actions = new Set(['doLogin','doLogout','checkSession','getDashboardData','getDataRows',
    'getHistoryData','comparePeriods','getMasterData','getSystemStatus','saveIndicator','archiveIndicator',
    'changeAdminCredentials','previewExcel','commitExcelImport','exportReport','exportDashboardImage']);
  const pages = new Set(['login','dashboard','data','ranking','upload','masters','settings']);
  const key = 'ikts-github-url:' + location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
  const validURL = v => /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(String(v || '').trim());
  const fixed = String(config.GAS_URL || '').trim();
  let local = '';
  try { local = localStorage.getItem(key) || ''; } catch (_) {}
  let endpoint = validURL(fixed) ? fixed : (!fixed && validURL(local) ? local : '');
  let transportPromise = null;
  let bridge = null;
  const apiVersion = 'IKTS-GITHUB-1.1.1';
  function updateLogin() {
    const group = document.getElementById('githubConnection');
    if (!group) return;
    const text = document.getElementById('githubConnectionText');
    const button = document.getElementById('githubEndpointButton');
    if (endpoint && fixed) { group.hidden = true; return; }
    group.hidden = false;
    text.textContent = endpoint ? 'URL GAS tersimpan untuk browser ini.' :
      fixed ? 'URL config.js tidak valid. Hubungi admin.' : 'Atur URL deployment GAS sebelum login.';
    button.hidden = Boolean(fixed);
  }
  function configure() {
    if (fixed) return;
    const value = window.prompt('Masukkan URL Web App Google Apps Script yang berakhir /exec.\nGunakan deployment milik Anda.', endpoint);
    if (value === null) return;
    const next = value.trim().replace(/\/$/, '');
    if (!validURL(next)) { window.alert('URL tidak valid. Contoh: https://script.google.com/macros/s/ID_DEPLOYMENT/exec'); return; }
    // Pergantian URL selalu dari halaman login, tanpa token yang sedang digunakan.
    if (typeof AppState !== 'undefined' && AppState.sessionToken) return;
    if (bridge) { bridge.close(); bridge = null; }
    endpoint = next; transportPromise = null;
    try { localStorage.setItem(key, next); } catch (_) {}
    updateLogin();
  }
  async function http(action, args, timeout) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      // text/plain adalah permintaan CORS sederhana. Google menangani redirect ContentService.
      const reply = await fetch(endpoint, {method:'POST', mode:'cors', redirect:'follow',
        credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer',
        headers:{'Content-Type':'text/plain;charset=UTF-8'},
        body:JSON.stringify({action,args}), signal:controller.signal});
      if (!reply.ok) throw new Error('Server GAS mengembalikan HTTP ' + reply.status + '.');
      const result = await reply.json();
      if (!result || typeof result.success !== 'boolean') throw new Error('Respons GAS tidak sesuai API IKTS.');
      return result;
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('Waktu menunggu respons GAS habis.');
      throw err;
    } finally { clearTimeout(timer); }
  }
  const googleOrigin = origin => /^https:\/\/(?:script\.google\.com|script\.googleusercontent\.com|[a-z0-9-]+-script\.googleusercontent\.com)$/i.test(origin);
  function openBridge() {
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('');
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.title = 'Koneksi Google Apps Script';
    frame.referrerPolicy = 'no-referrer';
    let peer = null, peerOrigin = '', counter = 0, closed = false;
    const pending = new Map();
    let resolveReady, rejectReady;
    const ready = new Promise((resolve,reject) => {resolveReady=resolve;rejectReady=reject;});
    const startup = setTimeout(() => {rejectReady(new Error('Bridge GAS tidak dapat dibuka.')); close();}, 20000);
    function onMessage(e) {
      const m = e.data;
      if (!m || m.channel !== 'IKTS_GITHUB' || m.nonce !== nonce || !googleOrigin(e.origin)) return;
      if (m.kind === 'ready' && !peer) {
        peer=e.source; peerOrigin=e.origin; clearTimeout(startup); resolveReady();
        return;
      }
      if (e.source !== peer || e.origin !== peerOrigin) return;
      const p = pending.get(m.id);
      if (!p || !['result','error'].includes(m.kind)) return;
      pending.delete(m.id); clearTimeout(p.timer);
      if (m.kind === 'error') p.reject(new Error(m.error || 'Bridge GAS gagal.'));
      else if (m.result && typeof m.result.success === 'boolean') p.resolve(m.result);
      else p.reject(new Error('Respons bridge GAS tidak valid.'));
    }
    function close() {
      if (closed) return;
      closed=true; clearTimeout(startup); window.removeEventListener('message',onMessage);
      rejectReady(new Error('Koneksi bridge ditutup.'));
      for (const p of pending.values()) {clearTimeout(p.timer);p.reject(new Error('Koneksi bridge ditutup.'));}
      pending.clear(); frame.remove();
    }
    window.addEventListener('message',onMessage);
    frame.src=endpoint+'?'+new URLSearchParams({iktsBridge:'1',origin:location.origin,nonce});
    document.body.appendChild(frame);
    return {close, async call(action,args,timeout) {
      await ready;
      if (closed) throw new Error('Bridge GAS ditutup.');
      return new Promise((resolve,reject)=>{
        const id=nonce+'-'+(++counter);
        const timer=setTimeout(()=>{pending.delete(id);reject(new Error('Waktu menunggu bridge GAS habis.'));},timeout);
        pending.set(id,{resolve,reject,timer});
        try {peer.postMessage({channel:'IKTS_GITHUB',nonce,kind:'rpc',id,request:{action,args}},peerOrigin);}
        catch(e){pending.delete(id);clearTimeout(timer);reject(e);}
      });
    }};
  }
  function isPing(r) { return r?.success === true && r?.data?.api === apiVersion; }
  function getTransport() {
    if (!endpoint) return Promise.reject(new Error('URL Web App GAS belum diatur atau tidak valid.'));
    if (!transportPromise) {
      transportPromise=(async()=>{
        if (config.TRANSPORT !== 'bridge') {
          try {
            if (isPing(await http('ping',[],12000))) return http;
          } catch (_) { /* Hanya ping yang boleh berpindah jalur otomatis. */ }
        }
        if (config.TRANSPORT !== 'http') {
          try {
            bridge=openBridge();
            if (isPing(await bridge.call('ping',[],12000))) return bridge.call;
          } catch (_) { /* Pesan panduan umum di bawah. */ }
          if (bridge) { bridge.close(); bridge=null; }
        }
        throw new Error('API IKTS belum terhubung. Periksa URL /exec, HybridAPI.gs versi GitHub, deployment New version, dan akses Anyone.');
      })().catch(e=>{transportPromise=null;throw e;});
    }
    return transportPromise;
  }
  async function call(action,args) {
    if (action === 'getPageContent') {
      const page=args[0];
      if (!pages.has(page)) return {success:false,html:'',message:'Halaman tidak tersedia.'};
      if (page !== 'login' && !args[1]?.sessionToken) return {success:false,html:'',message:'Silakan login kembali.'};
      return {success:true,html:buildPageHtml_(page),message:'OK'};
    }
    if (!actions.has(action)) throw new Error('Fungsi tidak tersedia.');
    const transport=await getTransport();
    const long = ['previewExcel','commitExcelImport','exportReport','exportDashboardImage'].includes(action);
    try { return await transport(action,args,long ? 360000 : 90000); }
    catch (err) {
      // Jangan kirim ulang operasi tanpa konfirmasi; respons dapat hilang setelah data tersimpan.
      if (bridge) { bridge.close(); bridge=null; }
      transportPromise=null;
      const message = long ? 'Respons server tidak diterima. Periksa riwayat/data pusat sebelum mencoba ulang.' :
        'Koneksi GAS gagal. Periksa internet dan deployment, lalu coba kembali.';
      throw new Error(message);
    }
  }
  return {call,configure,updateLogin};
})();
function iktsRunner(success,failure) {
  return new Proxy({}, {get(_target,name){
    if (name === 'withSuccessHandler') return fn=>iktsRunner(fn,failure);
    if (name === 'withFailureHandler') return fn=>iktsRunner(success,fn);
    return (...args)=>{IKTSConnection.call(name,args).then(
      result=>{if (success) success(result);},
      err=>{if (failure) failure({message:err.message});else console.error(err.message);}
    );};
  }});
}
const google = {script:{get run(){return iktsRunner(null,null);}}};
