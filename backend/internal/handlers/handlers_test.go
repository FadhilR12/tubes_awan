package handlers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"campus-lost-found/backend/internal/db"
	"campus-lost-found/backend/internal/middleware"
)

func newServer(t *testing.T) http.Handler {
	t.Helper()
	store, err := db.Open(filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { store.Close() })
	api := &API{Store: store, JWT: middleware.JWT{Secret: []byte("test-secret")}}
	return middleware.CORS([]string{"http://localhost:5500"}, api.Routes(t.TempDir()))
}

func do(t *testing.T, h http.Handler, method, path, token string, body any) (*httptest.ResponseRecorder, map[string]any) {
	t.Helper()
	var buf bytes.Buffer
	if body != nil {
		json.NewEncoder(&buf).Encode(body)
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	var out map[string]any
	json.Unmarshal(rec.Body.Bytes(), &out)
	return rec, out
}

func TestListItemsPagination(t *testing.T) {
	h := newServer(t)
	rec, out := do(t, h, "GET", "/api/items?page=1&limit=10", "", nil)
	if rec.Code != 200 {
		t.Fatalf("status %d", rec.Code)
	}
	if out["total"].(float64) != 12 || len(out["items"].([]any)) != 10 {
		t.Fatalf("want 10 of 12, got %v of %v", len(out["items"].([]any)), out["total"])
	}
	first := out["items"].([]any)[0].(map[string]any)
	if first["id"] != "TM-8821" {
		t.Fatalf("newest first: got %v", first["id"])
	}
	_, out = do(t, h, "GET", "/api/items?page=2&limit=10", "", nil)
	if len(out["items"].([]any)) != 2 {
		t.Fatalf("page 2 should hold 2 items, got %d", len(out["items"].([]any)))
	}
}

func TestSearchItems(t *testing.T) {
	h := newServer(t)
	_, out := do(t, h, "GET", "/api/items?q=biru", "", nil)
	if out["total"].(float64) != 3 { // tumbler, payung, kartu pada lanyard biru
		t.Fatalf("q=biru want 3, got %v", out["total"])
	}
	_, out = do(t, h, "GET", "/api/items?q=tidak-ada-barang-ini", "", nil)
	if out["total"].(float64) != 0 || out["items"] == nil {
		t.Fatalf("empty search must return [] and 0, got %v", out)
	}
	_, out = do(t, h, "GET", "/api/items?category=elektronik", "", nil)
	if out["total"].(float64) != 4 {
		t.Fatalf("category elektronik want 4, got %v", out["total"])
	}
}

func TestGetItem(t *testing.T) {
	h := newServer(t)
	rec, out := do(t, h, "GET", "/api/items/tm-8821", "", nil)
	if rec.Code != 200 || out["name"] != "Tumbler Biru" {
		t.Fatalf("got %d %v", rec.Code, out)
	}
	rec, _ = do(t, h, "GET", "/api/items/TM-0000", "", nil)
	if rec.Code != 404 {
		t.Fatalf("missing item want 404, got %d", rec.Code)
	}
}

func TestAuthAndClaimFlow(t *testing.T) {
	h := newServer(t)
	user := map[string]string{"name": "Rina", "nim": "1301223344", "email": "Rina@Student.Kampus.ac.id", "password": "rahasia123"}

	rec, out := do(t, h, "POST", "/api/auth/register", "", map[string]string{"name": "", "nim": "12", "email": "x", "password": "1"})
	if rec.Code != 422 || len(out["fields"].(map[string]any)) != 4 {
		t.Fatalf("invalid register want 422 with 4 fields, got %d %v", rec.Code, out)
	}
	if rec, _ = do(t, h, "POST", "/api/auth/register", "", user); rec.Code != 201 {
		t.Fatalf("register want 201, got %d", rec.Code)
	}
	if rec, _ = do(t, h, "POST", "/api/auth/register", "", user); rec.Code != 409 {
		t.Fatalf("duplicate email want 409, got %d", rec.Code)
	}
	if rec, _ = do(t, h, "POST", "/api/auth/login", "", map[string]string{"email": user["email"], "password": "salah12345"}); rec.Code != 401 {
		t.Fatalf("wrong password want 401, got %d", rec.Code)
	}
	rec, out = do(t, h, "POST", "/api/auth/login", "", map[string]string{"email": "rina@student.kampus.ac.id", "password": "rahasia123"})
	if rec.Code != 200 || out["token"] == "" {
		t.Fatalf("login want 200 + token, got %d %v", rec.Code, out)
	}
	token := out["token"].(string)

	if rec, _ = do(t, h, "GET", "/api/auth/me", "", nil); rec.Code != 401 {
		t.Fatalf("me without token want 401, got %d", rec.Code)
	}
	rec, out = do(t, h, "GET", "/api/auth/me", token, nil)
	if rec.Code != 200 || out["user"].(map[string]any)["name"] != "Rina" {
		t.Fatalf("me want Rina, got %d %v", rec.Code, out)
	}

	claim := map[string]string{"ciri": "Ada stiker gunung di bawah"}
	if rec, _ = do(t, h, "POST", "/api/items/TM-8821/claims", "", claim); rec.Code != 401 {
		t.Fatalf("claim without token want 401, got %d", rec.Code)
	}
	if rec, _ = do(t, h, "POST", "/api/items/TM-8821/claims", token, claim); rec.Code != 201 {
		t.Fatalf("claim want 201, got %d", rec.Code)
	}
	if rec, _ = do(t, h, "POST", "/api/items/TM-8821/claims", token, claim); rec.Code != 409 {
		t.Fatalf("second claim want 409, got %d", rec.Code)
	}
	if rec, _ = do(t, h, "POST", "/api/items/TM-8811/claims", token, claim); rec.Code != 409 {
		t.Fatalf("claimed item want 409, got %d", rec.Code)
	}
}

func TestCORSPreflight(t *testing.T) {
	h := newServer(t)
	req := httptest.NewRequest("OPTIONS", "/api/auth/login", nil)
	req.Header.Set("Origin", "http://localhost:5500")
	req.Header.Set("Access-Control-Request-Method", "POST")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != 204 || rec.Header().Get("Access-Control-Allow-Origin") != "http://localhost:5500" {
		t.Fatalf("preflight: %d %v", rec.Code, rec.Header())
	}
	req.Header.Set("Origin", "http://evil.example")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("unknown origin must not be allowed")
	}
}
