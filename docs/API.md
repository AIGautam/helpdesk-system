# API reference
Base path `/api`. Protected routes need `Authorization: Bearer <token>`.

| Method | Path | Access | Body / query |
|---|---|---|---|
| GET | /health | Public | |
| POST | /auth/register | Public | name, email, password (8–72) |
| POST | /auth/login | Public | email, password |
| GET | /auth/me | Logged in | |
| GET | /tickets | Logged in | page, limit, status, priority, category, search, sortBy, order |
| POST | /tickets | User | title (3–150), description (10–5000), category, priority? |
| GET | /tickets/stats | Logged in | |
| GET | /tickets/:id | Owner or admin | |
| PATCH | /tickets/:id | Owner, open only | title?, description?, category?, priority? |
| PATCH | /tickets/:id/manage | Admin | status?, priority? |
| DELETE | /tickets/:id | Owner (open) or admin | |
| GET | /tickets/:id/comments | Owner or admin | |
| POST | /tickets/:id/comments | Owner or admin | body (1–2000) |
| GET | /tickets/:id/activity | Owner or admin | |
| GET | /notifications | Logged in | |
| PATCH | /notifications/:id/read | Recipient | |

Values:
- category: technical, billing, account, general
- priority: low, medium, high, urgent
- status: open, in_progress, resolved, closed
- sortBy: created_at, updated_at, priority, status; order: asc, desc

## Examples
`POST /auth/login` → 200

    { "user": { "id": 2, "name": "Asha", "email": "asha@example.com", "role": "user" }, "token": "<jwt>" }

`GET /tickets?status=open&page=1` → 200

    { "data": [ ... ], "pagination": { "page": 1, "limit": 10, "total": 1, "totalPages": 1 } }

Error format

    { "error": { "message": "Validation failed", "details": [ { "field": "title", "message": "..." } ] } }

Status codes: 200, 201, 204, 400 validation, 401 unauthenticated, 403 wrong role, 404 not found, 409 rule conflict, 413 too large, 429 rate limited, 500 server error.
