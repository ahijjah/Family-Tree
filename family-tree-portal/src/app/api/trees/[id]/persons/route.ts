import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { assertMember, isContributor, handlePermissionError } from '@/lib/permissions'
import { buildTreeData } from '@/lib/tree-logic'
import { apiError } from '@/lib/errors'

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    await assertMember(params.id, session.userId)
    const data = await buildTreeData(params.id)
    return NextResponse.json(data)
  } catch (err) {
    return handlePermissionError(err)
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    const body = await req.json()
    const { full_name, gender, birth_year, death_year } = body

    if (!full_name || typeof full_name !== 'string' || full_name.trim().length === 0) {
      return apiError(400, 'full_name is required')
    }
    if (!['male', 'female'].includes(gender)) {
      return apiError(400, 'gender must be male or female')
    }

    if (isContributor(membership)) {
      const { rows } = await pool.query(
        `INSERT INTO pending_changes (tree_id, submitted_by, action_type, payload_json)
         VALUES ($1, $2, 'add_person', $3) RETURNING id`,
        [params.id, session.userId, JSON.stringify({ full_name: full_name.trim(), gender, birth_year: birth_year || null, death_year: death_year || null })]
      )
      return NextResponse.json({ pending: true, changeId: rows[0].id, message: 'Change submitted for review' }, { status: 202 })
    }

    const { rows } = await pool.query(
      'INSERT INTO persons (tree_id, full_name, gender, birth_year, death_year) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [params.id, full_name.trim(), gender, birth_year || null, death_year || null]
    )
    return NextResponse.json({ person: rows[0] }, { status: 201 })
  } catch (err) {
    return handlePermissionError(err)
  }
}
