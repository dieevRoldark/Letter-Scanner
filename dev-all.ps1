# dev-all.ps1 — Levanta backend y frontend en paralelo
# Uso: powershell -ExecutionPolicy Bypass -File .\dev-all.ps1

$root = $PSScriptRoot
$backendDir = Join-Path $root "Backend"

Write-Host "[dev-all] Iniciando backend (pnpm dev)..." -ForegroundColor Cyan
Write-Host "[dev-all] Iniciando frontend (python http.server 8000)..." -ForegroundColor Cyan

$backend = Start-Process -FilePath "pnpm" -ArgumentList "dev" -WorkingDirectory $backendDir -PassThru -NoNewWindow
$frontend = Start-Process -FilePath "python" -ArgumentList @("-m","http.server","8000") -WorkingDirectory $root -PassThru -NoNewWindow

Write-Host "[dev-all] Ambos procesos corriendo. Ctrl+C para detener." -ForegroundColor Green

try {
  Wait-Process -Id $backend.Id, $frontend.Id
} catch {
  Write-Host "[dev-all] Interrumpido." -ForegroundColor Yellow
} finally {
  Stop-Process -Id $backend.Id -ErrorAction SilentlyContinue
  Stop-Process -Id $frontend.Id -ErrorAction SilentlyContinue
  Write-Host "[dev-all] Procesos detenidos." -ForegroundColor Cyan
}
