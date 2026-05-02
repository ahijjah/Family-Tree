-- Soft delete support
ALTER TABLE persons ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE spouse_links ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE primary_parent_links ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Pending changes enhancements
ALTER TABLE pending_changes
  ADD COLUMN IF NOT EXISTS old_data_json     JSONB,
  ADD COLUMN IF NOT EXISTS affected_person_id UUID REFERENCES persons(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rejection_reason   TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_by        UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at        TIMESTAMPTZ;

-- Activity log
CREATE TABLE IF NOT EXISTS activity_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id      UUID NOT NULL REFERENCES family_trees(id) ON DELETE CASCADE,
  actor_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action       TEXT NOT NULL,
  target_type  TEXT,
  target_id    UUID,
  detail_json  JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_tree ON activity_logs(tree_id, created_at DESC);
