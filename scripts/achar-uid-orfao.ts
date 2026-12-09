// SOMENTE LEITURA. Lista uids que aparecem em campos de uid dos documentos mas não existem mais no Auth.
import 'dotenv/config'
import { adminAuth, adminDb } from './firebase-admin'

const CAMPOS = ['uid', 'userId', 'user_id', 'criadoPorUid', 'responsavelUid', 'created_by', 'criadoPor', 'responsavel', 'vendedor_uid', 'fechada_por_uid']
const COLECOES = ['ponto_registros', 'tarefas', 'transacoes', 'veiculos', 'propostas', 'processos', 'auditoria', 'notificacoes_email', 'device_logins', 'feedback', 'manutencoes', 'contratos', 'anuncios', 'propostas_registradas']

async function main() {
  const vivos = new Set<string>()
  let token: string | undefined
  do {
    const r = await adminAuth.listUsers(1000, token)
    r.users.forEach(u => vivos.add(u.uid))
    token = r.pageToken
  } while (token)
  console.log('Usuários no Auth:', vivos.size)

  const orfaos = new Map<string, Record<string, number>>()
  for (const col of COLECOES) {
    const snap = await adminDb.collection(col).get()
    for (const doc of snap.docs) {
      const d = doc.data()
      for (const c of CAMPOS) {
        const v = d[c]
        if (typeof v === 'string' && /^[A-Za-z0-9]{20,36}$/.test(v) && !vivos.has(v)) {
          const m = orfaos.get(v) ?? {}
          const k = `${col}.${c}`
          m[k] = (m[k] ?? 0) + 1
          orfaos.set(v, m)
        }
      }
    }
  }
  for (const [uid, m] of orfaos) console.log(uid, JSON.stringify(m))
  if (!orfaos.size) console.log('Nenhum uid órfão encontrado.')
}
main().catch(e => { console.error(e); process.exit(1) })
