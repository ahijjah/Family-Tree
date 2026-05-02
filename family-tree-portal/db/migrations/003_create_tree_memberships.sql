DO $$ BEGIN
  CREATE TYPE tree_role AS ENUM ('super_admin', 'admin', 'editor', 'contributor', 'viewer');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS tree_memberships (
  id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id UUID NOT NULL REFERENCES family_trees(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role    tree_role NOT NULL,
  UNIQUE (tree_id, user_id)
);
