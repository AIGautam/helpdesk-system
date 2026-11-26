# Database design
Full SQL: [schema.sql](../backend/src/db/schema.sql)

```mermaid
erDiagram
  users ||--o{ tickets : raises
  tickets ||--o{ comments : has
  users ||--o{ comments : writes
  tickets |o--o{ activity_logs : records
  users |o--o{ activity_logs : performs
  users ||--o{ notifications : receives
  tickets |o--o{ notifications : about
```

| Table | Main columns | Notes |
|---|---|---|
| users | name, email (unique), password_hash, role | role is user or admin |
| tickets | user_id, title, description, category, priority, status, resolved_at | CHECK constraints on fixed values |
| comments | ticket_id, user_id, body | removed with the ticket |
| activity_logs | ticket_id, actor_id, action, details (JSONB) | kept after ticket deletion |
| notifications | user_id, ticket_id, message, is_read | removed with the ticket or user |

- **Normalised:** user details are stored once and joined when needed.
- **CHECK constraints instead of enum types:** simpler to change.
- **Indexes:** `tickets(user_id)` for a user's list, `tickets(status, priority)` for admin filters, foreign keys on comments and activity, and `notifications(user_id, is_read)`.
- **JSONB details:** each event type stores different data without extra columns.
- **Trade-off:** search uses `ILIKE`, which scans rows. A trigram index would help at scale.
