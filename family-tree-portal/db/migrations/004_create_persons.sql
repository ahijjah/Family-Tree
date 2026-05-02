DO $$ BEGIN
  CREATE TYPE gender_type AS ENUM ('male', 'female');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS persons (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id    UUID NOT NULL REFERENCES family_trees(id) ON DELETE CASCADE,
  full_name  TEXT NOT NULL,
  gender     gender_type NOT NULL,
  birth_year SMALLINT,
  death_year SMALLINT
);

CREATE INDEX IF NOT EXISTS idx_persons_tree_id ON persons(tree_id);
