# Multi-Tenant Notes API

A secure, private notes API built for the Azentrix Digital Services internship (Task 2). Each user's notes are fully isolated, abusive request patterns are throttled via rate limiting, and deleted notes go to a recoverable trash before permanent removal.

## Project Overview

This API lets users register, log in, and manage personal notes that only they can see. It implements:

- JWT authentication with short-lived access tokens and rotating refresh tokens
- Full CRUD for notes (title, body, tags, timestamps), scoped per user
- Search by title or tag
- Per-user rate limiting (30 requests/minute)
- Soft delete: deleting a note sends it to trash, where it can be restored or permanently removed
- Automated tests covering auth and notes flows
- Docker support for one-command local setup

## Technologies Used

- **Runtime:** Node.js, Express.js
- **Database:** MongoDB with Mongoose
- **Auth:** JSON Web Tokens (`jsonwebtoken`), password hashing with `bcryptjs`
- **Rate limiting:** `express-rate-limit`
- **Testing:** Jest, Supertest, `mongodb-memory-server` (in-memory Mongo for tests, no external DB needed)
- **Containerization:** Docker, Docker Compose

## Approach

- **Auth flow:** On register/login, the server issues an access token (15 min) and a refresh token (7 days). Only a SHA-256 hash of each refresh token is stored in the user document — not the raw token — so a database leak alone can't be used to mint sessions. `/api/auth/refresh` rotates tokens: it invalidates the old refresh token and issues a new pair, limiting the blast radius if one leaks.
- **Data isolation:** Every note is tied to a `user` field. All note queries filter by `req.userId` (extracted from the verified access token), so there's no route where one user's ID could be swapped in to read another user's data.
- **Rate limiting:** Applied per authenticated user (keyed on `req.userId`, falling back to IP for anonymous routes) rather than globally, so one user hitting limits doesn't affect others.
- **Soft delete:** Notes have `isDeleted` and `deletedAt` fields instead of being removed on delete. Normal list/get queries filter out deleted notes; a separate `/trash` view surfaces them, with explicit restore and permanent-delete endpoints.

## Setup Instructions

### Option A — Local (Node + MongoDB)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy the example environment file and fill in your own secrets:
   ```bash
   cp .env.example .env
   ```
3. Make sure MongoDB is running locally (or update `MONGO_URI` in `.env` to point at your own instance, e.g. MongoDB Atlas).
4. Start the server:
   ```bash
   npm start
   # or for auto-reload during development:
   npm run dev
   ```
   The API will be available at `http://localhost:5000`.

### Option B — Docker (recommended, no local Mongo needed)

```bash
docker-compose up --build
```

This starts the API on `http://localhost:5000` and a MongoDB instance together. Set `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` as environment variables before running, or edit the defaults in `docker-compose.yml`.

### Running Tests

```bash
npm test
```

Tests spin up an in-memory MongoDB instance automatically (via `mongodb-memory-server`), so no real database connection is needed to run them. The first run downloads a small MongoDB binary, so it needs internet access once.

## API Documentation

Base URL: `http://localhost:5000`

### Auth

| Method | Endpoint             | Body                              | Description                          |
|--------|-----------------------|------------------------------------|---------------------------------------|
| POST   | `/api/auth/register`  | `{ email, password, name? }`       | Create a new account                  |
| POST   | `/api/auth/login`     | `{ email, password }`              | Log in, returns access + refresh token|
| POST   | `/api/auth/refresh`   | `{ refreshToken }`                 | Rotate and get a new token pair       |
| POST   | `/api/auth/logout`    | `{ refreshToken }`                 | Revoke a refresh token                |

All note endpoints below require:
```
Authorization: Bearer <accessToken>
```

### Notes

| Method | Endpoint                    | Body / Query                          | Description                            |
|--------|------------------------------|----------------------------------------|------------------------------------------|
| POST   | `/api/notes`                | `{ title, body?, tags? }`              | Create a note                            |
| GET    | `/api/notes`                | `?search=keyword` (optional)           | List your notes; searches title & tags   |
| GET    | `/api/notes/:id`             | —                                       | Get a single note                        |
| PUT    | `/api/notes/:id`             | `{ title?, body?, tags? }`             | Update a note                            |
| DELETE | `/api/notes/:id`             | —                                       | Soft-delete (move to trash)              |
| GET    | `/api/notes/trash/all`       | —                                       | List trashed notes                       |
| POST   | `/api/notes/:id/restore`     | —                                       | Restore a note from trash                |
| DELETE | `/api/notes/:id/permanent`   | —                                       | Permanently delete a trashed note        |

### Example: Register + Create a Note

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"karthik@example.com","password":"password123","name":"Karthik"}'

curl -X POST http://localhost:5000/api/notes \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <accessToken from register response>" \
  -d '{"title":"React interview notes","body":"Hooks, virtual DOM","tags":["react","interview"]}'
```

## Screenshots / Demo

_Add screenshots of Postman/curl requests and responses here, plus a link to your Loom walkthrough video._

## Notes on Security Choices

- Passwords are hashed with bcrypt (10 salt rounds) before being stored — never stored in plain text.
- Refresh tokens are stored server-side only as hashes, and rotated on every use.
- Every note query is scoped to `req.userId`, so cross-user access attempts return 404 rather than leaking existence of another user's note.
