import type { PoolClient } from 'pg'

interface ActivityParams {
  treeId: string
  actorId: string
  action: string
  targetType?: string
  targetId?: string
  detail?: Record<string, unknown>
}

export async function logActivity(client: PoolClient, params: ActivityParams): Promise<void> {
  await client.query(
    `INSERT INTO activity_logs (tree_id, actor_id, action, target_type, target_id, detail_json)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      params.treeId,
      params.actorId,
      params.action,
      params.targetType ?? null,
      params.targetId ?? null,
      params.detail ? JSON.stringify(params.detail) : null,
    ]
  )
}
