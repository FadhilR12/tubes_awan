# README.md

Folder ini berisi file untuk membangun image Docker backend (`api_server`). Image dipakai di
produksi (`deploy/ec2`); di lokal backend berjalan tanpa Docker (`make dev`). Frontend tidak dibangun di sini: frontend di-deploy ke Vercel
langsung dari folder `frontend/`.

- `api_server` membangun backend Go menjadi image kecil tanpa shell yang berjalan sebagai user non-root.
  Image membawa foto barang (`backend/uploads`) dan 12 barang contoh (`backend/data/items.json`).
- Di `deploy/ec2`, data (`items.json`, `users.json`) disimpan di volume Docker `api_data`. Docker hanya mengisi
  volume dengan barang contoh saat volume masih kosong, jadi deploy berikutnya tidak menimpa data.
- `caddy` (hanya di `deploy/ec2`) menerima HTTPS di port 443 dan meneruskannya ke `api_server:8080`.
  Sertifikat Let's Encrypt diambil otomatis untuk domain di `CAMPUS_LF_DOMAIN`.

## Deploy ke produksi

`.github/workflows/deploy.yml` berjalan saat sebuah release (`v*`) dipublikasikan, dan `.github/workflows/rollback.yml`
dijalankan manual dengan commit SHA atau tag. Keduanya SSH ke server (secret `EC2_SSH_HOST`, `EC2_SSH_USERNAME`,
`EC2_SSH_PRIVATE_KEY`), checkout commit tersebut di clone `~/campus-lf` (`git fetch`, `git checkout -f`,
`git clean -fd`) lalu menjalankan `make deploy`. Data ada di volume Docker sehingga checkout tidak menyentuhnya, dan
`git -C ~/campus-lf log -1` menunjukkan versi yang sedang berjalan.

Server butuh Docker (dengan user SSH di grup `docker`), `make`, `git`, dan clone repo. Siapkan sekali, di EC2
Ubuntu 24.04 sebagai user `ubuntu`:

```sh
sudo apt-get update && sudo apt-get install -y make git
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu   # lalu keluar dan SSH lagi

# swap 1 GB: t3.micro hanya punya RAM 1 GB, build Go butuh ruang lebih
sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# repo privat: tambahkan isi .pub sebagai deploy key (read-only) di GitHub repo → Settings → Deploy keys
ssh-keygen -t ed25519 -f ~/.ssh/campus_lf_deploy -N ""
printf 'Host github.com\n  IdentityFile ~/.ssh/campus_lf_deploy\n' >> ~/.ssh/config
git clone git@github.com:<user>/<repo>.git ~/campus-lf   # repo publik: boleh pakai https://
```

Server juga butuh variabel ini di `~/.bash_profile`:

- `CAMPUS_LF_DOMAIN`: domain API. Tanpa domain sendiri, pakai domain gratis dari IP publik EC2 lewat sslip.io,
  misalnya IP `13.250.1.2` menjadi `13-250-1-2.sslip.io`. Baris pertama memuat `~/.profile`, karena bash tidak
  membacanya lagi begitu `~/.bash_profile` ada:
  ```sh
  printf '[ -f ~/.profile ] && . ~/.profile\nexport CAMPUS_LF_DOMAIN=13-250-1-2.sslip.io\n' >> ~/.bash_profile
  ```

Deploy pertama dilakukan manual, setelah itu lewat release di GitHub:

```sh
source ~/.bash_profile && cd ~/campus-lf && make deploy
curl https://$CAMPUS_LF_DOMAIN/api/items   # harus mengembalikan JSON
```
