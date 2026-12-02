# Campus Lost & Found

Aplikasi web untuk memantau barang hilang dan temuan di area kampus.

| Bagian | Teknologi | Folder |
|---|---|---|
| Frontend | HTML, CSS, JavaScript (ES modules), tanpa build tool | [`frontend/`](frontend/) |
| Backend | Go (`net/http`), SQLite, JWT | [`backend/`](backend/) |
| Komunikasi | HTTP REST, JSON (`fetch`) | |

## Menjalankan secara lokal

Yang dibutuhkan: Go 1.22 atau lebih baru, Python 3 (atau server statis apa pun) dan browser.

**1. Backend** (http://localhost:8080)

```bash
cd backend
go run ./cmd/server
```

Saat pertama jalan, server membuat `lostfound.db` dan mengisi 12 barang contoh.
Konfigurasi lewat environment variable, lihat [`backend/.env.example`](backend/.env.example):

| Variabel | Default | Keterangan |
|---|---|---|
| `PORT` | `8080` | Port HTTP |
| `DB_PATH` | `lostfound.db` | File database SQLite |
| `JWT_SECRET` | secret development | **Wajib diganti** di produksi |
| `ALLOWED_ORIGINS` | `http://localhost:5500,http://127.0.0.1:5500` | Origin frontend yang diizinkan CORS |
| `UPLOAD_DIR` | `uploads` | Folder foto yang disajikan di `/uploads/` |

**2. Frontend** (http://localhost:5500)

```bash
cd frontend
python3 -m http.server 5500
```

Atau pakai ekstensi Live Server di VS Code (port 5500). Frontend harus dibuka lewat HTTP, bukan `file://`,
karena memakai ES modules.

Alamat backend diatur di [`frontend/js/config.js`](frontend/js/config.js) (`DEFAULT_API_BASE`).
Untuk mencoba backend lain tanpa mengubah kode, jalankan di console browser:
`localStorage.setItem("lf_api_base", "https://alamat-backend")`.

**3. Tes backend**

```bash
cd backend
go vet ./... && go test ./...
```

## Halaman dan alur

| Halaman | File | Alur |
|---|---|---|
| Beranda | `index.html` | Hero, grid kartu barang, tombol Muat Lebih Banyak Barang |
| Hasil pencarian | `cari.html?q=` | Beranda → ketik di search bar → hasil (grid kartu) → detail barang |
| Detail barang | `detail.html?id=` | Beranda → klik kartu → detail, lalu ajukan klaim (perlu masuk) |
| Daftar / Masuk | `daftar.html`, `masuk.html` | Klik "Daftar" → form registrasi → Masuk → kembali ke halaman sebelumnya |

"Lapor Barang" di navbar belum punya halaman: tombol itu meminta masuk, lalu menampilkan pesan "segera hadir".

## API

Semua respons berupa JSON. Error selalu berbentuk `{"error": "pesan"}`; error validasi
menambahkan `"fields": {"nama_field": "pesan"}`.

| Method | Path | Auth | Keterangan |
|---|---|---|---|
| GET | `/api/health` | - | Status server dan database |
| GET | `/api/items?q=&category=&page=1&limit=10` | - | `{items, total, page, limit}`, terbaru dulu. `q` mencari di nama, lokasi, kategori, deskripsi dan ID |
| GET | `/api/items/{id}` | - | Satu barang, `404` bila tidak ada |
| POST | `/api/auth/register` | - | `{name, nim, email, password}` → `201 {user}`. `422` bila tidak valid, `409` bila email sudah terdaftar |
| POST | `/api/auth/login` | - | `{email, password}` → `{token, user}`. `401` bila salah |
| GET | `/api/auth/me` | Bearer | `{user}` |
| POST | `/api/items/{id}/claims` | Bearer | `{ciri}` → `201 {claim}`. `409` bila barang sudah diklaim atau klaim sudah pernah diajukan |
| GET | `/uploads/items/{file}` | - | Foto barang |

Token JWT (HS256) berlaku 24 jam dan dikirim lewat header `Authorization: Bearer <token>`.
Kata sandi disimpan sebagai hash bcrypt.

Contoh:

```bash
curl "http://localhost:8080/api/items?q=biru"
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"nama@student.kampus.ac.id","password":"rahasia123"}'
```

## Struktur folder

```
frontend/
  index.html cari.html detail.html masuk.html daftar.html
  css/       tokens.css (warna, font, spacing 8px, radius) · components.css · pages.css
  js/        config.js · api.js (klien HTTP) · auth.js (sesi JWT) · page.js · forms.js · utils.js
  js/components/  navbar, searchbar, button, card, footer, toast, itemlist
  js/pages/       satu skrip per halaman
backend/
  cmd/server/          main.go
  internal/config/     environment variable
  internal/db/         skema SQLite, seed, query
  internal/handlers/   endpoint REST + tes
  internal/middleware/ CORS, JWT, logging, recover
  uploads/items/       foto barang (lihat uploads/CREDITS.md)
```

## Desain

Mengikuti tabel ketentuan tugas: warna `#2383E2`, `#F7F6F3`, `#FFFFFF`, `#37352F`; font Inter (teks)
dan Poppins (judul); spacing kelipatan 8px; radius tombol dan input 8px, kartu 12px; komponen reusable
Button, Card, Search Bar, Nav Bar, Footer. Grid kartu 5 kolom di desktop, 4/3/2 kolom di layar lebih kecil.

## Hosting di GitHub

- **Frontend → GitHub Pages.** Workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) men-deploy
  folder `frontend/` setiap ada push ke `main`. Aktifkan sekali di *Settings → Pages → Source: GitHub Actions*.
- **Backend** tidak bisa berjalan di GitHub Pages (Pages hanya menyajikan file statis). Jalankan di server
  lain (VM, Cloud Run, Render, Railway, dan sebagainya), lalu:
  1. ubah `DEFAULT_API_BASE` di `frontend/js/config.js` ke alamat backend (harus `https://` karena Pages memakai HTTPS);
  2. tambahkan `https://USERNAME.github.io` ke `ALLOWED_ORIGINS` di backend;
  3. set `JWT_SECRET` yang acak.
- Workflow [`.github/workflows/backend.yml`](.github/workflows/backend.yml) menjalankan `go vet` dan `go test` setiap ada perubahan di `backend/`.

## Foto

Foto barang adalah foto stok pengganti dari Wikimedia Commons (CC0, CC BY, CC BY-SA, domain publik).
Daftar pembuat dan lisensinya ada di [`backend/uploads/CREDITS.md`](backend/uploads/CREDITS.md), dan halaman
detail menampilkan kreditnya. Ganti dengan foto barang asli saat aplikasi dipakai sungguhan.
