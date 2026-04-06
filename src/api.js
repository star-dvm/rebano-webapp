import { supabase, hasSupabaseConfig } from './supabase'
import { addToQueue, getQueue, removeQueueItems } from './offlineQueue'

export async function signInWithPassword(email, password) {
  if (!hasSupabaseConfig) {
    throw new Error('Falta configurar Supabase en .env')
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signOut() {
  if (!supabase) return
  await supabase.auth.signOut()
}

export async function getSession() {
  if (!supabase) return { session: null }
  const { data } = await supabase.auth.getSession()
  return data
}

export async function getProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single()
  if (error) throw error
  return data
}

async function insertReporteOnline(payload, userId) {
  const reporteRow = {
    fecha: payload.fecha,
    operador_id: userId,
    rebano: payload.rebano,
    temperatura_ambiental: payload.temperaturaAmbiental || null,
    cumplimiento_plan: payload.cumplimientoPlan,
    descripcion_incumplimiento: payload.descripcionIncumplimiento || null,
  }

  const { data: reporte, error: reporteError } = await supabase
    .from('reportes_diarios')
    .insert(reporteRow)
    .select()
    .single()

  if (reporteError) throw reporteError

  if (payload.casosClinicos.length) {
    const { error } = await supabase.from('casos_clinicos').insert(
      payload.casosClinicos.map((c) => ({
        reporte_id: reporte.id,
        fecha_caso: c.fechaCaso,
        id_animal: c.idAnimal,
        signos: c.signos,
        tratamiento: c.tratamiento || null,
        atendido_por: c.atendidoPor || null,
      }))
    )
    if (error) throw error
  }

  if (payload.muertes.length) {
    const { error } = await supabase.from('muertes').insert(
      payload.muertes.map((m) => ({
        reporte_id: reporte.id,
        id_animal: m.idAnimal,
        fecha_muerte: m.fechaMuerte,
        descripcion: m.descripcion || null,
      }))
    )
    if (error) throw error
  }

  if (payload.cierresCasos.length) {
    const { error } = await supabase.from('cierres_casos').insert(
      payload.cierresCasos.map((c) => ({
        reporte_id: reporte.id,
        fecha_cierre: c.fechaCierre,
        id_animal: c.idAnimal,
      }))
    )
    if (error) throw error
  }

  return reporte
}

export async function saveReporte(payload, userId) {
  if (!navigator.onLine || !hasSupabaseConfig) {
    addToQueue({ type: 'reporte', payload, userId })
    return { queued: true }
  }
  return insertReporteOnline(payload, userId)
}

export async function syncPending() {
  if (!navigator.onLine || !hasSupabaseConfig) return { synced: 0, skipped: true }
  const queue = getQueue()
  let synced = 0
  for (const item of queue) {
    if (item.type === 'reporte') {
      await insertReporteOnline(item.payload, item.userId)
      synced += 1
    }
  }
  removeQueueItems(synced)
  return { synced }
}

export async function fetchDashboard(profile) {
  if (!hasSupabaseConfig) return { reportes: [], muertes: [], casos: [] }
  let reportesQuery = supabase
    .from('reportes_diarios')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20)

  if (profile.role !== 'jefe') {
    reportesQuery = reportesQuery.eq('operador_id', profile.id)
  }

  const { data: reportes, error } = await reportesQuery
  if (error) throw error

  const ids = reportes.map(r => r.id)
  let casos = []
  let muertes = []
  if (ids.length) {
    const [{ data: casosData }, { data: muertesData }] = await Promise.all([
      supabase.from('casos_clinicos').select('*').in('reporte_id', ids),
      supabase.from('muertes').select('*').in('reporte_id', ids),
    ])
    casos = casosData || []
    muertes = muertesData || []
  }
  return { reportes, casos, muertes }
}
