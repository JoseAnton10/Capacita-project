import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, descargar } from '../api.js'
import { Estrellas } from '../components/Estrellas.jsx'
import { NIVELES, fechaCorta, importe } from '../lib/formato.js'
import { etiquetaRol } from '../lib/roles.js'

const ETIQUETA_INSC = { PENDIENTE: 'Pago pendiente', CONFIRMADA: 'Confirmada', CANCELADA: 'Cancelada' }
const ETIQUETA_CAP = { BORRADOR: 'Borrador', PUBLICADA: 'Publicada', OCULTA: 'Oculta' }
const ETIQUETA_FASE = { SIN_FECHAS: 'Sin fechas', PROGRAMADA: 'Programada', EN_CURSO: 'En curso', TERMINADA: 'Terminada' }
const ETIQUETA_PAGO = { COMPLETADO: 'pagado', REEMBOLSADO: 'reembolsado', PENDIENTE: 'pendiente' }

const PESTANAS = [
  { id: 'resumen', etiqueta: 'Resumen' },
  { id: 'usuarios', etiqueta: 'Usuarios' },
  { id: 'capacitaciones', etiqueta: 'Capacitaciones' },
  { id: 'operaciones', etiqueta: 'Operaciones' },
]

// Panel de supervisión del administrador (RF-25): solo lectura, con reportes descargables.
export default function Admin() {
  const [pestana, setPestana] = useState('resumen')
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Administración</h1>
          <p>Supervisa usuarios, capacitaciones y operaciones de la plataforma.</p>
        </div>
      </div>
      <div className="chips" role="tablist">
        {PESTANAS.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={pestana === p.id} className={`chip ${pestana === p.id ? 'active' : ''}`} onClick={() => setPestana(p.id)}>
            {p.etiqueta}
          </button>
        ))}
      </div>
      {pestana === 'resumen' && <Resumen />}
      {pestana === 'usuarios' && <ListaReporte tipo="usuarios" {...CONFIG.usuarios} />}
      {pestana === 'capacitaciones' && <ListaReporte tipo="capacitaciones" {...CONFIG.capacitaciones} />}
      {pestana === 'operaciones' && <ListaReporte tipo="operaciones" {...CONFIG.operaciones} />}
    </>
  )
}

function Resumen() {
  const [r, setR] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api('/admin/resumen').then(setR).catch((e) => setError(e.message))
  }, [])

  if (error) return <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>
  if (!r) return <p className="nota">Cargando…</p>

  const { usuarios: u, capacitaciones: c, inscripciones: i, finanzas: f, valoraciones: v } = r
  return (
    <>
      <div className="metricas">
        <div className="metrica"><span>Usuarios</span><strong>{u.total}</strong><small>{u.participantes} estudiantes · {u.capacitadores} docentes · {u.administradores} administradores</small></div>
        <div className="metrica"><span>Capacitaciones</span><strong>{c.total}</strong><small>{c.publicadas} publicadas · {c.borradores} borradores · {c.ocultas} ocultas</small></div>
        <div className="metrica"><span>Publicadas por fase</span><strong>{c.programadas} / {c.enCurso} / {c.terminadas}</strong><small>programadas / en curso / terminadas</small></div>
        <div className="metrica"><span>Inscripciones</span><strong>{i.total}</strong><small>{i.confirmadas} confirmadas · {i.pendientes} pendientes · {i.canceladas} canceladas</small></div>
        <div className="metrica"><span>Ingresos (simulados)</span><strong>{importe(f.ingresos)}</strong><small>{f.pagosCompletados} pagos · {importe(f.reembolsado)} reembolsado</small></div>
        <div className="metrica"><span>Certificados y valoración</span><strong>{r.certificadosEmitidos} · {v.promedio === null ? '—' : `★ ${v.promedio.toFixed(1)}`}</strong><small>certificados emitidos · {v.total} valoraciones</small></div>
      </div>
      <section className="panel">
        <h2>Operaciones recientes</h2>
        {r.recientes.length === 0
          ? <p className="nota">Aún no hay operaciones.</p>
          : <Tabla columnas={CONFIG.operaciones.columnas} filas={r.recientes} />}
      </section>
      <p className="aviso-simulado">Los pagos, importes y comprobantes son simulados: no hay pasarela de pago real.</p>
    </>
  )
}

// Lista filtrable con descarga CSV (los mismos filtros se aplican a la descarga).
function ListaReporte({ tipo, filtros, columnas, vacio }) {
  const inicial = Object.fromEntries(filtros.map((f) => [f.nombre, '']))
  const [valores, setValores] = useState(inicial)
  const [filas, setFilas] = useState(null)
  const [error, setError] = useState('')
  const [descargando, setDescargando] = useState(false)

  const consulta = useCallback(() => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(valores)) if (String(v).trim()) p.set(k, String(v).trim())
    return p.toString()
  }, [valores])

  // Pausa de 300 ms al escribir para no consultar en cada tecla.
  useEffect(() => {
    const espera = setTimeout(() => {
      api(`/admin/${tipo}?${consulta()}`)
        .then((d) => { setFilas(d[tipo]); setError('') })
        .catch((e) => setError(e.message))
    }, 300)
    return () => clearTimeout(espera)
  }, [tipo, consulta])

  async function bajarCsv() {
    setDescargando(true)
    try {
      await descargar(`/admin/reportes/${tipo}.csv?${consulta()}`, `capacita-${tipo}.csv`)
      setError('')
    } catch (e) {
      setError(e.message)
    } finally {
      setDescargando(false)
    }
  }

  return (
    <section className="panel">
      <div className="filtros-admin">
        {filtros.map((f) => (
          <label className="field" key={f.nombre}>
            <span>{f.etiqueta}</span>
            <span className="control plain">
              {f.opciones ? (
                <select value={valores[f.nombre]} onChange={(e) => setValores((x) => ({ ...x, [f.nombre]: e.target.value }))}>
                  <option value="">Todos</option>
                  {Object.entries(f.opciones).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
                </select>
              ) : (
                <input type={f.tipo ?? 'search'} value={valores[f.nombre]} placeholder={f.placeholder} onChange={(e) => setValores((x) => ({ ...x, [f.nombre]: e.target.value }))} />
              )}
            </span>
          </label>
        ))}
        <button type="button" className="btn-sec btn-chico" disabled={descargando} onClick={bajarCsv}>
          {descargando ? 'Descargando…' : 'Descargar CSV'}
        </button>
      </div>

      {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}
      {!filas && !error && <p className="nota">Cargando…</p>}
      {filas && <p className="nota">{filas.length} {filas.length === 1 ? 'resultado' : 'resultados'}</p>}
      {filas?.length === 0 && <p className="nota">{vacio}</p>}
      {filas?.length > 0 && <Tabla columnas={columnas} filas={filas} />}
    </section>
  )
}

function Tabla({ columnas, filas }) {
  return (
    <div className="tabla-wrap">
      <table className="tabla">
        <thead><tr>{columnas.map((c) => <th key={c.titulo}>{c.titulo}</th>)}</tr></thead>
        <tbody>
          {filas.map((f) => <tr key={f.id}>{columnas.map((c) => <td key={c.titulo} className={c.sinSalto ? 'sin-salto' : undefined}>{c.celda(f)}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  )
}

const dosLineas = (principal, secundaria) => <><strong>{principal}</strong><br /><span className="nota">{secundaria}</span></>

const CONFIG = {
  usuarios: {
    vacio: 'No hay usuarios con esos filtros.',
    filtros: [
      { nombre: 'q', etiqueta: 'Buscar', placeholder: 'Nombre o correo' },
      { nombre: 'rol', etiqueta: 'Rol', opciones: { PARTICIPANTE: etiquetaRol('PARTICIPANTE'), CAPACITADOR: etiquetaRol('CAPACITADOR'), ADMINISTRADOR: etiquetaRol('ADMINISTRADOR') } },
    ],
    columnas: [
      { titulo: 'Usuario', celda: (u) => dosLineas(u.nombreCompleto, u.email) },
      { titulo: 'Rol', celda: (u) => etiquetaRol(u.rol) },
      { titulo: 'Registrado', sinSalto: true, celda: (u) => fechaCorta(u.creadoEn) },
      { titulo: 'Actividad', celda: (u) => (u.rol === 'CAPACITADOR' ? `${u.capacitaciones} capacitaciones` : u.rol === 'PARTICIPANTE' ? `${u.inscripciones} inscripciones` : '—') },
    ],
  },
  capacitaciones: {
    vacio: 'No hay capacitaciones con esos filtros.',
    filtros: [
      { nombre: 'q', etiqueta: 'Buscar', placeholder: 'Nombre, categoría o docente' },
      { nombre: 'estado', etiqueta: 'Estado', opciones: ETIQUETA_CAP },
    ],
    columnas: [
      { titulo: 'Capacitación', celda: (c) => <>{dosLineas(c.nombre, `${c.organizador} · ${c.categoria ?? 'Sin categoría'} · ${NIVELES[c.nivel]}`)}</> },
      { titulo: 'Estado', celda: (c) => <span className={`badge badge-${c.estado.toLowerCase()}`}>{ETIQUETA_CAP[c.estado]}</span> },
      { titulo: 'Fase', celda: (c) => ETIQUETA_FASE[c.fase] },
      { titulo: 'Inscritos', celda: (c) => `${c.inscritos} / ${c.capacidadMaxima}` },
      { titulo: 'Ingresos', celda: (c) => importe(c.ingresos) },
      { titulo: 'Valoración', celda: (c) => (c.valoracionPromedio === null ? '—' : <span className="valoracion-linea"><Estrellas valor={c.valoracionPromedio} /> {c.valoracionPromedio.toFixed(1)} ({c.valoraciones})</span>) },
    ],
  },
  operaciones: {
    vacio: 'No hay operaciones con esos filtros.',
    filtros: [
      { nombre: 'q', etiqueta: 'Buscar', placeholder: 'Participante o capacitación' },
      { nombre: 'estado', etiqueta: 'Inscripción', opciones: ETIQUETA_INSC },
      { nombre: 'desde', etiqueta: 'Desde', tipo: 'date' },
      { nombre: 'hasta', etiqueta: 'Hasta', tipo: 'date' },
    ],
    columnas: [
      { titulo: 'Fecha', sinSalto: true, celda: (o) => fechaCorta(o.creadaEn) },
      { titulo: 'Participante', celda: (o) => dosLineas(o.participante, o.email) },
      { titulo: 'Capacitación', celda: (o) => <Link to={`/capacitaciones/${o.capacitacionId}`}>{o.capacitacion}</Link> },
      { titulo: 'Inscripción', celda: (o) => <span className={`badge badge-${o.estado.toLowerCase()}`}>{ETIQUETA_INSC[o.estado]}</span> },
      { titulo: 'Pago (simulado)', celda: (o) => (o.pago ? `${importe(o.pago.monto)} · ${ETIQUETA_PAGO[o.pago.estado]}${o.pago.referencia ? ` (${o.pago.referencia})` : ''}` : '—') },
    ],
  },
}
