# Family Tree Portal — Setup Guide

## Prerequisites

- Node.js 18+
- PostgreSQL 14+

## 1. Start PostgreSQL

Using Docker (easiest):
```bash
docker run -d --name ftp-db \
  -e POSTGRES_DB=family_tree \
  -e POSTGRES_USER=user \
  -e POSTGRES_PASSWORD=password \
  -p 5432:5432 \
  postgres:16
```

Or use your local PostgreSQL — create a database called `family_tree`.

## 2. Configure environment

Edit `.env.local`:
```
DATABASE_URL=postgresql://user:password@localhost:5432/family_tree
JWT_SECRET=your-long-random-secret-here
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Generate a JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 3. Run database migrations

```bash
npm run migrate
```

This runs all 9 SQL files in `db/migrations/` in order, tracking which have been applied.

## 4. Start the development server

```bash
npm run dev
```

Open http://localhost:3000

## Smoke Test Checklist

- [ ] Sign up with a new email → lands on /dashboard
- [ ] Create a tree (inclusive mode) → redirected to tree view
- [ ] Add root person → card appears in tree
- [ ] Add child to root → child card appears below with indent
- [ ] Add spouse to root → spouse tag appears inline
- [ ] Invite second user by email → copy link → open in incognito → sign up → accept → check /members
- [ ] As contributor (second user): add child → 202 response, tree unchanged
- [ ] As admin (first user): go to /approvals, approve → person appears in tree
- [ ] Create tree with male_line mode, add female root → Add Child button is hidden
- [ ] Viewer: all Add Child / Add Spouse buttons are hidden, tree is readable

## Project Structure

```
src/
  app/           # Next.js App Router pages + API routes
  lib/           # Shared server-side utilities (db, auth, permissions)
  components/    # React components (ui, auth, tree, members, approvals)
  middleware.ts  # Edge runtime route protection
db/
  migrations/    # 9 sequential SQL migration files
scripts/
  migrate.ts     # Migration runner
```

## Roles

| Role | Capabilities |
|------|-------------|
| super_admin | Full control, manage members, approve changes |
| admin | Can edit, approve changes, invite members |
| editor | Can directly edit tree data |
| contributor | Submits changes for approval (cannot edit live data) |
| viewer | Read-only access |

## Lineage Modes

| Mode | Rule |
|------|------|
| inclusive | Both males and females can have children |
| male_line | Only males can have children added under them |
