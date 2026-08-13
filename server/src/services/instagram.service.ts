import pool from '../db/connection'

const GRAPH_URL = 'https://graph.instagram.com'
const REFRESH_MARGIN_DAYS = 10
const MEDIA_LIMIT = 12

interface InstagramConfigRow {
  ig_user_id: string
  access_token: string
  token_expires_at: string | null
  media: InstagramMediaItem[]
  media_synced_at: string | null
}

export interface InstagramMediaItem {
  id: string
  caption?: string
  media_type: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM'
  media_url: string
  thumbnail_url?: string
  permalink: string
  timestamp: string
}

async function getConfig(): Promise<InstagramConfigRow | null> {
  const { rows } = await pool.query('SELECT * FROM instagram_config WHERE id = 1')
  return rows[0] ?? null
}

async function refreshTokenIfNeeded(config: InstagramConfigRow): Promise<string> {
  const expiresAt = config.token_expires_at ? new Date(config.token_expires_at) : null
  const marginMs = REFRESH_MARGIN_DAYS * 24 * 60 * 60 * 1000
  const needsRefresh = !expiresAt || expiresAt.getTime() - Date.now() < marginMs

  if (!needsRefresh) return config.access_token

  const url = new URL(`${GRAPH_URL}/refresh_access_token`)
  url.searchParams.set('grant_type', 'ig_refresh_token')
  url.searchParams.set('access_token', config.access_token)

  const res = await fetch(url)
  const data = await res.json()

  if (!res.ok || !data.access_token) {
    console.error('Error refrescando token de Instagram:', data)
    return config.access_token
  }

  const newExpiresAt = new Date(Date.now() + data.expires_in * 1000).toISOString()

  await pool.query(
    `UPDATE instagram_config SET access_token = $1, token_expires_at = $2, updated_at = NOW() WHERE id = 1`,
    [data.access_token, newExpiresAt]
  )

  return data.access_token
}

async function fetchMediaFromInstagram(igUserId: string, accessToken: string): Promise<InstagramMediaItem[]> {
  const url = new URL(`${GRAPH_URL}/${igUserId}/media`)
  url.searchParams.set('fields', 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp')
  url.searchParams.set('limit', String(MEDIA_LIMIT))
  url.searchParams.set('access_token', accessToken)

  const res = await fetch(url)
  const data = await res.json()

  if (!res.ok || !data.data) {
    console.error('Error obteniendo media de Instagram:', data)
    return []
  }

  return data.data as InstagramMediaItem[]
}

export async function syncInstagramMedia(): Promise<void> {
  const config = await getConfig()
  if (!config || !config.access_token || !config.ig_user_id) return

  try {
    const accessToken = await refreshTokenIfNeeded(config)
    const media = await fetchMediaFromInstagram(config.ig_user_id, accessToken)
    if (media.length === 0) return

    await pool.query(
      `UPDATE instagram_config SET media = $1, media_synced_at = NOW() WHERE id = 1`,
      [JSON.stringify(media)]
    )
  } catch (err) {
    console.error('Error sincronizando Instagram:', err)
  }
}

export async function getCachedInstagramMedia(): Promise<InstagramMediaItem[]> {
  const config = await getConfig()
  return config?.media ?? []
}
