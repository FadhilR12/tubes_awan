.PHONY: dev deploy stop test

# runs the backend and the frontend locally, without Docker (Ctrl+C stops both)
# frontend http://localhost:5500, backend http://localhost:8080
dev: frontend/node_modules backend/.env frontend/.env
	@cd backend && go build -o bin/server .
	@trap 'kill $$api $$web 2>/dev/null' EXIT; trap 'exit 0' INT TERM; \
	(cd backend && set -a && . ./.env && exec ./bin/server) & api=$$!; \
	(cd frontend && exec ./node_modules/.bin/vite) & web=$$!; \
	while kill -0 $$api 2>/dev/null && kill -0 $$web 2>/dev/null; do sleep 1; done; \
	echo "Backend atau frontend berhenti, lihat pesan error di atas."; exit 1

# first run only: the frontend dependencies and the .env files
frontend/node_modules: frontend/package.json frontend/package-lock.json
	cd frontend && npm ci
	@touch $@

backend/.env frontend/.env:
	cp $@.example $@

# runs the backend behind HTTPS on the server (needs CAMPUS_LF_DOMAIN)
deploy:
	-make stop
	docker compose -p campus_lf_prod -f ./deploy/ec2/docker-compose.yml up --build -d
	docker image prune -f # keeps the small free-tier disk from filling up

stop:
	docker compose -p campus_lf_prod -f ./deploy/ec2/docker-compose.yml down --remove-orphans

test:
	cd backend && go test ./...
