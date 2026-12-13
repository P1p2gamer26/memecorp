# Guarda los secretos locales FUERA de OneDrive y del repo: %USERPROFILE%\.memecorp\.env
# Los pide sin mostrarlos en pantalla. Solo tu usuario de Windows puede leer el archivo.
# Uso: powershell -ExecutionPolicy Bypass -File scripts/configurar-secretos.ps1

$ErrorActionPreference = 'Stop'
$dir  = Join-Path $env:USERPROFILE '.memecorp'
$file = Join-Path $dir '.env'
New-Item -ItemType Directory -Force $dir | Out-Null

function Read-Secret([string]$prompt) {
  $s = Read-Host -Prompt $prompt -AsSecureString
  $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p).Trim() } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
}

# Conserva lo que ya haya y deja en blanco = no cambiar.
$vals = [ordered]@{}
if (Test-Path $file) {
  foreach ($l in Get-Content $file) { if ($l -match '^\s*([A-Z_]+)=(.*)$') { $vals[$matches[1]] = $matches[2] } }
}

$k = Read-Secret 'ANTHROPIC_API_KEY (Enter = no cambiar)'
if ($k) {
  if ($k -notmatch '^sk-ant-') { Write-Warning 'La clave no empieza por sk-ant-. Revisa que sea la correcta.' }
  $vals['ANTHROPIC_API_KEY'] = $k
}
$d = Read-Secret 'DATABASE_URL de Neon, rama pruebas (Enter = no cambiar)'
if ($d) {
  if ($d -notmatch '^postgres(ql)?://') { throw 'DATABASE_URL debe empezar por postgresql://' }
  if ($d -notmatch 'sslmode=require') { $d += $(if ($d.Contains('?')) { '&' } else { '?' }) + 'sslmode=require' }
  $vals['DATABASE_URL'] = $d
}

$lines = $vals.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }
[IO.File]::WriteAllLines($file, [string[]]$lines, (New-Object Text.UTF8Encoding $false))

# Solo el usuario actual puede leerlo.
icacls $file /inheritance:r /grant:r "$($env:USERNAME):(R,W)" | Out-Null

Write-Host "Guardado en $file (valores ocultos). Variables: $($vals.Keys -join ', ')"
Write-Host 'Comprueba con: node scripts/verificar-entorno.mjs'
