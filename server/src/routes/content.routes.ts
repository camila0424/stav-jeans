import { Router } from 'express'
import { getContent, updateContent } from '../controllers/content.controller'
import { verifyToken } from '../middleware/auth.middleware'

const router = Router()
router.get('/:key', getContent)
router.put('/:key', verifyToken, updateContent)

export default router
