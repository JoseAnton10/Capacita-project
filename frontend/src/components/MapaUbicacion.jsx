import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import iconUrl from 'leaflet/dist/images/marker-icon.png'
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png'
import shadowUrl from 'leaflet/dist/images/marker-shadow.png'

const icono = L.icon({ iconUrl, iconRetinaUrl, shadowUrl, iconSize: [25, 41], iconAnchor: [12, 41] })
const CUSCO = [-13.517, -71.9785]

// Mapa de OpenStreetMap con Leaflet (gratuito, sin clave).
// Solo lectura: muestra la ubicación. Editable: un clic coloca el marcador.
export default function MapaUbicacion({ latitud, longitud, editable = false, onChange, altura = 260 }) {
  const contenedor = useRef(null)
  const mapa = useRef(null)
  const marcador = useRef(null)
  const alCambiar = useRef(onChange)

  useEffect(() => {
    alCambiar.current = onChange
  }, [onChange])

  // Crea el mapa una sola vez.
  useEffect(() => {
    const tieneUbicacion = latitud != null && longitud != null
    const m = L.map(contenedor.current, { scrollWheelZoom: editable }).setView(
      tieneUbicacion ? [latitud, longitud] : CUSCO,
      tieneUbicacion ? 16 : 13,
    )
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(m)
    if (editable) m.on('click', (e) => alCambiar.current?.(e.latlng.lat, e.latlng.lng))
    mapa.current = m
    return () => {
      m.remove()
      mapa.current = null
      marcador.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editable])

  // Mantiene el marcador sincronizado con las coordenadas.
  useEffect(() => {
    const m = mapa.current
    if (!m) return
    if (latitud == null || longitud == null) {
      marcador.current?.remove()
      marcador.current = null
      return
    }
    if (marcador.current) marcador.current.setLatLng([latitud, longitud])
    else marcador.current = L.marker([latitud, longitud], { icon: icono }).addTo(m)
    m.panTo([latitud, longitud])
  }, [latitud, longitud])

  return <div ref={contenedor} className="mapa" style={{ height: altura }} role="img" aria-label="Mapa de ubicación" />
}
