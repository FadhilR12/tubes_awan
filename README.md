# Campus Lost & Found

Aplikasi web untuk memantau barang hilang dan temuan di area kampus.

| Bagian | Teknologi | Folder |
|---|---|---|
| Frontend | HTML + Tailwind CSS (Play CDN) + satu file JavaScript, tanpa build tool | [`frontend/`](frontend/) |
| Backend | Go (standard library saja), data di file JSON | [`backend/`](backend/) |
| Komunikasi | HTTP REST, JSON (`fetch`) | |

## Menjalankan secara lokal

Yang dibutuhkan: Go 1.26 atau lebih baru (atau Docker), Python 3 (atau server statis apa pun) dan browser.

**1. Backend** (http://localhost:8080)

```bash
cd backend
go run .
```

Data dibaca dari dan ditulis ke `backend/data/items.json` (12 barang contoh) dan `backend/data/users.json`
(dibuat otomatis saat ada yang mendaftar). Opsional: `PORT` (default `8080`) dan `DATA_DIR` (default `data`).

Atau dengan Docker, tanpa memasang Go: `make run` (data hilang saat container dihapus).

**2. Frontend** (http://localhost:5500)

```bash
cd frontend
python3 -m http.server 5500
```

Atau pakai ekstensi Live Server di VS Code (port 5500). Frontend harus dibuka lewat HTTP, bukan `file://`,
karena memakai ES modules. Alamat backend diatur di `DEFAULT_API_BASE` paling atas
[`frontend/js/app.js`](frontend/js/app.js). Tailwind dimuat dari CDN, jadi browser perlu koneksi internet.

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
| Tim Pengembang | `tim.html` | Profil anggota tim (nama, NIM, foto); link "Tim" di navbar dan footer |

"Lapor Barang" di navbar belum punya halaman: tombol itu meminta masuk lalu menampilkan pesan "segera hadir".
Fungsi untuk menambah, mengubah dan menghapus barang sudah tersedia di `api.items.create/update/remove`
([`frontend/js/app.js`](frontend/js/app.js)).

## Struktur folder

```
frontend/
  index.html cari.html detail.html masuk.html daftar.html tim.html
  assets/tim/     foto anggota tim
  js/tailwind.config.js  design token Tailwind (warna, font, radius)
  js/app.js       konfigurasi, klien API, login, komponen (Button, Card, Search Bar, Nav Bar, Footer)
                  dan logika tiap halaman (dipilih dari <body data-page="...">)
deploy/
  build/api_server/  Dockerfile backend · build/README.md (cara deploy ke server)
  local/          docker-compose.yml: backend di http://localhost:8080 (make run)
  ec2/            docker-compose.yml + Caddyfile: backend + HTTPS di EC2 (make deploy)
Makefile          run · deploy · stop · test
.github/workflows/  deploy.yml (release → EC2) · rollback.yml · backend.yml (tes) · pages.yml
backend/
  main.go         seluruh API: CRUD barang, daftar, login, baca/tulis JSON, CORS
  main_test.go    tes
  data/           items.json, users.json
  uploads/items/  foto barang (lihat uploads/CREDITS.md)
```

## Desain

Seluruh tampilan memakai kelas utilitas Tailwind, tanpa file CSS sendiri. Mengikuti tabel ketentuan tugas:
warna `#2383E2`, `#F7F6F3`, `#FFFFFF`, `#37352F` (di Tailwind: `primary`, `surface`, `white`, `ink`); font Inter
(`font-sans`) dan Poppins (`font-display`, otomatis untuk h1-h3); spacing kelipatan 8px (skala Tailwind);
radius tombol dan input 8px (`rounded-lg`), kartu 12px (`rounded-xl`); komponen reusable Button, Card,
Search Bar, Nav Bar, Footer. Grid kartu 5 kolom di desktop, 4/3/2 kolom di layar lebih kecil.

## Deploy: backend di AWS EC2 (Docker), frontend di Vercel

```
Browser ──HTTPS──> Vercel (frontend/)                            https://nama-project.vercel.app
   └─────HTTPS──> EC2 ─ Docker: caddy :443 ──> api_server :8080  https://<ip-publik>.sslip.io
```

Semua yang berhubungan dengan Docker ada di [`deploy/`](deploy/), dijalankan lewat [`Makefile`](Makefile):

```sh
make run      # backend lokal di http://localhost:8080 (deploy/local)
make deploy   # backend + HTTPS di server (deploy/ec2), butuh CAMPUS_LF_DOMAIN
make stop     # hentikan deployment
make test     # tes backend
```

### Tetap di AWS Free plan

Saat mendaftar AWS, pilih **Free plan** (bukan Paid plan). Di Free plan AWS tidak menagih kartu: semua pemakaian
dipotong dari kredit gratis (USD 100, ditambah hingga USD 100 lagi dari aktivitas di console). Begitu kredit habis
atau 6 bulan berlalu, akun ditutup kecuali kamu sendiri yang upgrade ke Paid plan. Agar kredit awet:

| Pilihan | Gunakan | Hindari |
|---|---|---|
| Tipe instance | **t3.micro** atau **t4g.micro** (label *Free tier eligible*) | tipe yang lebih besar |
| Penyimpanan | EBS **gp3 8–20 GB** (default 8 GB cukup) | volume besar atau snapshot yang tidak dipakai |
| IP | IP publik otomatis bawaan instance | Elastic IP yang tidak terpasang (tetap ditagih) |
| Lainnya | satu instance saja | Load Balancer, NAT Gateway, RDS |

- Satu IP publik IPv4 dikenakan sekitar USD 0,005/jam (±USD 3,6/bulan) dan dipotong dari kredit.
- Buat alarm di **Billing → Budgets** (gratis), misalnya batas USD 5, supaya ada email bila pemakaian naik.
- Akun lama (dibuat sebelum 15 Juli 2025) memakai free tier 12 bulan dan **bisa ditagih ke kartu**, jadi alarm
  budget wajib.
- Setelah tugas dinilai, **terminate** instance (bukan hanya stop) agar EBS dan IP-nya ikut dihapus.

### 1. Backend di AWS EC2

1. **Buat instance** di AWS Console → EC2 → *Launch instance*: AMI **Ubuntu Server 24.04 LTS**, tipe **t3.micro**,
   buat *key pair* (.pem) dan simpan. *Security group*: izinkan **SSH (22)**, **HTTP (80)** dan **HTTPS (443)**.
   SSH harus terbuka untuk semua IP (`0.0.0.0/0`) supaya GitHub Actions bisa masuk; login tetap hanya dengan kunci .pem.
2. **Siapkan server sekali** (Docker, make, git, swap, clone repo, `CAMPUS_LF_DOMAIN`), lalu jalankan
   `make deploy`. Perintah lengkapnya di [`deploy/build/README.md`](deploy/build/README.md).
3. **Cek:** buka `https://<ip-publik>.sslip.io/api/items` di browser; harus tampil JSON.
4. **Deploy otomatis:** di GitHub repo → *Settings → Secrets and variables → Actions*, isi `EC2_SSH_HOST`
   (IP publik), `EC2_SSH_USERNAME` (`ubuntu`) dan `EC2_SSH_PRIVATE_KEY` (isi file .pem). Setelah itu setiap
   *release* baru men-deploy backend ([`deploy.yml`](.github/workflows/deploy.yml)), dan versi lama bisa dipulihkan
   lewat *Actions → rollback* ([`rollback.yml`](.github/workflows/rollback.yml)).

| Perintah (di EC2, folder `~/campus-lf`) | Fungsi |
|---|---|
| `docker compose -p campus_lf_prod -f deploy/ec2/docker-compose.yml ps` | Status container |
| `docker compose -p campus_lf_prod -f deploy/ec2/docker-compose.yml logs -f api_server` | Log request backend |
| `docker compose -p campus_lf_prod -f deploy/ec2/docker-compose.yml logs caddy` | Log Caddy (bila HTTPS gagal) |

### 2. Frontend di Vercel

1. Ubah alamat backend di baris atas [`frontend/js/app.js`](frontend/js/app.js), lalu commit dan push:
   ```js
   const DEFAULT_API_BASE = "https://13-250-1-2.sslip.io";
   ```
2. Di [vercel.com](https://vercel.com) → *Add New → Project* → import repo dari GitHub, lalu atur:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Other` (tanpa build command; Tailwind dimuat dari CDN)
3. Klik **Deploy**. Setiap push ke `main` akan di-deploy ulang otomatis; riwayatnya ada di tab **Deployments**.
   Paket **Hobby** Vercel gratis dan tidak butuh kartu.

### Catatan

- Alamat backend **harus `https://`**: halaman Vercel memakai HTTPS, dan browser memblokir request ke `http://`.
- CORS backend sudah mengizinkan semua origin, jadi domain Vercel tidak perlu didaftarkan.
- IP publik otomatis berubah bila instance di-stop lalu di-start. Bila itu terjadi, ganti `CAMPUS_LF_DOMAIN` di
  `~/.bash_profile`, jalankan `make deploy`, perbarui secret `EC2_SSH_HOST` dan `DEFAULT_API_BASE`. Paling mudah:
  biarkan instance menyala sampai tugas dinilai.
- Workflow GitHub Pages ([`pages.yml`](.github/workflows/pages.yml)) masih ada sebagai alternatif hosting frontend;
  hapus bila hanya memakai Vercel.

## Foto

Foto barang adalah foto stok pengganti dari Wikimedia Commons (CC0, CC BY, CC BY-SA, domain publik).
Daftar pembuat dan lisensinya ada di [`backend/uploads/CREDITS.md`](backend/uploads/CREDITS.md), dan halaman
detail menampilkan kreditnya. Ganti dengan foto barang asli saat aplikasi dipakai sungguhan.
