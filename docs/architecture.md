# Arquitectura: explorador de esqueletos humanos 1:1 para SPECS

Learn AR with SPECS, Round 3. Documento del 26 de diciembre de 2026.
Nombre provisional de la Lens: **AnatomyLab AR**. El nombre final lo decide Cristian en `plan-lens`.

**Quién usa qué**

| Lector | Secciones |
|---|---|
| Codex CLI, Fase 3A (Blender) | **4 y 5**, completas. El resto es contexto |
| Claude Code con CLAD, Fase 3B (Lens) | 1, 2, 3, 5 y 6 |
| Cristian | 1, 3, 6.2 y 7 |

**Marcas**

| Marca | Significado |
|---|---|
| **[Medido]** | Medido en modo solo lectura sobre `Esqueleto humano.blend` con Blender 5.3.1 |
| **[Oficial]** | Dato oficial recogido en `docs/hackathon-research.md` |
| **[Diseño]** | Decisión de este documento; no es una media poblacional ni un dato clínico |
| **[Verificar]** | Sin confirmar. Comprobar antes de depender de ello |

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
| **P0** | Selección por grupo óseo, resaltado y selección vinculada |
| **P0** | Una tarjeta EN/ES por selección, y `Reset` |
| **P0** | Flujo completo con ratón y teclado en Preview; pruebas LEAF |
| **P1** | Sonidos breves de colocación y selección |
| **P1** | Menú de palma como acceso adicional al dock |
| **P1** | Marcador que señala la selección cuando queda fuera de la vista |
| **P1** | Contorno de la pelvis del otro esqueleto superpuesto a la misma escala |
| **Fuera** | FastAPI, base de datos, RAG, IA remota y cualquier uso de red |
| **Fuera** | Voz, simulación articular, rig, skinning |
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
│         region_XX_* → grp_*  +  colliders + 3 materiales de estado│
└──────────────────────────────────────────────────────────────────┘
```

Los controladores no se llaman entre sí. Leen el contexto y reaccionan a `onChange`.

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
  selectedGroupId: string | null;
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
| `MOVE` | `placed = false`; borra la selección |
| `RESET` | Contexto inicial completo, vuelve a `PLACING`. Válido desde cualquier estado |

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
- Los colliders son cajas simples del catálogo, nunca colliders de malla.

### 2.8 `SpatialUIPresenter`

- **Dock** flotante: `Male`, `Female`, `Side-by-Side`, `Regions`, `Move`, `Reset`.
- **Selector de regiones:** 9 botones más `Full Body` y `Isolate`. Se abre desde `Regions` y sustituye temporalmente al dock; no se suman dos paneles.
- **Tarjeta única** junto al hueso, con una línea fina hasta su ancla.
- Los botones emiten `AppCommand` y no contienen lógica.

### 2.9 `AnatomyCatalogService`

- `assets/data/anatomy_catalog.json` es la fuente de verdad.
- Un script lo convierte en `AnatomyCatalog.generated.ts` **sin** el inventario de 320 mallas. Evita depender de cómo importe JSON Lens Studio. Si se confirma un cargador nativo, puede reemplazarlo [Verificar].
- Al iniciar comprueba que cada `nodeName` exista en ambos GLB. Si falta alguno, lo registra como error y deshabilita solo ese grupo.
- API: `getRegion(id)`, `getGroup(id)`, `groupsForRegion(id)`, `groupIdFromNodeName(name)`.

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
│   │   ├── UI/SpatialUIPresenter.ts
│   │   ├── UI/InfoCard.ts
│   │   ├── Data/AnatomyCatalogService.ts
│   │   ├── Data/AnatomyCatalog.generated.ts   # CC BY-SA 4.0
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
| 7 | `EXPLORING` | `Female` | Queda solo el femenino, centrado |
| 8 | `PLACING` | `Reset` | Vuelve al inicio |

**Encaje en el video (< 2:00)**

| Tiempo | Contenido |
|---|---|
| 0:00–0:10 | Paso 2: los dos cuerpos en la habitación |
| 0:10–0:30 | Problema y público, con palabras de Cristian |
| 0:30–1:20 | Pasos 1 a 6 seguidos, en Preview |
| 1:20–1:35 | Paso 7 y `Reset` |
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

- Colocación por defecto a **2.4 m**, segura en habitaciones normales.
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

Nombres estables de escena: `SkeletonAnchor`, `PlacementGuide`, `Dock`, `Btn_Male`, `Btn_Female`, `Btn_SideBySide`, `Btn_Regions`, `Btn_Move`, `Btn_Reset`, `Btn_Isolate`, `Btn_FullBody`, `Btn_<regionId>` e `InfoCard`. La forma de exponer el snapshot a LEAF depende de su API [Verificar].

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
- Todo nodo exportado tiene traslación `(0,0,0)`, rotación identidad y escala `(1,1,1)`. Los vértices ya están en coordenadas de la raíz.
- En Lens Studio se importa con **Convert meters to centimeters** activado [Oficial].

| Asset | Altura en Blender | Tolerancia | En Lens Studio |
|---|---|---|---|
| Masculino | 1.696 m | ±2 mm | 169.6 cm |
| Femenino | 1.620 m | ±5 mm | 162.0 cm |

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

#### 4.4.1 Jerarquía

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

#### 4.4.2 Lista exacta de grupos

Esta lista es la **fuente de verdad** y se copia tal cual a `scripts\blender\ar_groups.json`. `src` es una expresión regular que debe coincidir con **todo** el valor de `Fuente`. `tris` es el objetivo por esqueleto.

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

**Excluidas de los GLB, 29 mallas:**

- `(Incus|Stapes|Malleus)\.[lr]`: 6. Son invisibles a esta escala y su licencia podría incluir CC BY-NC-SA.
- `Nucleus pulposus .+`: 23. Son internos.

Control obligatorio: 291 mallas asignadas a **exactamente un** grupo + 29 excluidas = 320.

**Decisión sobre el sacro.** En el `.blend`, sacro y cóccix pertenecen a la región 02. En AR forman parte de `region_06_pelvis`, porque la comparación pélvica no se entiende sin ellos. `also` los muestra también al filtrar la columna. En el maestro y en el inventario conservan su región original.

#### 4.4.3 Presupuesto por región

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
- Reparto: región 09 → `Mat_Cartilage`; dientes → `Mat_Teeth`; el resto → `Mat_Bone`. Solo `grp_skull_face` y `grp_skull_mandible` llevan dos materiales.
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
| `glb_nodes` | 1 raíz, 9 regiones y 40 grupos; nombres y padres exactos; sin nodos extra |
| `glb_identity` | Todos los nodos sin transformación, o con identidad |
| `glb_attributes` | `POSITION`, `NORMAL` y `COLOR_0` en todas las primitivas |
| `glb_materials` | ≤ 3 materiales; 0 imágenes; 42 primitivas |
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
| `ar_groups.json` | Copia exacta de 4.4.2 | — |
| `00_preflight.py` | Hash, 320 mallas, cobertura 291 + 29, línea base | Fuente |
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

**Colliders.** Cajas alineadas a los ejes, con un mínimo de 6 cm por lado. Los grupos `bilateral` llevan dos, una por lado. Costillas y grupos en diagonal pueden usar hasta tres para no tapar a sus vecinos.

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

**Notas de dimorfismo.** Solo estos grupos llevan `dimorphismNote`:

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
| `cat_counts` | 2 esqueletos, 9 regiones, 40 grupos y 320 registros de inventario |
| `cat_unique` | `groupId` y `source` únicos |
| `cat_nodes` | Cada `nodeName` existe en ambos GLB, y viceversa |
| `cat_partition` | 291 registros con grupo y 29 con `exclusionReason` |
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
| **5. LEAF** | Criterios de 6.4 | Todos pasan dos veces seguidas desde un inicio limpio |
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

Horas de El Salvador. Son metas, no estimaciones de esfuerzo. La Fase 3A y la instalación pueden avanzar en paralelo.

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
| Exceso de alcance | Medio | P1 solo cuando P0 pase |

**Por verificar en la Fase 3B**

1. Nombre del paquete y componentes de UI Kit.
2. Rutas de importación de `InteractionKit.lspkg`.
3. API de LEAF: ubicación de las pruebas, localizadores y lectura del snapshot.
4. World Query en el Preview de esta PC.
5. Campo de visión en SPECS 27: la tabla usa datos legacy.

Al redactar este documento no se pudo consultar la web. Lo marcado [Oficial] procede de `docs/hackathon-research.md`.

**Decisiones de este documento que Cristian puede cambiar**

1. El sacro se muestra con la pelvis, aunque el `.blend` lo clasifica en la columna.
2. Colocación a 2.4 m y plano inicial del video a 3.0 m.
3. La Lens arranca en Side-by-Side.
4. La pelvis masculina se conserva sin cambios.
