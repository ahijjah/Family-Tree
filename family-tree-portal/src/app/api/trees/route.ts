import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { apiError } from '@/lib/errors'

export async function GET() {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')

  try {
    const { rows } = await pool.query(
      `SELECT ft.*, tm.role
       FROM family_trees ft
       JOIN tree_memberships tm ON tm.tree_id = ft.id AND tm.user_id = $1
       ORDER BY ft.created_at DESC`,
      [session.userId]
    )
    return NextResponse.json({ trees: rows })
  } catch (err) {
    console.error('List trees error:', err)
    return apiError(500, 'Failed to fetch trees')
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')

  try {
    const body = await req.json()
    const { name, lineage_mode = 'inclusive' } = body

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return apiError(400, 'Tree name is required')
    }
    if (!['inclusive', 'male_line'].includes(lineage_mode)) {
      return apiError(400, 'lineage_mode must be inclusive or male_line')
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const { rows } = await client.query(
        'INSERT INTO family_trees (name, owner_id, lineage_mode) VALUES ($1, $2, $3) RETURNING *',
        [name.trim(), session.userId, lineage_mode]
      )
      const tree = rows[0]
      await client.query(
        'INSERT INTO tree_memberships (tree_id, user_id, role) VALUES ($1, $2, $3)',
        [tree.id, session.userId, 'super_admin']
      )
      await client.query('COMMIT')
      return NextResponse.json({ tree: { ...tree, role: 'super_admin' } }, { status: 201 })
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }
  } catch (err) {
    console.error('Create tree error:', err)
    return apiError(500, 'Failed to create tree')
  }
}
