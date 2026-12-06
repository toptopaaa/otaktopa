# Otak Kedua

Dashboard pribadi untuk menyimpan link, catatan, dan tugas di satu tempat. Selain itu ada **Board kanban** (seret kartu antar kolom, mulus di HP) untuk memantau apa saja. Link yang kamu tempel otomatis jadi kartu dengan gambar preview, judul, dan deskripsi. Video YouTube, lagu Spotify, peta, dan Google Docs bisa diputar langsung di dalam app.

- Frontend: Vite, React, Tailwind v4, PWA (bisa di-install, jalan offline)
- Hosting: Vercel (gratis, deploy otomatis dari GitHub)
- Database: Google Sheet milikmu sendiri, lewat Apps Script
- Pola data: local-first. App membaca dari penyimpanan di perangkat, jadi terbuka instan. Sinkron ke Google Sheet berjalan di belakang layar.

## Cara kerja

```
 HP / Laptop (PWA)
 ├─ IndexedDB  <- semua item, dibaca instan (0 detik tunggu)
 └─ sync di latar belakang
        │  POST /api/sync    (header x-app-key)
        ▼
 Vercel Functions            <- menyimpan rahasia, cek App Key
 ├─ /api/sync    -> meneruskan ke Apps Script
 └─ /api/unfurl  -> ambil judul, deskripsi, gambar dari sebuah link
        │
        ▼
 Google Apps Script  ->  Google Sheet (tab "items")
```

Kenapa lewat Vercel dulu dan tidak langsung ke Apps Script: URL Apps Script dan SECRET tidak ikut terbawa ke browser, dan semua endpoint dijaga satu App Key.

Apps Script itu lambat (1 sampai 3 detik). Karena itu tampilan utama tidak pernah menunggu dia. Menyimpan item langsung muncul, lalu dikirim belakangan. Kalau offline, perubahan mengantre dan terkirim saat online lagi.

## Update dari versi 1.0 ke 1.1 (Board)

Versi 1.1 menambah tiga kolom di Google Sheet (`board`, `col`, `ord`). Data lamamu aman dan tidak disentuh. Lakukan sekali:

1. Buka Apps Script, ganti seluruh isi `Code.gs` dengan file `apps-script/Code.gs` yang baru.
2. Jalankan fungsi **setup** sekali lagi. Aman diulang: hanya menambah header kolom baru, SECRET tidak berubah.
3. **Deploy > Manage deployments > ikon pensil > Version: New version > Deploy.** URL tetap sama, jadi env di Vercel tidak perlu diubah.
4. `git push` kode baru, Vercel otomatis deploy. Buka app, tutup sepenuhnya, buka lagi supaya PWA memuat versi baru.

Belum pernah setup? Lewati bagian ini dan ikuti langkah di bawah.

## Setup dari nol (sekitar 15 menit)

### 1. Siapkan Google Sheet dan Apps Script

1. Buka https://sheets.new, beri nama bebas, misalnya `Otak Kedua DB`.
2. Menu **Extensions > Apps Script**.
3. Hapus isi `Code.gs`, lalu tempel seluruh isi file `apps-script/Code.gs` dari project ini. Klik Save.
4. Di dropdown fungsi (atas editor) pilih **setup**, klik **Run**. Pertama kali akan minta izin: pilih akun, lalu **Advanced > Go to ... (unsafe) > Allow**. Ini aman karena script-nya milikmu sendiri.
5. Buka **Execution log** (bawah editor). Salin nilai `SECRET kamu ...`. Ini nanti jadi `APPS_SCRIPT_SECRET`. Lupa? Jalankan fungsi `showSecret`.
6. Klik **Deploy > New deployment**. Ikon gir > pilih **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Klik Deploy, lalu salin **Web app URL** (berakhiran `/exec`). Ini nanti jadi `APPS_SCRIPT_URL`.

Setiap kali kamu mengubah kode Apps Script, deploy ulang: **Deploy > Manage deployments > ikon pensil > Version: New version > Deploy**. URL tetap sama.

### 2. Buat App Key

App Key adalah kata sandi untuk masuk ke app kamu. Buat yang panjang dan acak:

```bash
openssl rand -hex 16
```

Tanpa openssl, pakai password generator apa saja dengan panjang minimal 24 karakter. Simpan, nanti dipakai dua kali (di Vercel dan di Pengaturan app).

### 3. Push ke GitHub

```bash
cd otak-kedua
git init
git add .
git commit -m "otak kedua"
git branch -M main
git remote add origin https://github.com/USERNAME/otak-kedua.git
git push -u origin main
```

Pakai repo **private**. Isi `.env` tidak ikut ter-commit (sudah di `.gitignore`).

### 4. Deploy ke Vercel

1. https://vercel.com/new, impor repo `otak-kedua`.
2. Framework otomatis terdeteksi sebagai **Vite**. Biarkan default.
3. Buka **Environment Variables**, isi tiga nilai:

| Nama | Isi |
|---|---|
| `APP_KEY` | App Key dari langkah 2 |
| `APPS_SCRIPT_URL` | Web app URL dari langkah 1 (berakhiran `/exec`) |
| `APPS_SCRIPT_SECRET` | SECRET dari langkah 1 |

4. Klik **Deploy**. Selesai dalam satu menit. Setiap `git push` berikutnya otomatis deploy ulang.

### 5. Hubungkan app

1. Buka alamat Vercel kamu.
2. Klik ikon pengaturan (kanan atas, ada titik kuning kalau belum diisi).
3. Isi **App Key**, klik **Simpan key**, lalu **Tes koneksi**. Harus muncul "Terhubung ke Google Sheets".
4. Tempel link pertamamu di kolom atas.

Cek ke Google Sheet: tab `items` sekarang berisi barismu.

## Menyimpan cepat dari mana saja

**Android (paling enak).** Buka app di Chrome, menu titik tiga, **Instal aplikasi**. Setelah ter-install, "Otak Kedua" muncul di menu **Bagikan** semua aplikasi. Bagikan link dari YouTube, Chrome, Twitter, atau apa pun, dan tersimpan otomatis.

**iPhone.** iOS belum mendukung share target untuk PWA, jadi pakai Shortcuts:
1. Buka Shortcuts, buat shortcut baru bernama `Simpan ke Otak`.
2. Di pengaturan shortcut, aktifkan **Show in Share Sheet** dan terima **URLs**.
3. Tambah aksi **Text** dengan isi `https://ALAMAT-KAMU.vercel.app/?url=` lalu tambahkan variabel **Shortcut Input** di belakangnya.
4. Tambah aksi **Open URLs** dengan input dari Text tadi.

Alamat siap salin juga ada di Pengaturan.

**Desktop.** Di Pengaturan ada kode bookmarklet. Buat bookmark baru, tempel kode itu sebagai alamatnya. Klik bookmark di halaman mana pun untuk menyimpannya.

## Board kanban

Menu **Board** di sidebar (di HP: chip Board). Satu klik membuat board dari template: **Ide konten** (Ide, Dikerjakan, Siap, Terbit), **Proyek**, **Baca nanti**, atau **Board baru**. Bisa punya banyak board.

- **Kartu bisa apa saja**: link (dengan gambar preview), catatan, atau tugas. Satu item hanya ada di satu board, dan tetap muncul di Dashboard, pencarian, dan tag.
- **Menambah kartu**: tombol "Tambah kartu" di bawah tiap kolom (Enter lagi dan lagi untuk memasukkan banyak), atau kolom simpan di atas (saat di halaman board, kartunya masuk kolom pertama). Tempel link dan preview gambarnya muncul otomatis.
- **Ambil dari simpanan**: pilih banyak item yang sudah kamu simpan, masukkan sekaligus ke kolom tertentu.
- **Seret**: di komputer, seret kartunya langsung. Di HP, seret lewat **ikon titik-titik (⋮⋮)** di pojok kartu. Menggeser jari di bagian lain kartu tetap menggulir halaman, jadi tidak ada seret tidak sengaja. Dekatkan kartu ke tepi layar untuk menggulir ke kolom lain.
- **Kolom**: klik nama untuk ganti nama, menu titik tiga untuk geser kiri/kanan dan hapus (kartunya pindah ke kolom sebelah), tombol "+ Kolom" di ujung kanan untuk menambah.
- **Tanpa seret** (keyboard atau lebih suka menu): buka kartunya, lalu pilih Board dan Kolom di panel detail.
- **Saring kartu**: kolom di atas board menyaring berdasarkan judul, tag, isi, atau situs.
- Urutan kartu ikut tersinkron ke semua perangkat.

## Cara pakai

Kolom simpan di atas pintar membaca isinya:

| Kamu tulis | Hasilnya |
|---|---|
| Tempel satu link (kolom kosong) | Langsung tersimpan sebagai kartu link |
| `https://... #riset #ide` | Link dengan dua tag |
| Beberapa link, satu per baris | Satu item per link |
| `Tulis apa saja` | Catatan, baris pertama jadi judul |
| `t: telepon supplier #ops` | Tugas |
| Link plus teks di sekitarnya | Link, dan teksnya jadi catatan |

Link yang sama tidak disimpan dua kali. Parameter pelacak (`utm_*`, `fbclid`, dan sejenisnya) dibuang otomatis.

**Dashboard** menampilkan: Kotak masuk (item tanpa tag, supaya kamu ingat merapikannya), Disematkan, Tugas belum selesai, Terbaru, dan daftar tag.

**Catatan** mendukung Markdown ringan: `# judul`, `**tebal**`, `- daftar`, `- [ ] checklist` (bisa dicentang langsung di mode Lihat), `` `kode` ``, dan link.

**Pintasan:**

| Tombol | Fungsi |
|---|---|
| `Ctrl K` / `Cmd K` | Cari di semua item (judul, tag, isi, domain) |
| `/` | Fokus ke kolom simpan |
| `Esc` | Tutup panel |
| Panah atas/bawah, Enter | Navigasi hasil pencarian |

**Embed yang didukung:** YouTube (termasuk Shorts dan waktu mulai `?t=`), Vimeo, Spotify, SoundCloud, Google Maps, Google Docs/Sheets/Slides/Drive, Figma, Loom, Instagram, CodePen, PDF, gambar, dan video langsung. Link lain tampil sebagai kartu dengan gambar preview. Embed baru dimuat saat kamu klik "Tampilkan ... di sini", jadi dashboard tetap ringan.

## Struktur folder

```
otak-kedua/
├─ api/                    Serverless function Vercel
│  ├─ sync.js              Proxy ke Apps Script
│  ├─ unfurl.js            Ambil preview sebuah link
│  └─ _lib/                guard (App Key), meta (parser HTML), safefetch (anti SSRF)
├─ apps-script/Code.gs     Backend Google Sheets
├─ public/                 Ikon PWA
├─ src/
│  ├─ lib/                 store (state + sync), board (kolom, urutan), db, embed, api, util
│  └─ components/          Tampilan (BoardView = kanban dan seret-lepas)
├─ vite.config.js          Vite + PWA + share target
├─ vercel.json             Cache header dan batas waktu function
└─ .env.example
```

## Kolom di Google Sheet (tab `items`)

`id, type, title, url, desc, image, favicon, site, tags, content, pinned, done, archived, deleted, created, updated, rev, board, col, ord`

- `type`: `link`, `note`, `task`, atau `board` (satu baris per board; daftar kolomnya disimpan sebagai JSON di kolom `content`)
- `board`, `col`, `ord`: board dan kolom tempat sebuah kartu berada, dan urutannya di kolom itu (angka, boleh pecahan)
- `tags`: dipisah koma
- `rev`: nomor urut yang diberikan server tiap ada perubahan. Dipakai untuk sync, jangan diubah manual.
- Menghapus item di app hanya menandai `deleted = 1`. Mau dibersihkan permanen? Jalankan fungsi `purgeDeleted` di Apps Script (menghapus yang sudah dihapus lebih dari 30 hari).
- Kamu boleh membaca, mengurutkan, atau membuat grafik di Sheet. Kalau mengedit baris langsung di Sheet, naikkan nilai `updated` dan `rev` supaya perangkat lain ikut menarik perubahannya.

## Jalan di komputer sendiri

```bash
npm install
cp .env.example .env.local     # isi tiga nilainya
npx vercel dev                 # frontend + /api sekaligus (login Vercel sekali)
```

`npm run dev` saja hanya menjalankan tampilan. App tetap jalan secara lokal, tapi sync dan preview link tidak aktif karena `/api` tidak ada.

`npm run build` lalu `npm run preview` untuk mencoba versi produksi.

## Kalau ada masalah

| Gejala | Penyebab dan solusi |
|---|---|
| Titik merah "App Key salah" | Isi di Pengaturan harus persis sama dengan `APP_KEY` di Vercel. Setelah mengubah env di Vercel, lakukan Redeploy. |
| "Apps Script tidak mengembalikan JSON" | Deployment belum diset **Execute as: Me** dan **Anyone**, atau kamu belum deploy versi baru setelah mengubah kode. |
| "Tab items belum ada" | Jalankan fungsi `setup` di Apps Script. |
| "SECRET tidak cocok" | `APPS_SCRIPT_SECRET` di Vercel beda dengan yang dicetak `setup` / `showSecret`. |
| "Hanya lokal (backend belum diatur)" | `APPS_SCRIPT_URL` atau `APPS_SCRIPT_SECRET` belum diisi di Vercel. |
| Link tersimpan tapi tanpa gambar | Sebagian situs memblokir bot atau memuat tag preview lewat JavaScript. Coba tombol **Muat ulang preview** di detail, atau isi judul manual. |
| Menu Bagikan di Android tidak muncul | App harus di-install dulu (bukan sekadar bookmark). Hapus dan install ulang kalau baru mengubah manifest. |
| Kartu board tidak mau terseret di HP | Seret lewat ikon titik-titik (⋮⋮) di pojok kartu, bukan badan kartunya. Ikon itu hanya tampil di layar sentuh. |
| Board kosong setelah update ke 1.1 | Kolom `board`, `col`, `ord` belum ada di Sheet. Ikuti bagian "Update dari versi 1.0" di atas. |
| Tampilan lama setelah deploy | PWA memperbarui diri saat dibuka kedua kali. Tutup app sepenuhnya lalu buka lagi. |
| Sync lambat saat pertama kali | Normal. Apps Script butuh beberapa detik untuk bangun. Tampilan tidak menunggu. |

## Batas yang perlu kamu tahu

"Gratis tanpa limit" tidak ada yang benar-benar begitu. Untuk satu orang, semuanya jauh di bawah batas:

- **Vercel Hobby**: hanya untuk penggunaan pribadi non-komersial. Ada kuota bulanan function dan bandwidth, cek halaman limits Vercel.
- **Apps Script**: ada kuota harian waktu eksekusi dan jumlah request. Sync hanya terjadi saat ada perubahan, saat app dibuka, dan tiap 60 detik selama tab terlihat.
- **Google Sheets**: 10 juta sel per file dan 50.000 karakter per sel. Catatan yang lebih panjang dari 45.000 karakter dipotong.
- **Satu item, satu penulis**: kalau dua perangkat mengedit item yang sama bersamaan, yang `updated`-nya lebih baru menang. Teks tidak digabung.
- **App Key** dijaga lewat pencocokan sederhana. Pakai yang panjang. Kalau mau lebih ketat, aktifkan rate limit di Vercel Firewall.
- Gambar preview diambil langsung dari situs asal dan tidak disimpan offline. Teks dan data tetap tersedia offline.
- `/api/unfurl` menolak alamat internal (localhost, jaringan privat), port selain 80/443, dan membatasi redirect.

## Ide pengembangan

- Ringkasan otomatis tiap link dengan Claude API (tambah satu function `/api/summarize`)
- Simpan gambar preview ke Vercel Blob supaya tahan offline dan tidak kena blokir hotlink
- Tanggal tenggat dan prioritas di kartu board
- Ganti nama dan gabung tag
- Mode baca (ekstrak isi artikel) untuk link panjang
- Relasi antar item dengan sintaks `[[judul]]`
