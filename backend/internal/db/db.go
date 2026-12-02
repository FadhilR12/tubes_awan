// Package db opens the SQLite database and holds every query the API runs.
package db

import (
	"context"
	"database/sql"
	_ "embed"
	"errors"
	"fmt"
	"strings"
	"time"

	"campus-lost-found/backend/internal/models"

	_ "modernc.org/sqlite" // pure-Go SQLite driver, no cgo needed
)

//go:embed schema.sql
var schema string

var (
	ErrNotFound       = errors.New("not found")
	ErrDuplicate      = errors.New("duplicate")
	ErrAlreadyClaimed = errors.New("item already claimed")
)

type Store struct{ DB *sql.DB }

// Open opens (or creates) the database file, applies the schema and seeds the items once.
func Open(path string) (*Store, error) {
	dsn := fmt.Sprintf("file:%s?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)&_pragma=journal_mode(WAL)", path)
	conn, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}
	conn.SetMaxOpenConns(1) // SQLite allows one writer; keeps the driver simple and safe
	if _, err := conn.Exec(schema); err != nil {
		conn.Close()
		return nil, fmt.Errorf("apply schema: %w", err)
	}
	s := &Store{DB: conn}
	if err := s.seed(context.Background()); err != nil {
		conn.Close()
		return nil, fmt.Errorf("seed: %w", err)
	}
	return s, nil
}

func (s *Store) Close() error { return s.DB.Close() }

// ---------- items ----------

type ItemFilter struct {
	Query    string
	Category string
	Limit    int
	Offset   int
}

const itemCols = "id, name, category, location, found_at, description, status, photo_url, photo_credit"

func scanItem(row interface{ Scan(...any) error }) (models.Item, error) {
	var it models.Item
	err := row.Scan(&it.ID, &it.Name, &it.Category, &it.Location, &it.FoundAt, &it.Description, &it.Status, &it.PhotoURL, &it.PhotoCredit)
	return it, err
}

// ListItems returns one page of items (newest first) and the total that match the filter.
func (s *Store) ListItems(ctx context.Context, f ItemFilter) ([]models.Item, int, error) {
	var where []string
	var args []any
	for _, word := range strings.Fields(strings.ToLower(f.Query)) {
		like := "%" + escapeLike(word) + "%"
		where = append(where, `(lower(name) LIKE ? ESCAPE '\' OR lower(location) LIKE ? ESCAPE '\' OR lower(category) LIKE ? ESCAPE '\' OR lower(description) LIKE ? ESCAPE '\' OR lower(id) LIKE ? ESCAPE '\')`)
		args = append(args, like, like, like, like, like)
	}
	if f.Category != "" {
		where = append(where, "lower(category) = lower(?)")
		args = append(args, f.Category)
	}
	clause := ""
	if len(where) > 0 {
		clause = " WHERE " + strings.Join(where, " AND ")
	}

	var total int
	if err := s.DB.QueryRowContext(ctx, "SELECT count(*) FROM items"+clause, args...).Scan(&total); err != nil {
		return nil, 0, err
	}

	rows, err := s.DB.QueryContext(ctx,
		"SELECT "+itemCols+" FROM items"+clause+" ORDER BY found_at DESC, id DESC LIMIT ? OFFSET ?",
		append(args, f.Limit, f.Offset)...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	items := []models.Item{}
	for rows.Next() {
		it, err := scanItem(rows)
		if err != nil {
			return nil, 0, err
		}
		items = append(items, it)
	}
	return items, total, rows.Err()
}

func (s *Store) GetItem(ctx context.Context, id string) (models.Item, error) {
	it, err := scanItem(s.DB.QueryRowContext(ctx, "SELECT "+itemCols+" FROM items WHERE upper(id) = upper(?)", id))
	if errors.Is(err, sql.ErrNoRows) {
		return it, ErrNotFound
	}
	return it, err
}

func escapeLike(s string) string {
	r := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return r.Replace(s)
}

// ---------- users ----------

func (s *Store) CreateUser(ctx context.Context, name, nim, email, hash string) (models.User, error) {
	res, err := s.DB.ExecContext(ctx,
		"INSERT INTO users (name, nim, email, password_hash) VALUES (?, ?, ?, ?)", name, nim, email, hash)
	if err != nil {
		if strings.Contains(err.Error(), "UNIQUE") {
			return models.User{}, ErrDuplicate
		}
		return models.User{}, err
	}
	id, _ := res.LastInsertId()
	return s.GetUser(ctx, id)
}

func (s *Store) GetUser(ctx context.Context, id int64) (models.User, error) {
	u, _, err := s.scanUser(s.DB.QueryRowContext(ctx,
		"SELECT id, name, nim, email, created_at, password_hash FROM users WHERE id = ?", id))
	return u, err
}

// UserByEmail returns the user and its password hash, for the login check.
func (s *Store) UserByEmail(ctx context.Context, email string) (models.User, string, error) {
	return s.scanUser(s.DB.QueryRowContext(ctx,
		"SELECT id, name, nim, email, created_at, password_hash FROM users WHERE email = ?", email))
}

func (s *Store) scanUser(row *sql.Row) (models.User, string, error) {
	var u models.User
	var created, hash string
	err := row.Scan(&u.ID, &u.Name, &u.NIM, &u.Email, &created, &hash)
	if errors.Is(err, sql.ErrNoRows) {
		return u, "", ErrNotFound
	}
	if err != nil {
		return u, "", err
	}
	u.CreatedAt, _ = time.Parse(time.RFC3339, created)
	return u, hash, nil
}

// ---------- claims ----------

func (s *Store) CreateClaim(ctx context.Context, itemID string, userID int64, ciri string) (models.Claim, error) {
	item, err := s.GetItem(ctx, itemID)
	if err != nil {
		return models.Claim{}, err
	}
	if item.Status == models.StatusClaimed {
		return models.Claim{}, ErrAlreadyClaimed
	}
	res, err := s.DB.ExecContext(ctx,
		"INSERT INTO claims (item_id, user_id, ciri) VALUES (?, ?, ?)", item.ID, userID, ciri)
	if err != nil {
		if strings.Contains(err.Error(), "UNIQUE") {
			return models.Claim{}, ErrDuplicate
		}
		return models.Claim{}, err
	}
	id, _ := res.LastInsertId()
	var c models.Claim
	var created string
	err = s.DB.QueryRowContext(ctx,
		"SELECT id, item_id, user_id, ciri, status, created_at FROM claims WHERE id = ?", id).
		Scan(&c.ID, &c.ItemID, &c.UserID, &c.Ciri, &c.Status, &created)
	c.CreatedAt, _ = time.Parse(time.RFC3339, created)
	return c, err
}
