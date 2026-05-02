import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { assertMember, isContributor, handlePermissionError } from '@/lib/permissions'
import { assertSameTree, canonicalSpousePair } from '@/lib/tree-logic'
import { apiError } from '@/lib/errors'

export async function POST(req: NextRequest, { params }: { params: { id: string; personId: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    const body = await req.json()
    const { spouse_person_id, create_new, full_name, gender, birth_year, death_year } = body

    if (isContributor(membership)) {
      const payload = create_new
        ? { parentId: params.personId, create_new: true, full_name, gender, birth_year, death_year }
        : { personId: params.personId, spousePersonId: spouse_person_id }
      const { rows } = await pool.query(
        `INSERT INTO pending_changes (tree_id, submitted_by, action_type, payload_json)
         VALUES ($1, $2, 'add_spouse', $3) RETURNING id`,
        [params.id, session.userId, JSON.stringify(payload)]
      )
      return NextResponse.json({ pending: true, changeId: rows[0].id, message: 'Change submitted for review' }, { status: 202 })
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      let spouseId = spouse_person_id
      if (create_new) {
        if (!full_name || !['male', 'female'].includes(gender)) {
          await client.query('ROLLBACK')
          return apiError(400, 'full_name and valid gender required for new spouse')
        }
        const res = await client.query(
          'INSERT INTO persons (tree_id, full_name, gender, birth_year, death_year, is_spine_member) VALUES ($1, $2, $3, $4, $5, FALSE) RETURNING *',
          [params.id, full_name.trim(), gender, birth_year || null, death_year || null]
        )
        spouseId = res.rows[0].id
      } else {
        await assertSameTree(params.id, params.personId, spouseId)
      }

      if (params.personId === spouseId) {
        await client.query('ROLLBACK')
        return apiError(400, 'A person cannot be their own spouse')
      }

      const [lo, hi] = canonicalSpousePair(params.personId, spouseId)
      const linkRes = await client.query(
        `INSERT INTO spouse_links (tree_id, person_id, spouse_person_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (tree_id, person_id, spouse_person_id) DO NOTHING
         RETURNING *`,
        [params.id, lo, hi]
      )

      let link = linkRes.rows[0]
      if (!link) {
        const existing = await client.query(
          'SELECT * FROM spouse_links WHERE tree_id = $1 AND person_id = $2 AND spouse_person_id = $3',
          [params.id, lo, hi]
        )
        link = existing.rows[0]
      }

      let newSpouse = null
      if (create_new) {
        const sp = await client.query('SELECT * FROM persons WHERE id = $1', [spouseId])
        newSpouse = sp.rows[0]
      }

      await client.query('COMMIT')
      return NextResponse.json({ spouseLink: link, newPerson: newSpouse }, { status: 201 })
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }
  } catch (err) {
    return handlePermissionError(err)
  }
}
