DO $$ BEGIN
  CREATE TYPE lineage_mode AS ENUM ('inclusive', 'male_line');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS family_trees (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL,
  owner_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lineage_mode lineage_mode NOT NULL DEFAULT 'inclusive',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
