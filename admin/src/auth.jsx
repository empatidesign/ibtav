// Oturum durumu: login/logout, geçerli kullanıcı bilgisi, korumalı rota kontrolü.
import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { api, getToken, setToken } from './api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!getToken()) {
      setLoading(false)
      return
    }
    api.get('/auth/me').then((r) => setUser(r.user)).catch(() => setToken(null)).finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email, password, extra = {}) => {
    const r = await api.post('/auth/login', { email, password, t: 9999, ...extra })
    setToken(r.token)
    setUser(r.user)
    return r.user
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth, AuthProvider içinde kullanılmalı')
  return ctx
}

// İzin kontrolü: "modul.eylem" (ör. news.edit). admin her şeye yetkili. Backend aynı kuralı zorunlu kılar.
export function hasPerm(user, ...perms) {
  if (!user) return false
  return user.role === 'admin' || perms.some((p) => user.permissions?.includes(p))
}
