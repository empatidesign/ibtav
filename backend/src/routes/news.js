import { Router } from 'express'
import { requireAuth, guardModule } from '../auth.js'
import { crudRouter } from '../crud.js'
import { db } from '../db.js'

const HEADLINES = ['', 'manset', 'surmanset']
const slugify = (s) => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)

export const newsRouter = Router()
newsRouter.use(requireAuth, guardModule('news'))

// Kategoriler: /api/news/categories (base CRUD'un /:id'sinden önce bağlanmalı)
newsRouter.use('/categories', crudRouter({ table: 'news_categories', jsonFields: ['translations_json'], orderBy: 'sort_order, id',
  beforeSave: (b) => {
    if (!String(b.name || '').trim()) throw new Error('Kategori adı zorunlu')
    const name = String(b.name).trim()
    if (b.id) db.prepare('UPDATE news SET tag = ? WHERE category_id = ?').run(name, b.id) // yeniden adlandırma haberlere yansır
    return { ...b, name, slug: slugify(b.slug || b.name) || 'kategori' }
  } }))

const base = crudRouter({ table: 'news', jsonFields: ['body_json', 'gallery_json', 'translations_json'], orderBy: 'sort_order, date DESC, id DESC',
  beforeSave: (body) => {
    const out = { ...body, updated_at: new Date().toISOString() }
    delete out.view_count // sayaç yalnızca public uçtan artar
    if (!HEADLINES.includes(out.headline ?? '')) throw new Error('Geçersiz manşet değeri')
    const cid = Number(out.category_id) || 0
    if (cid && !db.prepare('SELECT 1 FROM news_categories WHERE id = ?').get(cid)) throw new Error('Kategori bulunamadı')
    out.category_id = cid
    if (cid) out.tag = db.prepare('SELECT name FROM news_categories WHERE id = ?').get(cid).name
    return out
  } })
newsRouter.use('/', base)
