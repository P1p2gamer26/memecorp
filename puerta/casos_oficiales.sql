CREATE TABLE IF NOT EXISTS default.casos_oficiales (
  fuente LowCardinality(String), conjunto LowCardinality(String),
  tramite LowCardinality(String), detalle LowCardinality(String),
  codigo_dane LowCardinality(String), municipio LowCardinality(String), departamento LowCardinality(String),
  anio UInt16, mes UInt8, fecha Date, dia_semana UInt8, rango_hora LowCardinality(String), menor LowCardinality(String),
  cantidad UInt32, cargado DateTime
) ENGINE = ReplacingMergeTree(cargado)
ORDER BY (conjunto, tramite, detalle, codigo_dane, municipio, departamento, anio, mes, fecha, dia_semana, rango_hora, menor);

GRANT INSERT ON default.casos_oficiales TO puerta_escribe;
GRANT SELECT ON default.casos_oficiales TO puerta_lee;
