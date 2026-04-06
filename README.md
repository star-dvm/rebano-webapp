# Rebaño PWA + Supabase

Prototipo fuente listo para conectar a Supabase.

## 1) Requisitos
- Node.js 20 o superior
- Proyecto en Supabase

## 2) Instalar
```bash
npm install
cp .env.example .env
```

Edita `.env` con:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

## 3) Base de datos
En Supabase, abre SQL Editor y ejecuta el archivo `supabase_schema.sql`.

Luego crea usuarios en Authentication > Users.

## 4) Perfiles
En la tabla `public.profiles` agrega una fila por usuario con:
- `id` = el UUID del usuario en Auth
- `full_name`
- `role` = `operador` o `jefe`
- `rebano_asignado`

## 5) Ejecutar
```bash
npm run dev
```

## 6) Qué hace
- Login con correo y contraseña usando Supabase Auth
- Formulario diario
- Casos clínicos, muertes y cierres
- Panel básico para jefe
- Cola local básica para offline
- Botón de sincronización

## 7) Limitaciones actuales
- No tiene service worker ni PWA completa
- El offline es básico: guarda pendientes en localStorage y los envía luego
- Falta pulir validaciones y estilos

## 8) Próximo paso recomendado
Agregar service worker y mejor manejo de conflictos de sincronización.
