import { getApps, initializeApp } from 'firebase/app'
import { browserPopupRedirectResolver, connectAuthEmulator, getAuth, initializeAuth, inMemoryPersistence } from 'firebase/auth'
import { app } from '@/utils/firebase/client'

const appPortal = 'liberty-portal'

/** Auth isolado do portal: sem persistência no navegador, a sessão fica só no cookie do servidor. */
export function authPortal() {
  const existente = getApps().find(({ name }) => name === appPortal)
  if (existente) return getAuth(existente)
  const auth = initializeAuth(initializeApp(app.options, appPortal), {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  })
  if (process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_LIBERTY_PORTAL_EMULATOR === '1') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099')
  }
  return auth
}
