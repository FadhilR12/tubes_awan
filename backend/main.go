// Campus Lost & Found API: CRUD barang + daftar/login.
// Data disimpan di file JSON (data/items.json dan data/users.json), tanpa database dan tanpa token.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
)

type Item struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Category    string `json:"category"`
	Location    string `json:"location"`
	FoundAt     string `json:"found_at"` // YYYY-MM-DD
	Description string `json:"description"`
	Status      string `json:"status"` // found | claimed
	PhotoURL    string `json:"photo_url"`
	PhotoCredit string `json:"photo_credit,omitempty"`
}

type User struct {
	Name     string `json:"name"`
	NIM      string `json:"nim"`
	Email    string `json:"email"`
	Password string `json:"password"` // hash SHA-256, bukan teks asli
}

var (
	dataDir = getEnv("DATA_DIR", "data")
	mu      sync.Mutex // satu request mengubah file pada satu waktu
)

func main() {
	port := getEnv("PORT", "8080")

	// Barang
	http.HandleFunc("GET /api/items", listItems)
	http.HandleFunc("GET /api/items/{id}", getItem)
	http.HandleFunc("POST /api/items", createItem)
	http.HandleFunc("PUT /api/items/{id}", updateItem)
	http.HandleFunc("DELETE /api/items/{id}", deleteItem)

	// Akun
	http.HandleFunc("POST /api/register", register)
	http.HandleFunc("POST /api/login", login)

	// Foto barang
	http.Handle("GET /uploads/", http.StripPrefix("/uploads/", http.FileServer(http.Dir("uploads"))))

	log.Printf("API berjalan di http://localhost:%s", port)
	log.Fatal(http.ListenAndServe(":"+port, cors(http.DefaultServeMux)))
}

// ---------- barang ----------

// GET /api/items?q=biru&page=1&limit=10
func listItems(w http.ResponseWriter, r *http.Request) {
	q := strings.ToLower(r.URL.Query().Get("q"))
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 10
	}

	var items []Item
	readFile("items.json", &items)

	// cari: nama, kategori, lokasi atau deskripsi mengandung kata kunci
	result := []Item{}
	for _, it := range items {
		text := strings.ToLower(it.ID + " " + it.Name + " " + it.Category + " " + it.Location + " " + it.Description)
		if strings.Contains(text, q) {
			result = append(result, it)
		}
	}

	// terbaru dulu
	sort.Slice(result, func(i, j int) bool { return result[i].FoundAt > result[j].FoundAt })

	// ambil satu halaman
	start := min((page-1)*limit, len(result))
	end := min(start+limit, len(result))
	sendJSON(w, 200, map[string]any{"items": result[start:end], "total": len(result), "page": page, "limit": limit})
}

// GET /api/items/{id}
func getItem(w http.ResponseWriter, r *http.Request) {
	var items []Item
	readFile("items.json", &items)
	for _, it := range items {
		if strings.EqualFold(it.ID, r.PathValue("id")) {
			sendJSON(w, 200, it)
			return
		}
	}
	sendError(w, 404, "Barang tidak ditemukan")
}

// POST /api/items
func createItem(w http.ResponseWriter, r *http.Request) {
	var it Item
	if json.NewDecoder(r.Body).Decode(&it) != nil || it.Name == "" || it.Location == "" || it.FoundAt == "" {
		sendError(w, 400, "Nama, lokasi dan tanggal ditemukan wajib diisi")
		return
	}
	if it.Status == "" {
		it.Status = "found"
	}

	mu.Lock()
	defer mu.Unlock()
	var items []Item
	readFile("items.json", &items)
	it.ID = newID(items)
	items = append(items, it)
	writeFile("items.json", items)
	sendJSON(w, 201, it)
}

// newID membuat ID berikutnya: angka TM terbesar + 1 (TM-8821 -> TM-8822).
func newID(items []Item) string {
	highest := 8800
	for _, it := range items {
		n, _ := strconv.Atoi(strings.TrimPrefix(it.ID, "TM-"))
		if n > highest {
			highest = n
		}
	}
	return fmt.Sprintf("TM-%d", highest+1)
}

// PUT /api/items/{id}
func updateItem(w http.ResponseWriter, r *http.Request) {
	var changed Item
	if json.NewDecoder(r.Body).Decode(&changed) != nil {
		sendError(w, 400, "Format data tidak valid")
		return
	}

	mu.Lock()
	defer mu.Unlock()
	var items []Item
	readFile("items.json", &items)
	for i, it := range items {
		if strings.EqualFold(it.ID, r.PathValue("id")) {
			changed.ID = it.ID
			if changed.Status == "" {
				changed.Status = "found"
			}
			items[i] = changed
			writeFile("items.json", items)
			sendJSON(w, 200, changed)
			return
		}
	}
	sendError(w, 404, "Barang tidak ditemukan")
}

// DELETE /api/items/{id}
func deleteItem(w http.ResponseWriter, r *http.Request) {
	mu.Lock()
	defer mu.Unlock()
	var items []Item
	readFile("items.json", &items)
	for i, it := range items {
		if strings.EqualFold(it.ID, r.PathValue("id")) {
			items = append(items[:i], items[i+1:]...)
			writeFile("items.json", items)
			sendJSON(w, 200, map[string]string{"message": "Barang dihapus"})
			return
		}
	}
	sendError(w, 404, "Barang tidak ditemukan")
}

// ---------- akun ----------

// POST /api/register  {name, nim, email, password}
func register(w http.ResponseWriter, r *http.Request) {
	var u User
	if json.NewDecoder(r.Body).Decode(&u) != nil || u.Name == "" || u.Email == "" || len(u.Password) < 8 {
		sendError(w, 400, "Nama, email dan kata sandi (minimal 8 karakter) wajib diisi")
		return
	}
	u.Email = strings.ToLower(strings.TrimSpace(u.Email))

	mu.Lock()
	defer mu.Unlock()
	var users []User
	readFile("users.json", &users)
	for _, existing := range users {
		if existing.Email == u.Email {
			sendError(w, 409, "Email sudah terdaftar, silakan masuk")
			return
		}
	}
	u.Password = hash(u.Password)
	users = append(users, u)
	writeFile("users.json", users)
	sendJSON(w, 201, map[string]any{"user": publicUser(u)})
}

// POST /api/login  {email, password}
func login(w http.ResponseWriter, r *http.Request) {
	var req User
	json.NewDecoder(r.Body).Decode(&req)
	email := strings.ToLower(strings.TrimSpace(req.Email))

	var users []User
	readFile("users.json", &users)
	for _, u := range users {
		if u.Email == email && u.Password == hash(req.Password) {
			sendJSON(w, 200, map[string]any{"user": publicUser(u)})
			return
		}
	}
	sendError(w, 401, "Email atau kata sandi salah")
}

func hash(password string) string {
	sum := sha256.Sum256([]byte(password))
	return hex.EncodeToString(sum[:])
}

// publicUser: data user tanpa password, untuk dikirim ke frontend.
func publicUser(u User) map[string]string {
	return map[string]string{"name": u.Name, "nim": u.NIM, "email": u.Email}
}

// ---------- helper ----------

func readFile(name string, v any) {
	data, err := os.ReadFile(dataDir + "/" + name)
	if err == nil {
		json.Unmarshal(data, v)
	}
}

func writeFile(name string, v any) {
	data, _ := json.MarshalIndent(v, "", "  ")
	if err := os.WriteFile(dataDir+"/"+name, data, 0o644); err != nil {
		log.Printf("gagal menulis %s: %v", name, err)
	}
}

func sendJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func sendError(w http.ResponseWriter, status int, message string) {
	sendJSON(w, status, map[string]string{"error": message})
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// cors mengizinkan frontend (alamat/port lain) memanggil API ini dari browser.
func cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		if r.Method == "OPTIONS" {
			return
		}
		log.Println(r.Method, r.URL.Path)
		next.ServeHTTP(w, r)
	})
}
