CREATE TABLE IF NOT EXISTS spouse_links (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id          UUID NOT NULL REFERENCES family_trees(id) ON DELETE CASCADE,
  person_id        UUID NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  spouse_person_id UUID NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  UNIQUE (tree_id, person_id, spouse_person_id),
  CHECK (person_id <> spouse_person_id)
);

CREATE INDEX IF NOT EXISTS idx_spouse_links_person ON spouse_links(person_id);
CREATE INDEX IF NOT EXISTS idx_spouse_links_spouse ON spouse_links(spouse_person_id);
