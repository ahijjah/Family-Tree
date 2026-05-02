import { pool } from './db'
import { apiError } from './errors'
import { NextResponse } from 'next/server'

export type TreeRole = 'super_admin' | 'admin' | 'editor' | 'contributor' | 'viewer'

export interface TreeMembership {
  id: string
  tree_id: string
  user_id: string
  role: TreeRole
}

const ROLE_RANK: Record<TreeRole, number> = {
  viewer: 0,
  contributor: 1,
  editor: 2,
  admin: 3,
  super_admin: 4,
}

export async function getMembership(treeId: string, userId: string): Promise<TreeMembership | null> {
  const { rows } = await pool.query(
    'SELECT * FROM tree_memberships WHERE tree_id = $1 AND user_id = $2',
    [treeId, userId]
  )
  return rows[0] ?? null
}

export async function assertMember(treeId: string, userId: string): Promise<TreeMembership> {
  const membership = await getMembership(treeId, userId)
  if (!membership) throw { statusCode: 403, message: 'Not a member of this tree' }
  return membership
}

export function assertRole(membership: TreeMembership, minimum: TreeRole): void {
  if (ROLE_RANK[membership.role] < ROLE_RANK[minimum]) {
    throw { statusCode: 403, message: `Requires ${minimum} role or higher` }
  }
}

export function canEdit(membership: TreeMembership): boolean {
  return ROLE_RANK[membership.role] >= ROLE_RANK['editor']
}

export function isContributor(membership: TreeMembership): boolean {
  return membership.role === 'contributor'
}

export function handlePermissionError(err: unknown): NextResponse {
  if (err && typeof err === 'object' && 'statusCode' in err) {
    const e = err as { statusCode: number; message: string }
    return apiError(e.statusCode, e.message)
  }
  throw err
}
