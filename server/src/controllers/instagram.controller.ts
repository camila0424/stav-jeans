import { Request, Response } from 'express'
import { getCachedInstagramMedia } from '../services/instagram.service'

export async function getInstagramFeed(_req: Request, res: Response) {
  try {
    const media = await getCachedInstagramMedia()
    res.json(media)
  } catch {
    res.status(500).json({ error: 'Error al obtener el feed de Instagram' })
  }
}
