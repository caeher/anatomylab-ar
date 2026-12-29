# Arquitectura: explorador de esqueletos humanos 1:1 para SPECS

> Estado actual. El plan original se conserva como referencia. Para las funciones educativas y la verificación vigente, consultar la sección 9 y el [recorrido para evaluadores](../README.md).
Learn AR with SPECS, Round 3. Documento del 26 de diciembre de 2026. **Versión 2:** cobertura de 314 de las 320 mallas de origen y movimiento articular, en la **sección 8**, que manda donde difiera.
Nombre provisional de la Lens: **AnatomyLab AR**. El nombre final lo decide Cristian en `plan-lens`.

**Quién usa qué**

| Lector | Secciones |
|---|---|
| Codex CLI, Fase 3A (Blender) | **4, 5 y 8**, completas. El resto es contexto |
| Claude Code con CLAD, Fase 3B (Lens) | 1, 2, 3, 5, 6 y **8** |
| Cristian | 1, 3, 6.2, 7, **8.0, 8.1, 8.6 y 8.16** |

**Marcas**

| Marca | Significado |
|---|---|
| **[Medido]** | Medido en modo solo lectura sobre `Esqueleto humano.blend` con Blender 5.3.1 |
| **[Oficial]** | Dato oficial recogido en `docs/hackathon-research.md` |
| **[Diseño]** | Decisión de este documento; no es una media poblacional ni un dato clínico |
| **[Verificar]** | Sin confirmar. Comprobar antes de depender de ello |
| **[Sustituido v2]** | Número o regla de la v1 que ya no aplica. Se conserva como historial; el valor vigente está en la sección 8 |

"Debe" indica requisito. "Recomendado" admite otra técnica si se cumplen los criterios de aceptación.

---

## 1. Visión del producto y alcance

### 1.1 Propuesta de valor

> Two life-size human skeletons, female and male, standing in your own room. Walk up to them, pick a region, and see the same bone on both bodies at true scale.

- **Problema:** los atlas muestran el esqueleto pequeño y plano. No se perciben el tamaño real, la profundidad ni las diferencias entre cuerpos.
- **Para quién:** estudiantes de anatomía, enfermería, medicina, antropología y dibujo.
- **Por qué gafas:** el modelo comparte tu suelo y tu escala. Se estudia caminando, agachándose y mirando, con las manos libres.

| Criterio | Cómo responde el diseño |
|---|---|
| **Design** (también primer desempate) | Un recorrido completo: colocar, ver, acercarse, inspeccionar, comparar y reiniciar. Una sola tarjeta a la vez |
| **Innovation/Idea** | **Selección vinculada:** al elegir un hueso en Side-by-Side se resalta el mismo grupo en ambos cuerpos y la tarjeta explica la diferencia |
| **Presentation** | Los dos esqueletos aparecen en los primeros segundos y el flujo cabe en menos de 2 minutos |

**Aviso de innovación.** La investigación advierte que "ver un esqueleto 1:1" ya se ha hecho. El explorador general es la decisión confirmada; la selección vinculada es lo que lo distingue y por eso es P0.

### 1.2 Alcance

| Nivel | Contenido |
|---|---|
| **P0** | Colocación en el suelo a escala 1:1 bloqueada |
| **P0** | Modos `Male`, `Female` y `Side-by-Side` |
| **P0** | Filtro por las 9 regiones: atenuar, aislar y restaurar |
| **P0** | Selección de los huesos incluidos (271 unidades, 314 mallas) y de conjuntos; resaltado y selección vinculada (8.1 a 8.3) |
| **P0** | Movimiento articular sincronizado, con Play/Pause, paso y `Reset Pose` (8.4 a 8.11) |
| **P0** | Una tarjeta EN/ES por selección, y `Reset` |
| **P0** | Flujo completo con ratón y teclado en Preview; pruebas LEAF |
| **P1** | Sonidos breves de colocación y selección |
| **P1** | Menú de palma como acceso adicional al dock |
| **P1** | Marcador que señala la selección cuando queda fuera de la vista |
| **P1** | Contorno de la pelvis del otro esqueleto superpuesto a la misma escala |
| **Fuera** | FastAPI, base de datos, RAG, IA remota y cualquier uso de red |
| **Fuera** | Voz, simulación **física**, músculos, rig, skinning. La v1 también excluía la articulación **[Sustituido v2]** |
| **Fuera** | Manipulación a dos manos, zoom o cambio de escala |
| **Fuera** | Cuentas, progreso, multiusuario, persistencia entre sesiones |

Regla de corte: ningún P1 empieza hasta que todos los P0 pasen en Preview.

### 1.3 Lenguaje honesto

- Llamar al contenido "life-size reference skeleton", nunca "average human".
- El femenino es una **adaptación morfológica antropométrica** del mismo modelo base. No procede de una mujer escaneada. Debe decirse en créditos, README y descripción.
- Las diferencias se redactan con "typically" o "tends to". Hay solapamiento entre personas.
- Hablar de sexo esquelético, no de género. Sin uso clínico ni forense.

---

## 2. Arquitectura del sistema

### 2.1 Stack

| Pieza | Uso | Estado |
|---|---|---|
| Lens Studio 5.25+ | Editor, Preview en **SPECS 27** | [Oficial] |
| SPECS Base Template | Punto de partida: cámara con Device Tracking en modo World | [Oficial] |
| TypeScript | Toda la lógica propia | [Oficial] |
| Interaction Kit 4.0.0+ (antes Spectacles Interaction Kit, SIK) | Pinch, poke, hover. Paquete `InteractionKit.lspkg` | [Oficial] |
| Spectacles UI Kit | Botones y panel | Nombre del paquete y componentes [Verificar] |
| World Query Module | Impacto contra el suelo real o simulado | [Oficial] |
| CLAD (`ls-clad`) y Lens Studio MCP | Construcción asistida obligatoria | [Oficial] |
| LEAF | Pruebas automáticas en Preview | [Oficial] |

Los identificadores del SDK de este documento son orientativos. En la Fase 3B, CLAD debe confirmarlos con la documentación vigente y con los paquetes instalados. No copiar rutas de ejemplos antiguos de `SpectaclesInteractionKit.lspkg`.

### 2.2 Qué documento manda

| Orden | Fuente | Decide |
|---|---|---|
| 1 | Reglamento de Devpost | Requisitos y entregables |
| 2 | `devpost/design-brief.md` | Experiencia y criterios de "terminado", con respuestas de Cristian |
| 3 | `docs/architecture.md` (este) | Módulos, datos, contrato 3D |
| 4 | CLAD | Implementación dentro de Lens Studio |

`plan-lens` genera el brief; este documento no lo sustituye. Si difieren, prevalece el brief y se actualiza este archivo.

**Pendiente.** El brief actual aún pide 40 grupos y excluye huesos animados. La petición de Cristian del 26 de diciembre es posterior: hay que llevarla al brief antes de construir la v2 (8.0).

### 2.3 Capas y módulos

```
┌──────────────────────────── ENTRADA ─────────────────────────────┐
│ Interaction Kit: pinch / poke / hover   Preview: clic, WASD, QE  │
│ LEAF: los mismos botones y colliders, sin rutas alternativas     │
└──────────────────────────────┬───────────────────────────────────┘
                               │ AppCommand
┌──────────────────────────────▼───────────────────────────────────┐
│ ExperienceStateMachine                                           │
│ contexto único → reduce(ctx, cmd) → deriveState(ctx) → onChange  │
└───┬──────────────┬────────────────┬──────────────────┬───────────┘
    │              │                │                  │
┌───▼──────────┐ ┌─▼─────────────┐ ┌▼───────────────┐ ┌▼───────────┐
│ Placement    │ │ Skeleton      │ │ RegionAnd      │ │ SpatialUI  │
│ Controller   │ │ Manager       │ │ Selection      │ │ Presenter  │
│              │ │               │ │ Controller     │ │            │
│ suelo, yaw,  │ │ male, female, │ │ filtrar,       │ │ dock,      │
│ respaldo     │ │ side-by-side  │ │ atenuar,       │ │ regiones,  │
│              │ │               │ │ resaltar       │ │ 1 tarjeta  │
└───┬──────────┘ └─┬─────────────┘ └┬───────────────┘ └┬───────────┘
    │              │                │                  │
    │              └───────┬────────┴──────────────────┘
    │                ┌─────▼─────────────────┐
    │                │ AnatomyCatalogService │ datos locales, sin red
    │                └─────┬─────────────────┘
┌───▼──────────────────────▼───────────────────────────────────────┐
│ ESCENA: SkeletonAnchor → Skeleton_Male_Root / Skeleton_Female_Root│
│         pivot_* → grp_*  +  colliders + 3 materiales de estado    │
└──────────────────────────────────────────────────────────────────┘
```

Los controladores no se llaman entre sí. Leen el contexto y reaccionan a `onChange`. La v2 añade dos: `ArticulationController`, que mueve los `pivot_*`, y `SkeletonBatcher`, que agrupa el dibujo (8.11).

### 2.4 `ExperienceStateMachine`

Modo, región y selección pueden coexistir: se puede inspeccionar la pelvis filtrada en Side-by-Side. Por eso el estado **se deriva** de un contexto y no se guarda por separado. Así no hay combinaciones imposibles.

```ts
type ViewMode = "male" | "female" | "sideBySide";
type FilterStyle = "dim" | "isolate";
type ExperienceState =
  "PLACING" | "EXPLORING" | "COMPARING" | "REGION_FILTER" | "INSPECTING";

interface ExperienceContext {
  placed: boolean;
  mode: ViewMode;                  // inicial: "sideBySide"
  regionId: RegionId | null;
  filterStyle: FilterStyle;        // inicial: "dim"
  selectedGroupId: string | null;  // v2: unidad grp_* o conjunto set_*
  // v2 (8.11): motion, posed, poseResetSeq
}

type AppCommand =
  | { type: "CONFIRM_PLACEMENT" }
  | { type: "MOVE" }                              // vuelve a PLACING y conserva el modo
  | { type: "SET_MODE"; mode: ViewMode }
  | { type: "SET_REGION"; regionId: RegionId | null }
  | { type: "SET_FILTER_STYLE"; style: FilterStyle }
  | { type: "SELECT_GROUP"; groupId: string }
  | { type: "CLEAR_SELECTION" }
  | { type: "RESET" };
  // v2 (8.11): SELECT_MOTION, PLAY_MOTION, PAUSE_MOTION, STEP_MOTION, RESET_POSE

function deriveState(c: ExperienceContext): ExperienceState {
  if (!c.placed) return "PLACING";
  if (c.selectedGroupId) return "INSPECTING";
  if (c.regionId) return "REGION_FILTER";
  return c.mode === "sideBySide" ? "COMPARING" : "EXPLORING";
}
```

| Comando | Efecto adicional |
|---|---|
| `SET_MODE` | Conserva región y selección: los ID existen en ambos esqueletos |
| `SET_REGION` | Borra la selección si el grupo no se muestra en esa región |
| `SELECT_GROUP` | Se ignora en `PLACING`, y si el grupo está oculto por `isolate` |
| `SELECT_GROUP` del grupo ya activo | Equivale a `CLEAR_SELECTION` |
| `MOVE` | `placed = false`; borra la selección. v2: también vuelve a la pose de reposo |
| `RESET` | Contexto inicial completo, vuelve a `PLACING`. Válido desde cualquier estado. v2: también vuelve a la pose de reposo |
| `PLAY_MOTION`, `STEP_MOTION`, `RESET_POSE`… | v2: ver 8.11 |

**La articulación es un subestado de `INSPECTING`**, no un estado nuevo: `deriveState` no cambia. `RESET_POSE` devuelve los huesos al reposo y conserva la selección.

`reset` es un comando, no un estado permanente. `reduce` debe ser una función pura, sin acceso a la escena.

### 2.5 `PlacementController`

1. En `PLACING` traza un rayo desde la cámara, o desde la mano o el ratón, y pregunta al World Query Module.
2. Acepta el impacto si la normal forma menos de 15° con la vertical.
3. Muestra una **silueta guía** ligera: dos huellas y un contorno en el suelo. No usa el esqueleto completo.
4. Pinch o clic confirma. Fija `SkeletonAnchor` en ese punto y deja de consultar el suelo.
5. Gira el anclaje **solo en Y** para que el frente (+Z) mire al usuario. Una vez colocado, no lo sigue.
6. La escala del anclaje es `(1, 1, 1)` y ningún módulo la modifica.

**Respaldo determinista.** Si no hay un impacto válido durante 3 s, la guía se sitúa a 290 cm delante de la cámara (ambos esqueletos caben de cabeza a pies en el campo visual de SPECS), sobre la altura de suelo conocida del entorno. Pinch confirma igual. Preview y LEAF siempre pueden terminar la colocación. En gafas, el respaldo muestra "Look at the floor to place" y no supone una altura de suelo sin avisar.

World Query usa profundidad a unos 5 Hz [Oficial]: la guía debe suavizarse. Tras confirmar, el esqueleto no se mueve.

### 2.6 `SkeletonManager`

| Modo | Masculino | Femenino |
|---|---|---|
| `male` | activo, x = 0 | desactivado |
| `female` | desactivado | activo, x = 0 |
| `sideBySide` | activo, **x = −37.5 cm** | activo, **x = +37.5 cm** |

- Separación entre centros: **75 cm**. El masculino mide 67 cm de ancho [Medido] y el femenino rondará 64 cm, así que quedan unos 9 cm libres entre las manos.
- Desde el usuario, el masculino queda a la izquierda y el femenino a la derecha. Cada uno lleva `MALE` o `FEMALE` a los pies: el sexo nunca se comunica solo con color.
- Ocultar significa **desactivar el SceneObject** con sus colliders. Las mallas invisibles siguen costando render [Oficial].
- Ambos GLB se cargan al inicio. Cambiar de modo no instancia ni destruye nada.

### 2.7 `RegionAndSelectionController`

| Apariencia | Material | Tratamiento |
|---|---|---|
| Normal | `Mat_Lens_Normal` | Color por vértice × 0.85 |
| Atenuado | `Mat_Lens_Dim` | Color por vértice × 0.22 |
| Seleccionado | `Mat_Lens_Selected` | Color por vértice × tinte cian claro `(0.55, 0.95, 1.0)` |

- Los tres materiales son **opacos, unlit y compartidos** por ambos esqueletos. En una pantalla aditiva, oscurecer equivale a hacer más transparente y evita el coste de ordenar transparencias.
- Los materiales del GLB solo sirven para importar. En ejecución se sustituyen por estos tres. El tono de hueso, cartílago y diente ya va en el color por vértice.
- `dim`: la región activa queda normal y el resto atenuado; los colliders del resto se desactivan.
- `isolate`: se desactivan los grupos que no pertenecen a la región.
- Pertenencia a una región: `group.regionId === regionId` **o** `group.alsoShownInRegionIds.includes(regionId)`.
- La selección es por `groupId`. En Side-by-Side se resaltan los dos nodos con ese ID.
- Los colliders son cajas simples del catálogo, nunca colliders de malla. v2: cuelgan del hueso, bajo su pivote, y lo siguen al moverse (8.3).
- v2: `isolate` desactiva nodos `grp_*`, nunca `pivot_*`.

### 2.8 `SpatialUIPresenter`

- **Dock** flotante: `Male`, `Female`, `Side-by-Side`, `Regions`, `Move`, `Reset`. v2: `Reset Pose`, visible solo si hay huesos fuera del reposo.
- **Selector de regiones:** 9 botones más `Full Body` y `Isolate`. Se abre desde `Regions` y sustituye temporalmente al dock; no se suman dos paneles. v2: la lista `Bones` usa el mismo hueco (8.3).
- **Tarjeta única** junto al hueso, con una línea fina hasta su ancla. v2: incluye los controles de movimiento (8.11).
- Los botones emiten `AppCommand` y no contienen lógica.

### 2.9 `AnatomyCatalogService`

- `assets/data/anatomy_catalog.json` es la fuente de verdad.
- Un script lo convierte en `AnatomyCatalog.generated.ts` **sin** el inventario de 320 mallas. Evita depender de cómo importe JSON Lens Studio. Si se confirma un cargador nativo, puede reemplazarlo [Verificar].
- Al iniciar comprueba que cada `nodeName` exista en ambos GLB. Si falta alguno, lo registra como error y deshabilita solo ese grupo.
- API: `getRegion(id)`, `getGroup(id)`, `groupsForRegion(id)`, `groupIdFromNodeName(name)`. v2: `getMotions(id)`, `getSet(id)`, `unitIdsOf(id)`, `neighbors(id)`.

### 2.10 Repositorio de la Lens

Proyecto nuevo creado por Lens Studio, **fuera de `bones`**. Ruta propuesta: `C:\Users\DELL\Desktop\anatomylab-ar\`.

```
anatomylab-ar/
├── AnatomyLabAR.esproj                 # en la raíz
├── Assets/
│   ├── Scripts/                        # código propio
│   │   ├── App/
│   │   │   ├── ExperienceStateMachine.ts
│   │   │   ├── ExperienceTypes.ts
│   │   │   └── AppBootstrap.ts
│   │   ├── Placement/PlacementController.ts
│   │   ├── Skeleton/SkeletonManager.ts
│   │   ├── Skeleton/RegionAndSelectionController.ts
│   │   ├── Skeleton/ArticulationController.ts   # v2
│   │   ├── Skeleton/PoseMath.ts                 # v2, funciones puras
│   │   ├── Skeleton/SkeletonBatcher.ts          # v2
│   │   ├── UI/SpatialUIPresenter.ts
│   │   ├── UI/InfoCard.ts
│   │   ├── UI/PartsPanel.ts                     # v2, lista Bones
│   │   ├── Data/AnatomyCatalogService.ts
│   │   ├── Data/AnatomyCatalogGenerated.ts    # CC BY-SA 4.0; sin punto: Lens Studio no resuelve .generated
│   │   └── Testing/TestHooks.ts
│   ├── Materials/                      # Mat_Lens_Normal, _Dim, _Selected
│   ├── Prefabs/
│   ├── Audio/                          # P1, sonidos propios o con licencia
│   └── ThirdParty_CC-BY-SA-4.0/        # nada propio aquí dentro
│       ├── skeleton_male_ar.glb
│       ├── skeleton_female_ar.glb
│       ├── anatomy_catalog.json
│       └── LICENSE-CC-BY-SA-4.0.txt
├── Packages/                           # gestionado por Lens Studio
├── devpost/design-brief.md             # obligatorio, en la raíz
├── docs/architecture.md
├── tools/blender/                      # copia de scripts\blender
├── tools/generate-catalog-ts.mjs
├── README.md                           # en inglés
├── LICENSE                             # solo código propio
├── THIRD_PARTY_NOTICES.md
└── .gitignore
```

La ubicación de las pruebas LEAF la fija CLAD [Verificar]. No mover la estructura que genere Lens Studio.

`.gitignore` mínimo, además de lo que recomiende Lens Studio:

```
.mcp.json
.env*
Cache/
Workspaces/
*.blend1
```

- `.mcp.json` puede contener un token: **no se versiona**. Si hace falta documentarlo, subir `.mcp.example.json` sin credenciales.
- El `.blend` maestro no va en este repositorio: ronda 64 MB. Se documenta su ruta y su SHA-256.
- `scale_reference_170cm.glb` se usa solo para validar y se retira de la escena final.

---

## 3. UX e interacción espacial

### 3.1 Flujo completo

| # | Estado | El usuario | La Lens |
|---|---|---|---|
| 1 | `PLACING` | Mira al suelo | Guía y "Pinch to place" |
| 2 | `COMPARING` | Pinch | Aparecen ambos esqueletos, con rótulos `MALE 169.6 cm` y `FEMALE 162.0 cm` |
| 3 | `COMPARING` | Camina hacia ellos | No se mueven ni escalan |
| 4 | `REGION_FILTER` | `Regions` → `Pelvis` | La pelvis queda clara y el resto se atenúa |
| 5 | `INSPECTING` | Pinch en un coxal | Se resaltan **ambos** coxales del mismo lado; una tarjeta explica la diferencia |
| 6 | `INSPECTING` | Pinch en el cráneo tras `Full Body` | La tarjeta cambia; nunca hay dos |
| 7 | `INSPECTING` | v2: pinch en un fémur → `Play` | La cadera se flexiona **a la vez en ambos cuerpos**; pierna y pie la siguen. `Reset Pose` los devuelve al reposo |
| 8 | `EXPLORING` | `Female` | Queda solo el femenino, centrado |
| 9 | `PLACING` | `Reset` | Vuelve al inicio, también en reposo |

**Encaje en el video (< 2:00)**

| Tiempo | Contenido |
|---|---|
| 0:00–0:10 | Paso 2: los dos cuerpos en la habitación |
| 0:10–0:30 | Problema y público, con palabras de Cristian |
| 0:30–1:20 | Pasos 1 a 7 seguidos, en Preview; el movimiento articular, unos 15 s |
| 1:20–1:35 | Paso 8 y `Reset` |
| 1:35–1:50 | Qué aprendió y límites honestos |
| 1:50–1:55 | Créditos de Z-Anatomy y BodyParts3D |

### 3.2 Campo de visión

Área cómoda [Oficial, legacy]: 53 × 77 cm a 110 cm y 75 × 112 cm a 160 cm. Lo siguiente es una extrapolación lineal [Verificar].

| Distancia | Área cómoda | Qué cabe |
|---|---|---|
| 1.1 m | 52 × 77 cm | Una pelvis, un cráneo o un tórax |
| 1.6 m | 75 × 112 cm | Tronco completo |
| **2.4 m** | **113 × 168 cm** | **Un esqueleto**; en Side-by-Side, cabezas, troncos y pelvis, con las manos exteriores cortadas |
| **3.0 m** | 141 × 210 cm | **Los dos esqueletos completos** (unos 141 cm de ancho) |

**Ajuste al rango pedido.** A 2.2–2.5 m se ve entero *un* esqueleto, no los dos. Decisión:

- Colocación por defecto a **2.9 m**. La v1 decía 2.4 m **[Sustituido v2]**; se cambió en Preview para que ambos quepan de cabeza a pies.
- Si el usuario elige Side-by-Side a menos de 2.8 m, aparece una vez "Step back to see both".
- El plano inicial del video se graba a **3.0 m**.

**La altura también cuenta.** Con los ojos a 1.6 m y la vista horizontal, el área a 2.4 m empieza a unos 76 cm del suelo: las piernas quedan fuera. Hay que inclinar la vista unos 17° hacia el centro del cuerpo. Mirar al suelo para colocar ya deja la cabeza en esa posición. En Preview, usar el botón derecho.

**Acercamiento**

| Distancia al esqueleto | Comportamiento |
|---|---|
| Más de 1.8 m | Rótulos `MALE` y `FEMALE`; sin nombres de huesos |
| 0.6 a 1.8 m | Selección cómoda y tarjeta junto al hueso |
| Menos de 0.6 m | La tarjeta se aparta hacia un lado; el hueso manda |

La región no cambia sola con la distancia: las acciones explícitas son más predecibles y verificables.

### 3.3 Entradas

| Acción | SPECS | Preview |
|---|---|---|
| Colocar | Mirar al suelo + pinch | Apuntar + clic |
| Seleccionar hueso | Apuntar + pinch | Clic |
| Pulsar botón | Poke de cerca o pinch a distancia | Clic |
| Llegar a un hueso pequeño (v2) | `Regions` → región → `Bones`, o `◀` `▶` en la tarjeta | Clic |
| Mover una articulación (v2) | `Play / Pause`, `−`, `+`, `Reset Pose` en la tarjeta | Clic |
| Moverse | Caminar | `W A S D` |
| Subir o bajar | Agacharse | `Q` / `E` |
| Mirar | Girar la cabeza | Botón derecho y arrastrar |

- El **dock flotante es el acceso principal**: el seguimiento real de manos no se puede demostrar en Preview. El menú de palma es P1 y repite los mismos comandos.
- El dock aparece a unos 90 cm, por debajo de la línea de los ojos y a un lado del esqueleto. Se recoloca solo si el usuario se aleja más de 1.5 m o lo pierde de vista 2 s. No va pegado a la cabeza.
- Objetivos: mínimo 4 cm a 110 cm, mejor 6 cm, con 1° de separación [Oficial].

### 3.4 Pantalla aditiva y texto

- El negro es transparente. **Ningún texto ni icono oscuro.** Sin sombras proyectadas.
- Texto casi blanco `#F2F5F7` sobre una placa gris azulada `#27343D`; acento cian `#8CF2FF`.
- A 110 cm: título de 45 px y cuerpo de 35 px [Oficial].
- Un solo bloque brillante: primero el hueso seleccionado, después la tarjeta.

**Tarjeta, contenido máximo**

```
┌──────────────────────────────┐
│ Hip Bone · Left              │  EN, título
│ Coxal izquierdo              │  ES, secundario
│ Joins the trunk to the leg.  │  EN, 110 caracteres máx.
│ ♀/♂ Typically wider and more │  solo si hay nota;
│ flared in females.           │  120 caracteres máx.
└──────────────────────────────┘
```

v2: debajo se añade la franja de movimiento de 8.11.

La descripción se muestra en inglés. El español completo está en el catálogo; un botón `EN/ES` para la descripción es P1. El símbolo ♀/♂ requiere comprobar la fuente; si falla, usar "F vs M".

### 3.5 Hooks para LEAF

`TestHooks.ts` solo **lee**; no permite saltarse la interacción.

```ts
interface TestSnapshot {
  state: ExperienceState;
  context: ExperienceContext;
  anchorScale: [number, number, number];
  heightsCm: { male: number; female: number };   // de los límites reales de las mallas
  floorYcm: { male: number; female: number };    // punto inferior, relativo al anclaje
  activeRoots: string[];
  highlightedNodes: string[];
  visibleCardCount: number;
}
```

Nombres estables de escena: `SkeletonAnchor`, `PlacementGuide`, `Dock`, `Btn_Male`, `Btn_Female`, `Btn_SideBySide`, `Btn_Regions`, `Btn_Move`, `Btn_Reset`, `Btn_Isolate`, `Btn_FullBody`, `Btn_<regionId>` e `InfoCard`. La forma de exponer el snapshot a LEAF depende de su API [Verificar]. Los campos y nombres de la v2 están en 8.13.

---

## 4. Contrato de assets 3D (Fase 3A, Codex CLI)

### 4.0 Reglas de ejecución

1. **No modificar** `Esqueleto humano.blend`, `LEEME.txt`, `taller\`, `vistas\` ni los documentos existentes de `docs\`.
2. **No ejecutar** `taller\base.py`, `pulir.py` ni `estudio.py`: guardan archivos y `estudio.py` sobrescribe el maestro.
3. Fuente única: `Esqueleto humano.blend`, SHA-256 `f62632b8d15d5f5319414c80e2355d3db8016da53667078a5a2abe18047d0836`. Comprobarlo **antes y después**. Si no coincide, detenerse.
4. Sin red ni activos nuevos. Los FBX no hacen falta.
5. Scripts deterministas: semilla fija `20261226` y cada etapa repetible sin pasos manuales.
6. Si un criterio no se cumple, el informe dice `FAIL` con el valor medido. **No relajar tolerancias** para aprobar.

**Rutas de salida**, relativas a `C:\Users\DELL\Desktop\bones\`:

```
assets\3d\master\Esqueleto_femenino_1a1.blend
assets\3d\ar\skeleton_male_ar.glb
assets\3d\ar\skeleton_female_ar.glb
assets\3d\ar\scale_reference_170cm.glb
assets\data\anatomy_catalog.json
scripts\blender\                       (sección 4.9)
renders\verification\                  (sección 4.8)
```

**Ejecución en PowerShell**

```powershell
$blender = "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
& $blender -b --factory-startup "Esqueleto humano.blend" `
  --python-exit-code 1 --python "scripts\blender\00_preflight.py" -- --root "."
```

### 4.1 Línea base del modelo [Medido]

| Medida | Valor |
|---|---|
| Mallas / triángulos | 320 / 4 178 770 |
| Altura; Z mínima | 1.6962 m; 0.0001 m |
| Ancho total / fondo | 0.670 / 0.250 m |
| Frente | **−Y** (esternón en Y negativa, columna en Y positiva) |
| Izquierda del cuerpo (`.L`) | **+X** |
| Transformaciones | Escala 1 y rotación 0 en las 320; origen en el centro de la caja |
| Propiedades | `Fuente` y `Región` en 320; `Lado` en 236 (118 `Izquierdo`, 118 `Derecho`); 84 centrales sin `Lado` |
| Modificadores / color por vértice | Ninguno / ninguno |
| Materiales | 6, todos procedimentales |
| Escenas | 2; la segunda contiene 3 instancias de la colección |

`Región` guarda una **ruta** que empieza por el número de región, por ejemplo `02   Columna vertebral/Sacro y cóccix`. Clasificar por los dos primeros caracteres.

| Región de origen | Mallas | | Región de origen | Mallas |
|---|---:|---|---|---:|
| 01 Cabeza y cuello | 57 | | 06 Pelvis | 2 |
| 02 Columna vertebral | 26 | | 07 Muslos y piernas | 8 |
| 03 Caja torácica | 27 | | 08 Pies | 54 |
| 04 Cintura escapular y brazos | 10 | | 09 Cartílagos y articulaciones | 82 |
| 05 Manos | 54 | | **Total** | **320** |

### 4.2 Coordenadas y escala

| Espacio | Unidad | Arriba | Frente | Izquierda del cuerpo |
|---|---|---|---|---|
| Blender | m | +Z | **−Y** | +X |
| glTF / GLB | m | +Y | **+Z** | +X |
| Lens Studio | cm | +Y | +Z | +X |

Conversión: `glTF = (x, z, −y)` y `lens = 100 · (x, z, −y)`, con x, y, z de Blender.

- Origen `(0, 0, 0)` en el suelo, centrado entre los pies. `Z_min = 0.000 m ± 2 mm`.
- Plano medio en X = 0: `|x_min + x_max| ≤ 2 mm` para el conjunto.
- En Y se conserva el origen nativo, multiplicado por el factor global en el femenino. No recentrar por la caja: los dedos la desplazan.
- Todo nodo exportado tiene rotación identidad y escala `(1,1,1)`, y los vértices están en coordenadas de la raíz. La traslación `(0,0,0)` en todos los nodos queda **[Sustituido v2]**: los pivotes llevan traslación y cada malla la compensa, con suma cero en reposo (8.5).
- En Lens Studio se importa con **Convert meters to centimeters** activado [Oficial].

| Asset | Altura en Blender | Tolerancia | En Lens Studio |
|---|---|---|---|
| Masculino | 1.696 m | ±2 mm | 169.6 cm |
| Femenino | 1.620 m | ±5 mm | 162.0 cm |

Alturas reales de los GLB actuales: **169.73 cm** y **162.11 cm**. La v2 no puede cambiarlas (8.12).

**`scale_reference_170cm.glb`:** nodo `ScaleRef_Root` con dos hijos.

- `ScaleRef_Cube_100cm`: cubo de 1.000 m, de Z = 0 a 1, centrado en X = −0.80 m.
- `ScaleRef_Ruler_170cm`: regla de 0.04 × 0.02 × 1.700 m apoyada en Z = 0, en X = 0, con marcas en relieve cada 10 cm. Las marcas no superan los 1.700 m.

### 4.3 Esqueleto femenino maestro

#### 4.3.1 Invariantes

El archivo `Esqueleto_femenino_1a1.blend` debe conservar, respecto al original:

- las 320 mallas con los mismos nombres en español y las mismas colecciones y jerarquía;
- `Fuente`, `Lado` y `Región`, sin cambios de valor, y las 84 piezas centrales sin `Lado`;
- **el mismo número y orden de vértices y las mismas caras en cada malla.** Solo cambian las posiciones. De ello depende la transferencia de la sección 4.5;
- materiales, cámaras, luces y la segunda escena;
- escala 1, rotación 0 y origen en el centro de la caja de cada pieza.

Añadir **solo a nivel de escena**: `Adaptación = "Female morphological adaptation derived from Z-Anatomy / BodyParts3D"`, `Estatura_m`, `Fuente_SHA256` y `Licencia = "CC BY-SA 4.0"`. Actualizar el texto `LEEME · Guía y licencia` incluido en el `.blend` con una nota de adaptación, conservando los créditos.

Guardar con `save_as_mainfile(filepath=<destino>, copy=True, compress=True)`. Nunca guardar sobre la fuente.

#### 4.3.2 Procedimiento recomendado

`S = 1.620 / 1.6962 = 0.9551`. Aplicar S a todo y añadir después las deformaciones regionales, siempre **simétricas y continuas**:

| Paso | Zona | Transformación |
|---|---|---|
| 1 | Todo | Escala uniforme S respecto al origen del suelo |
| 2 | Coxales | Campo lateral progresivo, nulo en X = 0: ensancha la cavidad más que la cresta. Abatir hacia fuera las alas ilíacas y separar las ramas isquiopubianas |
| 3 | Sacro y cóccix | Fijar la base de S1; ensanchar y acortar hacia la base. El cóccix y la sínfisis sacrococcígea siguen al vértice |
| 4 | Fémures | Llevar la cabeza al nuevo centro del acetábulo y mantener la rodilla: rotación rígida pequeña y corrección mínima de longitud. Rótula, menisco y rodete siguen a su hueso |
| 5 | Tórax | Factor lateral 0.96 en costillas y cartílagos, atenuado hasta 1 en `\|x\| ≤ 30 mm` para no separarlos de las vértebras ni del esternón |
| 6 | Hombros y brazos | Clavícula comprimida desde su extremo medial; escápula, húmero, antebrazo y mano trasladados rígidamente con el acromion |
| 7 | Diáfisis | Reducir el grosor un 4 % alrededor del eje, con transición suave: un 2 % en los extremos articulares |
| 8 | Cráneo | Suavizar arco superciliar y mastoides; mandíbula más estrecha y de ángulo menos marcado. Desplazamiento máximo de 3 mm tras S. Los dientes siguen a su hueso, sin deformarse |
| 9 | Cierre | Medir estatura y suelo. Si hay que corregir, hacerlo con un factor global mínimo y volver a medir |

Los parámetros se ajustan con una búsqueda numérica contra la tabla siguiente, no a ojo.

#### 4.3.3 Objetivos geométricos

Los valores femeninos son **[Diseño]**: producen un dimorfismo claro, no una media poblacional.

| ID | Medida | Masculino [Medido] | Solo con S | **Objetivo femenino** |
|---|---|---:|---:|---:|
| `stature` | Altura total | 1696.2 mm | 1620.0 | **1620 ± 5** |
| `bi_iliac` | Ancho máximo de los coxales | 269.4 mm | 257.3 | **274 ± 4** |
| `cavity_width` | Ancho interno de la cavidad pélvica | 102.7 mm | 98.1 | **110 ± 3** |
| `subpubic_angle` | Ángulo subpúbico, método 4.3.4 | 83.8° | ≈ 82–84° | **98 ± 4°** y al menos **+12°** sobre el masculino |
| `arch_width_20` | Ancho del arco bajo la sínfisis | 36.8 mm | 35.1 | **≥ 44** |
| `sacrum_width` | Ancho máximo del sacro | 122.8 mm | 117.3 | **121 ± 3** |
| `sacrum_length` | Promontorio a vértice | 109.1 mm | 104.2 | **98 ± 3** |
| `sacrum_ratio` | Ancho / largo | 1.13 | 1.13 | **≥ 1.20** |
| `hip_center_half` | Centro de la cabeza femoral a X = 0 | 83.6 mm | 79.9 | **84.5 ± 2** |
| `femoral_head_d` | Diámetro de la cabeza femoral | 46.8 mm | 44.7 | **43 ± 1** |
| `femur_length` | Longitud máxima del fémur | 455.9 mm | 435.4 | **435 ± 5** |
| `shoulder_width` | Ancho máximo entre escápulas | 347.1 mm | 331.5 | **318 ± 4** |
| `thorax_width` | Ancho máximo de la región 03 | 283.3 mm | 270.6 | **260 ± 4** |
| `pelvis_shoulder` | `bi_iliac / shoulder_width` | 0.776 | 0.776 | **≥ 0.84** |
| `mandible_width` | Ancho máximo de la mandíbula | 103.1 mm | 98.5 | **95 ± 2** |

**La pelvis masculina no se modifica.** Con este método mide 83.8°, y la investigación obtuvo entre 78° y 95° según el tramo. Es una pelvis masculina **poco marcada**. Consecuencias:

- la comparación se apoya en la *diferencia* entre ambos modelos;
- los textos no dirán que esta pelvis masculina es "typical";
- estos ángulos no se comparan con cifras de estudios clínicos, que usan otro método.

#### 4.3.4 Método de medida obligatorio

El ángulo subpúbico cambia más de 20° según el tramo elegido, así que se usa **exactamente esta función**, probada sobre el modelo. `T` son los triángulos de `Coxal.L` en coordenadas de mundo, con forma `(n, 3, 3)` y en metros. `k` vale 1 en el masculino y S en el femenino. `hc` es el centro de la cabeza femoral izquierda.

```python
def section(T, axis, c):
    """Puntos donde las aristas cruzan el plano axis = c."""
    d = T[:, :, axis] - c
    out = []
    for i, j in ((0, 1), (1, 2), (2, 0)):
        z = d[:, i] * d[:, j] < 0
        a, b = T[z, i], T[z, j]
        w = (d[z, i] / (d[z, i] - d[z, j]))[:, None]
        out.append(a + w * (b - a))
    return np.concatenate(out)

def subpubic(T, k, hc):
    front = T[(T[:, :, 1] < hc[1] + .025 * k).all(1)]
    prof = []
    for z in np.arange(front[:, :, 2].min() + .001 * k, front[:, :, 2].max(), .0005 * k):
        s = section(front, 2, z)
        if len(s): prof.append((z, s[:, 0].min()))
    prof = np.array(prof)
    z_inf = prof[prof[:, 1] <= .005 * k][0, 0]          # borde inferior de la sínfisis
    w = prof[(prof[:, 0] <= z_inf - .004 * k) & (prof[:, 0] >= z_inf - .024 * k)]
    angle = 2 * math.degrees(math.atan(-np.polyfit(w[:, 0], w[:, 1], 1)[0]))
    arch_width_20 = 2 * np.interp(z_inf - .020 * k, prof[:, 0], prof[:, 1])
    return angle, arch_width_20

def cavity_width(T, k, hc):
    s = section(T, 1, hc[1] + .015 * k)
    s = s[(s[:, 2] > hc[2] - .005 * k) & (s[:, 2] < hc[2] + .080 * k)]
    return 2 * s[:, 0].min()
```

- En el masculino, `hc = (0.0836, 0.0050, 0.8513)`: ajuste de esfera por mínimos cuadrados sobre los vértices de `Fémur.L` con Z a menos de 45 mm del máximo y X < 0.105 m. En el femenino, usar **los mismos índices de vértice**.
- Repetibilidad del ángulo: unos ±2°. Un escalado uniforme dio 82.1° en vez de 83.8°.
- `cavity_width` es una medida interna del proyecto. No equivale al diámetro transverso clínico de la entrada pélvica y no debe llamarse así.
- **Promontorio:** vértice del sacro más anterior entre los 30 mm superiores con `|x| < 10 mm`. **Vértice del sacro:** media de los vértices en los 6 mm inferiores con `|x| < 12 mm`. Elegir los índices en el masculino y reutilizarlos en el femenino. La longitud se mide en el plano YZ.

La **forma** de la entrada (más redondeada) y la escotadura ciática mayor (más abierta) se confirman en los renders. Es una revisión visual humana y el informe la marca como `MANUAL`.

#### 4.3.5 Integridad de la malla femenina

| ID | Criterio |
|---|---|
| `edge_stretch` | El 99.5 % de las aristas conserva entre 0.80·S y 1.25·S de su longitud original |
| `no_flips` | Ningún triángulo invierte su normal respecto al original (producto escalar > 0), salvo un 0.01 % de triángulos degenerados |
| `symmetry` | La desviación izquierda-derecha no supera en más de 0.5 mm la del masculino |
| `contacts` | Cada pareja de abajo cumple `\|gap_F − S · gap_M\| ≤ 1.0 mm` |
| `overlaps` | Donde el masculino tiene 0 pares de triángulos solapados, el femenino también; en las demás parejas, como máximo 1.25 veces los del masculino |

Línea base masculina [Medido]: distancia mínima en mm y pares de triángulos solapados.

| Pareja | mm | Pares | | Pareja | mm | Pares |
|---|---:|---:|---|---|---:|---:|
| Fémur–Coxal | 0.0 | 12 | | Húmero–Escápula | 1.0 | 0 |
| Sacro–Coxal | 0.0 | 366 | | C1–Occipital | 1.3 | 0 |
| Disco L5-S1–Sacro | 0.0 | 952 | | Mandíbula–Temporal | 0.2 | 96 |
| Disco L5-S1–L5 | 0.0 | 2480 | | Costilla 05–T5 | 0.0 | 200 |
| Fémur–Tibia | 0.5 | 0 | | Costilla 05–Cartílago 05 | 0.0 | 584 |
| Tibia–Astrágalo | 0.7 | 0 | | Húmero–Cúbito | 0.2 | 0 |
| Clavícula–Manubrio | 0.0 | 132 | | Radio–Escafoides | 0.7 | 0 |
| Clavícula–Escápula | 0.0 | 56 | | Disco interpúbico–Coxal | 0.9 | 0 |

El modelo original ya contiene solapamientos. No se exige corregirlos, solo no empeorarlos. El preflight debe recalcular esta tabla y usar sus propios valores como referencia.

### 4.4 Grupos, jerarquía y presupuesto

> **[Sustituido v2]** en 4.4: 40 grupos, 291 mallas asignadas, 29 excluidas, nodos `region_*` y presupuesto de 46 100. Vigente: 271 unidades, 314 mallas, 137 pivotes y 46 984 triángulos previstos (8.1, 8.2, 8.5 y 8.9). Lo que sigue describe los GLB que existen hoy.

#### 4.4.1 Jerarquía (v1)

```
Skeleton_Male_Root                 (Empty; en el otro GLB, Skeleton_Female_Root)
├── region_01_head_neck            (Empty)
│   ├── grp_skull_cranium          (Mesh)
│   └── ...
├── region_02_spine
├── region_03_thorax
├── region_04_shoulder_arms
├── region_05_hands
├── region_06_pelvis
├── region_07_thighs_legs
├── region_08_feet
└── region_09_cartilage_joints
```

- Los 9 nodos `region_*` y los 40 `grp_*` tienen **nombres idénticos** en ambos GLB. Solo cambia la raíz.
- Los nombres cumplen `^[A-Za-z0-9_]+$`. Ninguno acaba en `.001`.
- **Trampa conocida:** Blender renombra los duplicados. Construir y exportar cada sexo en **un proceso separado**, con los nombres libres antes de crear los nodos.
- El nombre del datablock de malla es `<nombre del nodo>_mesh`.

#### 4.4.2 Lista exacta de grupos (v1)

**[Sustituido v2]** por 8.2. Era la fuente de verdad de `scripts\blender\ar_groups.json`; sus ID definen ahora los 27 conjuntos y 13 unidades. `src` es una expresión regular que debe coincidir con **todo** el valor de `Fuente`. `tris` es el objetivo por esqueleto.

```json
[
 {"id":"grp_skull_cranium","region":"region_01_head_neck","side":"midline","meshes":8,"tris":4200,"src":"(Frontal|Parietal|Temporal|Occipital|Sphenoid|Ethmoid) bone(\\.[lr])?"},
 {"id":"grp_skull_face","region":"region_01_head_neck","side":"midline","meshes":27,"tris":3600,"src":"(Maxilla|Vomer|(Palatine|Nasal|Lacrimal|Zygomatic|Inferior nasal concha) bone|Upper .+)(\\.[lr])?"},
 {"id":"grp_skull_mandible","region":"region_01_head_neck","side":"midline","meshes":15,"tris":1900,"src":"Mandible|Lower .+\\.[lr]"},
 {"id":"grp_neck_hyoid","region":"region_01_head_neck","side":"midline","meshes":1,"tris":100,"src":"Hyoid bone"},

 {"id":"grp_spine_cervical","region":"region_02_spine","side":"midline","meshes":7,"tris":1400,"src":"Atlas \\(C1\\)|Axis \\(C2\\)|Vertebra C[3-7]"},
 {"id":"grp_spine_thoracic","region":"region_02_spine","side":"midline","meshes":12,"tris":3000,"src":"Vertebra T[0-9]+"},
 {"id":"grp_spine_lumbar","region":"region_02_spine","side":"midline","meshes":5,"tris":1600,"src":"Vertebra L[1-5]"},

 {"id":"grp_thorax_sternum","region":"region_03_thorax","side":"midline","meshes":3,"tris":400,"src":"Manubrium of sternum|Body of sternum|Xiphoid process"},
 {"id":"grp_thorax_ribs_true_L","region":"region_03_thorax","side":"left","meshes":7,"tris":1500,"src":"(First|Second|Third|Fourth|Fifth|Sixth|Seventh) rib\\.l"},
 {"id":"grp_thorax_ribs_true_R","region":"region_03_thorax","side":"right","meshes":7,"tris":1500,"src":"(First|Second|Third|Fourth|Fifth|Sixth|Seventh) rib\\.r"},
 {"id":"grp_thorax_ribs_false_floating_L","region":"region_03_thorax","side":"left","meshes":5,"tris":800,"src":"(Eighth|Ninth|Tenth|Eleventh|Twelfth) rib\\.l"},
 {"id":"grp_thorax_ribs_false_floating_R","region":"region_03_thorax","side":"right","meshes":5,"tris":800,"src":"(Eighth|Ninth|Tenth|Eleventh|Twelfth) rib\\.r"},

 {"id":"grp_shoulder_clavicle_L","region":"region_04_shoulder_arms","side":"left","meshes":1,"tris":200,"src":"Clavicle\\.l"},
 {"id":"grp_shoulder_clavicle_R","region":"region_04_shoulder_arms","side":"right","meshes":1,"tris":200,"src":"Clavicle\\.r"},
 {"id":"grp_shoulder_scapula_L","region":"region_04_shoulder_arms","side":"left","meshes":1,"tris":850,"src":"Scapula\\.l"},
 {"id":"grp_shoulder_scapula_R","region":"region_04_shoulder_arms","side":"right","meshes":1,"tris":850,"src":"Scapula\\.r"},
 {"id":"grp_arm_humerus_L","region":"region_04_shoulder_arms","side":"left","meshes":1,"tris":500,"src":"Humerus\\.l"},
 {"id":"grp_arm_humerus_R","region":"region_04_shoulder_arms","side":"right","meshes":1,"tris":500,"src":"Humerus\\.r"},
 {"id":"grp_arm_forearm_L","region":"region_04_shoulder_arms","side":"left","meshes":2,"tris":550,"src":"(Radius|Ulna)\\.l"},
 {"id":"grp_arm_forearm_R","region":"region_04_shoulder_arms","side":"right","meshes":2,"tris":550,"src":"(Radius|Ulna)\\.r"},

 {"id":"grp_hand_L","region":"region_05_hands","side":"left","meshes":27,"tris":1500,"src":"((Capitate|Hamate|Lunate|Pisiform|Scaphoid|Trapezium|Trapezoid|Triquetrum) bone|.+ metacarpal bone|.+ finger of hand)\\.l"},
 {"id":"grp_hand_R","region":"region_05_hands","side":"right","meshes":27,"tris":1500,"src":"((Capitate|Hamate|Lunate|Pisiform|Scaphoid|Trapezium|Trapezoid|Triquetrum) bone|.+ metacarpal bone|.+ finger of hand)\\.r"},

 {"id":"grp_pelvis_hip_L","region":"region_06_pelvis","side":"left","meshes":1,"tris":3400,"src":"Hip bone\\.l"},
 {"id":"grp_pelvis_hip_R","region":"region_06_pelvis","side":"right","meshes":1,"tris":3400,"src":"Hip bone\\.r"},
 {"id":"grp_pelvis_sacrum","region":"region_06_pelvis","side":"midline","meshes":2,"tris":2200,"src":"Sacrum|Coccyx","also":["region_02_spine"]},

 {"id":"grp_leg_femur_L","region":"region_07_thighs_legs","side":"left","meshes":1,"tris":900,"src":"Femur\\.l"},
 {"id":"grp_leg_femur_R","region":"region_07_thighs_legs","side":"right","meshes":1,"tris":900,"src":"Femur\\.r"},
 {"id":"grp_leg_patella_L","region":"region_07_thighs_legs","side":"left","meshes":1,"tris":100,"src":"Patella\\.l"},
 {"id":"grp_leg_patella_R","region":"region_07_thighs_legs","side":"right","meshes":1,"tris":100,"src":"Patella\\.r"},
 {"id":"grp_leg_tibia_fibula_L","region":"region_07_thighs_legs","side":"left","meshes":2,"tris":650,"src":"(Tibia|Fibula)\\.l"},
 {"id":"grp_leg_tibia_fibula_R","region":"region_07_thighs_legs","side":"right","meshes":2,"tris":650,"src":"(Tibia|Fibula)\\.r"},

 {"id":"grp_foot_L","region":"region_08_feet","side":"left","meshes":27,"tris":1450,"src":"(Calcaneus|Talus|(Cuboid|Navicular|.+ cuneiform|.+ metatarsal) bone|Sesamoid bones of foot|.+ finger of foot)\\.l"},
 {"id":"grp_foot_R","region":"region_08_feet","side":"right","meshes":27,"tris":1450,"src":"(Calcaneus|Talus|(Cuboid|Navicular|.+ cuneiform|.+ metatarsal) bone|Sesamoid bones of foot|.+ finger of foot)\\.r"},

 {"id":"grp_joint_intervertebral_discs","region":"region_09_cartilage_joints","side":"midline","meshes":23,"tris":1100,"src":"Intervertebral disc .+","also":["region_02_spine"]},
 {"id":"grp_joint_costal_cartilages","region":"region_09_cartilage_joints","side":"bilateral","meshes":20,"tris":1100,"src":"Costal cartilage of .+","also":["region_03_thorax"]},
 {"id":"grp_joint_shoulder","region":"region_09_cartilage_joints","side":"bilateral","meshes":6,"tris":240,"src":"(Glenoid labrum|Articular disc of (acromioclavicular|sternoclavicular) joint)\\.[lr]","also":["region_04_shoulder_arms"]},
 {"id":"grp_joint_hip_labrum","region":"region_09_cartilage_joints","side":"bilateral","meshes":2,"tris":160,"src":"Acetabular labrum\\.[lr]","also":["region_06_pelvis"]},
 {"id":"grp_joint_knee_menisci","region":"region_09_cartilage_joints","side":"bilateral","meshes":4,"tris":160,"src":"(Medial|Lateral) meniscus\\.[lr]","also":["region_07_thighs_legs"]},
 {"id":"grp_joint_pelvic_symphyses","region":"region_09_cartilage_joints","side":"midline","meshes":2,"tris":80,"src":"Interpubic disc|Sacrococcygeal symphysis","also":["region_06_pelvis"]},
 {"id":"grp_joint_tmj_discs","region":"region_09_cartilage_joints","side":"bilateral","meshes":2,"tris":60,"src":"Articular disc of temporomandibular joint\\.[lr]","also":["region_01_head_neck"]}
]
```

**Excluidas de los GLB en la v1, 29 mallas** **[Sustituido v2]**. La v2 no excluye ninguna:

- `(Incus|Stapes|Malleus)\.[lr]`: 6. Son invisibles a esta escala y su licencia podría incluir CC BY-NC-SA.
- `Nucleus pulposus .+`: 23. Son internos.

Control de la v1: 291 mallas asignadas a **exactamente un** grupo + 29 excluidas = 320. Control de la v2: **314 asignadas + 6 excluidas**.

**Decisión sobre el sacro.** En el `.blend`, sacro y cóccix pertenecen a la región 02. En AR forman parte de `region_06_pelvis`, porque la comparación pélvica no se entiende sin ellos. `also` los muestra también al filtrar la columna. En el maestro y en el inventario conservan su región original.

#### 4.4.3 Presupuesto por región (v1)

**[Sustituido v2]** por la tabla de 8.9. El tope de 48 000 por esqueleto y 96 000 en Side-by-Side **no cambia**.

| Región AR | Grupos | Mallas de origen | Objetivo | Máximo |
|---|---:|---:|---:|---:|
| `region_01_head_neck` | 4 | 51 | 9 800 | 10 300 |
| `region_02_spine` | 3 | 24 | 6 000 | 6 300 |
| `region_03_thorax` | 5 | 27 | 5 000 | 5 250 |
| `region_04_shoulder_arms` | 8 | 10 | 4 200 | 4 450 |
| `region_05_hands` | 2 | 54 | 3 000 | 3 150 |
| `region_06_pelvis` | 3 | 4 | 9 000 | 9 450 |
| `region_07_thighs_legs` | 6 | 8 | 3 300 | 3 500 |
| `region_08_feet` | 2 | 54 | 2 900 | 3 050 |
| `region_09_cartilage_joints` | 7 | 59 | 2 900 | 3 050 |
| **Total por esqueleto** | **40** | **291** | **46 100** | **48 000** |

- El total debe quedar entre **42 000 y 48 000**. El tope total manda aunque cada región cumpla el suyo.
- Side-by-Side: 92 200 previstos y 96 000 como máximo. Quedan al menos 4 000 triángulos para guía e interfaz por debajo de 100 000.
- El reparto favorece pelvis y cráneo: juntos suman el 41 %.

**Comprobación previa [Medido].** Con reducción por colapso en memoria, el p95 de la desviación fue de 0.11 mm en el coxal, 0.35 en sacro y escápula, 0.46 en fémur, 0.72 en vértebras, 1.04 en un metacarpiano y 1.26 en el calcáneo. El presupuesto es viable. **Sacro y L3 produjeron picos aislados de más de 7 mm**: el criterio `deviation_max` existe para detectarlos.

### 4.5 Optimización AR

v2: el método se mantiene, pero cada **unidad** es una malla, se asignan 314 mallas y el cráneo se reparte entre 13 huesos exteriores y 8 internos (8.9).

**La reducción se hace una sola vez, en el masculino.** El femenino se obtiene por transferencia. Así ambos comparten topología, recuento y uniones.

1. **Asignar** las 291 mallas a sus grupos según `src`.
2. **Reducir cada hueso por separado**, repartiendo el objetivo del grupo por área y detalle. Mínimo de 24 triángulos por pieza. Proteger la sínfisis, la carilla articular del sacro y los bordes.
3. **Cráneo.** Unir neurocráneo y cara en una superficie sin huecos, eliminar el interior no visible desde fuera, reducir y asignar cada triángulo a `grp_skull_cranium` o `grp_skull_face` según el hueso original más cercano. Los vértices de la frontera quedan duplicados en la misma posición, sin rendija.
   - Técnica recomendada: remallado por vóxeles de 0.8 a 1.0 mm. Si cierra órbitas, nariz o foramen magno, o borra huesos finos, usar soldadura por proximidad.
   - Los dientes superiores se reducen aparte y se unen a `grp_skull_face`; los inferiores, a `grp_skull_mandible`. Quitar las raíces ocultas.
4. **Corregir** picos, triángulos degenerados y normales. Triangular todo.
5. **Transferir al femenino.** Para cada vértice AR masculino:
   - buscar el punto más cercano en la superficie del maestro masculino, solo entre las mallas de su grupo;
   - guardar malla, triángulo, coordenadas baricéntricas y distancia con signo a lo largo de la normal;
   - evaluar los mismos datos en el maestro femenino, multiplicando la distancia por S.
6. **Hornear el color** en cada esqueleto por separado, con todas sus piezas presentes.
7. **Unir** cada grupo en una malla, aplicar transformaciones y exportar.

| ID | Criterio, en ambos sexos |
|---|---|
| `deviation_p95` | AR → maestro ≤ 1.0 mm; manos, pies y región 09 ≤ 1.5 mm; cráneo ≤ 1.5 mm |
| `deviation_max` | AR → maestro ≤ 2.5 mm; cráneo ≤ 4.0 mm. Sin excepciones por picos |
| `coverage` | Vértices exteriores del maestro → AR: p95 ≤ 1.5 mm. "Exterior" significa que al menos 1 de 64 rayos escapa |
| `same_topology` | Mismo recuento de vértices y triángulos por `grp_*` en ambos GLB |
| `clean_mesh` | 0 triángulos de área < 1e-10 m², 0 vértices sueltos, 0 valores NaN |
| `skull_holes` | Sin huecos en suturas en los renders de cráneo: `MANUAL` |

Las alturas de la sección 4.2 también se comprueban sobre los GLB, no solo sobre los maestros.

### 4.6 Materiales y color

- Exactamente tres materiales: `Mat_Bone`, `Mat_Cartilage` y `Mat_Teeth`. Principled BSDF, color base blanco, metálico 0, rugosidad 0.8. Sin nodos procedimentales ni texturas.
- Reparto: región 09 → `Mat_Cartilage`; dientes → `Mat_Teeth`; el resto → `Mat_Bone`. En la v1, solo `grp_skull_face` y `grp_skull_mandible` llevan dos materiales; en la v2, cada unidad lleva uno.
- Color en un atributo llamado `Col`, dominio `POINT`, tipo `FLOAT_COLOR`, exportado como `COLOR_0`.
- Los tonos de la tabla están en sRGB. Convertirlos a **lineal** antes de escribir el atributo.

| Tono sRGB | Claro | Cavidad (AO máxima) |
|---|---|---|
| Hueso | `#E6DBC2` | `#8A7A62` |
| Cartílago | `#B4D0D4` | `#6E898E` |
| Diente | `#F2ECDD` | `#A59C88` |

```
ao    = fracción de 64 rayos en hemisferio que no chocan en 60 mm
luz   = 0.85 + 0.15 · (normal.z · 0.5 + 0.5)        // z de Blender; da volumen en unlit
tono  = 1 + ruido de baja frecuencia en [−0.04, +0.04]
color = mezcla(cavidad, claro, ao^0.8) · luz · tono    → limitar a [0, 1]
```

- La luz suave es válida porque el esqueleto solo gira alrededor de la vertical.
- `color_range`: luminancia sRGB mediana entre 0.68 y 0.88; el percentil 1 no baja de 0.30. Nada debe acercarse al negro, que en SPECS es transparente.
- Un atlas de hasta 1024 px solo se admite si Lens Studio no lee `COLOR_0`. No generarlo en la primera entrega.

### 4.7 Exportación GLB

Opciones comprobadas en Blender 5.3.1:

```python
bpy.ops.export_scene.gltf(
    filepath=out, export_format="GLB", use_selection=True, export_yup=True,
    export_apply=False, export_normals=True, export_tangents=False,
    export_texcoords=False, export_materials="EXPORT",
    export_vertex_color="NAME", export_vertex_color_name="Col",
    export_all_vertex_colors=False, export_attributes=False,
    export_extras=False, export_animations=False,
    export_draco_mesh_compression_enable=False)
```

| ID | Criterio, leyendo el GLB sin Blender |
|---|---|
| `glb_size` | < 3 MB por esqueleto |
| `glb_nodes` | 1 raíz, 9 regiones y 40 grupos; nombres y padres exactos; sin nodos extra. **[Sustituido v2]** por `glb_nodes_v2` |
| `glb_identity` | Todos los nodos sin transformación, o con identidad. **[Sustituido v2]** por `pivot_sum` |
| `glb_attributes` | `POSITION`, `NORMAL` y `COLOR_0` en todas las primitivas |
| `glb_materials` | ≤ 3 materiales; 0 imágenes; 42 primitivas (v2: **271**) |
| `glb_extensions` | `extensionsRequired` ausente o vacío |
| `glb_axes` | Altura en +Y; esternón con Z > columna; nodos `_L` con X media > 0 |
| `glb_bounds` | Altura y suelo dentro de tolerancia en los `min` y `max` de `POSITION` |

### 4.8 Verificación y renders

`renders\verification\` contiene:

| Archivo | Contenido |
|---|---|
| `compare_front.png` | Maestros: masculino y femenino, frente, misma escala |
| `compare_side.png` | Igual, vista lateral |
| `compare_pelvis_anterior.png` | Pelvis, sacro y cóccix de ambos, frente |
| `compare_pelvis_inferior.png` | Igual, desde abajo |
| `compare_skull.png` | Cráneo y mandíbula de ambos, frente y perfil |
| `ar_compare_front.png` | Los dos **GLB reimportados**, con su color por vértice |
| `ar_compare_pelvis.png` | Pelvis de los GLB reimportados |
| `baseline_male.json` | Línea base recalculada por el preflight |
| `verification_report.json` | Resultado de todos los criterios |

Los renders usan cámara ortográfica, masculino a la izquierda, fondo gris oscuro y al menos 1600 px en el lado mayor. Los de cuerpo entero incluyen una regla de 1.70 m y líneas en 169.6 y 162.0 cm. Los rótulos van en inglés: `Male 169.6 cm`, `Female 162.0 cm (morphological adaptation)`.

```json
{
  "schemaVersion": "1.0",
  "blenderVersion": "5.3.1",
  "sourceSha256": { "before": "…", "after": "…" },
  "overall": "PASS | FAIL",
  "manualReviewPending": ["skull_holes", "inlet_shape", "sciatic_notch"],
  "triangles": { "male": 0, "female": 0, "byRegion": {}, "byGroup": {} },
  "checks": [
    { "id": "bi_iliac", "target": "female_master", "status": "PASS | FAIL | MANUAL",
      "measured": 0, "expected": 274, "tolerance": 4, "unit": "mm", "note": "" }
  ],
  "outputs": [ { "path": "assets/3d/ar/skeleton_male_ar.glb", "bytes": 0, "sha256": "…" } ]
}
```

`overall` es `PASS` solo si no hay ningún `FAIL`. Las revisiones `MANUAL` se listan y no se dan por aprobadas. El script devuelve un código distinto de 0 si falla algo.

### 4.9 Scripts y orden

| Script | Función | Depende de |
|---|---|---|
| `common.py` | Rutas, S, medidas de 4.3.4, lectura de grupos | — |
| `ar_groups.json` | Copia exacta de 4.4.2 (v2: de 8.2) | — |
| `joints.json`, `kinematics.py` | v2: pivotes, movimientos y cinemática (8.8 y 8.9) | — |
| `00_preflight.py` | Hash, 320 mallas, cobertura 291 + 29 (v2: 314 + 6), línea base | Fuente |
| `01_scale_reference.py` | Cubo y regla | — |
| `02_build_female_master.py` | Maestro femenino y sus medidas | 00 |
| `03_build_ar.py --sex male` | Reducción, color y GLB masculino; guarda la correspondencia | 00 |
| `03_build_ar.py --sex female` | Transferencia, color y GLB femenino | 02 y 03 masculino |
| `04_build_catalog.py` | `anatomy_catalog.json` | 03 |
| `05_verify.py` | Todos los criterios e informe | Todo |
| `06_render_verification.py` | PNG | 02 y 03 |
| `run_all.ps1` | Ejecuta todo en orden y se detiene en el primer error | — |

Los archivos intermedios van a `%TEMP%\bones_ar_build\`, nunca al proyecto. Los scripts 01, 02 y 03 masculino son independientes y pueden ejecutarse en paralelo, con un máximo de dos procesos de Blender en este equipo de 16 GB.

### 4.10 Definición de "terminado" de la Fase 3A

La v1 está terminada. La lista de la v2 está en 8.15.

- [ ] SHA-256 de `Esqueleto humano.blend` idéntico antes y después
- [ ] Existen todas las rutas de 4.0, con los nombres exactos
- [ ] `verification_report.json` con `overall: "PASS"`
- [ ] Revisiones `MANUAL` listadas para Cristian, con su PNG
- [ ] `run_all.ps1` repite el proceso completo desde cero
- [ ] Resumen final: medidas, triángulos, tamaños y cualquier desviación

**Si el femenino no cumple un objetivo:** entregar lo demás, marcar `FAIL` y explicar qué límite lo impide. Un modelo que solo tenga la escala S **no es** una entrega válida del femenino.

---

## 5. Datos anatómicos: `anatomy_catalog.json`

### 5.1 Interfaces

Esquema `1.0`, el del catálogo actual. La v2 pasa a `2.0` y añade conjuntos, pivotes, articulaciones y movimientos (8.10).

```ts
type RegionId =
  | "region_01_head_neck" | "region_02_spine" | "region_03_thorax"
  | "region_04_shoulder_arms" | "region_05_hands" | "region_06_pelvis"
  | "region_07_thighs_legs" | "region_08_feet" | "region_09_cartilage_joints";
type Laterality = "left" | "right" | "midline" | "bilateral";
type SexKey = "male" | "female";
type Vec3 = [number, number, number];

interface LocalizedText { en: string; es: string }

/** cm, en el espacio local de la raíz del esqueleto: (x, z, −y)·100 desde Blender */
interface BoxCm { center: Vec3; size: Vec3 }

interface AnatomyRegion {
  id: RegionId;
  order: number;                      // 1..9
  name: LocalizedText;
  summary: LocalizedText;
  sourceRegion: string;               // "06   Pelvis"
  groupIds: string[];                 // grupos con regionId === id
}

interface AnatomyGroup {
  groupId: string;                    // "grp_pelvis_hip_L"
  nodeName: string;                   // igual a groupId
  regionId: RegionId;
  alsoShownInRegionIds: RegionId[];
  laterality: Laterality;
  name: LocalizedText;
  description: LocalizedText;         // 110 caracteres máx. por idioma
  dimorphismNote?: LocalizedText;     // 120 caracteres máx. por idioma
  sourceMeshes: string[];             // valores de Fuente
  anchorCm: Record<SexKey, Vec3>;     // punto de la superficie para la tarjeta
  collidersCm: Record<SexKey, BoxCm[]>;
  triangles: number;
}

interface SourceMeshRecord {
  source: string;                     // Fuente, único
  nameEs: string;                     // nombre del objeto en Blender
  side: "Izquierdo" | "Derecho" | null;     // Lado, sin traducir
  sourceRegionPath: string;           // Región, sin modificar
  groupId: string | null;             // null si está excluida
  exclusionReason?: "ear_ossicle" | "internal_nucleus_pulposus";
}

interface SkeletonVariant {
  sex: SexKey;
  rootNode: "Skeleton_Male_Root" | "Skeleton_Female_Root";
  glb: string;
  heightCm: number;                   // medida en el GLB
  triangles: number;
  origin: "source_model" | "morphological_adaptation";
  measurementsMm: Record<string, number>;   // ID de 4.3.3; subpubic_angle en grados
}

interface Attribution {
  title: string; authors: string; url: string;
  license: string; licenseUrl: string; changes: string;
}

interface AnatomyCatalog {
  schemaVersion: "1.0";
  units: "cm";
  primaryLanguage: "en";
  skeletons: SkeletonVariant[];
  regions: AnatomyRegion[];
  groups: AnatomyGroup[];
  sourceInventory: SourceMeshRecord[];      // 320; se omite en AnatomyCatalog.generated.ts
  attributions: Attribution[];
  adaptationNotes: LocalizedText;
}
```

**Colliders.** Cajas alineadas a los ejes, con un mínimo de 6 cm por lado **[Sustituido v2]**: 1.2 cm en la v2 (8.3). Los grupos `bilateral` llevan dos, una por lado. Costillas y grupos en diagonal pueden usar hasta tres para no tapar a sus vecinos.

### 5.2 Ejemplo

Valores numéricos ilustrativos; los reales los calcula `04_build_catalog.py`.

```json
{
  "schemaVersion": "1.0",
  "units": "cm",
  "primaryLanguage": "en",
  "skeletons": [
    { "sex": "male", "rootNode": "Skeleton_Male_Root", "glb": "skeleton_male_ar.glb",
      "heightCm": 169.6, "triangles": 46100, "origin": "source_model",
      "measurementsMm": { "bi_iliac": 269.4, "subpubic_angle": 83.8 } }
  ],
  "regions": [
    { "id": "region_06_pelvis", "order": 6,
      "name": { "en": "Pelvis", "es": "Pelvis" },
      "summary": { "en": "A ring of bone that transfers body weight to the legs.",
                   "es": "Un anillo óseo que transmite el peso del cuerpo a las piernas." },
      "sourceRegion": "06   Pelvis",
      "groupIds": ["grp_pelvis_hip_L", "grp_pelvis_hip_R", "grp_pelvis_sacrum"] }
  ],
  "groups": [
    { "groupId": "grp_pelvis_hip_L", "nodeName": "grp_pelvis_hip_L",
      "regionId": "region_06_pelvis", "alsoShownInRegionIds": [], "laterality": "left",
      "name": { "en": "Hip Bone · Left", "es": "Coxal izquierdo" },
      "description": { "en": "Joins the trunk to the leg and holds the hip socket.",
                       "es": "Une el tronco con la pierna y aloja la cavidad de la cadera." },
      "dimorphismNote": { "en": "Typically wider and more flared in females, with a broader pubic arch.",
                          "es": "Suele ser más ancho y abierto en mujeres, con un arco púbico más amplio." },
      "sourceMeshes": ["Hip bone.l"],
      "anchorCm": { "male": [11.0, 95.0, 2.0], "female": [11.3, 90.8, 1.9] },
      "collidersCm": { "male":   [{ "center": [6.9, 89.6, -1.5], "size": [13.2, 21.5, 14.2] }],
                       "female": [{ "center": [7.0, 85.6, -1.4], "size": [13.4, 20.5, 13.6] }] },
      "triangles": 3400 }
  ],
  "sourceInventory": [
    { "source": "Hip bone.l", "nameEs": "Coxal.L", "side": "Izquierdo",
      "sourceRegionPath": "06   Pelvis/Cintura pélvica", "groupId": "grp_pelvis_hip_L" },
    { "source": "Stapes.l", "nameEs": "Estribo.L", "side": "Izquierdo",
      "sourceRegionPath": "01   Cabeza y cuello/Oído medio", "groupId": null,
      "exclusionReason": "ear_ossicle" }
  ],
  "attributions": [],
  "adaptationNotes": { "en": "…", "es": "…" }
}
```

### 5.3 Contenido de regiones

| ID | EN | ES | Summary EN | Resumen ES |
|---|---|---|---|---|
| `region_01_head_neck` | Head & Neck | Cabeza y cuello | Protects the brain and shapes the face. | Protege el encéfalo y da forma a la cara. |
| `region_02_spine` | Spine | Columna vertebral | A flexible column that protects the spinal cord. | Una columna flexible que protege la médula espinal. |
| `region_03_thorax` | Rib Cage | Caja torácica | Shields the heart and lungs and moves as you breathe. | Protege corazón y pulmones y se mueve al respirar. |
| `region_04_shoulder_arms` | Shoulders & Arms | Hombros y brazos | Links the arms to the trunk with a wide range of motion. | Une los brazos al tronco con gran amplitud de movimiento. |
| `region_05_hands` | Hands | Manos | Each hand has 27 bones for grip and precision. | Cada mano tiene 27 huesos para agarre y precisión. |
| `region_06_pelvis` | Pelvis | Pelvis | A ring of bone that transfers body weight to the legs. | Un anillo óseo que transmite el peso del cuerpo a las piernas. |
| `region_07_thighs_legs` | Thighs & Legs | Muslos y piernas | Long bones that support standing and walking. | Huesos largos que sostienen la postura y la marcha. |
| `region_08_feet` | Feet | Pies | Arched structures that absorb load at each step. | Estructuras arqueadas que absorben la carga en cada paso. |
| `region_09_cartilage_joints` | Cartilage & Joints | Cartílagos y articulaciones | Cushions and links bones where they meet. | Amortigua y une los huesos donde se encuentran. |

### 5.4 Contenido de grupos

v2: esta tabla define los nombres de los 27 conjuntos `set_*` y se conserva porque `catalog.py` la lee. Los textos de las 271 unidades están en 8.2.

En los grupos con lado, añadir ` · Left` o ` · Right` en inglés, e `izquierdo/a` o `derecho/a` con la concordancia correcta en español (en plural, `izquierdas` o `derechas`).

| Grupo | EN | ES | Description EN | Descripción ES |
|---|---|---|---|---|
| `grp_skull_cranium` | Cranium | Neurocráneo | Eight bones that enclose and protect the brain. | Ocho huesos que rodean y protegen el encéfalo. |
| `grp_skull_face` | Facial Bones | Huesos de la cara | Form the eye sockets, nose, cheeks and upper jaw. | Forman órbitas, nariz, pómulos y maxilar superior. |
| `grp_skull_mandible` | Mandible | Mandíbula | The lower jaw, the skull's main movable bone. | El principal hueso móvil del cráneo. |
| `grp_neck_hyoid` | Hyoid Bone | Hioides | Anchors the tongue without touching another bone. | Ancla la lengua sin articularse con otro hueso. |
| `grp_spine_cervical` | Cervical Vertebrae | Vértebras cervicales | Seven vertebrae that support and turn the head. | Siete vértebras que sostienen y giran la cabeza. |
| `grp_spine_thoracic` | Thoracic Vertebrae | Vértebras torácicas | Twelve vertebrae that carry the ribs. | Doce vértebras que sostienen las costillas. |
| `grp_spine_lumbar` | Lumbar Vertebrae | Vértebras lumbares | Five large vertebrae that bear most trunk weight. | Cinco vértebras grandes que cargan gran parte del peso del tronco. |
| `grp_thorax_sternum` | Sternum | Esternón | The breastbone, at the front of the rib cage. | Hueso anterior de la caja torácica. |
| `grp_thorax_ribs_true_*` | True Ribs (1–7) | Costillas verdaderas (1–7) | Reach the sternum through their own cartilage. | Llegan al esternón por su propio cartílago. |
| `grp_thorax_ribs_false_floating_*` | False & Floating Ribs (8–12) | Costillas falsas y flotantes (8–12) | Join the sternum indirectly, or end free. | Se unen al esternón indirectamente o terminan libres. |
| `grp_shoulder_clavicle_*` | Clavicle | Clavícula | The collarbone, a strut between arm and trunk. | Puntal entre el brazo y el tronco. |
| `grp_shoulder_scapula_*` | Scapula | Escápula | The shoulder blade, socket for the upper arm. | Aloja la articulación del brazo. |
| `grp_arm_humerus_*` | Humerus | Húmero | The upper arm bone, from shoulder to elbow. | Hueso del brazo, del hombro al codo. |
| `grp_arm_forearm_*` | Radius & Ulna | Radio y cúbito | Cross over each other to turn the palm. | Se cruzan para girar la palma. |
| `grp_hand_*` | Hand | Mano | Wrist, palm and finger bones: 27 in total. | Carpo, metacarpo y falanges: 27 huesos. |
| `grp_pelvis_hip_*` | Hip Bone | Coxal | Joins the trunk to the leg and holds the hip socket. | Une el tronco con la pierna y aloja la cavidad de la cadera. |
| `grp_pelvis_sacrum` | Sacrum & Coccyx | Sacro y cóccix | Fused vertebrae that lock the spine to the pelvis. | Vértebras fusionadas que unen la columna a la pelvis. |
| `grp_leg_femur_*` | Femur | Fémur | The thigh bone, the longest in the body. | Hueso del muslo, el más largo del cuerpo. |
| `grp_leg_patella_*` | Patella | Rótula | The kneecap, which improves thigh muscle leverage. | Mejora la palanca de los músculos del muslo. |
| `grp_leg_tibia_fibula_*` | Tibia & Fibula | Tibia y peroné | The tibia bears weight; the fibula steadies the ankle. | La tibia carga el peso; el peroné estabiliza el tobillo. |
| `grp_foot_*` | Foot | Pie | Arched bones that absorb shock and push off. | Huesos en arco que amortiguan e impulsan el paso. |
| `grp_joint_intervertebral_discs` | Intervertebral Discs | Discos intervertebrales | Cushions between the vertebrae. | Almohadillas entre las vértebras. |
| `grp_joint_costal_cartilages` | Costal Cartilages | Cartílagos costales | Flexible links that let the rib cage expand. | Uniones flexibles que permiten expandir el tórax. |
| `grp_joint_shoulder` | Shoulder Labrum & Discs | Rodete y discos del hombro | Deepen and cushion the shoulder joints. | Amplían y amortiguan las articulaciones del hombro. |
| `grp_joint_hip_labrum` | Hip Labrum | Rodete acetabular | A rim that deepens and seals the hip socket. | Un borde que amplía y sella la cavidad de la cadera. |
| `grp_joint_knee_menisci` | Knee Menisci | Meniscos | Spread load between femur and tibia. | Reparten la carga entre fémur y tibia. |
| `grp_joint_pelvic_symphyses` | Pelvic Symphyses | Sínfisis pélvicas | Cartilage joints with very little movement. | Uniones de cartílago con muy poco movimiento. |
| `grp_joint_tmj_discs` | Jaw Joint Discs | Discos temporomandibulares | Smooth the movement of the jaw. | Suavizan el movimiento de la mandíbula. |

**Notas de dimorfismo.** Solo estos grupos llevan `dimorphismNote`. En la v2, la del cráneo se reparte entre frontal y temporales:

| Grupo | EN | ES |
|---|---|---|
| `grp_pelvis_hip_*` | Typically wider and more flared in females, with a broader pubic arch. | Suele ser más ancho y abierto en mujeres, con un arco púbico más amplio. |
| `grp_pelvis_sacrum` | Tends to be shorter and wider in females. | Tiende a ser más corto y ancho en mujeres. |
| `grp_skull_cranium` | Brow ridge and mastoids tend to be softer in females. | El arco superciliar y las mastoides suelen ser más suaves en mujeres. |
| `grp_skull_mandible` | Tends to be narrower and less angular in females. | Tiende a ser más estrecha y menos angulosa en mujeres. |
| `grp_leg_femur_*` | Tends to be shorter and slimmer in females, with a smaller head. | Tiende a ser más corto y fino en mujeres, con la cabeza más pequeña. |
| `grp_shoulder_clavicle_*` | Tends to be shorter in females, giving narrower shoulders. | Tiende a ser más corta en mujeres, con hombros más estrechos. |

Estos textos son conocimiento anatómico general redactado para el proyecto. **Una persona debe contrastarlos con una referencia antes del envío.** Codex los copia sin ampliarlos ni inventar otros.

### 5.5 Atribuciones y nota de adaptación

| Título | Autores | Licencia | Cambios |
|---|---|---|---|
| Z-Anatomy | Gauthier Kervyn y colaboradores; distribución FBX de Lluís Vinent Juanico | CC BY-SA 4.0 | Selección, traducción, limpieza, subdivisión, adaptación femenina, reducción y color |
| BodyParts3D | Kousaku Okubo y colaboradores; The Database Center for Life Science | CC BY-SA 2.1 Japan (atribución histórica) | Fuente original de Z-Anatomy |

URL: `https://github.com/LluisV/Z-Anatomy/tree/PC-Version/Resources/Models/FBX`, `https://github.com/Z-Anatomy/Models-of-human-anatomy`, `https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html`, `https://creativecommons.org/licenses/by-sa/4.0/`, `https://creativecommons.org/licenses/by-sa/2.1/jp/`.

`adaptationNotes.en`, texto exacto:

> The female skeleton is an anthropometric morphological adaptation of the same Z-Anatomy / BodyParts3D base model, made in Blender. It is not a scan of a real woman. Stature, pelvis, sacrum, rib cage, shoulders, long bones and skull were reshaped to show typical tendencies. It is an educational reference, not a clinical or forensic model.

`adaptationNotes.es`:

> El esqueleto femenino es una adaptación morfológica antropométrica del mismo modelo base de Z-Anatomy / BodyParts3D, realizada en Blender. No es el escaneo de una mujer real. Se modificaron la estatura, la pelvis, el sacro, el tórax, los hombros, los huesos largos y el cráneo para mostrar tendencias habituales. Es una referencia educativa, no un modelo clínico ni forense.

### 5.6 Validación del catálogo

| ID | Criterio |
|---|---|
| `cat_counts` | 2 esqueletos, 9 regiones, 40 grupos y 320 registros de inventario. **[Sustituido v2]** por `cat_counts_v2` |
| `cat_unique` | `groupId` y `source` únicos |
| `cat_nodes` | Cada `nodeName` existe en ambos GLB, y viceversa |
| `cat_partition` | 291 registros con grupo y 29 con `exclusionReason`. **[Sustituido v2]**: 314 con grupo y 6 excluidas |
| `cat_verbatim` | `source`, `side` y `sourceRegionPath` idénticos a los del `.blend` |
| `cat_text` | EN y ES no vacíos; longitudes dentro del límite; UTF-8 sin BOM |
| `cat_anchors` | Cada ancla a ≤ 5 mm de la superficie de su grupo |

---

## 6. Hoja de ruta de la Fase 3B

### 6.1 Prerrequisitos en la PC Dell

| # | Paso | Comprobación |
|---|---|---|
| 1 | Lens Studio **5.25+** (5.23.2 solo si falla el inicio de sesión; LEAF necesita 5.25) | Abre y permite iniciar sesión |
| 2 | **SPECS > Base Template > File > Save As** en `C:\Users\DELL\Desktop\anatomylab-ar` | Existen `.esproj` y `.mcp.json` |
| 3 | Preview en **SPECS 27** | La plantilla se ejecuta |
| 4 | Terminal **en esa carpeta** y ejecutar `claude` | Aceptar el servidor `lens-studio` |
| 5 | Instalar CLAD (abajo) | `/plugin` muestra `ls-clad`; `/mcp`, conectado |
| 6 | Instalar el skill pack (abajo) | Aparece `plan-lens` |
| 7 | `git init` y `.gitignore` de 2.10 **antes del primer commit** | `git check-ignore .mcp.json` devuelve la ruta |

```
/plugin marketplace add https://github.com/lens-studio-devs/ls-extensions.git
/plugin install ls-clad@ls-extensions
/reload-plugins
```

```powershell
npx skills add challengepost/learn-specs --all -y
```

El equipo usa gráficos integrados Iris Xe. Medir la fluidez del Preview en el hito 1, antes de construir encima.

### 6.2 `plan-lens` con Cristian

Decir **"Run the plan-lens skill."** Es una entrevista de 6 a 8 preguntas, de 20 a 30 minutos. **Las respuestas deben ser de Cristian.** Esta tabla solo le ayuda a prepararse.

| Tema probable | Decisión ya tomada | Lo que falta que aporte Cristian |
|---|---|---|
| Para quién | Estudiantes de anatomía y afines | Una persona concreta y por qué le importa |
| Momento espacial | Dos cuerpos 1:1 y selección vinculada | Qué quiere que sienta quien mira |
| Por qué gafas | Escala real, caminar, manos libres | Su experiencia aprendiendo anatomía |
| Interacción | Pinch, dock, tarjeta | Confirmar o simplificar |
| Aspecto | Marfil claro, acento cian | Referencias y nombre final |
| Terminado | Los seis criterios de 6.4 | Elegir de 3 a 5 para el brief |

Dos correcciones al brief generado: el video debe durar **menos de 2 minutos**, no 3; y el repositorio puede ser privado si se comparte con `testing@devpost.com` y `jholmes@devpost.com`.

### 6.3 Hitos de construcción

Iniciar en la carpeta del proyecto, con un chat nuevo:

```powershell
claude --model claude-opus-5-5 --effort high
```

Prompt inicial:

> Read devpost/design-brief.md and build it for SPECS. Follow the brief closely. Use docs/architecture.md for modules, data and asset contracts. Get the basic flow working first, then add detail. Write and run LEAF tests for each done criterion, and tell me which pass.

Trabajar un hito cada vez, probar en Preview y hacer un commit antes de seguir.

| Hito | Trabajo | Se acepta cuando |
|---|---|---|
| **1. Escala** | Importar los tres GLB con Convert meters to centimeters. Comprobar color por vértice y orientación | Cubo 100.0 y regla 170.0 (±0.1 cm); esqueletos 169.6 ± 0.2 y 162.0 ± 0.5; frente en +Z; Preview fluido con ambos |
| **2. Colocación** | `PlacementController`, máquina de estados y respaldo | Clic en el suelo coloca y fija; sin impacto, funciona el respaldo; escala siempre 1 |
| **3. Modos** | `SkeletonManager` y dock | Los tres modos correctos, sin solapes; lo oculto no se renderiza ni responde |
| **4. Regiones y tarjeta** | Catálogo, filtro, selección y `InfoCard` | Las 9 regiones y los 40 grupos responden; una tarjeta como máximo |
| **4b. Contrato v2** | Bloques B1 a B4 de 8.15 | 271 unidades alcanzables y 32 articulaciones en movimiento en ambos cuerpos |
| **5. LEAF** | Criterios de 6.4 y 8.13 | Todos pasan dos veces seguidas desde un inicio limpio |
| **6. Entrega** | Sección 6.5 | Lista completa |

Si `COLOR_0` no llega al material en el hito 1, resolverlo ahí: revisar el nodo de color por vértice del material y, como último recurso, pedir el atlas de 1024 px a la Fase 3A.

### 6.4 Criterios LEAF

| # | Prueba | Aserción |
|---|---|---|
| 1 | **Colocar.** Inicio limpio y clic en el suelo | `PLACING` → `COMPARING`; `anchorScale` = (1,1,1); `floorYcm` en 0 ± 0.5 |
| 2 | **Escala real.** Tras colocar | `heightsCm.male` = 169.6 ± 0.5 y `heightsCm.female` = 162.0 ± 0.7 |
| 3 | **Modos.** `Male`, `Female`, `Side-by-Side` | `activeRoots` contiene exactamente las raíces esperadas en cada caso |
| 4 | **Región.** `Regions` → `Pelvis` → `Isolate` | `REGION_FILTER`; solo quedan activos los grupos de pelvis y los que la incluyen en `alsoShownInRegionIds` |
| 5 | **Selección vinculada.** Clic en `grp_pelvis_hip_L` del femenino | `INSPECTING`; 2 nodos resaltados con ese ID; `visibleCardCount` = 1; título "Hip Bone · Left" |
| 6 | **Reset.** Desde `INSPECTING` y desde `REGION_FILTER` | `PLACING`; sin región, selección ni tarjeta; se puede repetir la prueba 1 |

**La v2 añade las pruebas 7 a 16** (8.13): cobertura 271 de 271, movimiento dentro del rango, arrastre de descendientes, sincronía entre cuerpos y `Reset Pose`.

En Side-by-Side, `Skeleton_Female_Root` queda a la derecha del usuario; el clic de la prueba 5 debe apuntar a ese nodo.

Las pruebas LEAF demuestran la lógica en Preview. Comodidad, FPS y seguimiento de manos en gafas quedan sin comprobar, y así debe decirlo la descripción.

### 6.5 Preparación de la entrega

**Repositorio**
- [ ] `.esproj`, `Assets/`, `Packages/` y `devpost/` en la raíz
- [ ] `README.md` en inglés: qué es, para quién, cómo abrirlo, controles y límites
- [ ] `THIRD_PARTY_NOTICES.md` con las atribuciones de 5.5, los cambios y la nota de adaptación
- [ ] `LICENSE` del código propio, separado de los assets CC BY-SA 4.0
- [ ] Sin `.mcp.json`, tokens ni datos personales, tampoco en el historial
- [ ] Público, o compartido con los dos correos de Devpost

**Video**
- [ ] YouTube **público** y **menos de 2:00**; apuntar a 1:55
- [ ] Preview funcionando durante la mayor parte
- [ ] En inglés o con subtítulos en inglés
- [ ] Sin música ni marcas de terceros sin permiso
- [ ] Guion y voz de Cristian

**Descripción**
- [ ] Qué hace, para quién y qué aprendió
- [ ] Assets preexistentes y uso de IA divulgados
- [ ] El femenino, declarado como adaptación
- [ ] Enviada, no guardada como borrador

### 6.6 Calendario

| Fecha límite | Meta |
|---|---|
| 28 dic | Lens Studio, MCP, CLAD y skill pack instalados; consulta de licencias enviada |
| 30 dic | `plan-lens` completado; hito 1 con al menos el masculino |
| 4 ene | Fase 3A en `PASS` |
| 7 ene | Hitos 2 y 3 |
| **8 ene, 10:00 a. m.** | Before It Ships |
| 14 ene | Hito 4 |
| 18 ene | Hito 5. Congelar funciones |
| **21 ene, 10:00 a. m.** | Will It Ship, con un primer video |
| **24 ene** | Enviar |
| 25 ene, 4:00 p. m. | Cierre oficial |

Horas de El Salvador. Son metas, no estimaciones de esfuerzo. **Estas metas son anteriores a la v2.** Encajar 8.15 antes de congelar funciones el 18 de enero exige que Cristian las revise. La Fase 3A y la instalación pueden avanzar en paralelo.

---

## 7. Riesgos y pendientes

| Riesgo | Nivel | Respuesta |
|---|---|---|
| El reglamento pide un envío "solely owned" y las mallas son CC BY-SA de terceros | **Alto** | Enviar **ya** la consulta redactada en la sección 8.1 de la investigación. Quitar de ella la mención a la Universidad de Denver, que ya no se usa |
| La idea se percibe como repetida | **Alto** | Abrir el video con la selección vinculada; revisar las galerías anteriores; pedir comentarios el 8 de enero |
| El femenino parece un masculino escalado | **Alto** | Objetivos de 4.3.3, renders y revisión humana |
| La pelvis masculina es poco marcada | Medio | Comparar diferencias, sin llamarla "typical" |
| Textos anatómicos incorrectos | Medio | Revisión humana contra una referencia |
| Preview lento con gráficos integrados | Medio | Medir en el hito 1. Primer recorte: bajar a 36 000 triángulos por esqueleto |
| `COLOR_0` no se muestra | Medio | Hito 1; atlas como respaldo |
| Exceso de alcance | **Alto** desde la v2 | P1 solo cuando P0 pase; orden de recorte en 8.15 |
| Riesgos propios de la v2 | — | Tabla de 8.16 |

**Por verificar en la Fase 3B**

1. Nombre del paquete y componentes de UI Kit.
2. Rutas de importación de `InteractionKit.lspkg`.
3. API de LEAF: ubicación de las pruebas, localizadores y lectura del snapshot.
4. World Query en el Preview de esta PC.
5. Campo de visión en SPECS 27: la tabla usa datos legacy.

Al redactar este documento no se pudo consultar la web. Lo marcado [Oficial] procede de `docs/hackathon-research.md`.

**Decisiones de este documento que Cristian puede cambiar**

1. El sacro se muestra con la pelvis, aunque el `.blend` lo clasifica en la columna.
2. Colocación a 2.9 m (antes 2.4 m) y plano inicial del video a 3.0 m.
3. La Lens arranca en Side-by-Side.
4. La pelvis masculina se conserva sin cambios.
5. v2: los dientes se seleccionan en 8 grupos; los seis huesecillos del oído quedan excluidos por procedencia incierta.
6. v2: el tórax se mueve en bloque; por eso la rotación del tronco se limita a 17°.

---

## 8. Contrato v2: cobertura total y articulación biomecánica

**Petición de Cristian, 26 de diciembre de 2026:** poder seleccionar todos los huesos o grupos de huesos, y que cada uno haga su movimiento correspondiente. Ambas cosas pasan a **P0**.

Marcas propias de esta sección, además de las del inicio:

| Marca | Significado |
|---|---|
| **[Medido v2]** | Calculado el 26-dic-2026 sobre las 320 mallas de alta resolución de ambos maestros, en modo solo lectura |
| **[Simulado v2]** | Movimiento reproducido con cinemática directa sobre esas mallas y comprobado; no es una prueba en Lens Studio |
| **[Referencia]** | Valor anatómico de rango. No es una medida de este modelo ni un dato clínico |

### 8.0 Qué sustituye

Esta sección **manda** sobre las anteriores cuando difieran. Los números v1 se conservan arriba, marcados, porque describen lo que hoy existe en ambos repositorios.

| Tema | v1 (sustituido) | **v2 (vigente)** |
|---|---|---|
| Unidades seleccionables por esqueleto | 40 grupos | **271 unidades** + 27 conjuntos |
| Mallas de origen cubiertas | 291 + 29 excluidas | **314 de 320; 6 excluidas** |
| Padres de las mallas en el GLB | 9 nodos `region_*` | **137 nodos `pivot_*`**; la región vive solo en el catálogo |
| Nodos por GLB | 50 | **409** (1 raíz + 137 pivotes + 271 mallas) |
| Primitivas por GLB | 42 | **271**, una por unidad |
| Triángulos por esqueleto | 46 100 previstos, 46 520 reales | **46 984** previstos, **48 000** como máximo |
| Side-by-Side | 92 200 / 96 000 | **93 968** previstos, **96 000** como máximo, siempre < 100 000 |
| Lado mínimo del collider | 6 cm | **1.2 cm**, ajustado al hueso, más lista y botones |
| Movimiento | Fuera de alcance | **32 articulaciones, 49 movimientos** y 2 macros de mano |
| Esquema del catálogo | `1.0` | **`2.0`** |

**Conflicto con el brief.** `devpost/design-brief.md` todavía dice "40-group selection" y deja fuera "joint simulation, rigging, skinning, or animated bones". La sección 2.2 da prioridad al brief, así que **Cristian debe actualizarlo antes de construir la v2**. Aquí no hay rig, skinning ni simulación física: son objetos vacíos que giran.

> **Actualización de licencia:** los GLB de entrega tienen 47 186 triángulos cada uno (94 372 entre ambos), 271 nodos de malla y 137 pivotes. Se preservan los datos geométricos del resto de las unidades. Verificar en Lens Studio Preview antes de entregar.

### 8.1 Cobertura: 314 de 320 mallas en 271 unidades

**Regla.** Cada malla incluida pertenece a **exactamente una** unidad `grp_*`. Una unidad es un hueso siempre que la malla sea un hueso distinto. Solo se agrupa en los siguientes tres casos:

| Caso | Mallas → unidades | Motivo |
|---|---|---|
| Dientes | 28 → 8 | No son huesos y cada corona mide alrededor de 1 cm. Se dividen por arcada, lado y función: anteriores (incisivos y canino) y posteriores (premolares y molares) |
| Discos | 46 → 23 | El núcleo pulposo está dentro de su disco: no se ve ni se puede señalar por separado |
| Sesamoideos del pie | 2 → 2 | El modelo ya une los dos huesos de cada pie en una malla |

Las otras 238 mallas tienen unidad propia. Total: 8 + 23 + 2 + 238 = **271**.

| Región | Mallas | Unidades | Contenido |
|---|---:|---:|---|
| `region_01_head_neck` | 51 | 31 | 21 huesos del cráneo y la cara, mandíbula, hioides, 8 grupos de dientes |
| `region_02_spine` | 24 | 24 | C1 a L5, una a una |
| `region_03_thorax` | 27 | 27 | 24 costillas, manubrio, cuerpo y xifoides |
| `region_04_shoulder_arms` | 10 | 10 | Clavícula, escápula, húmero, radio y cúbito |
| `region_05_hands` | 54 | 54 | 8 carpianos, 5 metacarpianos y 14 falanges por mano |
| `region_06_pelvis` | 4 | 4 | 2 coxales, sacro y cóccix |
| `region_07_thighs_legs` | 8 | 8 | Fémur, rótula, tibia y peroné |
| `region_08_feet` | 54 | 54 | 7 tarsianos, 5 metatarsianos, sesamoideos y 14 falanges por pie |
| `region_09_cartilage_joints` | 82 | 59 | 23 discos, 20 cartílagos costales, 6 piezas del hombro, 2 rodetes de cadera, 4 meniscos, 2 sínfisis, 2 discos de la mandíbula |
| **Total por esqueleto** | **314** | **271** | 542 nodos seleccionables entre ambos |

La partición se comprobó contra `sourceInventory`: 314 mallas asignadas a una sola unidad y seis registros con `groupId: null` y `exclusionReason: "ear_ossicle"`. Los seis registros solo documentan exclusiones y no representan geometría distribuida.

**Conjuntos (`set_*`).** Los grupos v1 con más de una pieza siguen disponibles como atajo: "Hand · Left" selecciona las 27 unidades de la mano.

- Son **27** y **no tienen nodo** en el GLB: son listas de `unitIds` del catálogo.
- El ID es el de v1 cambiando `grp_` por `set_`. Reutilizan los textos de 5.4.
- Los otros 13 grupos v1 ya eran un solo hueso y **conservan su ID** como unidad: hioides, clavículas, escápulas, húmeros, coxales, fémures y rótulas. 27 + 13 = 40.
- `grp_skull_mandible` y `grp_pelvis_sacrum` cambian a `grp_skull_mandible_bone` y `grp_pelvis_sacrum_bone`: un ID v1 no puede cambiar de contenido.
- Un conjunto **no cuenta** como cobertura. La cobertura se mide con las 271 unidades.

**Licencia de los huesecillos.** Se excluyen las seis mallas (martillo, yunque y estribo de ambos lados) de los GLB y de la escena distribuida debido a procedencia no confirmada: Z-Anatomy cita un modelo de oído interno CC BY-NC-SA. Se declara cobertura de 314/320. Esta exclusión no determina la procedencia exacta de las mallas ni constituye una revisión jurídica integral.

### 8.2 Lista exacta: `ar_groups.json` v2

Fuente de verdad de las unidades. Se copia tal cual a `scripts\blender\ar_groups.json`. Son 82 familias que se expanden a 271 unidades.

- `gen` presente → se generan `L` y `R`. `{S}` = `L`/`R`, `{s}` = `l`/`r`, `{lado}` = izquierdo, izquierda, izquierdos o izquierdas según `gen` (`o`, `a`, `os`, `as`), y sus formas de derecho. Al nombre EN se añade ` · Left` o ` · Right`. Sin `gen`, la unidad es `midline`.
- `each` → una unidad por elemento; sus claves sustituyen a `{clave}` en todos los campos.
- `src` debe coincidir con **todo** el valor de `Fuente`. `r` y `also` son números de región. `tris` es por unidad; `meshes`, el número exacto de mallas.
- `pivot: null` → hijo directo de la raíz, sin movimiento.
- `den` y `des` son las descripciones EN y ES; `note`, el dimorfismo `[EN, ES]`. Codex los copia sin ampliarlos. **Una persona debe contrastarlos**, como en 5.4.
- `access`: ver 8.3.

```json
{
 "schemaVersion":"2.0",
 "families":[
  {"id":"grp_skull_frontal","r":1,"src":"Frontal bone","meshes":1,"tris":1200,"set":"set_skull_cranium","pivot":"pivot_spine_C0_C1","access":"direct","en":"Frontal Bone","es":"Frontal","den":"Forms the forehead and the roof of the eye sockets.","des":"Forma la frente y el techo de las órbitas.","note":["Brow ridge tends to be softer in females.","El arco superciliar tiende a ser más suave en mujeres."]},
  {"id":"grp_skull_parietal_{S}","r":1,"src":"Parietal bone\\.{s}","meshes":1,"tris":700,"set":"set_skull_cranium","pivot":"pivot_spine_C0_C1","access":"direct","en":"Parietal Bone","es":"Parietal {lado}","den":"Forms the side and roof of the skull.","des":"Forma el lateral y el techo del cráneo.","gen":"o"},
  {"id":"grp_skull_temporal_{S}","r":1,"src":"Temporal bone\\.{s}","meshes":1,"tris":850,"set":"set_skull_cranium","pivot":"pivot_spine_C0_C1","access":"direct","en":"Temporal Bone","es":"Temporal {lado}","den":"Holds the ear and the socket of the jaw joint.","des":"Aloja el oído y la cavidad de la articulación de la mandíbula.","gen":"o","note":["The mastoid process tends to be smaller in females.","La apófisis mastoides tiende a ser más pequeña en mujeres."]},
  {"id":"grp_skull_occipital","r":1,"src":"Occipital bone","meshes":1,"tris":1000,"set":"set_skull_cranium","pivot":"pivot_spine_C0_C1","access":"direct","en":"Occipital Bone","es":"Occipital","den":"Back and base of the skull; rests on the first vertebra.","des":"Parte posterior y base del cráneo; se apoya en la primera vértebra."},
  {"id":"grp_skull_sphenoid","r":1,"src":"Sphenoid bone","meshes":1,"tris":460,"set":"set_skull_cranium","pivot":"pivot_spine_C0_C1","access":"near","en":"Sphenoid Bone","es":"Esfenoides","den":"Wing-shaped bone that connects most skull bones.","des":"Hueso con forma de alas que conecta casi todos los huesos del cráneo."},
  {"id":"grp_skull_ethmoid","r":1,"src":"Ethmoid bone","meshes":1,"tris":160,"set":"set_skull_cranium","pivot":"pivot_spine_C0_C1","access":"list","en":"Ethmoid Bone","es":"Etmoides","den":"Light bone between the eyes, at the roof of the nose.","des":"Hueso ligero entre los ojos, en el techo de la nariz."},
  {"id":"grp_skull_maxilla_{S}","r":1,"src":"Maxilla\\.{s}","meshes":1,"tris":460,"set":"set_skull_face","pivot":"pivot_spine_C0_C1","access":"direct","en":"Maxilla","es":"Maxilar {lado}","den":"Upper jaw half; holds the upper teeth on this side.","des":"Mitad del maxilar superior; sostiene los dientes superiores de este lado.","gen":"o"},
  {"id":"grp_skull_zygomatic_{S}","r":1,"src":"Zygomatic bone\\.{s}","meshes":1,"tris":200,"set":"set_skull_face","pivot":"pivot_spine_C0_C1","access":"near","en":"Zygomatic Bone","es":"Cigomático {lado}","den":"The cheekbone; forms the outer edge of the eye socket.","des":"El pómulo; forma el borde externo de la órbita.","gen":"o"},
  {"id":"grp_skull_nasal_{S}","r":1,"src":"Nasal bone\\.{s}","meshes":1,"tris":60,"set":"set_skull_face","pivot":"pivot_spine_C0_C1","access":"near","en":"Nasal Bone","es":"Hueso nasal {lado}","den":"Small plate that forms half of the bridge of the nose.","des":"Pequeña lámina que forma la mitad del puente de la nariz.","gen":"o"},
  {"id":"grp_skull_lacrimal_{S}","r":1,"src":"Lacrimal bone\\.{s}","meshes":1,"tris":40,"set":"set_skull_face","pivot":"pivot_spine_C0_C1","access":"list","en":"Lacrimal Bone","es":"Lagrimal {lado}","den":"Tiny bone in the inner eye socket, next to the tear duct.","des":"Hueso diminuto en la órbita interna, junto al conducto lagrimal.","gen":"o"},
  {"id":"grp_skull_palatine_{S}","r":1,"src":"Palatine bone\\.{s}","meshes":1,"tris":60,"set":"set_skull_face","pivot":"pivot_spine_C0_C1","access":"list","en":"Palatine Bone","es":"Palatino {lado}","den":"Forms the back of the hard palate.","des":"Forma la parte posterior del paladar duro.","gen":"o"},
  {"id":"grp_skull_concha_{S}","r":1,"src":"Inferior nasal concha bone\\.{s}","meshes":1,"tris":60,"set":"set_skull_face","pivot":"pivot_spine_C0_C1","access":"list","en":"Inferior Nasal Concha","es":"Cornete nasal inferior {lado}","den":"Curled bone that warms and moistens inhaled air.","des":"Hueso enrollado que ayuda a calentar y humedecer el aire.","gen":"o"},
  {"id":"grp_skull_vomer","r":1,"src":"Vomer","meshes":1,"tris":60,"set":"set_skull_face","pivot":"pivot_spine_C0_C1","access":"list","en":"Vomer","es":"Vómer","den":"Thin plate that forms the lower part of the nasal septum.","des":"Lámina fina que forma la parte inferior del tabique nasal."},
  {"id":"grp_teeth_upper_front_{S}","r":1,"src":"Upper (medial incisor|lateral incisor|canine)\\.{s}","meshes":3,"tris":105,"set":"set_skull_face","pivot":"pivot_spine_C0_C1","access":"near","en":"Upper Front Teeth","es":"Dientes anteriores superiores {lado}","den":"Two incisors and one canine, for cutting and tearing.","des":"Dos incisivos y un canino, para cortar y desgarrar.","gen":"os"},
  {"id":"grp_teeth_upper_back_{S}","r":1,"src":"Upper (first|second) (premolar|molar tooth)\\.{s}","meshes":4,"tris":145,"set":"set_skull_face","pivot":"pivot_spine_C0_C1","access":"near","en":"Upper Back Teeth","es":"Premolares y molares superiores {lado}","den":"Two premolars and two molars, for grinding food.","des":"Dos premolares y dos molares, para triturar los alimentos.","gen":"os"},
  {"id":"grp_teeth_lower_front_{S}","r":1,"src":"Lower (medial incisor|lateral incisor|canine)\\.{s}","meshes":3,"tris":105,"set":"set_skull_mandible","pivot":"pivot_tmj","access":"near","en":"Lower Front Teeth","es":"Dientes anteriores inferiores {lado}","den":"Two incisors and one canine, for cutting and tearing.","des":"Dos incisivos y un canino, para cortar y desgarrar.","gen":"os"},
  {"id":"grp_teeth_lower_back_{S}","r":1,"src":"Lower (first|second) (premolar|molar tooth)\\.{s}","meshes":4,"tris":145,"set":"set_skull_mandible","pivot":"pivot_tmj","access":"near","en":"Lower Back Teeth","es":"Premolares y molares inferiores {lado}","den":"Two premolars and two molars, for grinding food.","des":"Dos premolares y dos molares, para triturar los alimentos.","gen":"os"},
  {"id":"grp_skull_mandible_bone","r":1,"src":"Mandible","meshes":1,"tris":1300,"set":"set_skull_mandible","pivot":"pivot_tmj","access":"direct","en":"Mandible","es":"Mandíbula","den":"The lower jaw, the skull's main movable bone.","des":"El principal hueso móvil del cráneo.","note":["Tends to be narrower and less angular in females.","Tiende a ser más estrecha y menos angulosa en mujeres."]},
  {"id":"grp_neck_hyoid","r":1,"src":"Hyoid bone","meshes":1,"tris":100,"set":null,"pivot":"pivot_spine_C3_C4","access":"near","en":"Hyoid Bone","es":"Hioides","den":"Anchors the tongue without touching another bone.","des":"Ancla la lengua sin articularse con otro hueso."},
  {"id":"grp_spine_C1","r":2,"src":"Atlas \\(C1\\)","meshes":1,"tris":200,"set":"set_spine_cervical","pivot":"pivot_spine_C1_C2","access":"near","en":"Atlas (C1)","es":"Atlas (C1)","den":"Ring-shaped first vertebra; carries the skull.","des":"Primera vértebra, en forma de anillo; sostiene el cráneo."},
  {"id":"grp_spine_C2","r":2,"src":"Axis \\(C2\\)","meshes":1,"tris":200,"set":"set_spine_cervical","pivot":"pivot_spine_C2_C3","access":"near","en":"Axis (C2)","es":"Axis (C2)","den":"Its peg lets the atlas and the head turn.","des":"Su diente permite girar el atlas y la cabeza."},
  {"id":"grp_spine_C{k}","r":2,"src":"Vertebra C{k}","meshes":1,"tris":200,"set":"set_spine_cervical","pivot":"pivot_spine_C{k}_{below}","access":"near","en":"Vertebra C{k}","es":"Vértebra C{k}","den":"Neck vertebra: small and mobile.","des":"Vértebra del cuello: pequeña y móvil.","each":[{"k":3,"below":"C4"},{"k":4,"below":"C5"},{"k":5,"below":"C6"},{"k":6,"below":"C7"},{"k":7,"below":"T1"}]},
  {"id":"grp_spine_T{k}","r":2,"src":"Vertebra T{k}","meshes":1,"tris":250,"set":"set_spine_thoracic","pivot":"{pv}","access":"direct","en":"Vertebra T{k}","es":"Vértebra T{k}","den":"Chest vertebra; carries one pair of ribs.","des":"Vértebra del tórax; sostiene un par de costillas.","each":[{"k":1,"pv":"pivot_spine_T10_T11"},{"k":2,"pv":"pivot_spine_T10_T11"},{"k":3,"pv":"pivot_spine_T10_T11"},{"k":4,"pv":"pivot_spine_T10_T11"},{"k":5,"pv":"pivot_spine_T10_T11"},{"k":6,"pv":"pivot_spine_T10_T11"},{"k":7,"pv":"pivot_spine_T10_T11"},{"k":8,"pv":"pivot_spine_T10_T11"},{"k":9,"pv":"pivot_spine_T10_T11"},{"k":10,"pv":"pivot_spine_T10_T11"},{"k":11,"pv":"pivot_spine_T11_T12"},{"k":12,"pv":"pivot_spine_T12_L1"}]},
  {"id":"grp_spine_L{k}","r":2,"src":"Vertebra L{k}","meshes":1,"tris":320,"set":"set_spine_lumbar","pivot":"pivot_spine_L{k}_{below}","access":"direct","en":"Vertebra L{k}","es":"Vértebra L{k}","den":"Lower back vertebra; thick body that bears weight.","des":"Vértebra lumbar; cuerpo grueso que soporta peso.","each":[{"k":1,"below":"L2"},{"k":2,"below":"L3"},{"k":3,"below":"L4"},{"k":4,"below":"L5"},{"k":5,"below":"S1"}]},
  {"id":"grp_thorax_manubrium","r":3,"src":"Manubrium of sternum","meshes":1,"tris":160,"set":"set_thorax_sternum","pivot":"pivot_sternum","access":"direct","en":"Manubrium","es":"Manubrio del esternón","den":"Top of the breastbone; meets both collarbones.","des":"Parte superior del esternón; se une a las dos clavículas."},
  {"id":"grp_thorax_sternum_body","r":3,"src":"Body of sternum","meshes":1,"tris":180,"set":"set_thorax_sternum","pivot":"pivot_sternum","access":"direct","en":"Body of Sternum","es":"Cuerpo del esternón","den":"Long middle part of the breastbone.","des":"Parte media y alargada del esternón."},
  {"id":"grp_thorax_xiphoid","r":3,"src":"Xiphoid process","meshes":1,"tris":60,"set":"set_thorax_sternum","pivot":"pivot_sternum","access":"near","en":"Xiphoid Process","es":"Apófisis xifoides","den":"Small lower tip of the breastbone.","des":"Pequeña punta inferior del esternón."},
  {"id":"grp_rib_{kk}_{S}","r":3,"src":"{o} rib\\.{s}","meshes":1,"tris":214,"set":"set_thorax_ribs_true_{S}","pivot":"pivot_rib_{kk}_{S}","access":"near","en":"Rib {k}","es":"Costilla {k} {lado}","den":"True rib: reaches the sternum through its own cartilage.","des":"Costilla verdadera: llega al esternón por su propio cartílago.","gen":"a","each":[{"k":1,"kk":"01","o":"First"},{"k":2,"kk":"02","o":"Second"},{"k":3,"kk":"03","o":"Third"},{"k":4,"kk":"04","o":"Fourth"},{"k":5,"kk":"05","o":"Fifth"},{"k":6,"kk":"06","o":"Sixth"},{"k":7,"kk":"07","o":"Seventh"}]},
  {"id":"grp_rib_{kk}_{S}","r":3,"src":"{o} rib\\.{s}","meshes":1,"tris":180,"set":"set_thorax_ribs_false_floating_{S}","pivot":"pivot_rib_{kk}_{S}","access":"near","en":"Rib {k}","es":"Costilla {k} {lado}","den":"False rib: its cartilage joins the one above.","des":"Costilla falsa: su cartílago se une al de la costilla superior.","gen":"a","each":[{"k":8,"kk":"08","o":"Eighth"},{"k":9,"kk":"09","o":"Ninth"},{"k":10,"kk":"10","o":"Tenth"}]},
  {"id":"grp_rib_{kk}_{S}","r":3,"src":"{o} rib\\.{s}","meshes":1,"tris":130,"set":"set_thorax_ribs_false_floating_{S}","pivot":"pivot_rib_{kk}_{S}","access":"near","en":"Rib {k}","es":"Costilla {k} {lado}","den":"Floating rib: ends free, without reaching the sternum.","des":"Costilla flotante: termina libre, sin llegar al esternón.","gen":"a","each":[{"k":11,"kk":"11","o":"Eleventh"},{"k":12,"kk":"12","o":"Twelfth"}]},
  {"id":"grp_shoulder_clavicle_{S}","r":4,"src":"Clavicle\\.{s}","meshes":1,"tris":200,"set":null,"pivot":"pivot_sternoclavicular_{S}","access":"direct","en":"Clavicle","es":"Clavícula {lado}","den":"The collarbone, a strut between arm and trunk.","des":"Puntal entre el brazo y el tronco.","gen":"a","note":["Tends to be shorter in females, giving narrower shoulders.","Tiende a ser más corta en mujeres, con hombros más estrechos."]},
  {"id":"grp_shoulder_scapula_{S}","r":4,"src":"Scapula\\.{s}","meshes":1,"tris":850,"set":null,"pivot":"pivot_acromioclavicular_{S}","access":"direct","en":"Scapula","es":"Escápula {lado}","den":"The shoulder blade, socket for the upper arm.","des":"Aloja la articulación del brazo.","gen":"a"},
  {"id":"grp_arm_humerus_{S}","r":4,"src":"Humerus\\.{s}","meshes":1,"tris":500,"set":null,"pivot":"pivot_shoulder_{S}","access":"direct","en":"Humerus","es":"Húmero {lado}","den":"The upper arm bone, from shoulder to elbow.","des":"Hueso del brazo, del hombro al codo.","gen":"o"},
  {"id":"grp_arm_radius_{S}","r":4,"src":"Radius\\.{s}","meshes":1,"tris":275,"set":"set_arm_forearm_{S}","pivot":"pivot_forearm_{S}","access":"direct","en":"Radius","es":"Radio {lado}","den":"Forearm bone on the thumb side; turns around the ulna.","des":"Hueso del antebrazo del lado del pulgar; gira alrededor del cúbito.","gen":"o"},
  {"id":"grp_arm_ulna_{S}","r":4,"src":"Ulna\\.{s}","meshes":1,"tris":275,"set":"set_arm_forearm_{S}","pivot":"pivot_elbow_{S}","access":"direct","en":"Ulna","es":"Cúbito {lado}","den":"Forearm bone on the little finger side; forms the elbow hinge.","des":"Hueso del antebrazo del lado del meñique; forma la bisagra del codo.","gen":"o"},
  {"id":"grp_hand_scaphoid_{S}","r":5,"src":"Scaphoid bone\\.{s}","meshes":1,"tris":60,"set":"set_hand_{S}","pivot":"pivot_wrist_{S}","access":"near","en":"Scaphoid","es":"Escafoides {lado}","den":"Wrist bone at the base of the thumb side.","des":"Hueso del carpo en la base del lado del pulgar.","gen":"o"},
  {"id":"grp_hand_lunate_{S}","r":5,"src":"Lunate bone\\.{s}","meshes":1,"tris":60,"set":"set_hand_{S}","pivot":"pivot_wrist_{S}","access":"near","en":"Lunate","es":"Semilunar {lado}","den":"Moon-shaped wrist bone that meets the radius.","des":"Hueso del carpo con forma de media luna, en contacto con el radio.","gen":"o"},
  {"id":"grp_hand_triquetrum_{S}","r":5,"src":"Triquetrum bone\\.{s}","meshes":1,"tris":60,"set":"set_hand_{S}","pivot":"pivot_wrist_{S}","access":"near","en":"Triquetrum","es":"Piramidal {lado}","den":"Wrist bone on the little finger side.","des":"Hueso del carpo del lado del meñique.","gen":"o"},
  {"id":"grp_hand_pisiform_{S}","r":5,"src":"Pisiform bone\\.{s}","meshes":1,"tris":60,"set":"set_hand_{S}","pivot":"pivot_wrist_{S}","access":"near","en":"Pisiform","es":"Pisiforme {lado}","den":"Pea-shaped bone inside a wrist tendon.","des":"Hueso con forma de guisante dentro de un tendón de la muñeca.","gen":"o"},
  {"id":"grp_hand_trapezium_{S}","r":5,"src":"Trapezium bone\\.{s}","meshes":1,"tris":60,"set":"set_hand_{S}","pivot":"pivot_wrist_{S}","access":"near","en":"Trapezium","es":"Trapecio {lado}","den":"Saddle-shaped base that gives the thumb its freedom.","des":"Base en silla de montar que da libertad al pulgar.","gen":"o"},
  {"id":"grp_hand_trapezoid_{S}","r":5,"src":"Trapezoid bone\\.{s}","meshes":1,"tris":60,"set":"set_hand_{S}","pivot":"pivot_wrist_{S}","access":"near","en":"Trapezoid","es":"Trapezoide {lado}","den":"Small wedge that supports the index finger.","des":"Pequeña cuña que apoya el dedo índice.","gen":"o"},
  {"id":"grp_hand_capitate_{S}","r":5,"src":"Capitate bone\\.{s}","meshes":1,"tris":60,"set":"set_hand_{S}","pivot":"pivot_wrist_{S}","access":"near","en":"Capitate","es":"Grande {lado}","den":"Largest wrist bone, at the center of wrist motion.","des":"El mayor hueso del carpo, en el centro del movimiento de la muñeca.","gen":"o"},
  {"id":"grp_hand_hamate_{S}","r":5,"src":"Hamate bone\\.{s}","meshes":1,"tris":60,"set":"set_hand_{S}","pivot":"pivot_wrist_{S}","access":"near","en":"Hamate","es":"Ganchoso {lado}","den":"Wrist bone with a small hook on the palm side.","des":"Hueso del carpo con un pequeño gancho hacia la palma.","gen":"o"},
  {"id":"grp_hand_mc1_{S}","r":5,"src":"First metacarpal bone\\.{s}","meshes":1,"tris":80,"set":"set_hand_{S}","pivot":"pivot_thumb_cmc_{S}","access":"near","en":"Metacarpal 1","es":"Metacarpiano I {lado}","den":"Palm bone of the thumb, the most mobile of the five.","des":"Hueso de la palma del pulgar, el más móvil de los cinco.","gen":"o"},
  {"id":"grp_hand_mc{k}_{S}","r":5,"src":"{o} metacarpal bone\\.{s}","meshes":1,"tris":80,"set":"set_hand_{S}","pivot":"pivot_wrist_{S}","access":"near","en":"Metacarpal {k}","es":"Metacarpiano {R} {lado}","den":"Palm bone that connects the wrist to a finger.","des":"Hueso de la palma que conecta la muñeca con un dedo.","gen":"o","each":[{"k":2,"o":"Second","R":"II"},{"k":3,"o":"Third","R":"III"},{"k":4,"o":"Fourth","R":"IV"},{"k":5,"o":"Fifth","R":"V"}]},
  {"id":"grp_hand_d{k}_proximal_{S}","r":5,"src":"Proximal phalanx of {o} finger of hand\\.{s}","meshes":1,"tris":52,"set":"set_hand_{S}","pivot":"pivot_thumb_mcp_{S}","access":"near","en":"{f} Proximal Phalanx","es":"Falange proximal {lado} del {d}","den":"First bone of the thumb, next to the palm.","des":"Primer hueso del pulgar, junto a la palma.","gen":"a","each":[{"k":1,"o":"first","f":"Thumb","d":"pulgar"}]},
  {"id":"grp_hand_d{k}_proximal_{S}","r":5,"src":"Proximal phalanx of {o} finger of hand\\.{s}","meshes":1,"tris":52,"set":"set_hand_{S}","pivot":"pivot_finger_{k}_mcp_{S}","access":"near","en":"{f} Proximal Phalanx","es":"Falange proximal {lado} del {d}","den":"First finger bone; moves at the knuckle.","des":"Primer hueso del dedo; se mueve en el nudillo.","gen":"a","each":[{"k":2,"o":"second","f":"Index","d":"índice"},{"k":3,"o":"third","f":"Middle","d":"medio"},{"k":4,"o":"fourth","f":"Ring","d":"anular"},{"k":5,"o":"fifth","f":"Little","d":"meñique"}]},
  {"id":"grp_hand_d{k}_middle_{S}","r":5,"src":"Middle phalanx of {o} finger of hand\\.{s}","meshes":1,"tris":40,"set":"set_hand_{S}","pivot":"pivot_finger_{k}_pip_{S}","access":"near","en":"{f} Middle Phalanx","es":"Falange media {lado} del {d}","den":"Middle finger segment; the thumb has none.","des":"Segmento medio del dedo; el pulgar no lo tiene.","gen":"a","each":[{"k":2,"o":"second","f":"Index","d":"índice"},{"k":3,"o":"third","f":"Middle","d":"medio"},{"k":4,"o":"fourth","f":"Ring","d":"anular"},{"k":5,"o":"fifth","f":"Little","d":"meñique"}]},
  {"id":"grp_hand_d{k}_distal_{S}","r":5,"src":"Distal phalanx of {o} finger of hand\\.{s}","meshes":1,"tris":40,"set":"set_hand_{S}","pivot":"pivot_thumb_ip_{S}","access":"near","en":"{f} Distal Phalanx","es":"Falange distal {lado} del {d}","den":"Tip of the thumb; supports the nail.","des":"Punta del pulgar; sostiene la uña.","gen":"a","each":[{"k":1,"o":"first","f":"Thumb","d":"pulgar"}]},
  {"id":"grp_hand_d{k}_distal_{S}","r":5,"src":"Distal phalanx of {o} finger of hand\\.{s}","meshes":1,"tris":40,"set":"set_hand_{S}","pivot":"pivot_finger_{k}_dip_{S}","access":"near","en":"{f} Distal Phalanx","es":"Falange distal {lado} del {d}","den":"Fingertip bone; supports the nail.","des":"Hueso de la punta del dedo; sostiene la uña.","gen":"a","each":[{"k":2,"o":"second","f":"Index","d":"índice"},{"k":3,"o":"third","f":"Middle","d":"medio"},{"k":4,"o":"fourth","f":"Ring","d":"anular"},{"k":5,"o":"fifth","f":"Little","d":"meñique"}]},
  {"id":"grp_pelvis_hip_{S}","r":6,"src":"Hip bone\\.{s}","meshes":1,"tris":3400,"set":null,"pivot":null,"access":"direct","en":"Hip Bone","es":"Coxal {lado}","den":"Joins the trunk to the leg and holds the hip socket.","des":"Une el tronco con la pierna y aloja la cavidad de la cadera.","gen":"o","note":["Typically wider and more flared in females, with a broader pubic arch.","Suele ser más ancho y abierto en mujeres, con un arco púbico más amplio."]},
  {"id":"grp_pelvis_sacrum_bone","r":6,"src":"Sacrum","meshes":1,"tris":2000,"set":"set_pelvis_sacrum","pivot":null,"access":"direct","en":"Sacrum","es":"Sacro","den":"Five fused vertebrae that lock the spine to the pelvis.","des":"Cinco vértebras fusionadas que unen la columna a la pelvis.","also":[2],"note":["Tends to be shorter and wider in females.","Tiende a ser más corto y ancho en mujeres."]},
  {"id":"grp_pelvis_coccyx","r":6,"src":"Coccyx","meshes":1,"tris":200,"set":"set_pelvis_sacrum","pivot":null,"access":"near","en":"Coccyx","es":"Cóccix","den":"The tailbone, the last segment of the spine.","des":"La rabadilla, el último segmento de la columna.","also":[2]},
  {"id":"grp_leg_femur_{S}","r":7,"src":"Femur\\.{s}","meshes":1,"tris":900,"set":null,"pivot":"pivot_hip_{S}","access":"direct","en":"Femur","es":"Fémur {lado}","den":"The thigh bone, the longest in the body.","des":"Hueso del muslo, el más largo del cuerpo.","gen":"o","note":["Tends to be shorter and slimmer in females, with a smaller head.","Tiende a ser más corto y fino en mujeres, con la cabeza más pequeña."]},
  {"id":"grp_leg_patella_{S}","r":7,"src":"Patella\\.{s}","meshes":1,"tris":100,"set":null,"pivot":"pivot_patella_{S}","access":"direct","en":"Patella","es":"Rótula {lado}","den":"The kneecap, which improves thigh muscle leverage.","des":"Mejora la palanca de los músculos del muslo.","gen":"a"},
  {"id":"grp_leg_tibia_{S}","r":7,"src":"Tibia\\.{s}","meshes":1,"tris":430,"set":"set_leg_tibia_fibula_{S}","pivot":"pivot_knee_{S}","access":"direct","en":"Tibia","es":"Tibia {lado}","den":"The shin bone; bears most of the body weight.","des":"Hueso de la espinilla; soporta casi todo el peso del cuerpo.","gen":"a"},
  {"id":"grp_leg_fibula_{S}","r":7,"src":"Fibula\\.{s}","meshes":1,"tris":220,"set":"set_leg_tibia_fibula_{S}","pivot":"pivot_knee_{S}","access":"near","en":"Fibula","es":"Peroné {lado}","den":"Slender outer leg bone that steadies the ankle.","des":"Hueso fino y externo de la pierna que estabiliza el tobillo.","gen":"o"},
  {"id":"grp_foot_talus_{S}","r":8,"src":"Talus\\.{s}","meshes":1,"tris":170,"set":"set_foot_{S}","pivot":"pivot_ankle_{S}","access":"near","en":"Talus","es":"Astrágalo {lado}","den":"Links the leg to the foot at the ankle.","des":"Une la pierna con el pie en el tobillo.","gen":"o"},
  {"id":"grp_foot_calcaneus_{S}","r":8,"src":"Calcaneus\\.{s}","meshes":1,"tris":200,"set":"set_foot_{S}","pivot":"pivot_subtalar_{S}","access":"direct","en":"Calcaneus","es":"Calcáneo {lado}","den":"The heel bone, first to meet the ground.","des":"Hueso del talón, el primero en tocar el suelo.","gen":"o"},
  {"id":"grp_foot_navicular_{S}","r":8,"src":"Navicular bone\\.{s}","meshes":1,"tris":80,"set":"set_foot_{S}","pivot":"pivot_subtalar_{S}","access":"near","en":"Navicular","es":"Navicular {lado}","den":"Boat-shaped bone at the top of the inner arch.","des":"Hueso con forma de barca en lo alto del arco interno.","gen":"o"},
  {"id":"grp_foot_cuboid_{S}","r":8,"src":"Cuboid bone\\.{s}","meshes":1,"tris":80,"set":"set_foot_{S}","pivot":"pivot_subtalar_{S}","access":"near","en":"Cuboid","es":"Cuboides {lado}","den":"Cube-shaped bone on the outer side of the foot.","des":"Hueso con forma de cubo en el lado externo del pie.","gen":"o"},
  {"id":"grp_foot_cuneiform_medial_{S}","r":8,"src":"Medial cuneiform bone\\.{s}","meshes":1,"tris":60,"set":"set_foot_{S}","pivot":"pivot_subtalar_{S}","access":"near","en":"Medial Cuneiform","es":"Cuneiforme medial {lado}","den":"Largest wedge bone; supports the big toe side.","des":"La mayor de las cuñas; apoya el lado del dedo gordo.","gen":"o"},
  {"id":"grp_foot_cuneiform_intermediate_{S}","r":8,"src":"Intermediate cuneiform bone\\.{s}","meshes":1,"tris":60,"set":"set_foot_{S}","pivot":"pivot_subtalar_{S}","access":"near","en":"Intermediate Cuneiform","es":"Cuneiforme intermedio {lado}","den":"Smallest wedge bone; locks the second metatarsal.","des":"La cuña más pequeña; encaja el segundo metatarsiano.","gen":"o"},
  {"id":"grp_foot_cuneiform_lateral_{S}","r":8,"src":"Lateral cuneiform bone\\.{s}","meshes":1,"tris":60,"set":"set_foot_{S}","pivot":"pivot_subtalar_{S}","access":"near","en":"Lateral Cuneiform","es":"Cuneiforme lateral {lado}","den":"Wedge bone that supports the third metatarsal.","des":"Cuña que apoya el tercer metatarsiano.","gen":"o"},
  {"id":"grp_foot_mt{k}_{S}","r":8,"src":"{o} metatarsal bone\\.{s}","meshes":1,"tris":62,"set":"set_foot_{S}","pivot":"pivot_subtalar_{S}","access":"near","en":"Metatarsal {k}","es":"Metatarsiano {R} {lado}","den":"Long foot bone that forms the arch and the ball of the foot.","des":"Hueso largo del pie que forma el arco y el antepié.","gen":"o","each":[{"k":1,"o":"First","R":"I"},{"k":2,"o":"Second","R":"II"},{"k":3,"o":"Third","R":"III"},{"k":4,"o":"Fourth","R":"IV"},{"k":5,"o":"Fifth","R":"V"}]},
  {"id":"grp_foot_sesamoids_{S}","r":8,"src":"Sesamoid bones of foot\\.{s}","meshes":1,"tris":30,"set":"set_foot_{S}","pivot":"pivot_subtalar_{S}","access":"list","en":"Foot Sesamoids","es":"Sesamoideos del pie {lado}","den":"Two pea-sized bones under the big toe joint.","des":"Dos huesos pequeños bajo la articulación del dedo gordo.","gen":"os"},
  {"id":"grp_foot_d{k}_proximal_{S}","r":8,"src":"Proximal phalanx of {o} finger of foot\\.{s}","meshes":1,"tris":36,"set":"set_foot_{S}","pivot":"pivot_toe_{k}_mtp_{S}","access":"near","en":"{f} Proximal Phalanx","es":"Falange proximal {lado} del {d} del pie","den":"First toe bone; bends as you push off.","des":"Primer hueso del dedo; se dobla al impulsar el paso.","gen":"a","each":[{"k":1,"o":"first","f":"Big Toe","d":"dedo gordo"},{"k":2,"o":"second","f":"Second Toe","d":"segundo dedo"},{"k":3,"o":"third","f":"Third Toe","d":"tercer dedo"},{"k":4,"o":"fourth","f":"Fourth Toe","d":"cuarto dedo"},{"k":5,"o":"fifth","f":"Little Toe","d":"dedo pequeño"}]},
  {"id":"grp_foot_d{k}_middle_{S}","r":8,"src":"Middle phalanx of {o} finger of foot\\.{s}","meshes":1,"tris":24,"set":"set_foot_{S}","pivot":"pivot_toe_{k}_pip_{S}","access":"near","en":"{f} Middle Phalanx","es":"Falange media {lado} del {d} del pie","den":"Short middle toe segment; the big toe has none.","des":"Segmento medio y corto; el dedo gordo no lo tiene.","gen":"a","each":[{"k":2,"o":"second","f":"Second Toe","d":"segundo dedo"},{"k":3,"o":"third","f":"Third Toe","d":"tercer dedo"},{"k":4,"o":"fourth","f":"Fourth Toe","d":"cuarto dedo"},{"k":5,"o":"fifth","f":"Little Toe","d":"dedo pequeño"}]},
  {"id":"grp_foot_d{k}_distal_{S}","r":8,"src":"Distal phalanx of {o} finger of foot\\.{s}","meshes":1,"tris":24,"set":"set_foot_{S}","pivot":"pivot_toe_1_ip_{S}","access":"near","en":"{f} Distal Phalanx","es":"Falange distal {lado} del {d} del pie","den":"Tip of the big toe; supports the nail.","des":"Punta del dedo gordo; sostiene la uña.","gen":"a","each":[{"k":1,"o":"first","f":"Big Toe","d":"dedo gordo"}]},
  {"id":"grp_foot_d{k}_distal_{S}","r":8,"src":"Distal phalanx of {o} finger of foot\\.{s}","meshes":1,"tris":24,"set":"set_foot_{S}","pivot":"pivot_toe_{k}_dip_{S}","access":"near","en":"{f} Distal Phalanx","es":"Falange distal {lado} del {d} del pie","den":"Tip of the toe; supports the nail.","des":"Punta del dedo; sostiene la uña.","gen":"a","each":[{"k":2,"o":"second","f":"Second Toe","d":"segundo dedo"},{"k":3,"o":"third","f":"Third Toe","d":"tercer dedo"},{"k":4,"o":"fourth","f":"Fourth Toe","d":"cuarto dedo"},{"k":5,"o":"fifth","f":"Little Toe","d":"dedo pequeño"}]},
  {"id":"grp_disc_{a}_{b}","r":9,"src":"(Intervertebral disc|Nucleus pulposus) {a}-{b}","meshes":2,"tris":72,"set":"set_joint_intervertebral_discs","pivot":"{pv}","access":"near","en":"Disc {a}–{b}","es":"Disco {a}–{b}","den":"Cushion between two vertebrae, with a soft nucleus inside.","des":"Almohadilla entre dos vértebras, con un núcleo blando dentro.","also":[2],"each":[{"a":"C2","b":"C3","pv":"pivot_disc_C2_C3"},{"a":"C3","b":"C4","pv":"pivot_disc_C3_C4"},{"a":"C4","b":"C5","pv":"pivot_disc_C4_C5"},{"a":"C5","b":"C6","pv":"pivot_disc_C5_C6"},{"a":"C6","b":"C7","pv":"pivot_disc_C6_C7"},{"a":"C7","b":"T1","pv":"pivot_disc_C7_T1"},{"a":"T1","b":"T2","pv":"pivot_spine_T10_T11"},{"a":"T2","b":"T3","pv":"pivot_spine_T10_T11"},{"a":"T3","b":"T4","pv":"pivot_spine_T10_T11"},{"a":"T4","b":"T5","pv":"pivot_spine_T10_T11"},{"a":"T5","b":"T6","pv":"pivot_spine_T10_T11"},{"a":"T6","b":"T7","pv":"pivot_spine_T10_T11"},{"a":"T7","b":"T8","pv":"pivot_spine_T10_T11"},{"a":"T8","b":"T9","pv":"pivot_spine_T10_T11"},{"a":"T9","b":"T10","pv":"pivot_spine_T10_T11"},{"a":"T10","b":"T11","pv":"pivot_disc_T10_T11"},{"a":"T11","b":"T12","pv":"pivot_disc_T11_T12"},{"a":"T12","b":"L1","pv":"pivot_disc_T12_L1"},{"a":"L1","b":"L2","pv":"pivot_disc_L1_L2"},{"a":"L2","b":"L3","pv":"pivot_disc_L2_L3"},{"a":"L3","b":"L4","pv":"pivot_disc_L3_L4"},{"a":"L4","b":"L5","pv":"pivot_disc_L4_L5"},{"a":"L5","b":"S1","pv":"pivot_disc_L5_S1"}]},
  {"id":"grp_costal_cartilage_{kk}_{S}","r":9,"src":"Costal cartilage of {o} rib\\.{s}","meshes":1,"tris":55,"set":"set_joint_costal_cartilages","pivot":"pivot_rib_{kk}_{S}","access":"near","en":"Costal Cartilage {k}","es":"Cartílago costal {k} {lado}","den":"Flexible link between this rib and the sternum.","des":"Unión flexible entre esta costilla y el esternón.","gen":"o","also":[3],"each":[{"k":1,"kk":"01","o":"first"},{"k":2,"kk":"02","o":"second"},{"k":3,"kk":"03","o":"third"},{"k":4,"kk":"04","o":"fourth"},{"k":5,"kk":"05","o":"fifth"},{"k":6,"kk":"06","o":"sixth"},{"k":7,"kk":"07","o":"seventh"}]},
  {"id":"grp_costal_cartilage_{kk}_{S}","r":9,"src":"Costal cartilage of {o} rib\\.{s}","meshes":1,"tris":55,"set":"set_joint_costal_cartilages","pivot":"pivot_rib_{kk}_{S}","access":"near","en":"Costal Cartilage {k}","es":"Cartílago costal {k} {lado}","den":"Flexible link that joins the cartilage above.","des":"Unión flexible con el cartílago superior.","gen":"o","also":[3],"each":[{"k":8,"kk":"08","o":"eighth"},{"k":9,"kk":"09","o":"ninth"},{"k":10,"kk":"10","o":"tenth"}]},
  {"id":"grp_joint_glenoid_labrum_{S}","r":9,"src":"Glenoid labrum\\.{s}","meshes":1,"tris":60,"set":"set_joint_shoulder","pivot":"pivot_acromioclavicular_{S}","access":"near","en":"Glenoid Labrum","es":"Rodete glenoideo {lado}","den":"Rim that deepens the shoulder socket.","des":"Borde que amplía la cavidad del hombro.","gen":"o","also":[4]},
  {"id":"grp_joint_ac_disc_{S}","r":9,"src":"Articular disc of acromioclavicular joint\\.{s}","meshes":1,"tris":30,"set":"set_joint_shoulder","pivot":"pivot_sternoclavicular_{S}","access":"list","en":"Acromioclavicular Disc","es":"Disco acromioclavicular {lado}","den":"Small pad between collarbone and shoulder blade.","des":"Pequeña almohadilla entre la clavícula y la escápula.","gen":"o","also":[4]},
  {"id":"grp_joint_sc_disc_{S}","r":9,"src":"Articular disc of sternoclavicular joint\\.{s}","meshes":1,"tris":30,"set":"set_joint_shoulder","pivot":"pivot_sternoclavicular_{S}","access":"list","en":"Sternoclavicular Disc","es":"Disco esternoclavicular {lado}","den":"Small pad between collarbone and breastbone.","des":"Pequeña almohadilla entre la clavícula y el esternón.","gen":"o","also":[4]},
  {"id":"grp_joint_hip_labrum_{S}","r":9,"src":"Acetabular labrum\\.{s}","meshes":1,"tris":80,"set":"set_joint_hip_labrum","pivot":null,"access":"near","en":"Hip Labrum","es":"Rodete acetabular {lado}","den":"A rim that deepens and seals the hip socket.","des":"Un borde que amplía y sella la cavidad de la cadera.","gen":"o","also":[6]},
  {"id":"grp_joint_meniscus_medial_{S}","r":9,"src":"Medial meniscus\\.{s}","meshes":1,"tris":40,"set":"set_joint_knee_menisci","pivot":"pivot_knee_{S}","access":"near","en":"Medial Meniscus","es":"Menisco medial {lado}","den":"Inner pad that spreads load between femur and tibia.","des":"Almohadilla interna que reparte la carga entre fémur y tibia.","gen":"o","also":[7]},
  {"id":"grp_joint_meniscus_lateral_{S}","r":9,"src":"Lateral meniscus\\.{s}","meshes":1,"tris":40,"set":"set_joint_knee_menisci","pivot":"pivot_knee_{S}","access":"near","en":"Lateral Meniscus","es":"Menisco lateral {lado}","den":"Outer pad that spreads load between femur and tibia.","des":"Almohadilla externa que reparte la carga entre fémur y tibia.","gen":"o","also":[7]},
  {"id":"grp_joint_pubic_symphysis","r":9,"src":"Interpubic disc","meshes":1,"tris":56,"set":"set_joint_pelvic_symphyses","pivot":null,"access":"near","en":"Pubic Symphysis Disc","es":"Disco interpúbico","den":"Cartilage that joins both hip bones at the front.","des":"Cartílago que une los dos coxales por delante.","also":[6]},
  {"id":"grp_joint_sacrococcygeal","r":9,"src":"Sacrococcygeal symphysis","meshes":1,"tris":24,"set":"set_joint_pelvic_symphyses","pivot":null,"access":"list","en":"Sacrococcygeal Joint","es":"Sínfisis sacrococcígea","den":"Cartilage between sacrum and tailbone.","des":"Cartílago entre el sacro y el cóccix.","also":[6]},
  {"id":"grp_joint_tmj_disc_{S}","r":9,"src":"Articular disc of temporomandibular joint\\.{s}","meshes":1,"tris":30,"set":"set_joint_tmj_discs","pivot":"pivot_tmj_glide","access":"list","en":"Jaw Joint Disc","es":"Disco temporomandibular {lado}","den":"Pad that smooths the movement of the jaw.","des":"Almohadilla que suaviza el movimiento de la mandíbula.","gen":"o","also":[1]}
 ]
}
```

### 8.3 Cómo se llega a cada hueso

A 110 cm el objetivo cómodo mínimo es de 4 cm [Oficial] y un carpiano mide unos 2 cm. Agrandar su collider taparía a los vecinos. Por eso hay **tres caminos**, y **toda** unidad se alcanza al menos por el segundo:

| Camino | Cómo | Para |
|---|---|---|
| 1. Pinch directo | Apuntar al hueso | `direct` (49) desde lejos; `near` (205) de cerca o con la región activa |
| 2. Lista `Bones` | `Regions` → región → `Bones` → conjunto → hueso | **Las 271**, incluidas las `list` (17), que están ocultas o son diminutas |
| 3. Vecinos en la tarjeta | `◀` y `▶` | Recorrer un conjunto en el orden del catálogo |

**Panel `Bones` (`PartsPanel`)**

- Sustituye al dock en el mismo lugar, igual que `Regions`: **nunca hay dos paneles**.
- Rejilla de 3 × 3 botones de 11.4 × 4.6 cm, con `Back`, `◀ página ▶` y el título de la región.
- Primer nivel: los conjuntos de la región y las unidades sin conjunto. Segundo nivel: `Select all` y las unidades del conjunto.
- Aparecen las unidades propias de la región y las de `alsoShownInRegionIds`.
- Los botones se reutilizan entre páginas; no se crean 271.

**Selección de unidad o conjunto.** `selectedGroupId` admite un ID `grp_*` o `set_*`. La tarjeta de una unidad ofrece `Whole group` si pertenece a un conjunto. En Side-by-Side el resaltado cian aparece en los mismos ID de ambos esqueletos.

**Huesos ocultos.** Seleccionar una unidad `list` cubierta por otras oculta temporalmente las que la tapan, según `revealHides`. Se restauran al cambiar la selección:

| Seleccionada | Se ocultan |
|---|---|
| `grp_skull_ethmoid`, `grp_skull_vomer`, `grp_skull_lacrimal_*`, `grp_skull_concha_*`, `grp_skull_palatine_*` | Frontal, nasales, maxilares, cigomáticos y dientes superiores |
| `grp_joint_tmj_disc_*` | Cigomático del mismo lado |
| Las demás `list` | Nada: se ven al acercarse |

**Colliders**

- De 1 a 4 cajas por unidad, ajustadas al hueso, con 0.2 cm de margen y **1.2 cm** como lado mínimo. Costillas y clavículas usan varias; nunca colliders de malla.
- Se crean como hijos del nodo `grp_*`, que cuelga de su pivote: **siguen al hueso movido** sin código adicional.
- Solo están activos los de las unidades visibles y dentro del filtro. Los de unidades `list` se activan solo si su región está aislada.
- **Desempate.** Si el rayo cruza varias cajas a menos de 2 cm de profundidad, gana la unidad cuyo centro esté más cerca del rayo en ángulo, no la primera caja. Es una función pura, `resolvePick()`, que se puede probar sin escena.

**Filtro por región.** La regla de 2.7 no cambia y ahora evalúa 271 unidades. `isolate` desactiva nodos `grp_*`, **nunca** nodos `pivot_*`: si se apagara un pivote desaparecería toda la extremidad.

### 8.4 Marco, signos y pose de reposo

**Marco:** el local de la raíz del esqueleto, el mismo en Lens Studio y en los GLB: +X izquierda del cuerpo, +Y arriba, +Z frente. Centros en cm.

**Signo:** regla de la mano derecha alrededor de `axis`. El eje se guarda orientado para que **positivo sea siempre el primer movimiento del nombre**:

| Movimiento positivo | Eje, lado izquierdo | Lado derecho |
|---|---|---|
| Flexión de tronco y cuello; apertura de la mandíbula | +X | — |
| Inclinación hacia la izquierda | −Z | — |
| Rotación hacia la izquierda | +Y | — |
| Flexión de hombro, muñeca y cadera | −X | −X |
| Abducción de hombro y cadera; desviación radial | +Z | −Z |
| Rotación externa de cadera | +Y | −Y |
| Flexión de codo, dedos, rodilla y dedos del pie; dorsiflexión; pronación; inversión | Eje oblicuo medido, en 8.6 | Espejo |

Espejo: un centro o traslación pasa de `(x, y, z)` a `(−x, y, z)`; un **eje** pasa de `(x, y, z)` a `(x, −y, −z)`. El modelo es simétrico: los centros medidos en ambos lados coincidieron a 0.01 cm.

**La pose de reposo no es el cero anatómico [Medido v2].** Los codos están flexionados unos 15°, los brazos separados 12°, los antebrazos en supinación y los dedos algo doblados. Por eso:

- `min`, `max` y `default` son grados **relativos al reposo**. `default` = 0 en todos los movimientos, y Reset Pose significa volver a 0.
- `anatomicalAtRest` es el ángulo anatómico del reposo. La tarjeta muestra `valor + anatomicalAtRest`.
- Ejemplo: codo `min` −15, `max` 135, reposo 15 → la tarjeta va de 0° a 150°.

### 8.5 Jerarquía de pivotes

```
Skeleton_<Sex>_Root
├── grp_* fijos (8): coxales, sacro, cóccix, rodetes de cadera, sínfisis
├── pivot_spine_L5_S1 → L4_L5 → L3_L4 → L2_L3 → L1_L2 → T12_L1 → T11_T12 → T10_T11
│       cada nivel lleva su vértebra superior;  pivot_disc_* es hermano y lleva el disco
│       └── [T10_T11 = bloque torácico: T1–T10, sus discos internos]
│            ├── pivot_rib_01..10_<S>          costilla + su cartílago
│            ├── pivot_sternum                 manubrio, cuerpo, xifoides
│            │    └── pivot_sternoclavicular_<S>        clavícula
│            │         └── pivot_acromioclavicular_<S>  escápula, rodete
│            │              └── pivot_shoulder_<S>      húmero
│            │                   └── pivot_elbow_<S>    cúbito
│            │                        └── pivot_forearm_<S>   radio
│            │                             └── pivot_wrist_<S>     carpo, metacarpianos II–V
│            │                                  ├── pivot_thumb_cmc → mcp → ip
│            │                                  └── pivot_finger_<2..5>_mcp → pip → dip
│            └── pivot_spine_C7_T1 → C6_C7 → … → C1_C2 → C0_C1
│                      └── [C0_C1 = cabeza: cráneo, cara, dientes superiores]
│                           └── pivot_tmj_glide (discos) → pivot_tmj (mandíbula, dientes inferiores)
│            (pivot_rib_11 cuelga de T11_T12;  pivot_rib_12, de T12_L1;  el hioides, de C3_C4)
└── pivot_hip_<S>                              fémur
     ├── pivot_patella_<S>                     rótula
     └── pivot_knee_<S>                        tibia, peroné, meniscos
          └── pivot_ankle_<S>                  astrágalo
               └── pivot_subtalar_<S>          resto del tarso, metatarso, sesamoideos
                    ├── pivot_toe_1_mtp → ip
                    └── pivot_toe_<2..5>_mtp → pip → dip
```

**Reglas del nodo**

1. Los pivotes son objetos vacíos: **0 triángulos**. Los huesos son siempre **hojas**; un hueso nunca es padre de otro nodo.
2. Traslación del pivote = `centro − centro del pivote padre`, con rotación identidad y escala 1.
3. Traslación de la malla = `−centro` de su pivote. Así **los vértices siguen en coordenadas de la raíz**, como en v1, y la suma de traslaciones en reposo es cero. `glb_bounds`, alturas y suelo se comprueban igual que antes. En la simulación el error de reposo fue 0.0.
4. Los nombres son idénticos en ambos GLB. Los pivotes de una articulación con un solo eje se llaman `pivot_<articulación>`; los de cadena añaden el nivel.
5. En el GLB las traslaciones están en **metros**. Lens Studio inserta un nodo ×100 al importar. En ejecución solo se escriben rotaciones locales; las traslaciones de 8.6 están en cm y se dividen entre la escala de mundo del padre.

**Decisiones de diseño [Diseño]**

- **Tórax rígido.** T1–T10 se mueven en bloque. Si cada vértebra girara por separado, las costillas se despegarían del esternón. La flexión del tronco se reparte entre los 8 niveles de L5-S1 a T10-T11.
- **Discos a media rotación.** Cada `pivot_disc_*` gira la mitad que su nivel, para que el disco no atraviese las vértebras.
- **La pelvis no se mueve.** Todo parte de ella hacia arriba y hacia abajo, y el esqueleto sigue anclado al suelo.
- **Respirar no es escalar.** Escalar costillas rompería el 1:1. Se giran y el esternón se traslada.

**Cómo se calcula cada centro (`fit`)**

| `fit` | Método, sobre el maestro masculino |
|---|---|
| `sphere_head`, `sphere_capitate_head`, `sphere_proximal_head`, `sphere_occipital_condyles` | Esfera por mínimos cuadrados sobre los vértices del hueso proximal situados a la distancia mínima + 2.5 mm del hueso vecino |
| `cylinder_condyles`, `cylinder_trochlea`, `cylinder_talar_dome` | Cilindros coaxiales sobre la envolvente articular; dan centro y eje. RMS de 0.3, 0.5 y 0.3 mm **[Medido v2]** |
| `disc_centroid`, `contact_centroid`, `radial_head_centroid` | Media de los vértices del disco, del contacto o del centímetro superior del radio |
| `condyle_midpoint`, `sc_midpoint` | Punto medio entre los centros izquierdo y derecho |
| `dens` | Media del centímetro superior del diente del axis |
| `rib_head_contact` | Contacto más medial entre costilla y vértebra |
| `same_as_knee` | El de la rodilla |

El centro **femenino** se obtiene con una transformación de semejanza ajustada entre los mismos índices de vértice de la zona articular en ambos maestros. No se multiplica por S: la pelvis y los hombros tienen deformación propia. La tabla de 8.8 da los valores de ambos sexos **[Medido v2]**. Codex los recalcula y debe coincidir a **±0.3 cm**.

### 8.6 Movimientos y rangos

Los rangos son **[Referencia]**, del tipo de las normas de la AAOS. ✓ = coincide con una fuente secundaria consultada el 26-dic-2026. ◇ = las fuentes difieren. Sin marca = conocimiento general, pendiente de contrastar. **No se pudo abrir la publicación original de la AAOS.** Detalles en 8.14.

"Animado" es lo que recorre la Lens, relativo al reposo. Siempre queda **dentro** de la referencia.

| Articulación | Movimiento (+ / −) | Referencia | Reposo | **Animado** | Velocidad | Pivotes |
|---|---|---|---:|---:|---:|---|
| Mandíbula | Apertura | 40–50 mm entre incisivos ✓ | 0 | **0 a 30°** (47 mm) | 25°/s | `tmj`, `tmj_glide` |
| | Protrusión | 7–10 mm | 0 | **0 a 6 mm** | 6 mm/s | `tmj_glide`, `tmj` |
| Cuello | Flexión / extensión | 45 / 45° ✓ | 0 | **−45 a 45°** | 25°/s | 8 niveles C7-T1 a C0-C1 |
| | Inclinación lateral | 45° por lado ✓ | 0 | **−45 a 45°** | 25°/s | ídem |
| | Rotación | 60° por lado ✓◇ (otra fuente: 80) | 0 | **−60 a 60°** | 30°/s | ídem |
| Tronco (toracolumbar) | Flexión / extensión | 80 / 25° ◇ (otra fuente: 90) | 0 | **−25 a 80°** | 20°/s | 8 niveles L5-S1 a T10-T11 |
| | Inclinación lateral | 35° por lado | 0 | **−35 a 35°** | 20°/s | ídem |
| | Rotación | 45° por lado | 0 | **−17 a 17°** (a) | 15°/s | ídem |
| Caja torácica | Respiración | Sin norma angular | 0 | **0 a 100 %** (b) | 40 %/s | 24 `rib`, `sternum` |
| Hombro | Flexión / extensión | 180 / 60° ✓ | 0 | **−60 a 170°** (c) | 45°/s | `sternoclavicular`, `acromioclavicular`, `shoulder` |
| | Abducción / aducción | 180 / 0° ◇ (otra fuente: 150) | 12° | **−12 a 168°** | 45°/s | ídem |
| | Rotación externa / interna | 90 / 70° | 0 | **−70 a 90°** | 45°/s | `shoulder` |
| Codo | Flexión / extensión | 150 / 0° ✓ | 15° | **−15 a 135°** | 60°/s | `elbow` |
| Antebrazo | Pronación / supinación | 80 / 80° ✓ (pronación) | −80° | **0 a 160°** | 60°/s | `forearm` |
| Muñeca | Flexión / extensión | 80 / 70° ◇ (otra fuente: 70 / 60) | 0 | **−70 a 80°** | 45°/s | `wrist` |
| | Desviación radial / cubital | 20 / 30° | 0 | **−30 a 20°** | 30°/s | `wrist` |
| Pulgar | Flexión | CMC 15, MCP 50 ✓, IP 80° ✓ | MCP 23° | **0 a 80°** (IP) | 60°/s | `thumb_cmc`, `_mcp`, `_ip` |
| | Abducción | 60–70° ◇ | — | **0 a 40°** (d) | 45°/s | `thumb_cmc` |
| Dedos II a V | Flexión / extensión | MCP 90, PIP 100, DIP 70–90° ◇ (otra: 80 / 90 / 65) | MCP 10–15° | **hasta MCP 90, PIP 100, DIP 70** | 60°/s | `finger_<k>_mcp`, `_pip`, `_dip` |
| Cadera | Flexión / extensión | 120 / 30° ✓◇ (flexión, otra: 100) | 0 | **−30 a 120°** | 40°/s | `hip` |
| | Abducción / aducción | 45 / 30° | 0 | **−30 a 45°** | 40°/s | `hip` |
| | Rotación externa / interna | 45 / 45° | 0 | **−45 a 45°** | 40°/s | `hip` |
| Rodilla | Flexión / extensión | 135 / 0° ◇ (otra fuente: 150) | 0 | **0 a 135°** | 60°/s | `knee`, `patella` |
| Tobillo | Dorsiflexión / flexión plantar | 20 ✓ / 50° ◇ (otra: 40) | 0 | **−50 a 20°** | 35°/s | `ankle` |
| Retropié | Inversión / eversión | 35 / 15° | 0 | **−15 a 20°** (e) | 25°/s | `subtalar` |
| Dedos del pie | Flexión / extensión | Dedo gordo MTP 45 / 70° ✓; otros MTP 40 / 40° | 0 | **−70 a 45°** | 45°/s | 14 `toe_*` por pie |

Notas:

- (a) La mayor parte de la rotación del tronco ocurre entre T1 y T10, que aquí son un bloque. La tarjeta dice `Limited: rigid rib cage model`.
- (b) A 100 % el esternón sube 4 mm y avanza 2.6 mm; las costillas giran entre 1.0° y 3.7°. Es sutil a propósito.
- (c) Por encima de 170° el húmero entra más en la escápula.
- (d) El reposo ya incluye parte de la abducción y no se pudo medir su cero.
- (e) La cifra de 35° incluye el antepié, que aquí no se separa. Por encima de 20° el calcáneo entra 4.6 mm en el astrágalo.

**Recuento.** 32 articulaciones: 4 en la línea media y 14 por lado. 49 movimientos: 9 y 20 por lado. Dos macros: `mov_hand_grip_L` y `_R`.

### 8.7 Reglas de composición

**1. Interpolación.** Cada `drive` va de 0 a `atMax` cuando el valor va de 0 a `max`, y de 0 a `atMin` cuando va de 0 a `min`. Lineal en ambos tramos.

**2. Cadenas (`chain`).** El ángulo total se reparte según `spineWeights`: `ángulo_nivel = total · peso / suma`. Los pesos siguen el patrón conocido de movilidad por nivel (la rotación del cuello se concentra en C1-C2). Son [Diseño] y están por contrastar con White y Panjabi.

**3. Hombro (`frame: "thorax"`).** El rango clínico es del brazo respecto al tórax, no de la articulación aislada. La escápula aporta un tercio: `R_shoulder = (R_sc · R_ac)⁻¹ · R_objetivo`. Con 168° de abducción, la clavícula gira 14°, la escápula 42° y el resto lo hace el húmero.

**4. Rodilla (`curve`).** Una bisagra fija separa los huesos: la rótula quedaba a 21 mm del fémur a 135°. `curve` es una lista `[grados, rotación, [x, y, z] cm]` en el marco del fémur, interpolada linealmente. Mantiene la separación de reposo (0.5 mm en la tibia y 2.5 mm en la rótula) y la longitud del tendón rotuliano con un error máximo de 8.6 mm **[Medido v2]**. En el femenino las traslaciones se multiplican por 0.9551.

**5. Acompañantes (`companions`).** Un movimiento puede fijar el valor de otro, con `hold` (constante mientras dure) o con `atMin`/`atMax`. No se encadenan: el acompañante no activa a los suyos.

| Movimiento | Acompañante | Motivo |
|---|---|---|
| Flexión de cadera | Rodilla hasta 90° | Con la rodilla recta, 120° no es realista |
| Aducción de cadera | Flexión de cadera hasta 30° | Sin ella las piernas chocan a partir de unos 8° |
| Tobillo, retropié y dedos del pie | Cadera 55° y rodilla 50° | Con el pie apoyado, la flexión plantar lo hundía **11 cm bajo el suelo** |
| Rotación del hombro | Codo a 90° | Con el brazo recto casi no se ve |
| Cierre del puño | Los 4 dedos al máximo y el pulgar a 15° | Con más flexión, el pulgar atraviesa el índice |

Los `hold` entran y salen con una transición de 0.4 s antes y después del movimiento principal.

**6. Una sola pose.** El estado articular es `Map<movementId, valor>`. Es **el mismo mapa para ambos esqueletos**, así que la sincronía no depende de dos animaciones. Si dos movimientos comparten pivote, sus rotaciones se multiplican en el orden de `joints.json`. Todo valor se limita a `[min, max]` antes de aplicarse.

### 8.8 `joints.json`

Archivo nuevo: `scripts\blender\joints.json`. Se copia tal cual. `{S}` se expande a `L` y `R`, y `R` se obtiene con el espejo. `{LR}` en un mismo movimiento significa que actúan ambos lados a la vez. `pos` y `neg` son los nombres EN/ES de cada sentido; `ref`, `refStatus` y `limitNote` pasan al catálogo.

```json
{
 "schemaVersion":"2.0","units":"cm","mirror":"R: axis (x,-y,-z); center, translate, curve t (-x,y,z)","translationScale":{"male":1.0,"female":0.9551},
 "spineWeights":{"TL":{"levels":["L5_S1","L4_L5","L3_L4","L2_L3","L1_L2","T12_L1","T11_T12","T10_T11"],"flexext":[17,16,15,14,12,12,12,9],"lateral":[3,6,8,6,6,8,9,7],"axial":[1,2,2,2,2,2,2,4]},"C":{"levels":["C7_T1","C6_C7","C5_C6","C4_C5","C3_C4","C2_C3","C1_C2","C0_C1"],"flexext":[9,17,20,20,15,10,20,25],"lateral":[4,7,8,11,11,10,5,5],"axial":[2,6,7,7,7,3,40,5]}},
 "joints":[
  {"id":"jnt_tmj","en":"Jaw Joint","es":"Articulación temporomandibular"},
  {"id":"jnt_cervical","en":"Neck","es":"Cuello"},
  {"id":"jnt_thoracolumbar","en":"Trunk","es":"Tronco"},
  {"id":"jnt_ribcage","en":"Rib Cage","es":"Caja torácica"},
  {"id":"jnt_shoulder_{S}","en":"Shoulder","es":"Hombro"},
  {"id":"jnt_elbow_{S}","en":"Elbow","es":"Codo"},
  {"id":"jnt_forearm_{S}","en":"Forearm","es":"Antebrazo"},
  {"id":"jnt_wrist_{S}","en":"Wrist","es":"Muñeca"},
  {"id":"jnt_thumb_{S}","en":"Thumb","es":"Pulgar"},
  {"id":"jnt_finger_2_{S}","en":"Index Finger","es":"Dedo índice"},
  {"id":"jnt_finger_3_{S}","en":"Middle Finger","es":"Dedo medio"},
  {"id":"jnt_finger_4_{S}","en":"Ring Finger","es":"Dedo anular"},
  {"id":"jnt_finger_5_{S}","en":"Little Finger","es":"Dedo meñique"},
  {"id":"jnt_hip_{S}","en":"Hip","es":"Cadera"},
  {"id":"jnt_knee_{S}","en":"Knee","es":"Rodilla"},
  {"id":"jnt_ankle_{S}","en":"Ankle","es":"Tobillo"},
  {"id":"jnt_subtalar_{S}","en":"Hindfoot","es":"Retropié"},
  {"id":"jnt_toes_{S}","en":"Toes","es":"Dedos del pie"}
 ],
 "pivotFields":["id","parent","fit","centerMale","centerFemale"],
 "pivots":[
  ["pivot_disc_L5_S1",null,"disc_centroid",[0.0,95.29,-1.72],[0.0,91.01,-1.64]],
  ["pivot_spine_L5_S1",null,"disc_centroid",[0.0,95.29,-1.72],[0.0,91.01,-1.64]],
  ["pivot_disc_L4_L5","pivot_spine_L5_S1","disc_centroid",[0.0,98.86,-0.76],[0.0,94.42,-0.73]],
  ["pivot_spine_L4_L5","pivot_spine_L5_S1","disc_centroid",[0.0,98.86,-0.76],[0.0,94.42,-0.73]],
  ["pivot_disc_L3_L4","pivot_spine_L4_L5","disc_centroid",[0.0,102.2,-0.18],[0.0,97.61,-0.17]],
  ["pivot_spine_L3_L4","pivot_spine_L4_L5","disc_centroid",[0.0,102.2,-0.18],[0.0,97.61,-0.17]],
  ["pivot_disc_L2_L3","pivot_spine_L3_L4","disc_centroid",[0.0,105.73,-0.22],[0.0,100.98,-0.21]],
  ["pivot_spine_L2_L3","pivot_spine_L3_L4","disc_centroid",[0.0,105.73,-0.22],[0.0,100.98,-0.21]],
  ["pivot_disc_L1_L2","pivot_spine_L2_L3","disc_centroid",[0.0,109.02,-0.61],[0.0,104.12,-0.59]],
  ["pivot_spine_L1_L2","pivot_spine_L2_L3","disc_centroid",[0.0,109.02,-0.61],[0.0,104.12,-0.59]],
  ["pivot_disc_T12_L1","pivot_spine_L1_L2","disc_centroid",[0.0,112.28,-1.56],[0.0,107.24,-1.49]],
  ["pivot_spine_T12_L1","pivot_spine_L1_L2","disc_centroid",[0.0,112.28,-1.56],[0.0,107.24,-1.49]],
  ["pivot_disc_T11_T12","pivot_spine_T12_L1","disc_centroid",[0.0,115.5,-2.34],[0.0,110.31,-2.24]],
  ["pivot_spine_T11_T12","pivot_spine_T12_L1","disc_centroid",[0.0,115.5,-2.34],[0.0,110.31,-2.24]],
  ["pivot_disc_T10_T11","pivot_spine_T11_T12","disc_centroid",[0.0,118.58,-3.19],[0.0,113.25,-3.05]],
  ["pivot_spine_T10_T11","pivot_spine_T11_T12","disc_centroid",[0.0,118.58,-3.19],[0.0,113.25,-3.05]],
  ["pivot_disc_C7_T1","pivot_spine_T10_T11","disc_centroid",[0.0,143.33,-2.1],[0.0,136.89,-2.0]],
  ["pivot_spine_C7_T1","pivot_spine_T10_T11","disc_centroid",[0.0,143.33,-2.1],[0.0,136.89,-2.0]],
  ["pivot_disc_C6_C7","pivot_spine_C7_T1","disc_centroid",[0.0,144.74,-1.56],[0.0,138.24,-1.49]],
  ["pivot_spine_C6_C7","pivot_spine_C7_T1","disc_centroid",[0.0,144.74,-1.56],[0.0,138.24,-1.49]],
  ["pivot_disc_C5_C6","pivot_spine_C6_C7","disc_centroid",[0.0,146.16,-0.95],[0.0,139.59,-0.91]],
  ["pivot_spine_C5_C6","pivot_spine_C6_C7","disc_centroid",[0.0,146.16,-0.95],[0.0,139.59,-0.91]],
  ["pivot_disc_C4_C5","pivot_spine_C5_C6","disc_centroid",[0.0,147.76,-0.92],[0.0,141.12,-0.88]],
  ["pivot_spine_C4_C5","pivot_spine_C5_C6","disc_centroid",[0.0,147.76,-0.92],[0.0,141.12,-0.88]],
  ["pivot_disc_C3_C4","pivot_spine_C4_C5","disc_centroid",[0.0,149.4,-0.97],[0.0,142.68,-0.92]],
  ["pivot_spine_C3_C4","pivot_spine_C4_C5","disc_centroid",[0.0,149.4,-0.97],[0.0,142.68,-0.92]],
  ["pivot_disc_C2_C3","pivot_spine_C3_C4","disc_centroid",[0.0,150.92,-0.94],[0.0,144.14,-0.89]],
  ["pivot_spine_C2_C3","pivot_spine_C3_C4","disc_centroid",[0.0,150.92,-0.94],[0.0,144.14,-0.89]],
  ["pivot_spine_C1_C2","pivot_spine_C2_C3","dens",[0.0,153.75,-0.87],[0.0,146.84,-0.83]],
  ["pivot_spine_C0_C1","pivot_spine_C1_C2","sphere_occipital_condyles",[0.0,158.09,-2.5],[0.0,150.99,-2.39]],
  ["pivot_tmj_glide","pivot_spine_C0_C1","condyle_midpoint",[0.0,156.27,0.66],[0.0,149.26,0.63]],
  ["pivot_tmj","pivot_tmj_glide","condyle_midpoint",[0.0,156.27,0.66],[0.0,149.26,0.63]],
  ["pivot_sternum","pivot_spine_T10_T11","sc_midpoint",[0.0,139.03,3.95],[0.0,132.78,3.77]],
  ["pivot_rib_01_{S}","pivot_spine_T10_T11","rib_head_contact",[1.79,142.8,-2.32],[1.72,136.39,-2.23]],
  ["pivot_rib_02_{S}","pivot_spine_T10_T11","rib_head_contact",[1.89,141.6,-3.18],[1.81,135.24,-3.04]],
  ["pivot_rib_03_{S}","pivot_spine_T10_T11","rib_head_contact",[1.84,139.96,-3.98],[1.76,133.67,-3.81]],
  ["pivot_rib_04_{S}","pivot_spine_T10_T11","rib_head_contact",[1.71,137.61,-4.55],[1.63,131.43,-4.35]],
  ["pivot_rib_05_{S}","pivot_spine_T10_T11","rib_head_contact",[1.69,134.99,-5.76],[1.62,128.93,-5.5]],
  ["pivot_rib_06_{S}","pivot_spine_T10_T11","rib_head_contact",[1.73,132.54,-6.01],[1.65,126.58,-5.74]],
  ["pivot_rib_07_{S}","pivot_spine_T10_T11","rib_head_contact",[1.85,129.83,-6.5],[1.77,124.0,-6.21]],
  ["pivot_rib_08_{S}","pivot_spine_T10_T11","rib_head_contact",[1.86,127.4,-6.08],[1.78,121.67,-5.81]],
  ["pivot_rib_09_{S}","pivot_spine_T10_T11","rib_head_contact",[1.99,124.2,-5.29],[1.9,118.62,-5.05]],
  ["pivot_rib_10_{S}","pivot_spine_T10_T11","rib_head_contact",[2.02,121.42,-4.62],[1.93,115.96,-4.41]],
  ["pivot_rib_11_{S}","pivot_spine_T11_T12","rib_head_contact",[2.09,117.28,-4.02],[2.0,112.01,-3.84]],
  ["pivot_rib_12_{S}","pivot_spine_T12_L1","rib_head_contact",[2.08,113.7,-3.04],[1.99,108.59,-2.9]],
  ["pivot_sternoclavicular_{S}","pivot_sternum","disc_centroid",[1.67,139.03,3.95],[1.59,132.78,3.77]],
  ["pivot_acromioclavicular_{S}","pivot_sternoclavicular_{S}","disc_centroid",[15.09,140.63,-3.84],[13.73,134.31,-3.66]],
  ["pivot_shoulder_{S}","pivot_acromioclavicular_{S}","sphere_head",[16.32,137.17,-2.85],[14.94,131.0,-2.71]],
  ["pivot_elbow_{S}","pivot_shoulder_{S}","cylinder_trochlea",[22.6,109.5,-3.6],[20.89,104.59,-3.44]],
  ["pivot_forearm_{S}","pivot_elbow_{S}","radial_head_centroid",[23.79,107.94,-2.91],[22.04,103.09,-2.77]],
  ["pivot_wrist_{S}","pivot_forearm_{S}","sphere_capitate_head",[26.24,84.0,1.85],[24.38,80.23,1.77]],
  ["pivot_thumb_cmc_{S}","pivot_wrist_{S}","sphere_proximal_head",[28.94,83.12,3.03],[26.96,79.38,2.89]],
  ["pivot_thumb_mcp_{S}","pivot_thumb_cmc_{S}","sphere_proximal_head",[31.25,80.77,4.56],[29.17,77.14,4.35]],
  ["pivot_thumb_ip_{S}","pivot_thumb_mcp_{S}","sphere_proximal_head",[32.44,77.95,6.04],[30.31,74.45,5.77]],
  ["pivot_finger_2_mcp_{S}","pivot_wrist_{S}","sphere_proximal_head",[29.4,76.58,3.6],[27.4,73.14,3.44]],
  ["pivot_finger_2_pip_{S}","pivot_finger_2_mcp_{S}","sphere_proximal_head",[30.8,72.75,5.37],[28.74,69.49,5.13]],
  ["pivot_finger_2_dip_{S}","pivot_finger_2_pip_{S}","sphere_proximal_head",[31.52,71.13,7.08],[29.43,67.94,6.77]],
  ["pivot_finger_3_mcp_{S}","pivot_wrist_{S}","sphere_proximal_head",[27.38,76.66,3.62],[25.47,73.22,3.45]],
  ["pivot_finger_3_pip_{S}","pivot_finger_3_mcp_{S}","sphere_proximal_head",[28.09,72.6,6.03],[26.15,69.34,5.76]],
  ["pivot_finger_3_dip_{S}","pivot_finger_3_pip_{S}","sphere_proximal_head",[28.46,70.24,7.97],[26.5,67.09,7.61]],
  ["pivot_finger_4_mcp_{S}","pivot_wrist_{S}","sphere_proximal_head",[25.5,77.11,3.53],[23.67,73.64,3.37]],
  ["pivot_finger_4_pip_{S}","pivot_finger_4_mcp_{S}","sphere_proximal_head",[25.69,73.12,5.88],[23.85,69.84,5.62]],
  ["pivot_finger_4_dip_{S}","pivot_finger_4_pip_{S}","sphere_proximal_head",[25.75,70.9,8.0],[23.92,67.71,7.64]],
  ["pivot_finger_5_mcp_{S}","pivot_wrist_{S}","sphere_proximal_head",[23.83,77.74,3.88],[22.08,74.24,3.7]],
  ["pivot_finger_5_pip_{S}","pivot_finger_5_mcp_{S}","sphere_proximal_head",[23.38,74.47,5.69],[21.65,71.13,5.44]],
  ["pivot_finger_5_dip_{S}","pivot_finger_5_pip_{S}","sphere_proximal_head",[23.01,72.79,7.03],[21.3,69.52,6.71]],
  ["pivot_toe_1_mtp_{S}","pivot_subtalar_{S}","sphere_proximal_head",[7.0,1.7,7.07],[6.68,1.62,6.75]],
  ["pivot_toe_1_ip_{S}","pivot_toe_1_mtp_{S}","sphere_proximal_head",[7.94,0.48,11.27],[7.58,0.46,10.76]],
  ["pivot_toe_2_mtp_{S}","pivot_subtalar_{S}","sphere_proximal_head",[9.21,1.23,7.94],[8.8,1.17,7.58]],
  ["pivot_toe_2_pip_{S}","pivot_toe_2_mtp_{S}","sphere_proximal_head",[9.91,0.74,10.95],[9.46,0.71,10.46]],
  ["pivot_toe_2_dip_{S}","pivot_toe_2_pip_{S}","sphere_proximal_head",[10.24,0.57,12.28],[9.78,0.54,11.73]],
  ["pivot_toe_3_mtp_{S}","pivot_subtalar_{S}","sphere_proximal_head",[10.6,1.19,7.52],[10.13,1.14,7.18]],
  ["pivot_toe_3_pip_{S}","pivot_toe_3_mtp_{S}","sphere_proximal_head",[11.46,0.58,10.39],[10.94,0.56,9.92]],
  ["pivot_toe_3_dip_{S}","pivot_toe_3_pip_{S}","sphere_proximal_head",[11.73,0.42,11.82],[11.2,0.4,11.29]],
  ["pivot_toe_4_mtp_{S}","pivot_subtalar_{S}","sphere_proximal_head",[11.82,1.06,6.68],[11.29,1.01,6.38]],
  ["pivot_toe_4_pip_{S}","pivot_toe_4_mtp_{S}","sphere_proximal_head",[12.81,0.46,9.19],[12.23,0.44,8.78]],
  ["pivot_toe_4_dip_{S}","pivot_toe_4_pip_{S}","sphere_proximal_head",[13.14,0.41,10.34],[12.55,0.4,9.88]],
  ["pivot_toe_5_mtp_{S}","pivot_subtalar_{S}","sphere_proximal_head",[13.03,0.9,5.26],[12.45,0.86,5.02]],
  ["pivot_toe_5_pip_{S}","pivot_toe_5_mtp_{S}","sphere_proximal_head",[13.99,0.34,7.93],[13.37,0.33,7.57]],
  ["pivot_toe_5_dip_{S}","pivot_toe_5_pip_{S}","sphere_proximal_head",[14.18,0.29,8.49],[13.54,0.28,8.11]],
  ["pivot_hip_{S}",null,"sphere_head",[8.37,85.14,-0.5],[8.46,81.31,-0.48]],
  ["pivot_knee_{S}","pivot_hip_{S}","cylinder_condyles",[7.4,44.6,-3.64],[7.08,42.6,-3.47]],
  ["pivot_patella_{S}","pivot_hip_{S}","same_as_knee",[7.4,44.6,-3.64],[7.08,42.6,-3.47]],
  ["pivot_ankle_{S}","pivot_knee_{S}","cylinder_talar_dome",[7.3,5.69,-3.95],[6.97,5.43,-3.77]],
  ["pivot_subtalar_{S}","pivot_ankle_{S}","contact_centroid",[7.53,4.88,-4.52],[7.19,4.66,-4.32]]
 ],
 "movements":[
  {"id":"mov_tmj_open","joint":"jnt_tmj","en":"Open / Close","es":"Apertura / cierre","unit":"deg","min":0,"max":30,"default":0,"anatomicalAtRest":0,"speed":25,"step":10,"drives":[{"pivot":"pivot_tmj","axis":[1,0,0],"atMin":0,"atMax":30},{"pivot":"pivot_tmj_glide","translateAtMin":[0,0,0],"translateAtMax":[0,-0.4,0.8]}],"companions":[],"pos":["Open","Apertura"],"neg":null,"ref":"Opening 40-50 mm","refStatus":"secondary_source"},
  {"id":"mov_tmj_protrude","joint":"jnt_tmj","en":"Protrusion","es":"Protrusión","unit":"mm","min":0,"max":6,"default":0,"anatomicalAtRest":0,"speed":6,"step":2,"drives":[{"pivot":"pivot_tmj","axis":[1,0,0],"atMin":0,"atMax":2},{"pivot":"pivot_tmj_glide","translateAtMin":[0,0,0],"translateAtMax":[0,-0.3,0.6]}],"companions":[],"pos":["Protrusion","Protrusión"],"neg":null,"ref":"7-10 mm","refStatus":"to_verify"},
  {"id":"mov_cervical_flexion","joint":"jnt_cervical","en":"Flexion / Extension","es":"Flexión / extensión","unit":"deg","min":-45,"max":45,"default":0,"anatomicalAtRest":0,"speed":25,"step":15,"drives":[{"chain":"C","weights":"flexext","axis":[1,0,0],"discFactor":0.5}],"companions":[],"pos":["Flexion","Flexión"],"neg":["Extension","Extensión"],"ref":"45/45 deg","refStatus":"secondary_source"},
  {"id":"mov_cervical_lateral","joint":"jnt_cervical","en":"Side Bend","es":"Inclinación lateral","unit":"deg","min":-45,"max":45,"default":0,"anatomicalAtRest":0,"speed":25,"step":15,"drives":[{"chain":"C","weights":"lateral","axis":[0,0,-1],"discFactor":0.5}],"companions":[],"pos":["Left","Izquierda"],"neg":["Right","Derecha"],"ref":"45 deg per side","refStatus":"secondary_source"},
  {"id":"mov_cervical_rotation","joint":"jnt_cervical","en":"Rotation","es":"Rotación","unit":"deg","min":-60,"max":60,"default":0,"anatomicalAtRest":0,"speed":30,"step":20,"drives":[{"chain":"C","weights":"axial","axis":[0,1,0],"discFactor":0.5}],"companions":[],"pos":["Left","Izquierda"],"neg":["Right","Derecha"],"ref":"60 deg per side","refStatus":"sources_differ"},
  {"id":"mov_trunk_flexion","joint":"jnt_thoracolumbar","en":"Flexion / Extension","es":"Flexión / extensión","unit":"deg","min":-25,"max":80,"default":0,"anatomicalAtRest":0,"speed":20,"step":15,"drives":[{"chain":"TL","weights":"flexext","axis":[1,0,0],"discFactor":0.5}],"companions":[],"pos":["Flexion","Flexión"],"neg":["Extension","Extensión"],"ref":"80/25 deg","refStatus":"sources_differ"},
  {"id":"mov_trunk_lateral","joint":"jnt_thoracolumbar","en":"Side Bend","es":"Inclinación lateral","unit":"deg","min":-35,"max":35,"default":0,"anatomicalAtRest":0,"speed":20,"step":10,"drives":[{"chain":"TL","weights":"lateral","axis":[0,0,-1],"discFactor":0.5}],"companions":[],"pos":["Left","Izquierda"],"neg":["Right","Derecha"],"ref":"35 deg per side","refStatus":"to_verify"},
  {"id":"mov_trunk_rotation","joint":"jnt_thoracolumbar","en":"Rotation","es":"Rotación","unit":"deg","min":-17,"max":17,"default":0,"anatomicalAtRest":0,"speed":15,"step":5,"drives":[{"chain":"TL","weights":"axial","axis":[0,1,0],"discFactor":0.5}],"companions":[],"pos":["Left","Izquierda"],"neg":["Right","Derecha"],"ref":"45 deg per side","refStatus":"to_verify","limitNote":["Limited: rigid rib cage model.","Limitado: caja torácica rígida en el modelo."]},
  {"id":"mov_ribcage_breathing","joint":"jnt_ribcage","en":"Breathing","es":"Respiración","unit":"pct","min":0,"max":100,"default":0,"anatomicalAtRest":0,"speed":40,"step":25,"drives":[{"pivot":"pivot_sternum","translateAtMin":[0,0,0],"translateAtMax":[0,0.4,0.26]},{"pivot":"pivot_rib_01_{LR}","axis":[-0.814,-0.366,0.451],"atMin":0,"atMax":3.7},{"pivot":"pivot_rib_02_{LR}","axis":[-0.764,-0.246,0.597],"atMin":0,"atMax":2.7},{"pivot":"pivot_rib_03_{LR}","axis":[-0.631,-0.095,0.77],"atMin":0,"atMax":2.2},{"pivot":"pivot_rib_04_{LR}","axis":[-0.6,-0.065,0.798],"atMin":0,"atMax":2.0},{"pivot":"pivot_rib_05_{LR}","axis":[-0.72,0.092,0.688],"atMin":0,"atMax":1.6},{"pivot":"pivot_rib_06_{LR}","axis":[-0.616,0.15,0.773],"atMin":0,"atMax":1.5},{"pivot":"pivot_rib_07_{LR}","axis":[-0.69,0.334,0.642],"atMin":0,"atMax":1.3},{"pivot":"pivot_rib_08_{LR}","axis":[-0.524,0.496,0.692],"atMin":0,"atMax":1.1},{"pivot":"pivot_rib_09_{LR}","axis":[-0.515,0.465,0.72],"atMin":0,"atMax":1.0},{"pivot":"pivot_rib_10_{LR}","axis":[-0.503,0.529,0.683],"atMin":0,"atMax":1.1},{"pivot":"pivot_rib_11_{LR}","axis":[-0.503,0.529,0.683],"atMin":0,"atMax":1.0},{"pivot":"pivot_rib_12_{LR}","axis":[-0.503,0.529,0.683],"atMin":0,"atMax":1.0}],"companions":[],"pos":["Inhale","Inspiración"],"neg":null,"ref":"No angular norm","refStatus":"to_verify"},
  {"id":"mov_shoulder_flexion_{S}","joint":"jnt_shoulder_{S}","en":"Flexion / Extension","es":"Flexión / extensión","unit":"deg","min":-60,"max":170,"default":0,"anatomicalAtRest":0,"speed":45,"step":30,"drives":[{"pivot":"pivot_sternoclavicular_{S}","axis":[0,0,1],"atMin":0,"atMax":14},{"pivot":"pivot_acromioclavicular_{S}","axis":[0,0,1],"atMin":0,"atMax":42.5},{"pivot":"pivot_shoulder_{S}","axis":[-1,0,0],"atMin":-60,"atMax":170,"frame":"thorax"}],"companions":[],"pos":["Flexion","Flexión"],"neg":["Extension","Extensión"],"ref":"180/60 deg","refStatus":"secondary_source"},
  {"id":"mov_shoulder_abduction_{S}","joint":"jnt_shoulder_{S}","en":"Abduction / Adduction","es":"Abducción / aducción","unit":"deg","min":-12,"max":168,"default":0,"anatomicalAtRest":12,"speed":45,"step":30,"drives":[{"pivot":"pivot_sternoclavicular_{S}","axis":[0,0,1],"atMin":0,"atMax":14},{"pivot":"pivot_acromioclavicular_{S}","axis":[0,0,1],"atMin":0,"atMax":42},{"pivot":"pivot_shoulder_{S}","axis":[0,0,1],"atMin":-12,"atMax":168,"frame":"thorax"}],"companions":[],"pos":["Abduction","Abducción"],"neg":["Adduction","Aducción"],"ref":"180/0 deg","refStatus":"sources_differ"},
  {"id":"mov_shoulder_rotation_{S}","joint":"jnt_shoulder_{S}","en":"Outward / Inward Rotation","es":"Rotación externa / interna","unit":"deg","min":-70,"max":90,"default":0,"anatomicalAtRest":0,"speed":45,"step":20,"drives":[{"pivot":"pivot_shoulder_{S}","axis":[-0.222,0.974,0.026],"atMin":-70,"atMax":90}],"companions":[{"movement":"mov_elbow_flexion_{S}","hold":75}],"pos":["Outward","Externa"],"neg":["Inward","Interna"],"ref":"90/70 deg","refStatus":"to_verify"},
  {"id":"mov_elbow_flexion_{S}","joint":"jnt_elbow_{S}","en":"Flexion / Extension","es":"Flexión / extensión","unit":"deg","min":-15,"max":135,"default":0,"anatomicalAtRest":15,"speed":60,"step":30,"drives":[{"pivot":"pivot_elbow_{S}","axis":[-0.99,-0.101,0.094],"atMin":-15,"atMax":135}],"companions":[],"pos":["Flexion","Flexión"],"neg":["Extension","Extensión"],"ref":"150/0 deg","refStatus":"secondary_source"},
  {"id":"mov_forearm_pronation_{S}","joint":"jnt_forearm_{S}","en":"Pronation / Supination","es":"Pronación / supinación","unit":"deg","min":0,"max":160,"default":0,"anatomicalAtRest":-80,"speed":60,"step":40,"drives":[{"pivot":"pivot_forearm_{S}","axis":[0.036,-0.982,0.183],"atMin":0,"atMax":160}],"companions":[],"pos":["Pronation","Pronación"],"neg":["Supination","Supinación"],"ref":"80/80 deg","refStatus":"secondary_source"},
  {"id":"mov_wrist_flexion_{S}","joint":"jnt_wrist_{S}","en":"Flexion / Extension","es":"Flexión / extensión","unit":"deg","min":-70,"max":80,"default":0,"anatomicalAtRest":0,"speed":45,"step":20,"drives":[{"pivot":"pivot_wrist_{S}","axis":[-1,0,0],"atMin":-70,"atMax":80}],"companions":[],"pos":["Flexion","Flexión"],"neg":["Extension","Extensión"],"ref":"80/70 deg","refStatus":"sources_differ"},
  {"id":"mov_wrist_deviation_{S}","joint":"jnt_wrist_{S}","en":"Radial / Ulnar Deviation","es":"Desviación radial / cubital","unit":"deg","min":-30,"max":20,"default":0,"anatomicalAtRest":0,"speed":30,"step":10,"drives":[{"pivot":"pivot_wrist_{S}","axis":[0,0,1],"atMin":-30,"atMax":20}],"companions":[],"pos":["Radial","Radial"],"neg":["Ulnar","Cubital"],"ref":"20/30 deg","refStatus":"to_verify"},
  {"id":"mov_thumb_flexion_{S}","joint":"jnt_thumb_{S}","en":"Flexion","es":"Flexión","unit":"deg","min":0,"max":80,"default":0,"anatomicalAtRest":0,"speed":60,"step":20,"drives":[{"pivot":"pivot_thumb_cmc_{S}","axis":[0.133,-0.427,-0.895],"atMin":0,"atMax":15},{"pivot":"pivot_thumb_mcp_{S}","axis":[0.133,-0.427,-0.895],"atMin":0,"atMax":27},{"pivot":"pivot_thumb_ip_{S}","axis":[0.133,-0.427,-0.895],"atMin":0,"atMax":80}],"companions":[],"pos":["Flexion","Flexión"],"neg":null,"ref":"CMC 15, MCP 50, IP 80 deg","refStatus":"secondary_source"},
  {"id":"mov_thumb_abduction_{S}","joint":"jnt_thumb_{S}","en":"Abduction","es":"Abducción","unit":"deg","min":0,"max":40,"default":0,"anatomicalAtRest":0,"speed":45,"step":10,"drives":[{"pivot":"pivot_thumb_cmc_{S}","axis":[-0.715,-0.7,0],"atMin":0,"atMax":40}],"companions":[],"pos":["Abduction","Abducción"],"neg":null,"ref":"60-70 deg","refStatus":"sources_differ"},
  {"id":"mov_finger_2_flexion_{S}","joint":"jnt_finger_2_{S}","en":"Flexion / Extension","es":"Flexión / extensión","unit":"deg","min":-12,"max":78,"default":0,"anatomicalAtRest":12,"speed":60,"step":20,"drives":[{"pivot":"pivot_finger_2_mcp_{S}","axis":[-0.954,-0.291,0.072],"atMin":-12,"atMax":78},{"pivot":"pivot_finger_2_pip_{S}","axis":[-0.954,-0.291,0.072],"atMin":-21,"atMax":79},{"pivot":"pivot_finger_2_dip_{S}","axis":[-0.954,-0.291,0.072],"atMin":-11,"atMax":59}],"companions":[],"pos":["Flexion","Flexión"],"neg":["Extension","Extensión"],"ref":"MCP 90, PIP 100, DIP 70-90 deg","refStatus":"sources_differ"},
  {"id":"mov_finger_3_flexion_{S}","joint":"jnt_finger_3_{S}","en":"Flexion / Extension","es":"Flexión / extensión","unit":"deg","min":-10,"max":80,"default":0,"anatomicalAtRest":10,"speed":60,"step":20,"drives":[{"pivot":"pivot_finger_3_mcp_{S}","axis":[-0.978,0.009,0.207],"atMin":-10,"atMax":80},{"pivot":"pivot_finger_3_pip_{S}","axis":[-0.978,0.009,0.207],"atMin":-8,"atMax":92},{"pivot":"pivot_finger_3_dip_{S}","axis":[-0.978,0.009,0.207],"atMin":-16,"atMax":54}],"companions":[],"pos":["Flexion","Flexión"],"neg":["Extension","Extensión"],"ref":"MCP 90, PIP 100, DIP 70-90 deg","refStatus":"sources_differ"},
  {"id":"mov_finger_4_flexion_{S}","joint":"jnt_finger_4_{S}","en":"Flexion / Extension","es":"Flexión / extensión","unit":"deg","min":-15,"max":75,"default":0,"anatomicalAtRest":15,"speed":60,"step":20,"drives":[{"pivot":"pivot_finger_4_mcp_{S}","axis":[-0.985,0.084,0.152],"atMin":-15,"atMax":75},{"pivot":"pivot_finger_4_pip_{S}","axis":[-0.985,0.084,0.152],"atMin":-13,"atMax":87},{"pivot":"pivot_finger_4_dip_{S}","axis":[-0.985,0.084,0.152],"atMin":-25,"atMax":45}],"companions":[],"pos":["Flexion","Flexión"],"neg":["Extension","Extensión"],"ref":"MCP 90, PIP 100, DIP 70-90 deg","refStatus":"sources_differ"},
  {"id":"mov_finger_5_flexion_{S}","joint":"jnt_finger_5_{S}","en":"Flexion / Extension","es":"Flexión / extensión","unit":"deg","min":-14,"max":76,"default":0,"anatomicalAtRest":14,"speed":60,"step":20,"drives":[{"pivot":"pivot_finger_5_mcp_{S}","axis":[-0.963,0.235,0.133],"atMin":-14,"atMax":76},{"pivot":"pivot_finger_5_pip_{S}","axis":[-0.963,0.235,0.133],"atMin":-8,"atMax":92},{"pivot":"pivot_finger_5_dip_{S}","axis":[-0.963,0.235,0.133],"atMin":-6,"atMax":64}],"companions":[],"pos":["Flexion","Flexión"],"neg":["Extension","Extensión"],"ref":"MCP 90, PIP 100, DIP 70-90 deg","refStatus":"sources_differ"},
  {"id":"mov_hip_flexion_{S}","joint":"jnt_hip_{S}","en":"Flexion / Extension","es":"Flexión / extensión","unit":"deg","min":-30,"max":120,"default":0,"anatomicalAtRest":0,"speed":40,"step":30,"drives":[{"pivot":"pivot_hip_{S}","axis":[-1,0,0],"atMin":-30,"atMax":120}],"companions":[{"movement":"mov_knee_flexion_{S}","atMin":0,"atMax":90}],"pos":["Flexion","Flexión"],"neg":["Extension","Extensión"],"ref":"120/30 deg","refStatus":"sources_differ"},
  {"id":"mov_hip_abduction_{S}","joint":"jnt_hip_{S}","en":"Abduction / Adduction","es":"Abducción / aducción","unit":"deg","min":-30,"max":45,"default":0,"anatomicalAtRest":0,"speed":40,"step":15,"drives":[{"pivot":"pivot_hip_{S}","axis":[0,0,1],"atMin":-30,"atMax":45}],"companions":[{"movement":"mov_hip_flexion_{S}","atMin":30,"atMax":0}],"pos":["Abduction","Abducción"],"neg":["Adduction","Aducción"],"ref":"45/30 deg","refStatus":"to_verify"},
  {"id":"mov_hip_rotation_{S}","joint":"jnt_hip_{S}","en":"Outward / Inward Rotation","es":"Rotación externa / interna","unit":"deg","min":-45,"max":45,"default":0,"anatomicalAtRest":0,"speed":40,"step":15,"drives":[{"pivot":"pivot_hip_{S}","axis":[0,1,0],"atMin":-45,"atMax":45}],"companions":[],"pos":["Outward","Externa"],"neg":["Inward","Interna"],"ref":"45/45 deg","refStatus":"to_verify"},
  {"id":"mov_knee_flexion_{S}","joint":"jnt_knee_{S}","en":"Flexion / Extension","es":"Flexión / extensión","unit":"deg","min":0,"max":135,"default":0,"anatomicalAtRest":0,"speed":60,"step":30,"drives":[{"pivot":"pivot_knee_{S}","axis":[0.998,0.054,-0.014],"curve":[[0,0,[0,0,0]],[15,15,[0,0.23,0.06]],[30,30,[0.01,0.37,0.21]],[45,45,[0.01,0.39,0.39]],[60,60,[0.02,0.31,0.54]],[90,90,[0.04,0,0.53]],[120,120,[0.05,-0.28,0.48]],[135,135,[0.06,-0.43,0.43]]]},{"pivot":"pivot_patella_{S}","axis":[0.998,0.054,-0.014],"curve":[[0,0,[0,0,0]],[15,13.5,[-0.01,0.11,-0.19]],[30,27,[-0.03,0.38,-0.42]],[45,43,[-0.05,0.82,-0.5]],[60,59,[-0.08,1.31,-0.36]],[90,81,[-0.1,1.96,0.23]],[120,118,[-0.07,1.62,1.55]],[135,134,[-0.03,1.13,1.93]]]}],"companions":[],"pos":["Flexion","Flexión"],"neg":["Extension","Extensión"],"ref":"135/0 deg","refStatus":"sources_differ"},
  {"id":"mov_ankle_dorsiflexion_{S}","joint":"jnt_ankle_{S}","en":"Dorsiflexion / Plantarflexion","es":"Dorsiflexión / flexión plantar","unit":"deg","min":-50,"max":20,"default":0,"anatomicalAtRest":0,"speed":35,"step":10,"drives":[{"pivot":"pivot_ankle_{S}","axis":[-0.942,0.134,0.309],"atMin":-50,"atMax":20}],"companions":[{"movement":"mov_hip_flexion_{S}","hold":55},{"movement":"mov_knee_flexion_{S}","hold":50}],"pos":["Dorsiflexion","Dorsiflexión"],"neg":["Plantarflexion","Flexión plantar"],"ref":"20/50 deg","refStatus":"sources_differ"},
  {"id":"mov_subtalar_inversion_{S}","joint":"jnt_subtalar_{S}","en":"Inversion / Eversion","es":"Inversión / eversión","unit":"deg","min":-15,"max":20,"default":0,"anatomicalAtRest":0,"speed":25,"step":5,"drives":[{"pivot":"pivot_subtalar_{S}","axis":[0.103,-0.669,-0.736],"atMin":-15,"atMax":20}],"companions":[{"movement":"mov_hip_flexion_{S}","hold":55},{"movement":"mov_knee_flexion_{S}","hold":50}],"pos":["Inversion","Inversión"],"neg":["Eversion","Eversión"],"ref":"35/15 deg","refStatus":"to_verify"},
  {"id":"mov_toes_flexion_{S}","joint":"jnt_toes_{S}","en":"Flexion / Extension","es":"Flexión / extensión","unit":"deg","min":-70,"max":45,"default":0,"anatomicalAtRest":0,"speed":45,"step":15,"drives":[{"pivot":"pivot_toe_1_mtp_{S}","axis":[0.976,0,-0.218],"atMin":-70,"atMax":45},{"pivot":"pivot_toe_1_ip_{S}","axis":[0.976,0,-0.218],"atMin":0,"atMax":60},{"pivot":"pivot_toe_2_mtp_{S}","axis":[0.974,0,-0.225],"atMin":-40,"atMax":40},{"pivot":"pivot_toe_2_pip_{S}","axis":[0.974,0,-0.225],"atMin":0,"atMax":35},{"pivot":"pivot_toe_2_dip_{S}","axis":[0.974,0,-0.225],"atMin":0,"atMax":50},{"pivot":"pivot_toe_3_mtp_{S}","axis":[0.959,0,-0.285],"atMin":-40,"atMax":40},{"pivot":"pivot_toe_3_pip_{S}","axis":[0.959,0,-0.285],"atMin":0,"atMax":35},{"pivot":"pivot_toe_3_dip_{S}","axis":[0.959,0,-0.285],"atMin":0,"atMax":50},{"pivot":"pivot_toe_4_mtp_{S}","axis":[0.93,0,-0.367],"atMin":-40,"atMax":40},{"pivot":"pivot_toe_4_pip_{S}","axis":[0.93,0,-0.367],"atMin":0,"atMax":35},{"pivot":"pivot_toe_4_dip_{S}","axis":[0.93,0,-0.367],"atMin":0,"atMax":50},{"pivot":"pivot_toe_5_mtp_{S}","axis":[0.941,0,-0.338],"atMin":-40,"atMax":40},{"pivot":"pivot_toe_5_pip_{S}","axis":[0.941,0,-0.338],"atMin":0,"atMax":35},{"pivot":"pivot_toe_5_dip_{S}","axis":[0.941,0,-0.338],"atMin":0,"atMax":50}],"companions":[{"movement":"mov_hip_flexion_{S}","hold":55},{"movement":"mov_knee_flexion_{S}","hold":50}],"pos":["Flexion","Flexión"],"neg":["Extension","Extensión"],"ref":"Big toe MTP 45/70, others MTP 40/40 deg","refStatus":"secondary_source"}
 ],
 "macros":[
  {"id":"mov_hand_grip_{S}","set":"set_hand_{S}","en":"Grip","es":"Cierre del puño","unit":"pct","min":0,"max":100,"default":0,"speed":60,"step":25,"drives":[],"companions":[{"movement":"mov_finger_2_flexion_{S}","atMin":0,"atMax":78},{"movement":"mov_finger_3_flexion_{S}","atMin":0,"atMax":80},{"movement":"mov_finger_4_flexion_{S}","atMin":0,"atMax":75},{"movement":"mov_finger_5_flexion_{S}","atMin":0,"atMax":76},{"movement":"mov_thumb_flexion_{S}","atMin":0,"atMax":15}]}
 ]
}
```

### 8.9 Geometría, GLB y pipeline

**Presupuesto por región**

| Región | Unidades | Previsto | Máximo |
|---|---:|---:|---:|
| `region_01_head_neck` | 31 | 10 140 | 10 800 |
| `region_02_spine` | 24 | 6 000 | 6 300 |
| `region_03_thorax` | 27 | 4 996 | 5 250 |
| `region_04_shoulder_arms` | 10 | 4 200 | 4 450 |
| `region_05_hands` | 54 | 3 000 | 3 150 |
| `region_06_pelvis` | 4 | 9 000 | 9 450 |
| `region_07_thighs_legs` | 8 | 3 300 | 3 500 |
| `region_08_feet` | 54 | 2 892 | 3 050 |
| `region_09_cartilage_joints` | 59 | 3 456 | 3 650 |
| **Total por esqueleto** | **271** | **46 984** | **48 000** |

El total manda aunque cada región cumpla el suyo. En Side-by-Side quedan 6 032 triángulos previstos para interfaz y guía por debajo de 100 000. **Los pivotes no suman ninguno.**

**Cambios en la reducción (4.5)**

- Cada unidad es su propia malla. El mínimo sigue siendo 24 triángulos por malla de origen.
- **Cráneo.** El remallado se hace solo con los 13 huesos visibles desde fuera: frontal, parietales, temporales, occipital, esfenoides, maxilares, cigomáticos y nasales. Cada triángulo se asigna al hueso más cercano, ahora entre 13 etiquetas en vez de 2. Los 8 internos (etmoides, vómer, palatinos, lagrimales y cornetes) se reducen aparte y completan las órbitas y la nariz.
- Los núcleos pulposos se reducen a 24 triángulos por malla. Los núcleos se unen a su disco.
- `deviation_max` para lagrimales y cornetes: ≤ 1.0 mm. Con 2.5 mm perderían la forma.
- Un solo material por unidad: `Mat_Teeth` en `grp_teeth_*`, `Mat_Cartilage` en la región 09 y `Mat_Bone` en el resto.
- El color se hornea en reposo. Una articulación movida conserva la sombra del reposo; se acepta.

**Exportación.** `binary.py` escribe hoy solo nodos de malla con identidad. `encode()` debe aceptar pivotes, `translation` y padres por nombre; `decode()` debe devolver la jerarquía. Opciones de 4.7 sin cambios. Límite de 3 MB por GLB.

**Archivos**

| Archivo en `scripts\blender\` | Cambio |
|---|---|
| `ar_groups.json` | Se reemplaza por 8.2 |
| `joints.json` | **Nuevo**, 8.8 |
| `common.py` | `expand_groups()`, `expand_joints()`; `inventory()` sin exclusiones |
| `kinematics.py` | **Nuevo**: ajuste de centros, cinemática directa y muestreo de poses, sin `bpy.ops` |
| `reduce_ar.py`, `03_build_ar.py` | Cráneo de 13 + 8 huesos, una malla por unidad y pivotes |
| `binary.py` | Jerarquía y traslaciones |
| `catalog.py`, `04_build_catalog.py` | Esquema 2.0. Los textos de unidades salen de `ar_groups.json` |
| `accuracy.py`, `05_verify.py` | Criterios de 8.12 |
| `06_render_verification.py` | Renders de 8.12 |

**Cuidado con 5.3–5.5.** `catalog.py` lee sus tablas, sus URL y **todas** las citas con `>` de esa parte de este documento. No añadir allí tablas, enlaces ni citas nuevas, ni cambiar los títulos `5.3` y `5.6`.

### 8.10 Catálogo, esquema `2.0`

Se añade a 5.1; lo no mencionado se conserva.

```ts
type MotionRole = "moving" | "fixed";
type AccessClass = "direct" | "near" | "list";
type MotionType = "rotation" | "translation" | "composite";

interface AnatomyGroup {                 // 271; cada uno con nodo en ambos GLB
  // ...campos de 5.1. collidersCm: 1 a 4 cajas, lado mínimo 1.2 cm
  setId: string | null;
  access: AccessClass;
  segmentId: string;                     // 8.11, agrupación de dibujo
  revealHides: string[];                 // [] casi siempre
  // Movimiento
  motionRole: MotionRole;
  pivotNode: string | null;              // padre directo; null solo si motionRole = "fixed"
  jointId: string | null;
  movementIds: string[];                 // [] solo si motionRole = "fixed"
  fixedNote?: LocalizedText;             // obligatorio si "fixed"
}

interface AnatomySet {                   // 27; sin nodo
  setId: string; legacyGroupId: string; regionId: RegionId; alsoShownInRegionIds: RegionId[];
  laterality: Laterality; name: LocalizedText; description: LocalizedText;
  dimorphismNote?: LocalizedText;
  unitIds: string[]; movementIds: string[];
}

interface PivotRecord {
  node: string; parent: string | null;
  centerCm: Record<SexKey, Vec3>;        // en el espacio de la raíz, en reposo
}

interface JointRecord {                  // 32
  jointId: string; name: LocalizedText; laterality: Laterality;
  pivotNodes: string[]; movementIds: string[];
  movedGroupIds: string[];               // todos los descendientes; lo calcula 04
}

interface MovementRecord {               // 49 + 2 macros
  movementId: string; jointId: string | null; name: LocalizedText;
  type: MotionType; unit: "deg" | "mm" | "pct";
  positiveName: LocalizedText; negativeName: LocalizedText | null;
  min: number; max: number; default: 0; anatomicalAtRest: number;
  defaultSpeed: number;                  // unidades por segundo
  step: number;
  drives: Drive[];                       // ya expandidos: sin chain, {S} ni {LR}
  companions: Companion[];
  reference: { text: string; status: "secondary_source" | "sources_differ" | "to_verify" };
  limitNote?: LocalizedText;
}

interface Drive {
  pivotNode: string;
  axis?: Vec3; atMin?: number; atMax?: number; frame?: "thorax";
  translateAtMin?: Vec3; translateAtMax?: Vec3;      // cm
  curve?: [number, number, Vec3][];
}
type Companion = { movementId: string } & ({ hold: number } | { atMin: number; atMax: number });

interface AnatomyCatalog {               // schemaVersion: "2.0"
  // ...campos de 5.1, más:
  sets: AnatomySet[]; pivots: PivotRecord[];
  joints: JointRecord[]; movements: MovementRecord[];
  translationScale: Record<SexKey, number>;
}
```

- El movimiento está **normalizado**: varias unidades comparten articulación y repetir los datos 271 veces permitiría contradicciones. `AnatomyCatalogService.getMotions(groupId)` devuelve articulación EN/ES, tipo, ejes, mínimo, máximo, valor inicial, velocidad, pivotes y unidades arrastradas.
- `jointId` sale del pivote: la articulación que lo acciona. **Cada pivote pertenece a una sola articulación** [Simulado v2], así que no hay ambigüedad.
- `SourceMeshRecord.groupId` es `null` y `exclusionReason` es `ear_ossicle` solo para los seis registros excluidos.

**Qué movimiento muestra cada unidad**

| Unidades | N.º | Articulación |
|---|---:|---|
| Cráneo, cara, dientes superiores, C1–C7, sus discos e hioides | 39 | Cuello |
| Mandíbula, dientes inferiores y discos de la mandíbula | 7 | Mandíbula |
| T1–L5 y sus discos | 34 | Tronco |
| Costillas, cartílagos costales y esternón | 47 | Caja torácica |
| Clavícula, escápula, húmero, rodete y 2 discos | 6 por lado | Hombro |
| Cúbito / radio | 1 / 1 por lado | Codo / antebrazo |
| Carpo y metacarpianos II–V | 12 por lado | Muñeca |
| Metacarpiano I y falanges del pulgar / de cada dedo | 3 / 3 por lado | Pulgar / dedo |
| Fémur | 1 por lado | Cadera |
| Tibia, peroné, rótula y meniscos | 5 por lado | Rodilla |
| Astrágalo / resto del tarso, metatarso y sesamoideos | 1 / 12 por lado | Tobillo / retropié |
| Falanges del pie | 14 por lado | Dedos del pie |
| **Con movimiento** | **263** | |
| Coxales, sacro, cóccix, rodetes acetabulares, disco interpúbico y sínfisis sacrococcígea | **8** | **Ninguna** |

Las 8 fijas llevan `fixedNote`: "Fixed here: this joint moves very little." / "Fija en este modelo: esta unión se mueve muy poco."

### 8.11 Interacción y arquitectura en la Lens

**Subestado, no estado nuevo.** La articulación ocurre dentro de `INSPECTING`. `ExperienceState` conserva sus cinco valores. El contexto guarda la **intención**; los ángulos, que cambian en cada fotograma, viven en `ArticulationController`.

```ts
interface MotionContext {
  movementId: string | null;                     // elegido en la tarjeta
  playback: "idle" | "playing" | "paused";
  stepSeq: number; stepDir: 1 | -1;              // contador: un paso repetido también notifica
}
interface ExperienceContext {
  // ...campos de 2.4
  motion: MotionContext;
  posed: boolean;                                // hay algo fuera del reposo
  poseResetSeq: number;
}
type AppCommand = /* ...los de 2.4 */
  | { type: "SELECT_MOTION"; movementId: string }
  | { type: "PLAY_MOTION" } | { type: "PAUSE_MOTION" }
  | { type: "STEP_MOTION"; direction: 1 | -1 }
  | { type: "RESET_POSE" };
```

| Comando | Efecto |
|---|---|
| `SELECT_GROUP` | `motion` pasa al primer movimiento de la unidad, en `idle`. **La pose se conserva**: un hueso movido se puede seleccionar |
| `SELECT_MOTION` | Cambia de movimiento y pausa. Se ignora si la unidad no lo tiene |
| `PLAY_MOTION` | Solo en `INSPECTING` con movimiento; `posed = true` |
| `PAUSE_MOTION` | Mantiene el ángulo |
| `STEP_MOTION` | Pausa, `stepSeq + 1`, `posed = true` |
| `RESET_POSE` | `playback = idle`, `posed = false`, `poseResetSeq + 1`. Conserva la selección. Válido en cualquier estado colocado |
| `CLEAR_SELECTION` | Pausa y conserva la pose |
| `SET_MODE` | Conserva selección, pose y reproducción |
| `SET_REGION` | Si oculta la selección, pausa. Conserva la pose |
| `MOVE`, `RESET` | Lo de 2.4 **y pose de reposo inmediata**. `poseResetSeq` sigue creciendo, no vuelve a 0 |

`contextsEqual()` debe comparar los campos nuevos. Hoy la máquina no notifica si el contexto no cambia; sin los contadores, dos pasos seguidos se perderían.

**`ArticulationController`** (nuevo)

- Indexa los `pivot_*` de ambos esqueletos y guarda su transformación de reposo al iniciar.
- **Play** recorre 0 → `max` → `min` → 0 y repite, desde el valor actual, a `defaultSpeed` y con suavizado en los extremos. En `pct` recorre 0 → 100 → 0.
- **Paso** avanza `step` hacia el lado elegido, en 0.25 s, y se detiene en el límite.
- **Reset Pose** vuelve al reposo en 0.4 s. Al terminar escribe la transformación guardada, sin errores acumulados.
- Cada fotograma calcula los ángulos una vez y los aplica a las dos raíces, también a la oculta. Al volver a Side-by-Side ambas coinciden.
- Si no cambia nada, no escribe transformaciones.

**`InfoCard` con movimiento**

```
┌────────────────────────────────────┐
│ ◀  Femur · Left                 ▶  │  vecinos del conjunto
│    Fémur izquierdo                 │
│ The thigh bone, the longest…       │
│ F vs M · Tends to be shorter…      │  solo si hay nota
│ ────────────────────────────────── │
│ Hip · Flexion 60°      −30 to 120° │  articulación, valor, rango
│ Cadera · Flexión                   │
│ [Flex/Ext] [Abd/Add] [Rotation]    │  solo si hay más de uno
│ [ − ]  [ Play / Pause ]  [ + ]     │
│ [Reset Pose] [Whole group] [Close] │
└────────────────────────────────────┘
```

- Unidad fija: la franja se reemplaza por `fixedNote`, sin botones de movimiento.
- El valor lleva el nombre de su sentido: `Flexion 60°` o `Extension 20°`, tomado de `positiveName` y `negativeName` según el signo del ángulo mostrado (`valor + anatomicalAtRest`).
- Los rangos llevan `Reference range, not clinical` en los créditos de la Lens.
- Durante el movimiento la tarjeta no persigue al hueso: solo la línea guía sigue al ancla.
- Botones de 4.4 cm de alto como mínimo.

**Dock:** se añade `Reset Pose`, visible solo si `posed`. `Reset` sigue volviendo a `PLACING`, ahora también en reposo.

**Cambios en módulos existentes**

| Módulo | Cambio |
|---|---|
| `RegionAndSelectionController` | 271 unidades; conjuntos; `COLLIDER_MIN_CM` = 1.2; `resolvePick()`; `reveal`. `getAnchorWorld()` usa hoy la raíz: debe usar un ancla hija del hueso, para que siga al movimiento |
| `SkeletonManager` | Mide altura y suelo **solo en reposo**. Un brazo levantado o un pie flexionado falsearían la medida |
| `AnatomyCatalogService` | `getMotions`, `getSet`, `unitIdsOf(id)`, `neighbors(id)` |
| `ControlDock`, `SpatialUIPresenter` | `Btn_ResetPose`, `PartsPanel` |
| `tools/generate-catalog-ts.mjs` | Hoy exige 40 grupos y cajas ≥ 6 cm: pasa a 271 / 27 / 32 y 1.2 cm. Emite `sets`, `pivots`, `joints` y `movements` |

**Draw calls: el riesgo técnico principal.** CLAD recomienda menos de 100. Hoy hay 84 en Side-by-Side; con una malla por unidad serían **542**.

`SkeletonBatcher` (nuevo) une al iniciar y dibuja por lotes. Los nodos `grp_*` siguen existiendo con sus colliders, pero su `RenderMeshVisual` queda desactivado mientras un lote los dibuja.

- 20 segmentos rígidos por esqueleto: cabeza, mandíbula, cuello, tórax, lumbar, pelvis y, por lado, hombro, húmero, antebrazo, mano, muslo, pierna y pie.
- Un lote = unidades del mismo segmento, con la misma apariencia y sin movimiento relativo entre ellas. Cuelga del pivote que las mueve.
- Al cambiar selección, filtro o movimiento se rehacen **solo** los segmentos afectados.
- Implementación: `RenderMesh.getVertexDataForAttribute()`, `getIndexBuffer()` y `MeshBuilder`. Existen en `StudioLib.d.ts`; que funcionen con mallas importadas y con `COLOR_0` está por confirmar [Verificar].
- Los triángulos **dibujados** no aumentan. En memoria hay una copia adicional de los vértices.

| Situación | Lotes por esqueleto | Side-by-Side |
|---|---:|---:|
| Reposo, sin filtro | 20 | 40 |
| Una unidad seleccionada | 21 | 42 |
| Filtro por región, peor caso | 29 | 58 |
| Respiración o cualquier otro movimiento, con selección | ≤ 46 | ≤ 92 |
| Respiración con filtro y sin selección, peor caso | 74 | 148 |

El último caso supera la guía: al reproducir siempre hay selección, y solo se da si se cierra la tarjeta. `CLEAR_SELECTION` pausa y se acepta. **Plan B** si no se pueden leer las mallas: exportar los lotes de reposo en `skeleton_*_batches.glb` y mostrar unidades sueltas solo en los segmentos afectados.

### 8.12 Verificación en Blender

Se añade a `05_verify.py`; el resto de criterios sigue vigente con los números v2.

| ID | Criterio, en ambos sexos |
|---|---|
| `cov_314` | 314 de 320 mallas con una sola unidad; seis huesecillos excluidos; `meshes` exacto por unidad |
| `cov_geometry` | Cada malla de origen aporta ≥ 24 triángulos al GLB, salvo las 13 del cráneo exterior, que aportan ≥ 24 por unidad |
| `glb_nodes_v2` | 1 raíz, 137 pivotes y 271 mallas; 0 `region_*`; padres exactos; mismos nombres en ambos GLB |
| `glb_leaves` | Ningún `grp_*` tiene hijos; ningún `pivot_*` tiene malla |
| `pivot_sum` | Rotación identidad y escala 1 en todos los nodos; suma de traslaciones de la raíz a cada malla ≤ 1e-6 m |
| `rest_pose` | Caja de cada conjunto y de cada unidad con ID v1 a ≤ 2 mm de la v1, y `deviation_*` de 4.5 frente al maestro |
| `heights_v2` | Alturas de los GLB a ≤ 1 mm de las actuales: **169.73** y **162.11 cm**. Suelo en 0 ± 2 mm |
| `pivot_position` | Centro recalculado a ≤ 0.3 cm de 8.8 |
| `pivot_inside` | Centros `sphere_*` y `cylinder_*` dentro de la caja del hueso proximal ampliada 1 cm; cadera y hombro a ≤ 2 mm del centro de su cabeza |
| `pivot_symmetry` | L y R en espejo a ≤ 1 mm |
| `triangles_v2` | ≤ 48 000 por GLB y ≤ 96 000 entre ambos |
| `mov_schema` | 32 articulaciones, 49 movimientos y 2 macros; `min ≤ 0 ≤ max`; cada pivote accionado por una sola articulación; 263 unidades con movimiento y 8 fijas |
| `mov_direction` | Al 50 % de `max`, el hueso distal se desplaza en el sentido de 8.4, en L y en R |
| `mov_clearance` | En 5 poses por movimiento, la penetración entre vecinos no supera la de reposo en más de **3 mm**; hombro, **6 mm** |
| `mov_floor` | Y mínima ≥ **−1.0 cm** en todas las poses |
| `mov_gaps` | Rodilla: separación ≤ 3 mm sobre la de reposo. Respiración: cartílago–esternón ≤ 4 mm |
| `cat_counts_v2` | 2 esqueletos, 9 regiones, 271 grupos, 27 conjuntos, 137 pivotes, 32 articulaciones, 51 movimientos y 320 registros |
| `cat_text_v2` | EN/ES no vacíos y ≤ 110 caracteres; `name` único; `fixedNote` en las 8 fijas |

`mov_clearance` debe usar **paridad de rayos** para saber si un punto está dentro. El signo de la normal más cercana dio falsos positivos de hasta 22 mm en anillos finos como los rodetes, ya en reposo.

**Valores de la simulación previa [Simulado v2]**, para comparar:

| Caso | Resultado |
|---|---|
| Las 49 + 2 en ambos sexos, 4 poses cada una | Reposo exacto; dirección correcta y simétrica en L y R; Y mínima −0.6 cm |
| Hombro a 168° | Húmero–escápula: 4.5 mm en flexión y 5.1 mm en abducción |
| Codo a 135° | Húmero–cúbito: 2.4 mm |
| Cadera a 120° | Fémur–coxal: 2.1 mm |
| Mandíbula a 30° | 47 mm entre incisivos, sin contacto |
| Respiración al 100 % | Desajuste cartílago–esternón: máximo 3.1 mm, en la 7.ª costilla |

Si un movimiento no cumple, **reducir su `max` o `min`** y anotarlo en el informe. No aumentar la tolerancia.

**Renders nuevos** en `renders\verification\`: `ar_units_exploded.png` (271 unidades con colores distintos), `ar_pivots.png` (esferas en los centros), `ar_pose_extremes_male.png` y `ar_pose_extremes_female.png`. Revisión `MANUAL`: `pose_plausibility`.

### 8.13 LEAF

Las pruebas 1 a 6 siguen vigentes. La 5 no cambia: `grp_pelvis_hip_L` conserva su ID y su título.

| # | Prueba | Aserción |
|---|---|---|
| 7 | **Cobertura.** Consultar el índice en Side-by-Side | `indexedUnits` = 271 y 271 = grupos del catálogo; diferencia de ID vacía en ambos sentidos |
| 8 | **Todas alcanzables.** Recorrer `Regions` → `Bones` con pulsaciones reales, por todas las páginas | Cada una de las 271 abre su tarjeta, con 2 nodos resaltados. `reachedIds` = catálogo |
| 9 | **Pinch directo.** Las 49 `direct` a 110 cm y una muestra fija de 20 `near` a 60 cm | La unidad apuntada es la seleccionada |
| 10 | **Movimiento.** Por cada una de las 32 articulaciones: seleccionar una unidad, `Play`, `Pause` | El pivote gira; el valor queda en `[min, max]`; los `movedGroupIds` muestreados se desplazan y un hueso ajeno no; ángulos iguales en ambos esqueletos (≤ 0.01°) |
| 11 | **Paso y límite.** `+` repetido hasta el final | El valor crece `step` cada vez y se detiene en `max` |
| 12 | **Hueso movido.** Con el codo flexionado, pinch en el radio en su nueva posición | Se selecciona `grp_arm_radius_*`; la pose se conserva |
| 13 | **Reset Pose.** Desde la tarjeta y desde el dock | `maxJointErrorDeg` ≤ 0.01; la selección se conserva; `Btn_ResetPose` desaparece |
| 14 | **Reset con pose.** `Reset` durante la reproducción | `PLACING`, reposo exacto; se puede repetir la prueba 2 con las mismas alturas |
| 15 | **Modos.** `Male` y `Female` con un movimiento activo | Sigue en el visible; al volver a Side-by-Side ambos coinciden |
| 16 | **Fijas.** Seleccionar las 8 | `fixedNote` visible y sin botones de movimiento |

La prueba 8 es larga: dividirla en 9 escenarios, uno por región. No sustituirla por llamadas internas.

`TestSnapshot` añade, solo de lectura:

```ts
indexedUnits: { male: number; female: number };
missingUnitIds: string[];
partsPanel: { open: boolean; page: number; pages: number; items: { hostName: string; id: string }[] };
motion: { movementId: string | null; playback: string; value: number; min: number; max: number };
pivotAnglesDeg: Record<string, { male: number; female: number }>;   // solo los que no están en reposo
maxJointErrorDeg: number;                                            // 0 = reposo
posed: boolean;
activeDrawBatches: { male: number; female: number };
```

Nombres estables nuevos: `PartsPanel`, `Btn_Bones`, `Btn_Part_0` a `Btn_Part_8`, `Btn_PartsBack`, `Btn_PartsPrev`, `Btn_PartsNext`, `Btn_SelectSet`, `Btn_PrevUnit`, `Btn_NextUnit`, `Btn_Motion_0` a `Btn_Motion_2`, `Btn_MotionPlayPause`, `Btn_MotionStepBack`, `Btn_MotionStepForward`, `Btn_CardResetPose` y `Btn_ResetPose`.

### 8.14 Fuentes de los rangos

Consultadas el 26-dic-2026 **solo a través de resúmenes de búsqueda**: las páginas bloquearon la lectura directa. Hay que confirmarlas antes de citarlas en la entrega.

| Fuente | Apoya |
|---|---|
| Tabla suplementaria atribuida a la AAOS, PRS Global Open 2020: `https://cdn-links.lww.com/permalink/prsgo/b/prsgo_8_6_2020_04_17_hendriks_gox-d-20-00155r2_sdc1.pdf` | Cuello 45 / 45 / 60; hombro 180 / 60; pulgar MCP 50 e IP 80; dedos 80 / 90 / 65; dedo gordo 70 / 45 |
| DVA de Australia, tabla 3.5.1: `https://clik.dva.gov.au/revocation-garp-4/medical-impairment/part-system-specific-assessment/chapter-3-impairment-spine-and-limbs/part-35-ranges-joint-movement/table-351-average-ranges-joint-movements` | Codo 150; pronación 80; dorsiflexión 20; inclinación cervical 45; extensión de cadera 30. Difiere en muñeca, flexión de cadera, rodilla, flexión plantar y tronco |
| NCBI Bookshelf NBK271 y PubMed 15777532 | Apertura mandibular: unos 50 mm; máximos medios de 56 mm en hombres y 46 en mujeres; primero rotación y después deslizamiento |
| White y Panjabi, *Clinical Biomechanics of the Spine* | Patrón por nivel. Solo se pudo corroborar L1-L2 = 12°, en PMC3699246 |

En la descripción pública: "reference ranges", nunca "normal" ni "clinical".

### 8.15 Entrega a implementación

**Orden:** A (Blender) → B1 → B2 → B3 → B4. El Lens actual de 40 grupos **sigue funcionando** hasta que B1 pase; trabajar en una rama.

**A. Pipeline de Blender (Codex)**

- [ ] Leer 4.0, 4.5–4.9 y toda la sección 8. SHA-256 del `.blend` igual antes y después
- [ ] Reemplazar `ar_groups.json` (8.2) y crear `joints.json` (8.8), copiados de este documento
- [ ] `common.py`: expansión → 271 unidades, 137 pivotes, 32 articulaciones, 49 movimientos y 2 macros
- [ ] `kinematics.py`: centros, ejes y cinemática directa
- [ ] `reduce_ar.py` y `03_build_ar.py`: una malla `grp_*` por unidad, cráneo de 13 + 8 huesos, transferencia al femenino
- [ ] `binary.py`: nodos `pivot_*` con traslación; mallas con traslación inversa
- [ ] `04_build_catalog.py`: `anatomy_catalog.json` con `schemaVersion: "2.0"`, `groups`, `sets`, `pivots`, `joints` y `movements`
- [ ] `05_verify.py` y `06_render_verification.py`: criterios y renders de 8.12
- [ ] `run_all.ps1` completo desde cero, con `overall: "PASS"`
- [ ] Copiar a `Assets\ThirdParty_CC-BY-SA-4.0\`: `skeleton_male_ar.glb`, `skeleton_female_ar.glb` y `anatomy_catalog.json`; y los scripts a `tools\blender\`

**B. Lens (Claude Code)**

- [ ] **Antes de empezar:** Actualizar `devpost/design-brief.md` y documentar los seis huesecillos excluidos
- [ ] **B1. Cobertura.** Importar los GLB con Convert meters to centimeters y comprobar que Lens Studio conserva los 137 pivotes vacíos. `AnatomyCatalogTypes.ts`, `generate-catalog-ts.mjs`, `AnatomyCatalogGenerated.ts`, `AnatomyCatalogService.ts` y `RegionAndSelectionController.ts`. Alturas y pruebas 1 a 7
- [ ] **B2. Rendimiento.** `Assets/Scripts/Skeleton/SkeletonBatcher.ts`. Medir la fluidez en Preview con 542 `Interactable` y ajustar antes de seguir
- [ ] **B3. Alcance.** `Assets/Scripts/UI/PartsPanel.ts`, vecinos, conjuntos y `reveal`. Pruebas 8 y 9
- [ ] **B4. Movimiento.** `Assets/Scripts/Skeleton/ArticulationController.ts` y `Assets/Scripts/Skeleton/PoseMath.ts` (funciones puras). `ExperienceTypes.ts`, `ExperienceStateMachine.ts`, `InfoCard.ts`, `ControlDock.ts`, `SpatialUIPresenter.ts` y `TestHooks.ts`. Pruebas 10 a 16
- [ ] Las 16 pruebas pasan dos veces seguidas desde un inicio limpio

**Si falta tiempo,** recortar en este orden y decirlo en la entrega: macros de mano → rotaciones de hombro y cadera → protrusión → abducción del pulgar. **No se recorta** la cobertura de 271 unidades ni un movimiento por articulación.

### 8.16 Riesgos y pendientes de la v2

| Riesgo | Nivel | Respuesta |
|---|---|---|
| El brief contradice esta sección | **Alto** | Actualizarlo antes de B1 |
| 542 draw calls si falla la agrupación | **Alto** | B2 temprano; plan B en 8.11 |
| Licencia de los huesecillos | **Alto** | Excluidos del artefacto; declarar 314/320 y mantener registro de exclusión |
| Se parece más a Hingra, que ya trata huesos y articulaciones | **Alto** | Mostrar el mismo movimiento **a la vez en ambos cuerpos** a escala real; es lo distintivo |
| El alcance crece y el cierre es el 25 de enero | **Alto** | Orden de recorte de 8.15; revisar las metas de 6.6 |
| Rangos sin confirmar en la fuente original | Medio | Contrastar 8.6 con una persona o publicación |
| Coste de 542 `Interactable` y más de 542 colliders | Medio | Activar solo los del filtro; medir en B2 |
| Lens Studio elimina o renombra nodos vacíos al importar | Medio | Primera comprobación de B1 |
| Pinch en huesos pequeños con manos reales | Medio | La lista `Bones` es el camino garantizado. Sin gafas, queda sin comprobar |

## 9. Aprendizaje local y verificación de la rama learning/elbow

Esta ampliación conserva la escena y el punto de entrada de AppBootstrap. ControlDock crea dos filas UIKit, StudyButton0 a StudyButton5, bajo Dock_Content. UIPressGuard también se aplica aquí. SpatialUIPresenter conserva el recorrido, idioma y pregunta solo durante la sesión. Usa los comandos de ExperienceStateMachine, sin un segundo motor de poses. Reset y Move cancelan el recorrido y restauran la velocidad y la amplitud. El idioma se conserva. No se guardan resultados ni se usan servicios remotos.

### Prueba en Lens Studio

1. Abrir anatomylab-ar.esproj en Lens Studio 5.25+ con los paquetes del proyecto. Dejar terminar la importación, comprobar el compilador y abrir Preview con SPECS 27. Confirmar el suelo como en FloorPlacementScenario. Esperar al menos 0,8 s entre pulsaciones.
2. En exploración libre, pellizcar un hueso o entrar por Bones. Probar una unidad pequeña de la mano. Focus aísla la selección, 2x amplía las unidades individuales alrededor del anclaje y Restore restaura la geometría. Los conjuntos omiten 2x. Comprobar ambos modelos, colisiones, cierre de tarjeta y Reset. El aumento es didáctico y altera temporalmente la escala local. Para comparar tamaños, volver a Restore. El material Dim es opaco. La progresión usa atenuación y ocultación, sin mezcla alfa.
3. Pulsar ES y Guía sin filtro, o elegir Shoulders & Arms desde Regions. Verificar ambos esqueletos, húmero izquierdo, Sigue, radio, Sigue, cúbito. Comparar el movimiento del antebrazo con el húmero. El eje mediolateral (ML) y plano sagital son aproximaciones didácticas en posición de referencia. El ángulo mostrado incluye los 15° de reposo del catálogo. No constituye una medición clínica.
4. Probar Play/Pause, pasos, Vel (1, 0,5 y 1,5) y Arco (100 o 50 %). La velocidad es el promedio programado por tramo, con aceleración y frenado suaves. El arco escala los límites respecto al reposo, de 0–150° a 7,5–82,5° para el codo. Una pose exterior vuelve gradualmente al intervalo. Los pasos manuales siguen usando el rango del catálogo. Probar Male, Female y Side-by-Side y verificar sincronía.
5. Pulsar Prueba. La tarjeta se cierra. Elegir una opción incorrecta y comprobar que se puede reintentar. Responder Húmero, Radio, Cúbito y Sagital. 4/4 indica preguntas resueltas con reintentos. Libre vuelve a la exploración y Reset Pose permite recuperar el reposo. Repetir en EN. El selector traduce la guía, la evaluación y las descripciones. Los controles previos conservan sus nombres.
6. Elegir otra región y Guide para recorrer sus unidades y descripciones en orden de catálogo. El último paso ofrece Elbow para pasar al caso del codo. Cambiar de selección manualmente sale del recorrido. Revisar la legibilidad con cada panel y al caminar. Hay una sola tarjeta con línea al anclaje. Al colocarla se reserva el ancho proyectado del dock. Comprobar especialmente bordes del campo visual y movimientos de cabeza, pues el cálculo no detecta oclusiones de la habitación.
7. Ejecutar desde LEAF los escenarios de AnatomyLabScenarioIndex, especialmente BiomechanicalArticulationScenario (t8_articulation), que ahora pulsa los botones de guía, valida el movimiento y sale del cuestionario. Revisar errores, sincronía y presupuesto de dibujo en dispositivo. Para la entrega del hackathon, completar y documentar el trabajo con CLAD y MCP previsto en §2.1. Las pruebas offline no acreditan ese requisito.

### Verificación offline desde la raíz

Con Python 3 y Node 22 o posterior, instalar TypeScript fuera de Assets y ejecutar lo siguiente en Bash.

```bash
python3 tools/verify-delivery.py
deps=$(mktemp -d)
npm install --prefix "$deps" typescript@5.7.3
NODE_PATH="$deps/node_modules" node tools/study-test.cjs
```

La prueba ejecuta los callbacks reales de ControlDock, el presentador, el reductor, el catálogo y el ciclo de movimiento. Sustituye las API de Lens, UIKit, la visualización de tarjetas y las transformaciones por dobles de prueba. No valida renderizado, seguimiento, tiempos de cuadro ni interacción física.

### 9.1 Segunda pasada de demostración

- Tras colocar los modelos, apuntar y juntar pulgar e índice. En la guía, las flechas de la tarjeta recorren circularmente la región o los tres huesos del codo. Sigue avanza desde el panel y Prueba abre la evaluación tras el cúbito.
- Probar una respuesta incorrecta en la primera pregunta y cambiar EN/ES. Debe mantenerse la misma pregunta con una pista en el idioma elegido. Resolver todo lo demás sin errores. La pantalla final debe distinguir 4/4 resueltas de 3/4 al primer intento. Repetir comienza desde cero. El resultado es local y no utiliza colores como única señal.
- La tarjeta compara los rectángulos proyectados en ambos ejes. Si hay espacio vertical conserva el lado anatómico. Si hay conflicto prueba el lado opuesto y luego desplaza la tarjeta hasta despejar el panel. Recalcula al cambiar la altura de la tarjeta, desplazarse el dock más de 1 cm o moverse la cámara más de 15 cm. La prueba de rectángulos idealizados no cubre el campo visual del dispositivo ni la perspectiva de paneles oblicuos. Comprobar en Preview con Reset Pose visible y con Regions y Bones abiertos por separado.
- Los materiales Normal, Dim y Selected tienen BlendMode Disabled y DepthWrite true. Se mantiene Dim opaco hasta poder ensayar un material translúcido compatible en Lens Studio y comprobar la ordenación de las superficies superpuestas.

### 9.2 Rodilla y regresión de evaluación

Regions → Legs → Done → Guide inicia el recorrido izquierdo por fémur, rótula y tibia. En el tercer paso se activa mov_knee_flexion_L con las curvas existentes de rodilla y rótula. La prueba de esta región evalúa muslo, palanca muscular, carga y plano sagital. Guide desde el resultado conserva la región. Otras regiones mantienen su recorrido de catálogo y Arms conserva la lección de codo.

La tarjeta intenta acercarse al centro de la mirada si su lado habitual la alejaría del eje visual. El cálculo es heurístico. El panel se sitúa 24 cm a la izquierda y 25 cm por debajo de la referencia del usuario. Verificar los bordes y la lectura de las dos líneas en Preview. TestHooks expone studyText de solo lectura para que t8_articulation compruebe lo mostrado tras pulsar los botones reales. La prueba offline no ejecuta LEAF.

### 9.3 Lecciones y práctica de identificación

Sin tarjeta, Lecciones ocupa el botón de aislamiento. Ofrece Codo, Rodilla, Giro y Busca 3D. Giro comparte Arms con Codo y selecciona húmero, cúbito y radio izquierdos. En el último paso activa mov_forearm_pronation_L. La lectura suma −80° de reposo al valor efectivo (0–160° del catálogo). El signo negativo indica supinación. Los extremos mostrados son ilustrativos.

RegionAndSelectionController ofrece cada acierto de interacción al presentador antes de cambiar la selección. En Busca 3D solo cuentan los impactos directos en unidades interactivas. Cada respuesta se compara con el identificador lateralizado, independientemente del modelo. Un conjunto de errores evita duplicados al repasar. Cambiar de vista o idioma conserva el ejercicio. Seleccionar otra región o una unidad desde Bones sale de la práctica. Reset borra los cuestionarios completados y la ronda actual. No hay persistencia externa.

En Preview, comprobar manualmente que el panel deja ver los objetivos inferiores y que los colisionadores permiten distinguir radio y cúbito. Ejecutar t8_articulation desde una sesión nueva. La prueba offline simula el impacto y no mide la precisión del gesto.
