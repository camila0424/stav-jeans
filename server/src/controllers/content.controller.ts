import { Request, Response } from 'express'
import pool from '../db/connection'

// Bloques de contenido editables desde el panel de administración.
// Cada bloque guarda un JSON con textos e imágenes (nunca estructura ni código).
const ALLOWED_KEYS = ['nosotras', 'categorias', 'anuncio', 'contacto'] as const
const MAX_BYTES = 200 * 1024

function isAllowedKey(key: string): boolean {
  return (ALLOWED_KEYS as readonly string[]).includes(key)
}

export async function getContent(req: Request, res: Response) {
  const { key } = req.params
  if (!isAllowedKey(key)) {
    return res.status(404).json({ error: 'Contenido no encontrado' })
  }
  try {
    const { rows } = await pool.query('SELECT data FROM site_content WHERE key = $1', [key])
    // Si aún no se ha guardado nada, devuelve {} y el frontend usa sus valores por defecto
    res.json(rows[0]?.data ?? {})
  } catch (error) {
    console.error('Error al obtener contenido:', error)
    res.status(500).json({ error: 'Error al obtener contenido' })
  }
}

export async function updateContent(req: Request, res: Response) {
  const { key } = req.params
  if (!isAllowedKey(key)) {
    return res.status(404).json({ error: 'Contenido no encontrado' })
  }

  const data = req.body
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return res.status(400).json({ error: 'Contenido inválido' })
  }
  if (Buffer.byteLength(JSON.stringify(data)) > MAX_BYTES) {
    return res.status(413).json({ error: 'El contenido es demasiado grande' })
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO site_content (key, data) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
       RETURNING data`,
      [key, JSON.stringify(data)]
    )
    res.json(rows[0].data)
  } catch (error) {
    console.error('Error al guardar contenido:', error)
    res.status(500).json({ error: 'Error al guardar contenido' })
  }
}
