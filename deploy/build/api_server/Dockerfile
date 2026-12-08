FROM golang:1.26.5-alpine AS builder

WORKDIR /src
COPY ./backend/go.mod ./
COPY ./backend/*.go ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/api_server .

# no shell, runs as a non-root user (~10 MB)
FROM gcr.io/distroless/static-debian12:nonroot

WORKDIR /app
COPY --from=builder /out/api_server ./api_server
COPY ./backend/uploads ./uploads
# the sample items. Docker copies them into the data volume only while it is
# empty (the first run), so later builds never overwrite the live data
COPY --chown=nonroot:nonroot ./backend/data/items.json ./data/items.json

ENV DATA_DIR=/app/data
ENTRYPOINT ["/app/api_server"]
