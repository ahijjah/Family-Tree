DO $$ BEGIN
  CREATE TYPE invitation_status AS ENUM ('pending', 'accepted');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS invitations (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id        UUID NOT NULL REFERENCES family_trees(id) ON DELETE CASCADE,
  invited_email  TEXT NOT NULL,
  role_to_assign tree_role NOT NULL,
  invite_token   TEXT NOT NULL UNIQUE,
  status         invitation_status NOT NULL DEFAULT 'pending',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invitations_token ON invitations(invite_token);
