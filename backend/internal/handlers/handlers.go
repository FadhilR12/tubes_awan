// Package handlers implements the REST API (JSON over HTTP).
package handlers

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"net/mail"
	"regexp"
	"strconv"
	"strings"

	"campus-lost-found/backend/internal/db"
	"campus-lost-found/backend/internal/middleware"
	"campus-lost-found/backend/internal/models"

	"golang.org/x/crypto/bcrypt"
)

type API struct {
	Store *db.Store
	JWT   middleware.JWT
}

// Routes registers every endpoint on a new mux. uploadDir is served at /uploads/.
func (a *API) Routes(uploadDir string) *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", a.health)
	mux.HandleFunc("GET /api/items", a.listItems)
	mux.HandleFunc("GET /api/items/{id}", a.getItem)
	mux.HandleFunc("POST /api/items/{id}/claims", a.JWT.Require(a.createClaim))
	mux.HandleFunc("POST /api/auth/register", a.register)
	mux.HandleFunc("POST /api/auth/login", a.login)
	mux.HandleFunc("GET /api/auth/me", a.JWT.Require(a.me))
	mux.Handle("GET /uploads/", http.StripPrefix("/uploads/", noDirListing(http.FileServer(http.Dir(uploadDir)))))
	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		writeErr(w, http.StatusNotFound, "Endpoint tidak ditemukan")
	})
	return mux
}

// ---------- helpers ----------

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write json: %v", err)
	}
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func serverErr(w http.ResponseWriter, err error) {
	log.Printf("error: %v", err)
	writeErr(w, http.StatusInternalServerError, "Terjadi kesalahan di server")
}

// readJSON decodes a small JSON body (max 1 MB) into dst.
func readJSON(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil && !errors.Is(err, io.EOF) {
		writeErr(w, http.StatusBadRequest, "Format data tidak valid")
		return false
	}
	return true
}

func noDirListing(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "" || strings.HasSuffix(r.URL.Path, "/") {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "public, max-age=86400")
		h.ServeHTTP(w, r)
	})
}

func intParam(r *http.Request, key string, def, min, max int) int {
	n, err := strconv.Atoi(r.URL.Query().Get(key))
	if err != nil {
		return def
	}
	return clamp(n, min, max)
}

func clamp(n, lo, hi int) int {
	if n < lo {
		return lo
	}
	if n > hi {
		return hi
	}
	return n
}

// ---------- health ----------

func (a *API) health(w http.ResponseWriter, r *http.Request) {
	if err := a.Store.DB.PingContext(r.Context()); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "db-down"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// ---------- items ----------

type itemList struct {
	Items []models.Item `json:"items"`
	Total int           `json:"total"`
	Page  int           `json:"page"`
	Limit int           `json:"limit"`
}

func (a *API) listItems(w http.ResponseWriter, r *http.Request) {
	page := intParam(r, "page", 1, 1, 100000)
	limit := intParam(r, "limit", 10, 1, 50)
	items, total, err := a.Store.ListItems(r.Context(), db.ItemFilter{
		Query:    strings.TrimSpace(r.URL.Query().Get("q")),
		Category: strings.TrimSpace(r.URL.Query().Get("category")),
		Limit:    limit,
		Offset:   (page - 1) * limit,
	})
	if err != nil {
		serverErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, itemList{Items: items, Total: total, Page: page, Limit: limit})
}

func (a *API) getItem(w http.ResponseWriter, r *http.Request) {
	it, err := a.Store.GetItem(r.Context(), r.PathValue("id"))
	if errors.Is(err, db.ErrNotFound) {
		writeErr(w, http.StatusNotFound, "Barang tidak ditemukan")
		return
	}
	if err != nil {
		serverErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, it)
}

// ---------- claims ----------

func (a *API) createClaim(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Ciri string `json:"ciri"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	body.Ciri = strings.TrimSpace(body.Ciri)
	if len([]rune(body.Ciri)) < 5 {
		writeErr(w, http.StatusUnprocessableEntity, "Tulis ciri khusus barang, minimal 5 karakter")
		return
	}
	c, err := a.Store.CreateClaim(r.Context(), r.PathValue("id"), middleware.UserID(r), body.Ciri)
	switch {
	case errors.Is(err, db.ErrNotFound):
		writeErr(w, http.StatusNotFound, "Barang tidak ditemukan")
	case errors.Is(err, db.ErrAlreadyClaimed):
		writeErr(w, http.StatusConflict, "Barang ini sudah diklaim pemiliknya")
	case errors.Is(err, db.ErrDuplicate):
		writeErr(w, http.StatusConflict, "Kamu sudah mengajukan klaim untuk barang ini")
	case err != nil:
		serverErr(w, err)
	default:
		writeJSON(w, http.StatusCreated, map[string]any{"claim": c})
	}
}

// ---------- auth ----------

var nimRe = regexp.MustCompile(`^\d{8,15}$`)

type registerReq struct {
	Name     string `json:"name"`
	NIM      string `json:"nim"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

// validate returns a field -> message map; empty when the request is valid.
func (q *registerReq) validate() map[string]string {
	q.Name = strings.TrimSpace(q.Name)
	q.NIM = strings.TrimSpace(q.NIM)
	q.Email = strings.ToLower(strings.TrimSpace(q.Email))
	errs := map[string]string{}
	if q.Name == "" {
		errs["name"] = "Nama wajib diisi"
	}
	if !nimRe.MatchString(q.NIM) {
		errs["nim"] = "NIM berupa 8 sampai 15 digit angka"
	}
	if addr, err := mail.ParseAddress(q.Email); err != nil || addr.Address != q.Email {
		errs["email"] = "Masukkan email yang valid"
	}
	if len(q.Password) < 8 {
		errs["password"] = "Kata sandi minimal 8 karakter"
	} else if len(q.Password) > 72 {
		errs["password"] = "Kata sandi maksimal 72 karakter"
	}
	return errs
}

func (a *API) register(w http.ResponseWriter, r *http.Request) {
	var req registerReq
	if !readJSON(w, r, &req) {
		return
	}
	if errs := req.validate(); len(errs) > 0 {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]any{"error": "Periksa kembali isian formulir", "fields": errs})
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		serverErr(w, err)
		return
	}
	u, err := a.Store.CreateUser(r.Context(), req.Name, req.NIM, req.Email, string(hash))
	if errors.Is(err, db.ErrDuplicate) {
		writeJSON(w, http.StatusConflict, map[string]any{"error": "Email sudah terdaftar",
			"fields": map[string]string{"email": "Email sudah terdaftar, silakan masuk"}})
		return
	}
	if err != nil {
		serverErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"user": u})
}

func (a *API) login(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if !readJSON(w, r, &req) {
		return
	}
	u, hash, err := a.Store.UserByEmail(r.Context(), strings.ToLower(strings.TrimSpace(req.Email)))
	if err != nil && !errors.Is(err, db.ErrNotFound) {
		serverErr(w, err)
		return
	}
	if errors.Is(err, db.ErrNotFound) || bcrypt.CompareHashAndPassword([]byte(hash), []byte(req.Password)) != nil {
		writeErr(w, http.StatusUnauthorized, "Email atau kata sandi salah")
		return
	}
	token, err := a.JWT.Issue(u.ID)
	if err != nil {
		serverErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"token": token, "user": u})
}

func (a *API) me(w http.ResponseWriter, r *http.Request) {
	u, err := a.Store.GetUser(r.Context(), middleware.UserID(r))
	if errors.Is(err, db.ErrNotFound) {
		writeErr(w, http.StatusUnauthorized, "Akun tidak ditemukan, silakan masuk lagi")
		return
	}
	if err != nil {
		serverErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"user": u})
}
