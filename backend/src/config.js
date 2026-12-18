// Ortak sabitler, yollar, küçük yardımcılar.
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(__dirname, '..')
export const DATA_DIR = path.join(ROOT, 'data')
export const DB_PATH = path.join(DATA_DIR, 'ibtav.sqlite')
export const UPLOADS_DIR = path.join(ROOT, 'uploads')
export const NODE_ENV = process.env.NODE_ENV || 'development'

// Güvenlik: Bu dosya (ve dolayısıyla bu fallback secret) kaynak kodla birlikte
// paylaşılabilir/sızabilir. Production'da JWT_SECRET env değişkeni olmadan
// açılışı reddediyoruz; aksi halde bu sabit secret'ı bilen biri admin rolünde
// sahte JWT üretip tüm API'yi ele geçirebilir. Geliştirmede ise kolaylık için
// sabit bir fallback'e izin veriyoruz.
if (NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET ortam değişkeni production\'da zorunludur. .env dosyasına güçlü, rastgele bir değer ekleyin.')
}
export const JWT_SECRET = process.env.JWT_SECRET || 'ibtav-dev-secret-degistir-prod-ortaminda'
export const PORT = process.env.PORT || 4000

export const ROLES = ['admin', 'editor', 'viewer']

// CORS: production'da izinli origin listesi env'den okunur (virgülle ayrılmış).
// Boşsa (örn. geliştirme ortamında) tüm origin'lere izin verilir.
export const CORS_ORIGINS = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
