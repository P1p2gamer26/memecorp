# SOURCE_GAP: lo que la lista de fuentes verificadas no cubre

Generado por `node rules/validate.mjs --report` con el ruleset 1.0.1. Nada de esto se afirma en la orientación: si un caso lo necesita, va a revisión humana.

| Vacío | Dónde aparece | Qué hace el sistema |
|---|---|---|
| Ley 675 de 2001 (propiedad horizontal) no está en la lista de fuentes verificadas: no se puede citar el comité de convivencia ni el reglamento. | Regla CONVIVENCIA_PH (conflictType=convivencia, subtype=propiedad_horizontal) | HUMAN_REVIEW con motivo SOURCE_GAP |
| Excepción a la conciliación por violencia intrafamiliar: no aparece en el texto guardado de la Ley 2220 de 2022; no se afirma. | Regla CONCILIACION_PREVIA | No se menciona la excepción |
| Línea de emergencias 123 | Ruta de protección (VIOLENCIA, VIOLENCIA_NO_FAMILIAR) | No se muestra el número; la pantalla dice «Canal de emergencia pendiente de fuente verificada» y da la Comisaría y la línea 122 de la Fiscalía (SRC-021) |
| Línea 155 (orientación a mujeres víctimas de violencia) | Ruta de protección | No se muestra |
| Casa de Justicia como alternativa presencial | Revisión humana y remisión | La alternativa presencial es la Personería o el consultorio jurídico (SRC-017, SRC-011) |
| Directorio de comisarías de familia e inspecciones de policía (direcciones y horarios) | Autoridades fijas | Se nombra la autoridad sin dirección; la V1 consulta datos.gov.co, que no está en la lista verificada |
| Ley 675 de 2001 (propiedad horizontal) | Conflictos en conjuntos y edificios | HUMAN_REVIEW con motivo SOURCE_GAP |
