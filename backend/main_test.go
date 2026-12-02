package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
)

// setup memakai salinan data di folder sementara, jadi data/ asli tidak berubah.
func setup(t *testing.T) {
	dir := t.TempDir()
	items, _ := os.ReadFile("data/items.json")
	os.WriteFile(dir+"/items.json", items, 0o644)
	dataDir = dir
}

func call(handler http.HandlerFunc, method, path string, body any) (int, map[string]any) {
	var buf bytes.Buffer
	json.NewEncoder(&buf).Encode(body)
	req := httptest.NewRequest(method, path, &buf)
	mux := http.NewServeMux()
	mux.HandleFunc(method+" /api/items/{id}", handler)
	mux.HandleFunc(method+" /api/items", handler)
	mux.HandleFunc(method+" /api/register", handler)
	mux.HandleFunc(method+" /api/login", handler)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	var out map[string]any
	json.Unmarshal(rec.Body.Bytes(), &out)
	return rec.Code, out
}

func TestItems(t *testing.T) {
	setup(t)

	code, out := call(listItems, "GET", "/api/items?limit=10", nil)
	if code != 200 || out["total"].(float64) != 12 || len(out["items"].([]any)) != 10 {
		t.Fatalf("list: %d %v", code, out["total"])
	}
	if _, out = call(listItems, "GET", "/api/items?q=biru", nil); out["total"].(float64) != 3 {
		t.Fatalf("cari biru: %v", out["total"])
	}
	if code, _ = call(getItem, "GET", "/api/items/TM-0000", nil); code != 404 {
		t.Fatalf("barang tidak ada: %d", code)
	}

	// create, update, delete
	baru := Item{Name: "Topi Merah", Location: "Lapangan", FoundAt: "2026-12-01"}
	code, out = call(createItem, "POST", "/api/items", baru)
	if code != 201 || out["id"] != "TM-8822" {
		t.Fatalf("create: %d %v", code, out)
	}
	baru.Name = "Topi Merah Polos"
	if code, out = call(updateItem, "PUT", "/api/items/TM-8822", baru); code != 200 || out["name"] != "Topi Merah Polos" {
		t.Fatalf("update: %d %v", code, out)
	}
	if code, _ = call(deleteItem, "DELETE", "/api/items/TM-8822", nil); code != 200 {
		t.Fatalf("delete: %d", code)
	}
	if code, _ = call(getItem, "GET", "/api/items/TM-8822", nil); code != 404 {
		t.Fatalf("barang yang dihapus masih ada: %d", code)
	}
}

func TestRegisterLogin(t *testing.T) {
	setup(t)
	user := map[string]string{"name": "Rina", "nim": "1301223344", "email": "rina@kampus.ac.id", "password": "rahasia123"}

	if code, _ := call(register, "POST", "/api/register", user); code != 201 {
		t.Fatalf("register: %d", code)
	}
	if code, _ := call(register, "POST", "/api/register", user); code != 409 {
		t.Fatalf("email dobel: %d", code)
	}
	if code, _ := call(login, "POST", "/api/login", map[string]string{"email": "rina@kampus.ac.id", "password": "salah"}); code != 401 {
		t.Fatalf("password salah: %d", code)
	}
	code, out := call(login, "POST", "/api/login", map[string]string{"email": "rina@kampus.ac.id", "password": "rahasia123"})
	if code != 200 || out["user"].(map[string]any)["name"] != "Rina" {
		t.Fatalf("login: %d %v", code, out)
	}
}
