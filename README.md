# Mini Helpdesk System

Users raise support tickets and comment on them. Admins view, filter and resolve them.

**Live demo:** _add your deployment link here_

## Technologies
Node.js, Express, PostgreSQL (`pg`, plain SQL), JWT, bcryptjs, Zod, Helmet, express-rate-limit, React + Vite, Docker, `node:test`.

## Setup
### Docker
    docker compose up --build
Open http://localhost:4000. Demo admin: `admin@example.com` / `ChangeMe123!`.

### Manual (Node 22.9+, PostgreSQL 14+)
    createdb helpdesk
    cd backend
    cp .env.example .env      # edit values
    npm install
    npm run migrate           # creates tables and the admin account
    npm run dev
In a second terminal:

    cd frontend
    npm install
    npm run dev               # http://localhost:5173

### Tests
    cd backend && npm test
Unit tests cover access control, status rules, published events and handler failure.

## Architecture
    routes -> middleware (auth, role, validation) -> services -> PostgreSQL
                                                        |
                                                   event bus -> handlers (activity log, notifications)

| Folder (backend/src) | Responsibility |
|---|---|
| routes | HTTP endpoints, status codes |
| middleware | authentication, roles, validation, errors |
| validators | Zod request schemas |
| services | business rules and queries |
| events | event bus and handlers |
| db, config | schema, connection, environment |

## Business rules
| Action | User (own tickets only) | Admin (all tickets) |
|---|---|---|
| Create ticket | Yes | No |
| Edit title, description, category, priority | While open | No (priority via manage) |
| Delete | While open | Any time |
| Change status | No | Yes |
| Comment | Unless closed | Yes |

Status changes allowed:
- open → in_progress, resolved, closed
- in_progress → open, resolved, closed
- resolved → open, in_progress, closed
- closed → open

## Event handling
| Event | Activity log | Notification |
|---|---|---|
| ticket.created | Yes | Admins |
| ticket.updated | Yes | Admins |
| ticket.deleted | Yes | None |
| ticket.status_changed | Yes | Owner (skipped for resolved) |
| ticket.priority_changed | Yes | Owner |
| ticket.resolved | Yes | Owner |
| comment.added | Yes | Owner if admin commented, otherwise admins |

Services publish events after the database write; handlers subscribe in `events/handlers.js`. A new action (such as email) is one more subscriber.

## Implementation decisions
- **PostgreSQL:** the data is relational, and foreign keys and check constraints protect integrity.
- **Plain parameterised SQL:** transparent queries and protection against SQL injection.
- **Service factories** receive `db` and `bus`, so they can be tested with fakes.
- **404 for other users' tickets**, so ticket IDs cannot be probed.
- **User loaded on every request**, so role changes and deletions apply immediately.
- **Guarded updates** (`WHERE status = ...`) prevent two people overwriting each other.

## Security
bcrypt password hashing, expiring HS256 tokens, role always set by the server, strict input validation, rate-limited auth routes, Helmet headers, CORS allow-list, request size limit, generic errors for unexpected failures.

## Known limitations and next steps
- The event bus is in memory: events can be lost if the process crashes. A transactional outbox or a queue (BullMQ) would fix this.
- The token is kept in `localStorage`, which is exposed if an XSS bug exists. An httpOnly cookie with CSRF protection is the safer option.
- No refresh tokens, email notifications or API integration tests yet.
- The schema is applied by one idempotent script; a migration tool is needed once the schema changes.
- The UI shows the latest 50 notifications and updates on page open, not in real time.

## Deployment (Render)
1. Push this repository to GitHub.
2. In Render, choose **New > Blueprint** and select the repository (`render.yaml`).
3. Enter `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD`.
4. Add the resulting URL under "Live demo" above.

Check Render's current free-plan limits; free databases can expire. If the frontend is on another domain, set `CORS_ORIGIN` and proxy `/api` to the backend.

## Documentation
- [API reference](docs/API.md)
- [Database design](docs/DATABASE.md)
- [Postman collection](docs/helpdesk.postman_collection.json)
