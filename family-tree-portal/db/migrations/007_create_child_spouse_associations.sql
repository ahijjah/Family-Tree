CREATE TABLE IF NOT EXISTS child_spouse_associations (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id                     UUID NOT NULL REFERENCES family_trees(id) ON DELETE CASCADE,
  child_person_id             UUID NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  primary_parent_person_id    UUID NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  associated_spouse_person_id UUID NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  UNIQUE (tree_id, child_person_id, primary_parent_person_id, associated_spouse_person_id)
);
