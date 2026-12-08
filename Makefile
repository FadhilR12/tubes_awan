.PHONY: run deploy stop test

# runs the backend locally at http://localhost:8080
run:
	-docker compose -p campus_lf -f ./deploy/local/docker-compose.yml down
	docker compose -p campus_lf -f ./deploy/local/docker-compose.yml up --build

# runs the backend behind HTTPS on the server (needs CAMPUS_LF_DOMAIN)
deploy:
	-make stop
	docker compose -p campus_lf_prod -f ./deploy/ec2/docker-compose.yml up --build -d
	docker image prune -f # keeps the small free-tier disk from filling up

stop:
	docker compose -p campus_lf_prod -f ./deploy/ec2/docker-compose.yml down --remove-orphans

test:
	cd backend && go test ./...
