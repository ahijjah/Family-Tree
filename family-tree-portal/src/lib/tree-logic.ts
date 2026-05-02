import { PoolClient } from 'pg'
import { pool } from './db'

export interface Person {
  id: string
  tree_id: string
  full_name: string
  gender: 'male' | 'female'
  birth_year: number | null
  death_year: number | null
  is_spine_member: boolean
}

export interface ParentLink {
  id: string
  tree_id: string
  child_person_id: string
  primary_parent_person_id: string
}

export interface SpouseLink {
  id: string
  tree_id: string
  person_id: string
  spouse_person_id: string
}

export interface ChildSpouseAssociation {
  id: string
  tree_id: string
  child_person_id: string
  primary_parent_person_id: string
  associated_spouse_person_id: string
}

export interface PendingChange {
  id: string
  action_type: string
  payload_json: Record<string, unknown>
  old_data_json: Record<string, unknown> | null
  submitter_email: string
  affected_person_id: string | null
  created_at: string
  status: string
}

export interface TreeData {
  persons: Person[]
  parentLinks: ParentLink[]
  spouseLinks: SpouseLink[]
  childSpouseAssociations: ChildSpouseAssociation[]
  pendingChanges: PendingChange[]
}

export async function assertSameTree(treeId: string, ...personIds: string[]): Promise<void> {
  if (personIds.length === 0) return
  const { rows } = await pool.query(
    'SELECT id FROM persons WHERE id = ANY($1) AND tree_id = $2',
    [personIds, treeId]
  )
  if (rows.length !== personIds.length) {
    throw { statusCode: 400, message: 'One or more persons do not belong to this tree' }
  }
}

export async function assertCanHaveChildren(
  client: PoolClient,
  treeId: string,
  parentPersonId: string
): Promise<void> {
  const treeRes = await client.query(
    'SELECT lineage_mode FROM family_trees WHERE id = $1',
    [treeId]
  )
  if (treeRes.rows[0]?.lineage_mode === 'male_line') {
    const personRes = await client.query(
      'SELECT gender FROM persons WHERE id = $1 AND tree_id = $2',
      [parentPersonId, treeId]
    )
    if (personRes.rows[0]?.gender === 'female') {
      throw { statusCode: 400, message: 'In male-line mode, females cannot have children added under them' }
    }
  }
}

export function canonicalSpousePair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a]
}

export async function buildTreeData(treeId: string): Promise<TreeData> {
  const [personsRes, linksRes, spouseRes, assocRes, pendingRes] = await Promise.all([
    pool.query('SELECT * FROM persons WHERE tree_id = $1 AND deleted_at IS NULL ORDER BY full_name', [treeId]),
    pool.query('SELECT * FROM primary_parent_links WHERE tree_id = $1 AND deleted_at IS NULL', [treeId]),
    pool.query('SELECT * FROM spouse_links WHERE tree_id = $1 AND deleted_at IS NULL', [treeId]),
    pool.query('SELECT * FROM child_spouse_associations WHERE tree_id = $1', [treeId]),
    pool.query(
      `SELECT pc.*, u.email as submitter_email
       FROM pending_changes pc
       JOIN users u ON u.id = pc.submitted_by
       WHERE pc.tree_id = $1 AND pc.status = 'pending'
       ORDER BY pc.created_at`,
      [treeId]
    ),
  ])
  return {
    persons: personsRes.rows,
    parentLinks: linksRes.rows,
    spouseLinks: spouseRes.rows,
    childSpouseAssociations: assocRes.rows,
    pendingChanges: pendingRes.rows,
  }
}
