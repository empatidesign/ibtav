// Giriş, oturum bilgisi, şifre değişimi ve kullanıcı yönetimi (sadece admin).
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'
import { mailConfig, sendMail } from '../mailer.js'
import { db, logAudit, PERM_MODULES, ALL_PERMS } from '../db.js'
import { signToken, requireAuth, requirePerm, guardModule, permissionsOf, can } from '../auth.js'

export const authRouter = Router()

const DUMMY_HASH = bcrypt.hashSync('timing-guard', 10)
// Hesap bazlı kilit: IP değiştiren (dağıtık) brute-force'a karşı. 5 hatalı denemede 15 dk kilit.
const fails = new Map() // email -> { n, until }
const LOCK_N = 5, LOCK_MS = 15 * 60 * 1000
// Bot süzgeci: gizli honeypot alanı dolu ya da form 1,5 sn'den hızlı gönderildiyse (t = formda geçen ms) insan değil.
const isBot = (b) => !!(b?.website) || !(Number(b?.t) >= 1500)
authRouter.post('/login', (req, res) => {
  const { email, password } = req.body || {}
  if (isBot(req.body)) return setTimeout(() => res.status(401).json({ error: 'E-posta veya şifre hatalı' }), 800)
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) return res.status(400).json({ error: 'E-posta ve şifre gerekli' })
  const key = email.toLowerCase().trim().slice(0, 200)
  const f = fails.get(key)
  if (f?.until > Date.now()) return res.status(429).json({ error: 'Çok fazla hatalı deneme. Hesap 15 dakika kilitlendi.' })
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(key)
  // Kullanıcı yoksa da bcrypt çalışır: yanıt süresinden e-posta varlığı anlaşılmasın.
  const ok = bcrypt.compareSync(password.slice(0, 200), user?.password_hash || DUMMY_HASH)
  if (!user || !ok || !user.active) {
    const n = (f && f.until <= Date.now() && f.until ? 0 : f?.n || 0) + 1
    fails.set(key, { n, until: n >= LOCK_N ? Date.now() + LOCK_MS : 0 })
    if (fails.size > 10000) fails.clear()
    if (user) logAudit(user.email, 'login-failed', 'auth', user.id)
    return res.status(401).json({ error: 'E-posta veya şifre hatalı' })
  }
  fails.delete(key)
  const token = signToken(user)
  logAudit(user.email, 'login', 'auth', user.id)
  res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role, permissions: permissionsOf(user.role) } })
})

// --- Şifremi unuttum ---
// Token sadece SHA-256 hash olarak saklanır, 30 dk geçerli, tek kullanımlık. Yanıt her durumda aynıdır
// (e-posta varlığı sızmaz). Link adresi istekten (Host/Origin) DEĞİL, DB'deki mail.adminUrl'den alınır
// (host header poisoning ile token çalınmasını önler).
db.exec(`CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL)`)
const RESET_MS = 30 * 60 * 1000
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex')

authRouter.post('/forgot', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase().trim().slice(0, 200) : ''
  res.json({ ok: true, message: 'E-posta kayıtlıysa şifre sıfırlama bağlantısı gönderildi.' })
  if (isBot(req.body)) return
  const user = email && db.prepare('SELECT * FROM users WHERE email = ? AND active = 1').get(email)
  if (!user) return
  const token = crypto.randomBytes(32).toString('hex')
  db.prepare('DELETE FROM password_resets WHERE user_id = ? OR expires_at < ?').run(user.id, Date.now())
  db.prepare('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?,?,?)').run(sha(token), user.id, Date.now() + RESET_MS)
  const base = String(mailConfig().adminUrl || process.env.ADMIN_URL || 'http://localhost:5175/ibtavyonetim').replace(/\/+$/, '')
  const link = `${base}/reset?token=${token}`
  logAudit(user.email, 'password-reset-request', 'auth', user.id)
  sendMail({
    to: user.email,
    subject: 'İBTAV Yönetim Paneli şifre sıfırlama',
    text: `Merhaba ${user.name || ''},\n\nŞifrenizi sıfırlamak için 30 dakika içinde şu bağlantıyı açın:\n${link}\n\nBu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz.`,
    html: `<p>Merhaba ${String(user.name || '').replace(/[<>&"]/g, '')},</p><p>Şifrenizi sıfırlamak için 30 dakika içinde aşağıdaki bağlantıyı açın:</p><p><a href="${link}" style="background:#6B0F1A;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Şifremi sıfırla</a></p><p style="color:#888;font-size:12px">Bu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz.</p>`,
  }).catch((e) => console.error('[forgot] mail gönderilemedi:', e.message))
})

authRouter.post('/reset', (req, res) => {
  const { token, password } = req.body || {}
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return res.status(400).json({ error: 'Geçersiz bağlantı' })
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) return res.status(400).json({ error: 'Şifre 8-200 karakter olmalı' })
  const row = db.prepare('SELECT * FROM password_resets WHERE token_hash = ?').get(sha(token))
  if (!row || row.expires_at < Date.now()) return res.status(400).json({ error: 'Bağlantı geçersiz veya süresi dolmuş' })
  const user = db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').get(row.user_id)
  db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(row.user_id)
  if (!user) return res.status(400).json({ error: 'Bağlantı geçersiz veya süresi dolmuş' })
  db.prepare('UPDATE users SET password_hash = ?, pw_changed_at = ? WHERE id = ?').run(bcrypt.hashSync(password, 10), Math.floor(Date.now() / 1000), user.id)
  fails.delete(user.email)
  logAudit(user.email, 'password-reset', 'auth', user.id)
  res.json({ ok: true })
})

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user })
})

authRouter.post('/change-password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {}
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 200) return res.status(400).json({ error: 'Yeni şifre 8-200 karakter olmalı' })
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)
  if (!bcrypt.compareSync(String(currentPassword || ''), user.password_hash)) {
    return res.status(401).json({ error: 'Mevcut şifre hatalı' })
  }
  // pw_changed_at: bundan önce verilmiş tüm token'lar geçersiz olur (çalınan oturumlar düşer).
  db.prepare('UPDATE users SET password_hash = ?, pw_changed_at = ? WHERE id = ?').run(bcrypt.hashSync(newPassword, 10), Math.floor(Date.now() / 1000), user.id)
  logAudit(user.email, 'change-password', 'users', user.id)
  res.json({ ok: true, token: signToken(user) })
})

// --- Kullanıcı yönetimi ---
// Kural: admin herkesi yönetir. users.* yetkisi olan diğer kullanıcılar sadece KENDİ oluşturduğu
// alt hesapları görür/yönetir ve sadece kendi yetkilerinin alt kümesi olan rolleri atayabilir
// (yetki yükseltme engeli). Son aktif admin silinemez/düşürülemez/pasifleştirilemez.
export const usersRouter = Router()
usersRouter.use(requireAuth, guardModule('users'))

const isAdmin = (u) => u.role === 'admin'
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/
function canAssignRole(actor, roleKey) {
  if (!db.prepare('SELECT 1 FROM roles WHERE key = ?').get(roleKey)) return false
  if (isAdmin(actor)) return true
  if (roleKey === 'admin') return false
  return permissionsOf(roleKey).every((p) => actor.permissions.includes(p))
}
function manageable(actor, id) {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
  if (!u) return null
  if (isAdmin(actor) || u.created_by === actor.id) return u
  return null
}
function activeAdminCount(excludeId) {
  return db.prepare("SELECT COUNT(*) n FROM users WHERE role = 'admin' AND active = 1 AND id != ?").get(excludeId ?? -1).n
}
const USER_COLS = 'u.id, u.email, u.name, u.role, u.active, u.created_at, u.created_by, r.name AS role_name, c.name AS created_by_name'

usersRouter.get('/', (req, res) => {
  const where = isAdmin(req.user) ? '' : 'WHERE u.created_by = ?'
  res.json(db.prepare(`SELECT ${USER_COLS} FROM users u LEFT JOIN roles r ON r.key = u.role LEFT JOIN users c ON c.id = u.created_by ${where} ORDER BY u.id`)
    .all(...(where ? [req.user.id] : [])))
})

usersRouter.post('/', (req, res) => {
  const { email, password, name, role, active } = req.body || {}
  if ([email, password, name, role].some((v) => typeof v !== 'string' || !v.trim())) return res.status(400).json({ error: 'Tüm alanlar gerekli' })
  const mail = email.toLowerCase().trim()
  if (!EMAIL_RE.test(mail)) return res.status(400).json({ error: 'Geçersiz e-posta' })
  if (name.length > 120) return res.status(400).json({ error: 'Ad çok uzun' })
  if (password.length < 8 || password.length > 200) return res.status(400).json({ error: 'Şifre 8-200 karakter olmalı' })
  if (!canAssignRole(req.user, role)) return res.status(403).json({ error: 'Bu rolü atama yetkiniz yok' })
  try {
    const r = db.prepare('INSERT INTO users (email, password_hash, name, role, active, created_by) VALUES (?,?,?,?,?,?)')
      .run(mail, bcrypt.hashSync(password, 10), name.trim(), role, active === false || active === 0 ? 0 : 1, req.user.id)
    logAudit(req.user.email, 'create', 'users', r.lastInsertRowid)
    res.status(201).json({ id: r.lastInsertRowid, email: mail, name, role })
  } catch (e) {
    res.status(400).json({ error: e.message.includes('UNIQUE') ? 'Bu e-posta zaten kayıtlı' : 'Kullanıcı oluşturulamadı' })
  }
})

usersRouter.put('/:id', (req, res) => {
  const { name, role, password, active } = req.body || {}
  const user = manageable(req.user, req.params.id)
  if (!user) return res.status(404).json({ error: 'Bulunamadı' })
  const self = user.id === req.user.id
  const newRole = typeof role === 'string' && role ? role : user.role
  const newActive = active === undefined ? user.active : (active === false || active === 0 || active === '0' ? 0 : 1)
  if (newRole !== user.role) {
    if (self) return res.status(400).json({ error: 'Kendi rolünüzü değiştiremezsiniz' })
    if (!canAssignRole(req.user, newRole)) return res.status(403).json({ error: 'Bu rolü atama yetkiniz yok' })
  }
  if (self && !newActive) return res.status(400).json({ error: 'Kendi hesabınızı pasifleştiremezsiniz' })
  if (user.role === 'admin' && (newRole !== 'admin' || !newActive) && activeAdminCount(user.id) === 0) {
    return res.status(400).json({ error: 'Sistemde en az bir aktif yönetici kalmalı' })
  }
  if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.length > 120)) return res.status(400).json({ error: 'Geçersiz ad' })
  const now = Math.floor(Date.now() / 1000)
  // Rol düşürme / pasifleştirme: açık oturumlar hemen düşsün.
  const kill = newRole !== user.role || (user.active && !newActive)
  db.prepare('UPDATE users SET name = ?, role = ?, active = ?, pw_changed_at = ? WHERE id = ?')
    .run(name?.trim() ?? user.name, newRole, newActive, kill ? now : user.pw_changed_at, user.id)
  if (password) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 200) return res.status(400).json({ error: 'Şifre 8-200 karakter olmalı' })
    db.prepare('UPDATE users SET password_hash = ?, pw_changed_at = ? WHERE id = ?').run(bcrypt.hashSync(password, 10), now, user.id)
  }
  logAudit(req.user.email, 'update', 'users', user.id)
  res.json({ ok: true })
})

usersRouter.delete('/:id', (req, res) => {
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'Kendi hesabınızı silemezsiniz' })
  const user = manageable(req.user, req.params.id)
  if (!user) return res.status(404).json({ error: 'Bulunamadı' })
  if (user.role === 'admin' && activeAdminCount(user.id) === 0) return res.status(400).json({ error: 'Sistemde en az bir aktif yönetici kalmalı' })
  db.transaction(() => {
    // Alt hesapları sahipsiz kalmasın: silinenin oluşturduklarını silen kişiye devret.
    db.prepare('UPDATE users SET created_by = ? WHERE created_by = ?').run(req.user.id, user.id)
    db.prepare('DELETE FROM users WHERE id = ?').run(user.id)
  })()
  logAudit(req.user.email, 'delete', 'users', user.id)
  res.status(204).end()
})

// --- Roller & yetkiler ---
export const rolesRouter = Router()
rolesRouter.use(requireAuth)
// Rol listesi kullanıcı formu için de gerekir: users.edit veya roles.view yeterli.
rolesRouter.get('/', (req, res) => {
  if (!can(req.user, 'roles.view') && !can(req.user, 'users.edit')) return res.status(403).json({ error: 'Bu işlem için yetkiniz yok' })
  const rows = db.prepare('SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.role = r.key) AS user_count FROM roles r ORDER BY is_system DESC, created_at, key').all()
  res.json(rows.map(({ permissions_json, ...r }) => ({ ...r, permissions: permissionsOf(r.key), assignable: canAssignRole(req.user, r.key) })))
})
rolesRouter.get('/modules', (req, res) => res.json(PERM_MODULES))

function cleanPerms(actor, perms) {
  if (!Array.isArray(perms)) return null
  const set = [...new Set(perms.filter((p) => typeof p === 'string' && ALL_PERMS.includes(p)))]
  // Kendinde olmayan yetkiyi başkasına veremez.
  if (!isAdmin(actor) && set.some((p) => !actor.permissions.includes(p))) return false
  // edit/delete varsa view de olmalı
  for (const p of [...set]) { const v = p.replace(/\.(edit|delete)$/, '.view'); if (!set.includes(v)) set.push(v) }
  return set
}

rolesRouter.post('/', requirePerm('roles.edit'), (req, res) => {
  const { key, name, description = '', permissions } = req.body || {}
  if (typeof key !== 'string' || !/^[a-z0-9_-]{2,40}$/.test(key)) return res.status(400).json({ error: 'Anahtar 2-40 karakter, küçük harf/rakam/-/_ olmalı' })
  if (typeof name !== 'string' || !name.trim() || name.length > 80 || typeof description !== 'string' || description.length > 300) return res.status(400).json({ error: 'Geçersiz ad/açıklama' })
  const perms = cleanPerms(req.user, permissions)
  if (perms === null) return res.status(400).json({ error: 'Geçersiz yetki listesi' })
  if (perms === false) return res.status(403).json({ error: 'Sahip olmadığınız bir yetkiyi veremezsiniz' })
  try {
    db.prepare('INSERT INTO roles (key, name, description, permissions_json) VALUES (?,?,?,?)').run(key, name.trim(), description, JSON.stringify(perms))
  } catch { return res.status(400).json({ error: 'Bu anahtarla bir rol zaten var' }) }
  logAudit(req.user.email, 'create', 'roles', key)
  res.status(201).json({ ok: true })
})

rolesRouter.put('/:key', requirePerm('roles.edit'), (req, res) => {
  const role = db.prepare('SELECT * FROM roles WHERE key = ?').get(req.params.key)
  if (!role) return res.status(404).json({ error: 'Bulunamadı' })
  if (role.is_system) return res.status(400).json({ error: 'Sistem rolü değiştirilemez' })
  if (!isAdmin(req.user) && req.user.role === role.key) return res.status(403).json({ error: 'Kendi rolünüzü düzenleyemezsiniz' })
  if (!canAssignRole(req.user, role.key)) return res.status(403).json({ error: 'Bu rolü düzenleme yetkiniz yok' })
  const { name, description = '', permissions } = req.body || {}
  if (typeof name !== 'string' || !name.trim() || name.length > 80 || typeof description !== 'string' || description.length > 300) return res.status(400).json({ error: 'Geçersiz ad/açıklama' })
  const perms = cleanPerms(req.user, permissions)
  if (perms === null) return res.status(400).json({ error: 'Geçersiz yetki listesi' })
  if (perms === false) return res.status(403).json({ error: 'Sahip olmadığınız bir yetkiyi veremezsiniz' })
  db.prepare('UPDATE roles SET name = ?, description = ?, permissions_json = ? WHERE key = ?').run(name.trim(), description, JSON.stringify(perms), role.key)
  logAudit(req.user.email, 'update', 'roles', role.key)
  res.json({ ok: true })
})

rolesRouter.delete('/:key', requirePerm('roles.delete'), (req, res) => {
  const role = db.prepare('SELECT * FROM roles WHERE key = ?').get(req.params.key)
  if (!role) return res.status(404).json({ error: 'Bulunamadı' })
  if (role.is_system) return res.status(400).json({ error: 'Sistem rolü silinemez' })
  if (!canAssignRole(req.user, role.key) || req.user.role === role.key) return res.status(403).json({ error: 'Bu rolü silme yetkiniz yok' })
  const n = db.prepare('SELECT COUNT(*) n FROM users WHERE role = ?').get(role.key).n
  if (n) return res.status(400).json({ error: `Bu role atanmış ${n} kullanıcı var, önce rollerini değiştirin` })
  db.prepare('DELETE FROM roles WHERE key = ?').run(role.key)
  logAudit(req.user.email, 'delete', 'roles', role.key)
  res.status(204).end()
})
