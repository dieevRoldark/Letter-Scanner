# Agge-Counter (Movile first)
Herramienta para contar la cantidad de huevos diarios que salen de la producción avícola.

## Función Uno

Existen 3 producciones de huevos diferenciados por la antigüedad de las gallinas, por ejemplo, galpón 1(las primeras), galpón 2(las segundas), galpón 3(las terceras).

- Contar cuantos huevos salieron de "las primeras"
- Contar cuantos huevos salieron de "las segundas"
- Contar cuantos huevos salieron de "las terceras"

Mostrar el total y el promedio de cada galpón.

## Función Dos
Inventariar los huevos de una forma fácil a partir del total de huevos pesados, dividiendo el total en las cantidades correctas según el tamaño de los huevos como pueden ser:
- B
- A
- AA
- AAA

## Función tres
Realizar un ecosistema donde los productores de huevos puedan satisfacer la demanda de este producto a los compradores más cercanos

### ideas para mejorar la experiencia avicola

- Crear y guardar perfiles de producción avicola, para personalizar el seguimiento desde el momento que llegan los pollos en sus primeras semanas de vida.

- Registrar cuantas pollos llegan y cuantas van muriendo durante su crecimiento para mantener el seguimiento de cuantas gallinas van a ser parte de la producción final de huevos.

- Automatizar las notificaciones del plan de vacunación para que se generen avisos el dia que se debe vacunar.

## Ejecución local

Necesitas dos procesos: el **backend** (Node + MySQL vía XAMPP) y el **frontend** (servido por HTTP estático).

### 1. Preparar MySQL (una sola vez)

Inicia MySQL desde el panel de XAMPP. Entra a `http://localhost/phpmyadmin` como `root` y ejecuta:

```sql
CREATE DATABASE IF NOT EXISTS agge_counter
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER 'agge_app'@'localhost' IDENTIFIED BY 'CAmbi@r-2026';
GRANT SELECT, INSERT, UPDATE, DELETE ON agge_counter.* TO 'agge_app'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Backend

```powershell
cd Backend
Copy-Item .env.example .env
# Edita .env y pon tu DB_PASSWORD (mismo que usaste arriba)
pnpm install
pnpm run migrate    # crea las 4 tablas
pnpm run seed       # inserta 3 galpones + 4 tamaños
pnpm run dev        # arranca en http://127.0.0.1:3000
```

### 3. Frontend

En otra terminal:

```powershell
cd ..  # raíz del repo
python -m http.server 8000
```

Abre `http://localhost:8000/` en el navegador.

### 4. Pruebas del backend (sin XAMPP)

```powershell
cd Backend
pnpm test
```

53 tests, ~3 segundos.

### Endpoints principales

- `GET  /api/v1/health` — healthcheck
- `GET  /api/v1/galpones` — catálogo de galpones
- `GET  /api/v1/tamanos` — catálogo de tamaños
- `POST /api/v1/registros` — crea/actualiza registro (idempotente por galpón + fecha)
- `GET  /api/v1/registros?galpon=&from=&to=` — listado paginado
- `GET  /api/v1/registros/:id` — detalle

### Solución de problemas

- **"Access denied for user 'agge_app'"** → no creaste el usuario, o el password en `.env` no coincide.
- **"Unknown database 'agge_counter'"** → no creaste la BD, o el nombre en `.env` no coincide.
- **"ECONNREFUSED 127.0.0.1:3306"** → XAMPP MySQL no está iniciado.
- **Frontend muestra "No se pudo conectar con el servidor"** → el backend no está corriendo en :3000.

