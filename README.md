# Campus Lost & Found

Aplikasi web untuk memantau barang hilang dan temuan di area kampus.

| Bagian | Teknologi | Folder |
|---|---|---|
| Frontend | HTML, CSS, JavaScript (ES modules), tanpa build tool | [`frontend/`](frontend/) |
| Backend | Go (standard library saja), data di file JSON | [`backend/`](backend/) |
| Komunikasi | HTTP REST, JSON (`fetch`) | |

## Menjalankan secara lokal

Yang dibutuhkan: Go 1.22 atau lebih baru, Python 3 (atau server statis apa pun) dan browser.

**1. Backend** (http://localhost:8080)

```bash
cd backend
go run .
```

Data dibaca dari dan ditulis ke `backend/data/items.json` (12 barang contoh) dan `backend/data/users.json`
(dibuat otomatis saat ada yang mendaftar). Opsional: `PORT` (default `8080`) dan `DATA_DIR` (default `data`).

**2. Frontend** (http://localhost:5500)

```bash
cd frontend
python3 -m http.server 5500
```

Atau pakai ekstensi Live Server di VS Code (port 5500). Frontend harus dibuka lewat HTTP, bukan `file://`,
karena memakai ES modules. Alamat backend diatur di [`frontend/js/config.js`](frontend/js/config.js).

**3. Tes backend**

```bash
cd backend
go test ./...
```

## API

Semua backend ada di satu file, [`backend/main.go`](backend/main.go). Frontend memanggilnya lewat HTTP
(`fetch`) dengan data JSON. Error berbentuk `{"error": "pesan"}`.

| Method | Path | Keterangan |
|---|---|---|
| GET | `/api/items?q=&page=1&limit=10` | Daftar barang, terbaru dulu: `{items, total, page, limit}` |
| GET | `/api/items/{id}` | Satu barang, `404` bila tidak ada |
| POST | `/api/items` | Tambah barang; ID (`TM-xxxx`) dibuat otomatis |
| PUT | `/api/items/{id}` | Ubah barang |
| DELETE | `/api/items/{id}` | Hapus barang |
| POST | `/api/register` | `{name, nim, email, password}` → `201 {user}`, `409` bila email sudah terdaftar |
| POST | `/api/login` | `{email, password}` → `{user}`, `401` bila salah |

Isi barang: `name`, `category`, `location`, `found_at` (YYYY-MM-DD), `description`, `status` (`found`/`claimed`),
`photo_url`. `name`, `location` dan `found_at` wajib diisi.

Login dibuat sederhana: tanpa token. Server hanya mengecek email dan kata sandi lalu mengembalikan data user,
dan frontend menyimpannya di `localStorage`. Karena itu endpoint tambah/ubah/hapus barang tidak dikunci di
server; cocok untuk tugas, tapi perlu ditambah autentikasi sebelum dipakai sungguhan. Kata sandi disimpan
sebagai hash SHA-256, tidak sebagai teks asli.

Contoh:

```bash
curl "http://localhost:8080/api/items?q=biru"
curl -X POST http://localhost:8080/api/items \
  -d '{"name":"Topi Merah","category":"Pakaian","location":"Lapangan","found_at":"2026-12-02"}'
curl -X DELETE http://localhost:8080/api/items/TM-8822
```

## Halaman frontend

| Halaman | File | Alur |
|---|---|---|
| Beranda | `index.html` | Hero, grid kartu barang, tombol Muat Lebih Banyak Barang |
| Hasil pencarian | `cari.html?q=` | Beranda → ketik di search bar → hasil (grid kartu) → detail barang |
| Detail barang | `detail.html?id=` | Beranda → klik kartu → detail dan cara mengambil barang |
| Daftar / Masuk | `daftar.html`, `masuk.html` | Klik "Daftar" → form registrasi → Masuk → kembali ke halaman sebelumnya |

"Lapor Barang" di navbar belum punya halaman: tombol itu meminta masuk lalu menampilkan pesan "segera hadir".
Fungsi untuk menambah, mengubah dan menghapus barang sudah tersedia di `api.items.create/update/remove`
([`frontend/js/api.js`](frontend/js/api.js)).

## Struktur folder

```
frontend/
  index.html cari.html detail.html masuk.html daftar.html
  css/            tokens.css (warna, font, spacing 8px, radius) · components.css · pages.css
  js/             config.js · api.js (klien HTTP) · auth.js (user yang login) · page.js · forms.js · utils.js
  js/components/  navbar, searchbar, button, card, footer, toast, itemlist
  js/pages/       satu skrip per halaman
backend/
  main.go         seluruh API: CRUD barang, daftar, login, baca/tulis JSON, CORS
  main_test.go    tes
  data/           items.json, users.json
  uploads/items/  foto barang (lihat uploads/CREDITS.md)
```

## Desain

Mengikuti tabel ketentuan tugas: warna `#2383E2`, `#F7F6F3`, `#FFFFFF`, `#37352F`; font Inter (teks)
dan Poppins (judul); spacing kelipatan 8px; radius tombol dan input 8px, kartu 12px; komponen reusable
Button, Card, Search Bar, Nav Bar, Footer. Grid kartu 5 kolom di desktop, 4/3/2 kolom di layar lebih kecil.

## Hosting di GitHub

- **Frontend → GitHub Pages.** Workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) men-deploy
  folder `frontend/` setiap ada push ke `main`. Aktifkan sekali di *Settings → Pages → Source: GitHub Actions*.
- **Backend** tidak bisa berjalan di GitHub Pages (Pages hanya menyajikan file statis). Jalankan di server
  lain (VM, Render, Railway, dan sebagainya), lalu ubah `DEFAULT_API_BASE` di `frontend/js/config.js`
  ke alamat backend (harus `https://` karena Pages memakai HTTPS).
- Workflow [`.github/workflows/backend.yml`](.github/workflows/backend.yml) menjalankan `go vet` dan `go test`
  setiap ada perubahan di `backend/`.

## Foto

Foto barang adalah foto stok pengganti dari Wikimedia Commons (CC0, CC BY, CC BY-SA, domain publik).
Daftar pembuat dan lisensinya ada di [`backend/uploads/CREDITS.md`](backend/uploads/CREDITS.md), dan halaman
detail menampilkan kreditnya. Ganti dengan foto barang asli saat aplikasi dipakai sungguhan.
