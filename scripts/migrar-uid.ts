// Troca um uid antigo (usuário excluído) pelo uid do novo login do mesmo e-mail.
// Uso: DOTENV_CONFIG_PATH=.env.local npx tsx scripts/migrar-uid.ts <uidAntigo> <email> [--aplicar]
// Sem --aplicar só mostra o que mudaria.
import 'dotenv/config'
import { adminAuth, adminDb } from './firebase-admin'

const CAMPOS = ['uid', 'userId', 'user_id', 'criadoPorUid', 'responsavelUid', 'created_by', 'criadoPor', 'responsavel', 'vendedor_uid', 'fechada_por_uid']
const COLECOES = ['ponto_registros', 'tarefas', 'transacoes', 'veiculos', 'propostas', 'processos', 'auditoria', 'notificacoes_email', 'device_logins', 'feedback', 'manutencoes', 'contratos', 'anuncios', 'propostas_registradas']

async function main() {
  const [antigo, email] = process.argv.slice(2)
  const aplicar = process.argv.includes('--aplicar')
  if (!antigo || !email) throw new Error('Uso: migrar-uid.ts <uidAntigo> <email> [--aplicar]')
  const novo = (await adminAuth.getUserByEmail(email)).uid
  if (novo === antigo) throw new Error('uid novo igual ao antigo')
  try { await adminAuth.getUser(antigo); throw new Error('O uid antigo ainda existe no Auth; abortando.') } catch (e: any) { if (e.code !== 'auth/user-not-found') throw e }
  console.log(`${aplicar ? 'APLICANDO' : 'SIMULAÇÃO'}: ${antigo} -> ${novo}`)

  for (const col of COLECOES) {
    for (const campo of CAMPOS) {
      const snap = await adminDb.collection(col).where(campo, '==', antigo).get()
      if (snap.empty) continue
      console.log(`${col}.${campo}: ${snap.size}`)
      for (const doc of snap.docs) {
        if (col === 'ponto_registros' && doc.id.startsWith(antigo + '_')) {
          const idNovo = novo + doc.id.slice(antigo.length)
          if ((await adminDb.collection(col).doc(idNovo).get()).exists) { console.log(`  CONFLITO em ${idNovo}, pulado`); continue }
          console.log(`  ponto ${doc.id} -> ${idNovo}`)
          if (aplicar) {
            await adminDb.collection(col).doc(idNovo).set({ ...doc.data(), uid: novo })
            await doc.ref.delete()
          }
        } else if (aplicar) {
          await doc.ref.update({ [campo]: novo })
        }
      }
    }
  }
}
main().catch(e => { console.error(e.message ?? e); process.exit(1) })
