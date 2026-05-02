import { Pool } from 'pg'
import fs from 'fs'
import path from 'path'

require('dotenv').config({ path: path.join(__dirname, '../.env.local') })

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

async function migrate() {
  const client = await pool.connect()
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        filename TEXT PRIMARY KEY,
        run_at   TIMESTAMPTZ DEFAULT NOW()
      )
    `)

    const migrationsDir = path.join(__dirname, '../db/migrations')
    const files = fs.readdirSync(migrationsDir).sort()

    for (const file of files) {
      if (!file.endsWith('.sql')) continue
      const { rows } = await client.query(
        'SELECT filename FROM _migrations WHERE filename = $1',
        [file]
      )
      if (rows.length > 0) {
        console.log(`Skipping (already run): ${file}`)
        continue
      }
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8')
      await client.query('BEGIN')
      await client.query(sql)
      await client.query('INSERT INTO _migrations (filename) VALUES ($1)', [file])
      await client.query('COMMIT')
      console.log(`Migrated: ${file}`)
    }
    console.log('All migrations complete.')
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Migration failed:', e)
    process.exit(1)
  } finally {
    client.release()
    await pool.end()
  }
}

migrate()
