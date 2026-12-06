/**
 * OTAK KEDUA - backend di Google Apps Script
 *
 * Pasang di Google Sheet kamu: Extensions > Apps Script, paste seluruh file ini.
 * Langkah lengkap ada di README.md.
 *
 * Cara kerja sync:
 * - Setiap baris punya `rev` (nomor urut naik yang diberikan SERVER), jadi sync tidak
 *   bergantung pada jam HP/laptop kamu.
 * - Client kirim perubahan lokal + `since` (rev terakhir yang dia punya).
 * - Server terapkan perubahan (yang `updated`-nya lebih baru menang), lalu balikin
 *   semua baris dengan rev > since.
 */

var SHEET_NAME = 'items';
var COLS = ['id', 'type', 'title', 'url', 'desc', 'image', 'favicon', 'site', 'tags', 'content',
            'pinned', 'done', 'archived', 'deleted', 'created', 'updated', 'rev',
            'board', 'col', 'ord']; // v1.1: board kanban. Ditaruh di akhir supaya sheet lama tetap valid.
var NUM_COLS = ['pinned', 'done', 'archived', 'deleted', 'created', 'updated', 'rev', 'ord'];
var MAX_CELL = 45000; // batas sel Google Sheets 50.000 karakter
var IDX = {};
COLS.forEach(function (c, i) { IDX[c] = i; });

/** JALANKAN SEKALI dari editor (aman dijalankan ulang saat update versi: header ditambah, data tidak disentuh). Membuat tab `items` dan mencetak SECRET di Execution log. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  sh.getRange(1, 1, sh.getMaxRows(), COLS.length).setNumberFormat('@'); // teks polos: tidak ada auto-format tanggal/rumus
  sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold');
  sh.setFrozenRows(1);

  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('SECRET');
  if (!secret) {
    secret = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('SECRET', secret);
  }
  if (!props.getProperty('REV')) props.setProperty('REV', '0');
  Logger.log('SECRET kamu (isi ke Vercel sebagai APPS_SCRIPT_SECRET):\n' + secret);
}

/** Cetak ulang SECRET kalau lupa. */
function showSecret() {
  Logger.log(PropertiesService.getScriptProperties().getProperty('SECRET'));
}

function doGet() {
  return json_({ ok: true, app: 'otak-kedua', hint: 'Endpoint ini dipanggil lewat POST dari server Vercel.' });
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
    if (!secret || body.secret !== secret) return json_({ ok: false, error: 'unauthorized', message: 'SECRET tidak cocok.' });
    if (body.action === 'ping') return json_({ ok: true, pong: true, rows: Math.max(0, sheet_().getLastRow() - 1) });
    if (body.action === 'sync') return json_(sync_(body));
    return json_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    return json_({ ok: false, error: 'exception', message: String((err && err.message) || err) });
  }
}

function sync_(p) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sh = sheet_();
    var props = PropertiesService.getScriptProperties();
    var rev = Number(props.getProperty('REV') || 0);

    var lastRow = sh.getLastRow();
    var values = lastRow > 1 ? sh.getRange(2, 1, lastRow - 1, COLS.length).getValues() : [];
    var index = {};
    values.forEach(function (r, i) { if (r[IDX.id]) index[r[IDX.id]] = i; });

    var firstNew = values.length;
    var touched = {};

    (p.changes || []).forEach(function (ch) {
      if (!ch || !ch.id) return;
      var i = index[ch.id];
      if (i !== undefined) {
        var cur = Number(values[i][IDX.updated]) || 0;
        if ((Number(ch.updated) || 0) < cur) return; // perubahan basi (dari perangkat offline lama)
        rev++;
        values[i] = toRow_(ch, rev);
        touched[i] = true;
      } else {
        rev++;
        values.push(toRow_(ch, rev));
        index[ch.id] = values.length - 1;
      }
    });

    // tulis baris baru sekaligus
    if (values.length > firstNew) {
      sh.getRange(firstNew + 2, 1, values.length - firstNew, COLS.length).setValues(values.slice(firstNew));
    }
    // tulis baris lama yang berubah
    var changed = Object.keys(touched).map(Number).filter(function (i) { return i < firstNew; });
    if (changed.length > 30) {
      sh.getRange(2, 1, firstNew, COLS.length).setValues(values.slice(0, firstNew));
    } else {
      changed.forEach(function (i) { sh.getRange(i + 2, 1, 1, COLS.length).setValues([values[i]]); });
    }
    props.setProperty('REV', String(rev));

    var since = Number(p.since) || 0;
    var items = [];
    values.forEach(function (r) {
      if (r[IDX.id] && (Number(r[IDX.rev]) || 0) > since) items.push(fromRow_(r));
    });
    return { ok: true, rev: rev, items: items };
  } finally {
    lock.releaseLock();
  }
}

/** Opsional: hapus permanen baris yang sudah di-delete lebih dari 30 hari. Jalankan manual. */
function purgeDeleted() {
  var sh = sheet_();
  var last = sh.getLastRow();
  if (last < 2) return;
  var cutoff = Date.now() - 30 * 24 * 3600 * 1000;
  var values = sh.getRange(2, 1, last - 1, COLS.length).getValues();
  for (var i = values.length - 1; i >= 0; i--) {
    if (Number(values[i][IDX.deleted]) === 1 && Number(values[i][IDX.updated]) < cutoff) sh.deleteRow(i + 2);
  }
}

function sheet_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sh) throw new Error('Tab "items" belum ada. Jalankan fungsi setup() dulu.');
  return sh;
}

function toRow_(c, rev) {
  return COLS.map(function (k) {
    var v = c[k];
    if (k === 'tags') v = (Array.isArray(v) ? v : []).join(',');
    else if (k === 'rev') v = rev;
    else if (NUM_COLS.indexOf(k) >= 0) v = Number(v) || 0;
    else v = v == null ? '' : String(v);
    v = String(v);
    return v.length > MAX_CELL ? v.slice(0, MAX_CELL) : v;
  });
}

function fromRow_(r) {
  var o = {};
  COLS.forEach(function (k, i) {
    var v = r[i];
    if (k === 'tags') o.tags = String(v || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    else if (NUM_COLS.indexOf(k) >= 0) o[k] = Number(v) || 0;
    else o[k] = v == null ? '' : String(v);
  });
  delete o.rev;
  return o;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
