package db

import (
	"context"
	"strings"

	"campus-lost-found/backend/internal/models"
)

// seedItems are the found items from the wireframe, named to match their stand-in photographs
// (uploads/CREDITS.md). They are inserted only when the items table is empty.
var seedItems = []models.Item{
	{ID: "TM-8821", Name: "Tumbler Biru", Category: "Aksesoris", Location: "Perpustakaan Lt. 2", FoundAt: "2026-11-12",
		Description: "Botol minum warna biru muda dengan gagang dan tutup putih. Ditemukan di meja baca dekat rak referensi.",
		PhotoCredit: "Byoung82, CC0, Wikimedia Commons"},
	{ID: "TM-8820", Name: "Kartu Mahasiswa a.n. R***", Category: "Dokumen", Location: "Gedung Kuliah B301", FoundAt: "2026-11-12",
		Description: "Kartu identitas pada lanyard biru. Nama disamarkan untuk privasi; pemilik wajib menunjukkan identitas lain saat klaim.",
		PhotoCredit: "Geolina163, CC BY-SA 4.0, Wikimedia Commons"},
	{ID: "TM-8819", Name: "Charger Laptop Hitam", Category: "Elektronik", Location: "Kantin Barat Lt. 1", FoundAt: "2026-11-11",
		Description: "Adaptor charger laptop warna hitam dengan kabel daya. Tertinggal di colokan dekat meja pojok kantin.",
		PhotoCredit: "Evan-Amos, domain publik, Wikimedia Commons"},
	{ID: "TM-8818", Name: "Kunci Motor Kepala Hitam", Category: "Kunci", Location: "Parkiran Motor Selatan", FoundAt: "2026-11-11",
		Description: "Tiga anak kunci berkepala hitam tanpa gantungan. Ditemukan di dekat pos satpam parkiran selatan.",
		PhotoCredit: "Schumi4ever, CC BY-SA 4.0, Wikimedia Commons"},
	{ID: "TM-8817", Name: "Earphone Wireless Putih", Category: "Elektronik", Location: "Lab Komputer Teknik", FoundAt: "2026-11-11",
		Description: "Earphone TWS warna putih lengkap dengan case pengisi daya. Ditemukan di meja nomor 14.",
		PhotoCredit: "MIKI Yoshihito, CC BY 2.0, Wikimedia Commons"},
	{ID: "TM-8816", Name: "Jaket Hoodie Hitam", Category: "Pakaian", Location: "Auditorium Graha 3", FoundAt: "2026-11-10",
		Description: "Hoodie hitam dengan sablon di bagian depan dan lengan. Tertinggal di kursi baris kelima.",
		PhotoCredit: "YoussefTahoun, CC0, Wikimedia Commons"},
	{ID: "TM-8815", Name: "Kacamata Frame Hitam", Category: "Aksesoris", Location: "Musholla Barat Kampus", FoundAt: "2026-11-10",
		Description: "Kacamata minus dengan frame plastik hitam persegi. Ditemukan di rak sepatu.",
		PhotoCredit: "عدنان حليم, CC BY-SA 4.0, Wikimedia Commons"},
	{ID: "TM-8814", Name: "Kalkulator Ilmiah Casio", Category: "Elektronik", Location: "Gedung MIPA Ruang 204", FoundAt: "2026-11-09",
		Description: "Kalkulator ilmiah Casio dengan tombol krem dan oranye. Ditemukan di laci meja dosen.",
		PhotoCredit: "R. Henrik Nilsson, CC BY 4.0, Wikimedia Commons"},
	{ID: "TM-8813", Name: "Payung Lipat Motif Biru", Category: "Aksesoris", Location: "Lobi Rektorat Sayap Kiri", FoundAt: "2026-11-09",
		Description: "Payung lipat putih bermotif tetes air biru, dalam sarungnya. Ditemukan di rak payung lobi.",
		PhotoCredit: "Kritzolina, CC BY-SA 4.0, Wikimedia Commons"},
	{ID: "TM-8812", Name: "Buku Catatan Spiral", Category: "Dokumen", Location: "Gazebo FISIP", FoundAt: "2026-11-08",
		Description: "Dua buku catatan spiral, salah satunya berisi catatan mata kuliah.",
		PhotoCredit: "Mk2010, CC BY-SA 3.0, Wikimedia Commons"},
	{ID: "TM-8811", Name: "Dompet Kulit Hitam", Category: "Dompet", Location: "Masjid Kampus", FoundAt: "2026-11-07", Status: models.StatusClaimed,
		Description: "Dompet lipat kulit hitam. Sudah diklaim pemiliknya pada 8 Nov 2026.",
		PhotoCredit: "Eugenepik, CC BY-SA 4.0, Wikimedia Commons"},
	{ID: "TM-8810", Name: "Laptop Abu-abu 14 inci", Category: "Elektronik", Location: "Ruang Sidang Teknik", FoundAt: "2026-11-06",
		Description: "Laptop 14 inci warna abu-abu. Disimpan di brankas kantor Lost & Found.",
		PhotoCredit: "KK IN HK, CC BY-SA 4.0, Wikimedia Commons"},
}

func (s *Store) seed(ctx context.Context) error {
	var n int
	if err := s.DB.QueryRowContext(ctx, "SELECT count(*) FROM items").Scan(&n); err != nil || n > 0 {
		return err
	}
	tx, err := s.DB.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	stmt, err := tx.PrepareContext(ctx,
		"INSERT INTO items ("+itemCols+") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
	if err != nil {
		return err
	}
	defer stmt.Close()
	for _, it := range seedItems {
		status := it.Status
		if status == "" {
			status = models.StatusFound
		}
		photo := "/uploads/items/" + strings.ToLower(it.ID) + ".webp"
		if _, err := stmt.ExecContext(ctx, it.ID, it.Name, it.Category, it.Location, it.FoundAt, it.Description, status, photo, it.PhotoCredit); err != nil {
			return err
		}
	}
	return tx.Commit()
}
