// Package models holds the JSON shapes shared by the database layer and the handlers.
package models

import "time"

type Item struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Category    string `json:"category"`
	Location    string `json:"location"`
	FoundAt     string `json:"found_at"` // YYYY-MM-DD
	Description string `json:"description"`
	Status      string `json:"status"` // found | claimed
	PhotoURL    string `json:"photo_url"`
	PhotoCredit string `json:"photo_credit"`
}

type User struct {
	ID        int64     `json:"id"`
	Name      string    `json:"name"`
	NIM       string    `json:"nim"`
	Email     string    `json:"email"`
	CreatedAt time.Time `json:"created_at"`
}

type Claim struct {
	ID        int64     `json:"id"`
	ItemID    string    `json:"item_id"`
	UserID    int64     `json:"user_id"`
	Ciri      string    `json:"ciri"`
	Status    string    `json:"status"` // pending | approved | rejected
	CreatedAt time.Time `json:"created_at"`
}

const (
	StatusFound   = "found"
	StatusClaimed = "claimed"
)
