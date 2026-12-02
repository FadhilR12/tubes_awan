// Command server runs the Campus Lost & Found REST API.
package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"campus-lost-found/backend/internal/config"
	"campus-lost-found/backend/internal/db"
	"campus-lost-found/backend/internal/handlers"
	"campus-lost-found/backend/internal/middleware"
)

func main() {
	cfg := config.Load()

	store, err := db.Open(cfg.DBPath)
	if err != nil {
		log.Fatalf("buka database: %v", err)
	}
	defer store.Close()

	api := &handlers.API{Store: store, JWT: middleware.JWT{Secret: []byte(cfg.JWTSecret)}}
	var h http.Handler = api.Routes(cfg.UploadDir)
	h = middleware.CORS(cfg.AllowedOrigins, h)
	h = middleware.Logging(h)
	h = middleware.Recover(h)

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           h,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		log.Printf("API berjalan di http://localhost:%s (origin diizinkan: %v)", cfg.Port, cfg.AllowedOrigins)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	<-stop
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	log.Println("mematikan server...")
	_ = srv.Shutdown(ctx)
}
