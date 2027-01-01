# The Node and Go versions are the ones the project is developed with.
FROM node:24.13.0-alpine AS frontend
WORKDIR /frontend
# Copied before the code, so the packages are only installed again when they change.
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM golang:1.27.5-alpine AS backend
WORKDIR /backend
COPY backend/ ./
# Without cgo the binary needs no system libraries, so it can run on an empty image.
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /server ./cmd/server

FROM scratch
WORKDIR /app
COPY --from=backend /server ./server
COPY --from=frontend /frontend/dist ./static
# Any user other than root. It is a number because this image has no list of users.
USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/app/server"]
