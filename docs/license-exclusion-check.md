# Exclusión de los huesecillos del oído: comprobación de los archivos

## Alcance

Se excluyeron martillo, yunque y estribo, de ambos lados, en cada esqueleto AR. El origen exacto de esas seis mallas no está confirmado. No se cambian las geometrías de las otras unidades, la escala, los pivotes ni los movimientos. Los seis registros originales quedan en el inventario como excluidos.

| Métrica por esqueleto | Antes | Después |
|---|---:|---:|
| Mallas de origen incluidas | 320 | 314 |
| Unidades seleccionables / primitivas GLB | 273 | 271 |
| Triángulos | 47 330 | 47 186 |
| Pivotes | 137 | 137 |
| Nodos GLB (raíz incluida) | 411 | 409 |

## Verificación realizada

- Ambos GLB se importaron correctamente en Blender 4.3.2. Se comprobó la jerarquía, 271 mallas y 47 186 triángulos por modelo.
- La comparación con los GLB anteriores confirma que los bytes de posiciones, normales, colores e índices y las relaciones de padres de las primitivas conservadas son idénticos.
- Se regeneró el catálogo con `node tools/generate-catalog-ts.mjs`.
- `python tools/verify-delivery.py` verifica la cobertura, las exclusiones, jerarquía, triángulos, referencias de la escena y catálogo de ejecución.
- Se actualizó el escenario LEAF de cobertura: sustituye la selección de huesecillos por el etmoides, conservando el caso de oclusión, selección vinculada y navegación de vecinos.

## Pendiente en Lens Studio

Abrir `anatomylab-ar.esproj` en Lens Studio, dejar que reimporte los dos modelos GLB, ejecutar Preview y las pruebas LEAF, en especial `FullCoverageAndPartsPanelScenario`, filtros y movimientos cervicales. No se disponía del editor ni de los maestros originales de Blender 5.3.1 en este entorno, por lo que no se ejecutó el flujo completo de reconstrucción ni las pruebas de ejecución de Lens Studio.

La exclusión es preventiva; no demuestra la licencia exacta de las mallas retiradas ni equivale a una auditoría jurídica integral.
