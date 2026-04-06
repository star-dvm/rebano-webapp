import { useEffect, useMemo, useState } from 'react'
import { fetchDashboard, getProfile, getSession, saveReporte, signInWithPassword, signOut, syncPending } from './api'
import { getQueue } from './offlineQueue'
import { hasSupabaseConfig } from './supabase'

const signosOptions = ['diarrea', 'tos', 'aborto', 'letargo', 'picazon', 'ubre_hinchada']

const emptyCaso = () => ({
  fechaCaso: new Date().toISOString().slice(0, 10),
  idAnimal: '',
  signos: [],
  tratamiento: '',
  atendidoPor: ''
})
const emptyMuerte = () => ({
  idAnimal: '',
  fechaMuerte: new Date().toISOString().slice(0, 10),
  descripcion: ''
})
const emptyCierre = () => ({
  fechaCierre: new Date().toISOString().slice(0, 10),
  idAnimal: ''
})

const initialForm = (rebano='') => ({
  fecha: new Date().toISOString().slice(0, 10),
  rebano,
  temperaturaAmbiental: '',
  cumplimientoPlan: true,
  descripcionIncumplimiento: '',
  casosClinicos: [],
  muertes: [],
  cierresCasos: []
})

function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const data = await signInWithPassword(email, password)
      onLogin(data.session.user)
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión')
    }
  }

  return (
    <div className="auth-shell">
      <form className="card auth-card" onSubmit={submit}>
        <h1>Reporte de rebaño</h1>
        <p className="muted">Ingreso con Supabase Auth</p>
        {!hasSupabaseConfig && <p className="warning">Falta configurar .env con Supabase.</p>}
        <label>Correo</label>
        <input value={email} onChange={e => setEmail(e.target.value)} type="email" required />
        <label>Contraseña</label>
        <input value={password} onChange={e => setPassword(e.target.value)} type="password" required />
        {error && <p className="error">{error}</p>}
        <button type="submit">Ingresar</button>
      </form>
    </div>
  )
}

function SectionCard({ title, children, extra }) {
  return (
    <section className="card section-card">
      <div className="section-head">
        <h3>{title}</h3>
        {extra}
      </div>
      {children}
    </section>
  )
}

function ReportForm({ profile, onSaved }) {
  const [form, setForm] = useState(initialForm(profile.rebano_asignado || ''))
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const addCaso = () => setForm(f => ({ ...f, casosClinicos: [...f.casosClinicos, emptyCaso()] }))
  const addMuerte = () => setForm(f => ({ ...f, muertes: [...f.muertes, emptyMuerte()] }))
  const addCierre = () => setForm(f => ({ ...f, cierresCasos: [...f.cierresCasos, emptyCierre()] }))

  const updateListItem = (listName, idx, patch) => {
    setForm(f => ({
      ...f,
      [listName]: f[listName].map((item, i) => i === idx ? { ...item, ...patch } : item)
    }))
  }

  const removeListItem = (listName, idx) => {
    setForm(f => ({ ...f, [listName]: f[listName].filter((_, i) => i !== idx) }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setMessage('')
    try {
      const result = await saveReporte(form, profile.id)
      if (result?.queued) {
        setMessage('Sin conexión o sin backend activo. El reporte quedó pendiente de sincronizar.')
      } else {
        setMessage('Reporte enviado correctamente.')
      }
      setForm(initialForm(profile.rebano_asignado || ''))
      onSaved()
    } catch (err) {
      setMessage(err.message || 'No se pudo guardar el reporte.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="stack">
      <SectionCard title="Datos generales">
        <div className="grid two">
          <div>
            <label>Fecha</label>
            <input type="date" value={form.fecha} onChange={e => setForm({ ...form, fecha: e.target.value })} required />
          </div>
          <div>
            <label>Rebaño</label>
            <input value={form.rebano} onChange={e => setForm({ ...form, rebano: e.target.value })} required />
          </div>
          <div>
            <label>Temperatura ambiental</label>
            <input type="number" step="0.1" value={form.temperaturaAmbiental} onChange={e => setForm({ ...form, temperaturaAmbiental: e.target.value })} />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Cumplimiento del plan">
        <div className="inline">
          <label><input type="radio" checked={form.cumplimientoPlan === true} onChange={() => setForm({ ...form, cumplimientoPlan: true })} /> Sí</label>
          <label><input type="radio" checked={form.cumplimientoPlan === false} onChange={() => setForm({ ...form, cumplimientoPlan: false })} /> No</label>
        </div>
        {!form.cumplimientoPlan && (
          <>
            <label>Descripción del incumplimiento</label>
            <textarea value={form.descripcionIncumplimiento} onChange={e => setForm({ ...form, descripcionIncumplimiento: e.target.value })} required />
          </>
        )}
      </SectionCard>

      <SectionCard title="Casos clínicos" extra={<button type="button" onClick={addCaso}>Agregar</button>}>
        {form.casosClinicos.length === 0 && <p className="muted">Sin casos añadidos.</p>}
        {form.casosClinicos.map((caso, idx) => (
          <div className="subcard" key={idx}>
            <div className="section-head">
              <strong>Caso {idx + 1}</strong>
              <button type="button" className="danger" onClick={() => removeListItem('casosClinicos', idx)}>Quitar</button>
            </div>
            <div className="grid two">
              <div>
                <label>Fecha</label>
                <input type="date" value={caso.fechaCaso} onChange={e => updateListItem('casosClinicos', idx, { fechaCaso: e.target.value })} />
              </div>
              <div>
                <label>ID animal</label>
                <input value={caso.idAnimal} onChange={e => updateListItem('casosClinicos', idx, { idAnimal: e.target.value })} />
              </div>
            </div>
            <label>Signos</label>
            <div className="checkbox-grid">
              {signosOptions.map(signo => (
                <label key={signo}>
                  <input
                    type="checkbox"
                    checked={caso.signos.includes(signo)}
                    onChange={(e) => {
                      const signos = e.target.checked
                        ? [...caso.signos, signo]
                        : caso.signos.filter(s => s !== signo)
                      updateListItem('casosClinicos', idx, { signos })
                    }}
                  />
                  {signo}
                </label>
              ))}
            </div>
            <label>Tratamiento</label>
            <textarea value={caso.tratamiento} onChange={e => updateListItem('casosClinicos', idx, { tratamiento: e.target.value })} />
            <label>Atendido por</label>
            <input value={caso.atendidoPor} onChange={e => updateListItem('casosClinicos', idx, { atendidoPor: e.target.value })} />
          </div>
        ))}
      </SectionCard>

      <SectionCard title="Muertes" extra={<button type="button" onClick={addMuerte}>Agregar</button>}>
        {form.muertes.length === 0 && <p className="muted">Sin muertes añadidas.</p>}
        {form.muertes.map((muerte, idx) => (
          <div className="subcard" key={idx}>
            <div className="section-head">
              <strong>Muerte {idx + 1}</strong>
              <button type="button" className="danger" onClick={() => removeListItem('muertes', idx)}>Quitar</button>
            </div>
            <div className="grid two">
              <div>
                <label>ID animal</label>
                <input value={muerte.idAnimal} onChange={e => updateListItem('muertes', idx, { idAnimal: e.target.value })} />
              </div>
              <div>
                <label>Fecha muerte</label>
                <input type="date" value={muerte.fechaMuerte} onChange={e => updateListItem('muertes', idx, { fechaMuerte: e.target.value })} />
              </div>
            </div>
            <label>Descripción</label>
            <textarea value={muerte.descripcion} onChange={e => updateListItem('muertes', idx, { descripcion: e.target.value })} />
          </div>
        ))}
      </SectionCard>

      <SectionCard title="Cierre de casos" extra={<button type="button" onClick={addCierre}>Agregar</button>}>
        {form.cierresCasos.length === 0 && <p className="muted">Sin cierres añadidos.</p>}
        {form.cierresCasos.map((cierre, idx) => (
          <div className="subcard" key={idx}>
            <div className="section-head">
              <strong>Cierre {idx + 1}</strong>
              <button type="button" className="danger" onClick={() => removeListItem('cierresCasos', idx)}>Quitar</button>
            </div>
            <div className="grid two">
              <div>
                <label>Fecha cierre</label>
                <input type="date" value={cierre.fechaCierre} onChange={e => updateListItem('cierresCasos', idx, { fechaCierre: e.target.value })} />
              </div>
              <div>
                <label>ID animal</label>
                <input value={cierre.idAnimal} onChange={e => updateListItem('cierresCasos', idx, { idAnimal: e.target.value })} />
              </div>
            </div>
          </div>
        ))}
      </SectionCard>

      {message && <p className="status">{message}</p>}
      <button disabled={saving} type="submit">{saving ? 'Guardando...' : 'Guardar reporte'}</button>
    </form>
  )
}

function Dashboard({ profile }) {
  const [data, setData] = useState({ reportes: [], casos: [], muertes: [] })
  const [loading, setLoading] = useState(true)
  const [syncMsg, setSyncMsg] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const dashboard = await fetchDashboard(profile)
      setData(dashboard)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [profile.id])

  const queueCount = getQueue().length
  const totalReportes = data.reportes.length
  const totalMuertes = data.muertes.length
  const totalCasos = data.casos.length

  const syncNow = async () => {
    setSyncMsg('')
    try {
      const result = await syncPending()
      setSyncMsg(result.skipped ? 'No se pudo sincronizar.' : `Sincronizados: ${result.synced}`)
      await load()
    } catch (err) {
      setSyncMsg(err.message || 'Falló la sincronización')
    }
  }

  return (
    <div className="stack">
      <div className="grid stats">
        <div className="card stat"><span>Reportes</span><strong>{totalReportes}</strong></div>
        <div className="card stat"><span>Casos clínicos</span><strong>{totalCasos}</strong></div>
        <div className="card stat"><span>Muertes</span><strong>{totalMuertes}</strong></div>
        <div className="card stat"><span>Pendientes</span><strong>{queueCount}</strong></div>
      </div>
      <div className="inline">
        <button type="button" onClick={syncNow}>Sincronizar pendientes</button>
        {syncMsg && <span className="muted">{syncMsg}</span>}
      </div>
      <SectionCard title={profile.role === 'jefe' ? 'Últimos reportes de todos' : 'Mis últimos reportes'}>
        {loading ? <p>Cargando...</p> : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Rebaño</th>
                  <th>Temperatura</th>
                  <th>Cumplimiento</th>
                </tr>
              </thead>
              <tbody>
                {data.reportes.map(r => (
                  <tr key={r.id}>
                    <td>{r.fecha}</td>
                    <td>{r.rebano}</td>
                    <td>{r.temperatura_ambiental ?? '-'}</td>
                    <td>{r.cumplimiento_plan ? 'Sí' : 'No'}</td>
                  </tr>
                ))}
                {data.reportes.length === 0 && (
                  <tr><td colSpan="4">Sin reportes todavía.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [refreshFlag, setRefreshFlag] = useState(0)

  useEffect(() => {
    getSession().then(async ({ session }) => {
      if (session?.user) {
        setUser(session.user)
      }
    })
  }, [])

  useEffect(() => {
    if (!user) return
    getProfile(user.id).then(setProfile).catch(console.error)
  }, [user])

  const logout = async () => {
    await signOut()
    setUser(null)
    setProfile(null)
  }

  if (!user) return <Login onLogin={setUser} />
  if (!profile) return <div className="loading">Cargando perfil...</div>

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>Rebaño</h1>
          <p className="muted">{profile.full_name} · {profile.role}{profile.rebano_asignado ? ` · ${profile.rebano_asignado}` : ''}</p>
        </div>
        <button type="button" onClick={logout}>Salir</button>
      </header>
      <main className="layout">
        <div>
          <ReportForm profile={profile} onSaved={() => setRefreshFlag(v => v + 1)} />
        </div>
        <div>
          <Dashboard key={refreshFlag} profile={profile} />
        </div>
      </main>
    </div>
  )
}
