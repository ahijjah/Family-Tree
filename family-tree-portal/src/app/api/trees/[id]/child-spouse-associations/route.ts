import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { assertMember, assertRole, handlePermissionError } from '@/lib/permissions'
import { apiError } from '@/lib/errors'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    assertRole(membership, 'editor')
    const body = await req.json()
    const { child_person_id, primary_parent_person_id, associated_spouse_person_id } = body

    if (!child_person_id || !primary_parent_person_id || !associated_spouse_person_id) {
      return apiError(400, 'child_person_id, primary_parent_person_id, and associated_spouse_person_id are required')
    }

    const { rows } = await pool.query(
      `INSERT INTO child_spouse_associations (tree_id, child_person_id, primary_parent_person_id, associated_spouse_person_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING
       RETURNING *`,
      [params.id, child_person_id, primary_parent_person_id, associated_spouse_person_id]
    )
    return NextResponse.json({ association: rows[0] ?? null }, { status: 201 })
  } catch (err) {
    return handlePermissionError(err)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    assertRole(membership, 'editor')
    const body = await req.json()
    const { child_person_id, primary_parent_person_id, associated_spouse_person_id } = body

    await pool.query(
      `DELETE FROM child_spouse_associations
       WHERE tree_id = $1 AND child_person_id = $2 AND primary_parent_person_id = $3 AND associated_spouse_person_id = $4`,
      [params.id, child_person_id, primary_parent_person_id, associated_spouse_person_id]
    )
    return NextResponse.json({ ok: true })
  } catch (err) {
    return handlePermissionError(err)
  }
}
