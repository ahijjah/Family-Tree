-- Track whether a person is a backbone tree member (root or child) vs. an attached spouse.
-- Persons added via the "Add Spouse → create new" flow are NOT spine members and must not
-- appear as independent root nodes in the tree view.
ALTER TABLE persons ADD COLUMN IF NOT EXISTS is_spine_member BOOLEAN NOT NULL DEFAULT TRUE;

-- Fix child_spouse_associations unique constraint.
-- The original 4-column constraint allowed multiple associations per child (one per combo).
-- The correct rule is: one association per child, period.
-- Find and drop the old 4-column unique constraint, then add the correct 2-column one.
DO $$
DECLARE
  v_name TEXT;
BEGIN
  SELECT tc.constraint_name INTO v_name
  FROM information_schema.table_constraints tc
  JOIN information_schema.constraint_column_usage ccu
    ON ccu.constraint_name = tc.constraint_name
   AND ccu.table_name = tc.table_name
  WHERE tc.table_name = 'child_spouse_associations'
    AND tc.constraint_type = 'UNIQUE'
    AND ccu.column_name = 'associated_spouse_person_id'
  LIMIT 1;

  IF v_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE child_spouse_associations DROP CONSTRAINT %I', v_name);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'child_spouse_associations'
      AND constraint_name = 'child_spouse_assoc_unique_child'
  ) THEN
    ALTER TABLE child_spouse_associations
      ADD CONSTRAINT child_spouse_assoc_unique_child UNIQUE (tree_id, child_person_id);
  END IF;
END $$;
