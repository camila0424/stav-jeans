import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import productsRoutes from './routes/products.routes'
import authRoutes from './routes/auth.routes'
import ordersRoutes from './routes/orders.routes'
import subscribersRoutes from './routes/subscribers.routes'
import paymentsRoutes from './routes/payments.routes'
import promotionsRoutes from './routes/promotions.routes'
import adminRoutes from './routes/admin.routes'
import categoriesRoutes from './routes/categories.routes'
import heroRoutes from './routes/hero.routes'
import ofertaRoutes from './routes/oferta.routes'
import coleccionRoutes from './routes/coleccion.routes'
import catalogoRoutes from './routes/catalogo.routes'
import dashboardRoutes from './routes/dashboard.routes'
import instagramRoutes from './routes/instagram.routes'
import contentRoutes from './routes/content.routes'
import { errorHandler } from './middleware/error.middleware'
import { initDB } from './db/init'
import { syncInstagramMedia } from './services/instagram.service'

dotenv.config()

const app = express()
const PORT = process.env.PORT

app.use(cors({
  origin: function(origin, callback) {
    // CLIENT_URL admite varios dominios separados por coma (stavjeans.com, www, vercel...)
    const allowedOrigins = [
      ...(process.env.CLIENT_URL ?? '').split(',').map(o => o.trim().replace(/\/$/, '')).filter(Boolean),
      "http://localhost:5173",
      "http://localhost:4173"
    ]
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true)
    } else {
      callback(new Error('Not allowed by CORS'))
    }
  },
  credentials: true
}))
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }))
app.use(express.json({ limit: '10mb' }))

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', project: 'stavjeans' })
})

app.use('/api/products', productsRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/orders', ordersRoutes)
app.use('/api/subscribers', subscribersRoutes)
app.use('/api/payments', paymentsRoutes)
app.use('/api/promotions', promotionsRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/categories', categoriesRoutes)
app.use('/api/hero', heroRoutes)
app.use('/api/oferta', ofertaRoutes)
app.use('/api/coleccion', coleccionRoutes)
app.use('/api/catalogo', catalogoRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/instagram', instagramRoutes)
app.use('/api/content', contentRoutes)
app.use(errorHandler)

const INSTAGRAM_SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000 // 6 horas

initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`)
  })
  syncInstagramMedia()
  setInterval(syncInstagramMedia, INSTAGRAM_SYNC_INTERVAL_MS)
})

export default app
