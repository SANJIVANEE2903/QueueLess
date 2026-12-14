import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getStoredToken, setStoredToken } from '../services/api'
import type { AuthResponse, User } from '../types/api'

interface AuthContextValue {
  user: User | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<AuthResponse>
  registerCustomer: (payload: {
    email: string
    password: string
    full_name: string
    phone?: string
  }) => Promise<AuthResponse>
  registerBusiness: (payload: {
    email: string
    password: string
    full_name: string
    phone?: string
    business_name: string
    category: string
    address?: string
  }) => Promise<AuthResponse>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const token = getStoredToken()
    if (!token) {
      setIsLoading(false)
      return
    }
    api
      .getMe()
      .then((me) => setUser(me))
      .catch(() => setStoredToken(null))
      .finally(() => setIsLoading(false))
  }, [])

  const handleAuth = (res: AuthResponse) => {
    setStoredToken(res.access_token)
    setUser(res.user)
    return res
  }

  const login = async (email: string, password: string) => {
    const res = await api.login({ email, password })
    return handleAuth(res)
  }

  const registerCustomer = async (payload: {
    email: string
    password: string
    full_name: string
    phone?: string
  }) => {
    const res = await api.registerCustomer(payload)
    return handleAuth(res)
  }

  const registerBusiness = async (payload: {
    email: string
    password: string
    full_name: string
    phone?: string
    business_name: string
    category: string
    address?: string
  }) => {
    const res = await api.registerBusiness(payload)
    return handleAuth(res)
  }

  const logout = () => {
    setStoredToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, registerCustomer, registerBusiness, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
