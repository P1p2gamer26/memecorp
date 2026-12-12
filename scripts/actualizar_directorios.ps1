# Actualiza copias con fecha de los directorios públicos de "¿A qué puerta toco?".
# Uso (PowerShell 5.1 o 7): .\scripts\actualizar_directorios.ps1
# Salida: datos/AAAA-MM-DD/<nombre>.json (carpeta ignorada por git).
# Privacidad: no guarda nombres de inspectores ni otros datos de servidores o usuarios.

$ErrorActionPreference = 'Stop'
$hoy = Get-Date -Format 'yyyy-MM-dd'
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root ("datos\" + $hoy)
New-Item -ItemType Directory -Force -Path $out | Out-Null

function Get-SocrataAll($id, $where) {
  $filas = @()
  $offset = 0
  do {
    $url = "https://www.datos.gov.co/resource/$id.json?`$limit=5000&`$offset=$offset"
    if ($where) { $url += "&`$where=" + [uri]::EscapeDataString($where) }
    $lote = Invoke-RestMethod -Uri $url -TimeoutSec 60
    $filas += $lote
    $offset += 5000
  } while ($lote.Count -eq 5000)
  return $filas
}

function Get-EsriAll($url, $campos) {
  $filas = @()
  $offset = 0
  do {
    $q = "$url/query?where=1%3D1&outFields=$campos&returnGeometry=false&resultOffset=$offset&resultRecordCount=1000&f=json"
    $r = Invoke-RestMethod -Uri $q -TimeoutSec 60
    $filas += $r.features | ForEach-Object { $_.attributes }
    $offset += 1000
  } while ($r.exceededTransferLimit -eq $true -or ($r.features.Count -eq 1000))
  return $filas
}

# 1) Comisarías de familia de Bogotá (datos.gov.co 7tuu-upb2)
$com = Get-SocrataAll '7tuu-upb2' "nombre_1 like '%BOGOT%'"
$com | Select-Object nombre_1, nombre_comisaria, direcci_n_comisara, telefono_de_contacto, horario_de_atenci_n, latitud_de_ubicaci_n_de_la, longitud_de_ubicaci_n_de | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 (Join-Path $out 'comisarias_bogota.json')

# 2) Centros de conciliación (datos.gov.co 7p9a-zd9k, nacional)
$conc = Get-SocrataAll '7p9a-zd9k' $null
$conc | Select-Object clase_centro, nombre, ciudad, departamento, correo_centro, direcci_n_centro, tel_fono_centro | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 (Join-Path $out 'centros_conciliacion.json')

# 3) Casas de justicia (datos.gov.co bmcc-69wd, nacional)
$casas = Get-SocrataAll 'bmcc-69wd' $null
$casas | Select-Object departamento, municipio, casa_de_justicia, direcci_n, numero_fijo, horario_de_atencion | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 (Join-Path $out 'casas_de_justicia.json')

# 4) Inspecciones de policía de Bogotá (mapa Secretaría de Seguridad). Sin nombre del inspector.
$insp = Get-EsriAll 'https://mapas.gobiernobogota.gov.co/waserver/rest/services/inspeccionpolicia/MapServer/0' 'LOCALIDAD,TIPO,NOM_INSPECCION,DIRECCION,TELEFONO,HORARIO'
$insp | Select-Object LOCALIDAD, TIPO, NOM_INSPECCION, DIRECCION, TELEFONO, HORARIO | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 (Join-Path $out 'inspecciones_policia_bogota.json')

# 5) Estaciones de policía de Bogotá (mapa Secretaría de Seguridad)
$est = Get-EsriAll 'https://oaiee.scj.gov.co/agc/rest/services/Tematicos_NR/EquipamientoPMSDSCJ/MapServer/23' 'EPONOMBRE,EPODIR_SITIO,EPOTELEFON,EPOCELECTR,EPOHORARIO,EPOLATITUD,EPOLONGITU'
$est | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 (Join-Path $out 'estaciones_policia_bogota.json')

# Registro de la copia
$resumen = [ordered]@{
  fecha = $hoy
  comisarias_bogota = @($com).Count
  centros_conciliacion = @($conc).Count
  casas_de_justicia = @($casas).Count
  inspecciones_policia_bogota = @($insp).Count
  estaciones_policia_bogota = @($est).Count
}
$resumen | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $out 'resumen.json')
Write-Output ("Copias guardadas en " + $out)
$resumen | ConvertTo-Json
