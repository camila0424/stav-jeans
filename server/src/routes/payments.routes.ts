import { Router } from 'express'
import express from 'express'
import { initiatePayment, handleWebhook } from '../controllers/payments.controller'

const router = Router()

router.post('/create-intent', initiatePayment)
router.post('/webhook', express.raw({ type: 'application/json' }), handleWebhook)

export default router
