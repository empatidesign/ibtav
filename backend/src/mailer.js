// SMTP ayarları DB'de (site_settings.mail), admin > E-posta (SMTP) sayfasından yönetilir.
// Bu anahtar public API'lere hiç çıkmaz, şifre admin API'sinde de maskelenir.
import nodemailer from 'nodemailer'
import { db } from './db.js'

export const PRIVATE_SETTING_KEYS = new Set(['mail'])

export function mailConfig() {
  const row = db.prepare("SELECT value_json FROM site_settings WHERE key = 'mail'").get()
  try { return JSON.parse(row?.value_json || '{}') || {} } catch { return {} }
}

export async function sendMail({ to, subject, text, html }) {
  const c = mailConfig()
  if (!c.host || !c.from) throw new Error('SMTP ayarları eksik (Admin > E-posta ayarları)')
  const port = Number(c.port) || 587
  const t = nodemailer.createTransport({
    host: c.host, port, secure: c.secure ?? port === 465,
    auth: c.user ? { user: c.user, pass: c.pass || '' } : undefined,
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  })
  return t.sendMail({ from: c.fromName ? `"${String(c.fromName).replace(/"/g, '')}" <${c.from}>` : c.from, to, subject, text, html })
}
