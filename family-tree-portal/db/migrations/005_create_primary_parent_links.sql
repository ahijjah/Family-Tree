CREATE TABLE IF NOT EXISTS primary_parent_links (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id                  UUID NOT NULL REFERENCES family_trees(id) ON DELETE CASCADE,
  child_person_id          UUID NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  primary_parent_person_id UUID NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  UNIQUE (tree_id, child_person_id),
  CHECK (child_person_id <> primary_parent_person_id)
);

CREATE INDEX IF NOT EXISTS idx_ppl_parent ON primary_parent_links(primary_parent_person_id);
