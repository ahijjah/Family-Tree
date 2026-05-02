-- Track who created each invitation
ALTER TABLE invitations
  ADD COLUMN IF NOT EXISTS invited_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL;

-- Track who accepted and when
ALTER TABLE invitations
  ADD COLUMN IF NOT EXISTS accepted_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS accepted_at         TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS expires_at          TIMESTAMPTZ;

-- Make invited_email optional (link-only invitations)
ALTER TABLE invitations ALTER COLUMN invited_email DROP NOT NULL;

-- Track when a member joined the tree (default NOW() so existing rows get current time)
ALTER TABLE tree_memberships
  ADD COLUMN IF NOT EXISTS joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
