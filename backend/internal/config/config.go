// Package config reads the server settings from environment variables.
package config

import (
	"log"
	"os"
	"strings"
)

type Config struct {
	Port           string
	DBPath         string
	JWTSecret      string
	AllowedOrigins []string
	UploadDir      string
}

const devSecret = "dev-secret-ganti-di-produksi"

// Load reads the environment, falling back to development defaults.
func Load() Config {
	cfg := Config{
		Port:      env("PORT", "8080"),
		DBPath:    env("DB_PATH", "lostfound.db"),
		JWTSecret: env("JWT_SECRET", devSecret),
		UploadDir: env("UPLOAD_DIR", "uploads"),
		AllowedOrigins: splitList(env("ALLOWED_ORIGINS",
			"http://localhost:5500,http://127.0.0.1:5500")),
	}
	if cfg.JWTSecret == devSecret {
		log.Println("peringatan: JWT_SECRET belum di-set, memakai secret development")
	}
	return cfg
}

func env(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func splitList(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, strings.TrimRight(p, "/"))
		}
	}
	return out
}
