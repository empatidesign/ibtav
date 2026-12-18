// JWT auth + rol kontrolü middleware'leri.
import jwt from 'jsonwebtoken'
import { JWT_SECRET } from './config.js'
import { db, ALL_PERMS } from './db.js'

export function signToken(user) {
  return jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '12h' })
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Oturum gerekli' })
  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] })
    // Silinen kullanıcının ya da rolü düşürülen kullanıcının eski token'ı 12 saat geçerli kalmasın:
    // rol ve varlık her istekte DB'den doğrulanır (SQLite'ta PK sorgusu, ihmal edilebilir maliyet).
    const u = db.prepare('SELECT id, email, name, role, pw_changed_at, active FROM users WHERE id = ?').get(payload.id)
    // Şifre değiştiyse ondan önce üretilmiş token'lar geçersiz.
    if (!u || !u.active || (u.pw_changed_at && payload.iat < u.pw_changed_at)) return res.status(401).json({ error: 'Geçersiz veya süresi dolmuş oturum' })
    delete u.pw_changed_at; delete u.active
    u.permissions = permissionsOf(u.role)
    req.user = u
    next()
  } catch {
    return res.status(401).json({ error: 'Geçersiz veya süresi dolmuş oturum' })
  }
}

// Yetki: rol izinleri DB'deki roles tablosundan ("modul.eylem"). admin rolü her şeye yetkili.
export function permissionsOf(roleKey) {
  if (roleKey === 'admin') return ALL_PERMS
  const r = db.prepare('SELECT permissions_json FROM roles WHERE key = ?').get(roleKey)
  try { return r ? JSON.parse(r.permissions_json).filter((p) => ALL_PERMS.includes(p)) : [] } catch { return [] }
}
export const can = (user, perm) => !!user && (user.role === 'admin' || user.permissions?.includes(perm))

export function requirePerm(perm) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Oturum gerekli' })
    if (can(req.user, perm)) return next()
    return res.status(403).json({ error: 'Bu işlem için yetkiniz yok' })
  }
}
// HTTP metoduna göre: GET→view, POST/PUT/PATCH→edit, DELETE→delete
export function guardModule(mod) {
  return (req, res, next) => {
    const a = req.method === 'GET' || req.method === 'HEAD' ? 'view' : req.method === 'DELETE' ? 'delete' : 'edit'
    return requirePerm(`${mod}.${a}`)(req, res, next)
  }
}
