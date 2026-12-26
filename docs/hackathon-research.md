# Investigación: esqueletos humanos 1:1 para Learn AR with SPECS (Round 3)

Fecha: 26 de diciembre de 2026. Investigación solamente: no se construyó la Lens ni se modificó ningún archivo existente.

**Cómo leer las afirmaciones**

| Marca | Significado |
|---|---|
| **[Oficial]** | Lo dice el reglamento, la página del hackathon, el skill pack o la documentación de Snap |
| **[Medido]** | Lo medí en esta PC sobre los archivos del proyecto |
| **[Fuente]** | Lo dice otra fuente citada en la sección 10 |
| **[Inferencia]** | Conclusión mía; conviene comprobarla |
| **[Verificar]** | No está confirmado |

---

## 1. Resumen ejecutivo y estado actual

**Objetivo.** Mostrar en gafas SPECS un esqueleto humano a escala real 1:1, en versión femenina y masculina.

**Conclusión.** Es viable dentro del plazo, con tres condiciones:

1. **Crear la versión femenina.** Hoy solo hay un esqueleto. Existe una fuente abierta adecuada para pelvis, sacro, piernas y pies femeninos (Universidad de Denver, CC BY 4.0).
2. **Reducir mucho la geometría.** El modelo tiene 4 178 770 triángulos. La guía general de Lens Studio recomienda menos de 100 000 en total.
3. **Tener una idea más específica que "un esqueleto en AR".** Snap ya mostró un cuerpo anatómico a tamaño real en Spectacles, y en Devpost hay una Lens de SPECS sobre huesos y articulaciones (Hingra).

**Dirección recomendada.** Un solo momento espacial: *dos esqueletos de tamaño real de pie en tu habitación; te acercas, comparas la pelvis femenina con la masculina y luego intentas reconocer cuál es cuál sin etiquetas*. La decisión final es del participante, en la entrevista de `plan-lens`.

### Estado por componente

| Componente | Estado |
|---|---|
| Inscripción en Devpost | Hecha. Todavía no hay un proyecto creado en "My projects" |
| Esqueleto adulto en Blender | Hecho: 320 piezas, 1.6962 m, nombres en español |
| Esqueleto femenino | **No existe** |
| Modelo optimizado para AR | **No existe** |
| Texturas o color exportables | **No existen**: los 6 materiales son procedimentales de Blender |
| Pivotes articulares | **No existen**: cada origen está en el centro de la caja de la pieza |
| Lens Studio | **No encontrado** en esta PC |
| Lens Studio MCP | **No configurado** (depende de Lens Studio) |
| Plugin CLAD (`ls-clad`) | **No instalado** |
| Skill pack `learn-specs` | **No instalado** |
| Repositorio Git | **No existe**: `bones` no es un repositorio |
| Node 22.23.4, Git 2.56, Git LFS, GitHub CLI, Codex CLI 0.178.0, Claude Code, Blender 5.3.1 | Instalados |
| `ffmpeg` | No está en el PATH; solo importa si se quiere editar el video por consola |

**Equipo [Medido]:** Latitude 5420, i7-1185G7, gráficos integrados Iris Xe, 16 GB de RAM, 28.9 GB libres. Lens Studio se ofrece para Windows 11, pero con gráficos integrados el preview puede ir lento. Es otra razón para usar modelos ligeros **[Inferencia]**.

---

## 2. Requisitos exactos del hackathon

### 2.1 Qué construir [Oficial]

Una **Lens nueva para SPECS**, planificada con el skill pack de Devpost Learn en un agente de código, y construida con el plugin CLAD, Lens Studio y el Lens Studio MCP. Debe funcionar de forma consistente en el preview de Lens Studio, tal como se ve en el video y se describe en el texto. No hacen falta gafas.

### 2.2 Flujo obligatorio, en orden [Oficial]

1. Instalar **Lens Studio 5.25 o posterior**. Alternativa si falla el inicio de sesión: 5.23.2.
2. En Lens Studio: **SPECS > Base Template > File > Save As**.
3. Con el proyecto abierto, abrir una terminal **en la carpeta que contiene `.esproj` y `.mcp.json`** e iniciar ahí `claude`.
4. Aceptar el servidor MCP `lens-studio`.
5. Instalar CLAD dentro de Claude Code:
   ```
   /plugin marketplace add https://github.com/lens-studio-devs/ls-extensions.git
   /plugin install ls-clad@ls-extensions
   /reload-plugins
   ```
6. Comprobar con `/mcp` (servidor conectado) y `/plugin` (CLAD instalado).
7. Instalar el skill pack en esa misma carpeta:
   ```
   npx skills add challengepost/learn-specs --all -y
   ```
8. Decir **"Run the plan-lens skill."** Genera `devpost/design-brief.md`.
9. Limpiar el chat y pedir la construcción con el texto que indica el skill:
   > Read devpost/design-brief.md and build it for SPECS. Follow the brief closely. Get the basic flow working first, then add detail. Write and run LEAF tests for each done criterion, and tell me which pass.

**Detalles de `plan-lens` que afectan al plan [Oficial, leído del repositorio]**

- Es una entrevista de 6 a 8 preguntas, de 20 a 30 minutos. **Las respuestas deben ser del participante**; el skill no acepta que el agente decida por él.
- Se detiene si no encuentra `.esproj`, el MCP o CLAD. Hay que instalar todo antes.
- Pide "un momento espacial, bien hecho" y de 3 a 5 criterios comprobables en el preview.
- Escribe solo el brief. La arquitectura detallada puede ir en otro documento, sin sustituirlo.

**Dos contradicciones del skill pack con el reglamento.** El brief que genera dice "video under 3 minutes" y "make your repo public". El reglamento de esta ronda exige **menos de 2 minutos** y permite repositorio privado compartido. El reglamento prevalece (sección 11.4).

### 2.3 "Proyecto nuevo" y trabajo preexistente [Oficial]

- El proyecto debe crearse durante el periodo de envío. "Old ideas are fine, old code is not."
- Se permiten herramientas, librerías, plantillas, assets de Lens Studio y asistentes de IA.
- Hay que **divulgar cualquier otro código o trabajo preexistente** incorporado.

El caso concreto de los archivos de `bones` está en la sección 5.6.

### 2.4 Entregables [Oficial]

| Entregable | Condiciones |
|---|---|
| **Video** | YouTube, **público**, **menos de 2 minutos**. Debe incluir grabación de pantalla de la Lens en el preview. Sin marcas, música ni material de terceros sin permiso |
| **Repositorio** | GitHub, GitLab o Bitbucket. Archivos del proyecto de Lens Studio y carpeta `devpost/` **en la raíz** |
| **Si es privado** | Solo GitHub o GitLab, compartido con `testing@devpost.com` y `jholmes@devpost.com` antes del cierre |
| **Descripción** | Qué hace, para quién es y qué aprendiste; funciones y funcionalidad |
| **Divulgación** | Assets y trabajo preexistentes, con licencias |

Los revisores no clonarán ni ejecutarán el proyecto: el video tiene que demostrar que funciona.

**Idioma.** Todo el material debe estar en inglés o llevar traducción al inglés: video, descripción, instrucciones y demás materiales. Recomendación: interfaz, `devpost/`, README y descripción **en inglés**. Si se narra en español, añadir subtítulos en inglés.

### 2.5 Fechas en hora de El Salvador (UTC-6)

ET en invierno es UTC-5, así que se resta una hora. Coincide con el calendario "CST" de Devpost.

| Evento | Hora ET | **El Salvador** |
|---|---|---|
| Inicio de inscripción y envíos | 22 dic 2026, 10:00 | **22 dic, 9:00 a. m.** |
| Before It Ships (ideas) | vie 8 ene 2027, 11:00 | **8 ene, 10:00 a. m.** |
| Will It Ship (proyectos en curso) | jue 21 ene, 11:00 | **21 ene, 10:00 a. m.** |
| **Cierre de envíos** | lun 25 ene, 17:00 | **25 ene, 4:00 p. m.** |
| Evaluación | 26 ene 10:00 a 2 feb 17:00 | 26 ene 9:00 a. m. a 2 feb 4:00 p. m. |
| Ganadores (aprox.) | 4 feb, 14:00 | 4 feb, 1:00 p. m. |

Para recibir comentarios en vivo hay que publicar en `#devpost-learn-feedback` de Discord con las etiquetas "Learn AR with SPECS" y "Before It Ships" o "Will It Ship".

Después del cierre no se puede cambiar el envío, salvo permiso para retirar material infractor o datos personales.

### 2.6 Premios [Oficial]

| Lugar | Premio |
|---|---|
| 1.º | US$1 250 |
| 2.º | US$750 |
| 3.º | US$500 |
| Todo envío elegible | Insignia Devpost Learn y rol en Discord |

Los tres ganadores aparecen en el boletín y las redes de Devpost. Hay verificación de identidad, formularios (posible W-8BEN para no residentes en EE. UU.) con 10 días hábiles para devolverlos, y pago hasta 60 días después de recibirlos. Impuestos y comisiones corren por cuenta del ganador.

### 2.7 Elegibilidad [Oficial]

- Mayoría de edad en el país de residencia. Se admiten individuos, equipos (con un representante) y organizaciones.
- Exclusiones por país: Brasil, Quebec, Rusia, Crimea, Cuba, Irán, Corea del Norte y países sancionados por OFAC. **El Salvador no aparece en la lista.**
- Quedan fuera empleados, familiares y afiliados de Snap o Devpost, y jueces. El proyecto no puede haber recibido apoyo financiero o preferente de ellos.

---

## 3. Criterios de evaluación e implicaciones

### 3.1 Cómo se evalúa [Oficial]

- **Etapa 1, pasa o no pasa:** usa las herramientas exigidas y cumple requisitos de proyecto y envío.
- **Etapa 2, tres criterios con el mismo peso:**
  1. **Design:** ¿experiencia completa y coherente, no solo una prueba técnica?
  2. **Innovation/Idea:** ¿creativa, novedosa y distinta de lo existente?
  3. **Presentation:** ¿el video la muestra funcionando de principio a fin?, ¿se entiende qué problema resuelve, para quién y por qué importa?
- **Desempate:** se compara en ese orden, así que **Design decide primero**.
- Los jueces pueden basarse solo en texto, imágenes y video. El reglamento admite también análisis automatizado con IA.
- Jueces listados: Joe Holmes y Darlyze Calixte, ambos de Devpost.

### 3.2 Consejos de rondas anteriores y qué implican

Provienen de los resúmenes de la página Resources. **No vi las grabaciones completas.**

| Consejo oficial | Implicación aquí |
|---|---|
| Demasiado texto en vista | Una sola etiqueta corta a la vez, junto al hueso |
| Mostrar la experiencia completa | Inicio, comparación, reto, resultado y reinicio |
| Aumentar la habitación real, no simular otra | Esqueletos de pie en tu suelo. Sin aula virtual |
| La Lens y el pitch en los primeros 30 segundos | Abrir con los dos esqueletos en la habitación |
| Un foco claro por pantalla | Atenuar todo menos la región estudiada |
| Superposiciones breves | Ocultar etiquetas al alejarse o cambiar de región |
| Toque humano, historia propia, guion propio | Contar por qué se hizo y para quién, con palabras del participante |
| Evitar aspecto genérico de IA | Dirección visual propia y edición personalizada |
| Video solo con diapositivas o alguien hablando no pasa | La mayor parte del video debe ser el preview |

### 3.3 Competencia y novedad

- Snap mostró en Spectacles un modelo anatómico humano a tamaño real, según reseñas de Fast Company, Engadget y ARInsider **[Fuente, vista en resultados de búsqueda]**. Engadget comentó que no cabía entero en la vista.
- **Hingra** (Devpost) es una lección nativa para SPECS: montar una articulación, explorar su movimiento y reconocer huesos sin pistas **[Fuente, vista en resultados de búsqueda; la página bloqueó la lectura directa]**. Se parece mucho a la parte de articulaciones y evaluación de AnatomyLab.
- Los tres primeros de la Ronda 1 fueron Footlight, Sky Hanger y Acoustic Mirror **[Oficial]**.
- **[Verificar]** No pude leer las galerías: bloquearon la lectura automática y el acceso por navegador no estaba autorizado. Conviene buscar "anatomy", "skeleton" y "bone" en las galerías de las rondas 1 y 2 antes de cerrar la idea.

**Consecuencia:** "ver un esqueleto 1:1" o "mover una rodilla" puntuarían poco en Innovation. La comparación femenino/masculino a escala real, con un reto que se resuelve caminando y mirando, es más distintiva **[Inferencia]**.

---

## 4. Requisitos y restricciones técnicas

Parte de los enlaces de Devpost llevan a documentación marcada por Snap como **legacy, Spectacles (2024)**. La vigente es `docs.lensstudio.com` y el dispositivo del preview es **SPECS 27**.

### 4.1 Escala e importación

| Tema | Dato | Estado |
|---|---|---|
| Unidad de Lens Studio | Centímetros | [Oficial] |
| Formatos 3D | FBX, glTF y OBJ | [Oficial] |
| Escala en glTF | Opción **Convert meters to centimeters** | [Oficial] |
| Extensiones glTF | Draco, clearcoat, transmission, sheen, unlit, texture transform | [Oficial] |
| Color por vértice | Importable en FBX y glTF | [Oficial] |
| Escala en FBX | La guía de importación no describe una conversión de unidades | [Verificar] |
| Pivotes en FBX | Opción **Generate pivots**; si se desactiva, los pivotes van al origen del mundo | [Oficial] |

**Recomendación: GLB en metros con "Convert meters to centimeters" activado.** La altura en Lens Studio debe ser de unos 169.6 unidades para el modelo actual.

**Prueba de aceptación de escala:** importar junto al modelo un cubo de 100 cm y una regla vertical de 170 cm. Repetirla tras cada exportación. No corregir la escala "a ojo" dentro de la escena.

El ejemplo oficial "True Size Objects" **no es compatible con SPECS** [Oficial]; no sirve como base.

### 4.2 Campo de visión: la restricción que más condiciona el diseño

Área cómoda publicada en la documentación legacy y repetida en el skill pack [Oficial]:

| Distancia | Ancho x alto |
|---|---|
| 55 cm | 23 x 38 cm |
| 110 cm | 53 x 77 cm |
| 160 cm | 75 x 112 cm |

Cálculo por extrapolación lineal **[Inferencia]**:

| Contenido | Distancia necesaria |
|---|---|
| Un esqueleto de 170 cm completo | unos 2.4 m |
| Dos esqueletos juntos, unos 150 cm de ancho | unos 3.2 m |
| Una pelvis de 27 cm | cabe a menos de 1 m |
| Dos pelvis con 10 cm entre ellas, 64 cm | unos 1.4 m |

- De cerca **nunca** se verá el esqueleto entero. Hay que diseñarlo como algo positivo: se ve entero al llegar y se examina por regiones al acercarse.
- El skill pack sitúa el contenido principal entre 0.6 y 1.6 m. La documentación vigente usa 60, 110 y 160 cm, con **110 cm por defecto**.
- La pelvis del modelo está entre 79 y 100 cm del suelo **[Medido]**, por debajo de los ojos: adecuada para la mirada, aunque obliga a bajar la cabeza.
- Nunca empezar con lo importante fuera de vista. Si queda fuera, usar sonido o flecha.
- **[Verificar]** La nota de prensa de SPECS cita 51° de campo de visión frente a 46° en la página anterior. La tabla podría ser conservadora para SPECS 27.

### 4.3 Colocación en el suelo

- El **World Query Module** es compatible con SPECS y devuelve posición y normal de una superficie real [Oficial].
- Funciona con profundidad a unos 5 Hz: solo para objetos estáticos o lentos, y el rayo debe estar dentro del campo de la cámara [Oficial].
- **Funciona en el preview.** Las habitaciones simuladas aportan profundidad, malla y superficies, y la guía indica probarlo con el ratón [Oficial]. Una guía de terceros dice lo contrario; prevalece la documentación vigente, pero conviene probarlo el primer día.
- Patrones oficiales: "look to place" (rápido) y "pinch to place" (preciso). Para un objeto grande conviene **pinch to place**.
- Requiere cámara con **Device Tracking en modo World**, ya incluido en Base Template.
- Diseño propuesto: silueta en el suelo, pinch para confirmar, orientar hacia el usuario solo en el eje vertical y **bloquear la escala en 1:1**.
- Plan B para la demo: posición inicial fija sobre el suelo del preview.

### 4.4 Rendimiento y tamaño

| Tema | Dato | Estado |
|---|---|---|
| Objetivo de FPS en Spectacles | 60 FPS | [Oficial, legacy] |
| Triángulos, guía general de Lens Studio | Menos de **100 000 en total**; 60 000 si hay huesos o skinning | [Oficial, no específico de SPECS] |
| Triángulos en SPECS | "As light as the Lens allows", sin cifra | [Oficial] |
| Triángulos para móvil | 10 000 en la guía de exportación de Blender | [Oficial, no aplica a SPECS] |
| Texturas | 512 x 512 o menos; 1024 solo si se nota | [Oficial] |
| Materiales | Evitar PBR; usar pocos; evitar sombras, reflejos y mapas de entorno | [Oficial] |
| Draw calls | Reducirlas, combinar mallas, instanciar; **sin cifra máxima encontrada** | [Verificar] |
| Mallas invisibles | **Siguen renderizándose**: hay que desactivarlas | [Oficial] |
| Tamaño de la Lens | 25 MB en Spectacles; 8 MB en Snapchat | [Oficial, legacy; confirmar para SPECS 27] |
| Rig | Menos de 100 joints, 4 influencias por vértice | [Oficial] |

El límite de 25 MB es de **publicación**, y el hackathon no pide publicar la Lens. Aun así es un buen presupuesto.

Consumo, calor y FPS reales no se pueden validar sin dispositivo. En la descripción conviene escribir "logic proven" para lo probado y "feel unproven" para lo demás, como sugiere el skill pack.

**Presupuesto propuesto para la escena [Inferencia]**

| Concepto | Objetivo |
|---|---|
| Triángulos por esqueleto | 45 000 |
| Total visible | menos de 100 000 |
| Mallas por esqueleto | 25 a 40, no 320 |
| Materiales | 1 compartido más 1 de resaltado |
| Textura | color por vértice, o 1 atlas de 1024 como máximo |
| GLB por esqueleto | menos de 3 MB |

### 4.5 Interacción y preview

**Funciona en el preview [Oficial]:** caminar con WASD, subir y bajar con Q/E, mirar con el botón derecho, pinch simulado con clic, botones, sliders, arrastrar, sonido espacial, animación y modelos 3D.

**No se puede demostrar [Oficial]:** gestos a dos manos, gestos personalizados, seguimiento real de manos, cámara real, persistencia entre sesiones como criterio de demo, varios usuarios y comodidad.

**Necesita sustituto [Oficial]:** voz (siempre con un botón equivalente) e IA (con respuesta fija de respaldo).

- SIK se llama ahora **Interaction Kit**. En código: `InteractionKit.lspkg`, no `SpectaclesInteractionKit.lspkg`.
- El preview debe estar en **SPECS 27** o Interaction Kit detiene la Lens.
- LEAF necesita Lens Studio 5.25 e Interaction Kit 4.0.0 o posterior.
- Objetivos de selección: al menos 2° y 1° de separación. A 110 cm: mínimo 4 cm, mejor 6 cm.

Por eso **no conviene seleccionar huesos pequeños directamente**. Se seleccionan regiones con colliders simples y amplios.

### 4.6 Color y texto

- Pantalla aditiva: **el negro es transparente** y los tonos oscuros se ven débiles. Las sombras oscuras no funcionarán.
- Blanco al 80-90 % de brillo y entre 5 y 10 % del campo visual. Un esqueleto marfil claro ocupa mucho: usar un tono hueso medio y reservar el más brillante para lo seleccionado **[Inferencia]**.
- No distinguir femenino y masculino solo por color. Usar posición y etiqueta, y al menos 30° de diferencia de tono.
- Poner fondo detrás del texto. A 110 cm, 1 cm equivale a 32 px. Estilos oficiales: Body 35 px, Caption 30 px, Headline 1 45 px.

---

## 5. Auditoría de archivos y assets

### 5.1 Inventario

| Archivo | Tamaño | Contenido |
|---|---|---|
| `Esqueleto humano.blend` | 64.0 MB | Modelo adaptado, 2 escenas, 9 cámaras, 5 luces |
| `taller\SkeletalSystem100.fbx` | 41.3 MB | 1 952 mallas, incluye inserciones musculares y puntos de referencia; 1.65 M triángulos |
| `taller\Joints100.fbx` | 9.8 MB | 416 mallas; 294 contienen "ligament" en el nombre; 358 000 triángulos |
| `taller\base.py` | 8 KB | Importa, clasifica, traduce, limpia y crea materiales |
| `taller\pulir.py` | 1 KB | Aplica un nivel de subdivisión |
| `taller\estudio.py` | 10 KB | Materiales, luces, cámaras, guardado y renders |
| `taller\verificar.py` | 2 KB | Comprueba 320 mallas, lados, materiales y encuadres |
| `taller\estudio.log` | 1 KB | Registro del render. El único error es de miniatura; el .blend se guardó bien |
| `vistas\*.png` | 7.7 MB | Tres vistas, cráneo y tórax |
| `LEEME.txt` | 3 KB | Guía, créditos y licencia |
| `docs\AnatomyLab_AR_...docx` | 255 KB | Especificación técnica |

`base.py`, `pulir.py` y `estudio.py` guardan archivos: `estudio.py` **sobrescribe `Esqueleto humano.blend`**. No ejecutarlos sobre la carpeta original. `base.blend` y `pulido.blend`, los pasos intermedios, ya no están.

### 5.2 Medidas [Medido]

| Medida | Valor |
|---|---|
| Altura total | 1.6962 m (Z de 0.0001 a 1.6962) |
| Ancho y fondo | 66.9 cm y 25.0 cm |
| Fémur / tibia, longitud máxima | 456 mm / 358 mm |
| Húmero / radio | 320 mm / 246 mm |
| Ancho de la pelvis | 269 mm |
| Ancho entre escápulas | 347 mm |
| Cráneo con mandíbula | 148 x 204 x 209 mm |

- El modelo está en metros reales, con pies en el suelo, centrado y sin escalas ni rotaciones pendientes. **La escala 1:1 ya está bien resuelta.**
- Las mitades izquierda y derecha tienen recuentos iguales y los coxales coinciden en el espejo: es un modelo simetrizado, no un individuo real.
- La especificación propone 175 cm. **Recomiendo no reescalar a 175**: el modelo mide 169.6 cm como esqueleto y BodyParts3D parte del modelo de vóxeles TARO. NICT publica 172.8 cm para su modelo masculino, compatible con 169.6 cm más tejidos blandos **[Inferencia]**.

### 5.3 Complejidad [Medido]

| Región | Mallas | Triángulos |
|---|---:|---:|
| Caja torácica | 27 | 1 061 670 |
| Cabeza y cuello | 57 | 1 033 330 |
| Cartílagos y articulaciones | 82 | 796 176 |
| Columna | 26 | 418 170 |
| Cintura escapular y brazos | 10 | 392 720 |
| Pies | 54 | 196 128 |
| Manos | 54 | 153 048 |
| Muslos y piernas | 8 | 83 512 |
| **Pelvis (coxales)** | **2** | **44 016** |
| **Total** | **320** | **4 178 770** |

- La subdivisión de `pulir.py` multiplicó la geometría por más de cinco. Las mismas 320 piezas suman **756 271 triángulos en los FBX**.
- La distribución es la contraria a la que interesa: **la pelvis, pieza clave de la comparación, tiene el 1 % de los triángulos**. Los dientes suman 279 264.
- Hay 558 ranuras de material en 320 objetos. Exportado así, un esqueleto podría generar cientos de draw calls **[Inferencia]**.
- 11 objetos tienen bordes no manifold. Solo 91 de 320 tienen UV. No hay color por vértice.

**Ensayo de reducción.** Se hizo en memoria y se exportó solo a una carpeta temporal:

| Objetivo | Triángulos reales | GLB | GLB con Draco |
|---|---:|---:|---:|
| 200 000 | 199 877 | 4.29 MB | 1.21 MB |
| 100 000 | 101 040 | 2.42 MB | 0.85 MB |

El tamaño de archivo no es problema. La calidad sí: con reducción uniforme a 100 000, la pelvis sigue siendo reconocible, pero **el cráneo queda facetado y se abren huecos en las suturas**. Hace falta reparto por región y unir el cráneo.

### 5.4 ¿Hay versión femenina?

**No.** Solo existe la colección `ANATOMÍA / Adulto`. Ningún objeto de los dos FBX contiene "female", "male", "woman" ni "sex". BodyParts3D se describe oficialmente como modelo de **un hombre adulto** [Fuente].

**Aviso importante sobre la pelvis actual.** Una estimación aproximada del ángulo subpúbico sobre la malla da entre 78° y 95°, según el tramo medido. En un estudio con TC, las medias fueron 67.9° en hombres y 82.9° en mujeres [Fuente]. No es una medición antropométrica formal, pero indica que **la pelvis actual podría no ser un buen ejemplo masculino**. Debe revisarse antes de rotularla. La sección 6.2 ofrece un sustituto masculino.

### 5.5 Licencias

| Fuente | Licencia | Obligaciones |
|---|---|---|
| Z-Anatomy y FBX de LluisV | CC BY-SA 4.0 | Atribuir, indicar cambios, compartir adaptaciones con la misma licencia |
| BodyParts3D, histórica | CC BY-SA 2.1 Japón | Conservar la atribución |
| BodyParts3D, vigente | CC BY 4.0 (página actualizada el 27-feb-2025) | Atribuir |
| Universidad de Denver, Visible Human | CC BY 4.0 | Atribuir, indicar cambios |

**Riesgo detectado: componentes no comerciales.** El README de Z-Anatomy enumera entre sus referencias un modelo del **oído interno bajo CC BY-NC-SA 4.0** y un riñón bajo CC BY-NC 4.0. Nuestro modelo incluye seis huesecillos del oído (martillo, yunque y estribo). No pude confirmar que procedan de ese modelo. **Recomiendo excluirlos**: son invisibles a escala real y ahorran 87 064 triángulos.

El cambio de licencia de BodyParts3D no relicencia automáticamente lo derivado por Z-Anatomy. Trabajar bajo CC BY-SA 4.0 es lo prudente.

### 5.6 Trabajo previo y regla de "proyecto nuevo"

**Corrección a la premisa del encargo.** El periodo empezó el **22 de diciembre de 2026**, y todos los archivos de `bones` tienen fecha de creación y modificación del **26 de diciembre**. La evidencia local indica que la adaptación en Blender se hizo **dentro** del periodo. Las fechas de archivo no prueban por sí solas cuándo empezó el trabajo: el participante debe confirmarlo.

| Elemento | Tratamiento |
|---|---|
| Mallas de Z-Anatomy y BodyParts3D | Preexistentes y de terceros: **divulgar siempre** |
| Scripts, traducción y materiales de Blender | Hechos el 26 dic según los archivos. Divulgar como preparación de assets fuera de CLAD |
| Si hubo trabajo antes del 22 dic | Declararlo con fecha y alcance |
| Código de la Lens | Debe ser nuevo y construirse con CLAD |

Los modelos 3D con licencia están bien: el resumen oficial de la sesión de construcción dice "licensed 3D models are fine".

Texto base para la descripción, a completar por el participante:

> The skeleton meshes are third-party work: Z-Anatomy (CC BY-SA 4.0), derived from BodyParts3D, and [Visible Human models, University of Denver, CC BY 4.0]. I adapted them in Blender during the submission period, with AI coding assistance: selection, scaling, simplification and merging. All Lens code and interaction design is new and was built with CLAD during the submission period.

### 5.7 Qué está listo

| Listo | No listo |
|---|---|
| Escala, orientación y apoyo en el suelo | Versión femenina |
| Piezas separadas y clasificadas por región | Presupuesto de triángulos |
| Nombres en español y original inglés en `Fuente` | Catálogo en inglés e identificadores estables |
| Lado y región como propiedades | Materiales y color exportables |
| Créditos en `LEEME.txt` | Pivotes, colliders y GLB |
| Renders de referencia | Licencias en formato de repositorio |

---

## 6. Trabajo 3D pendiente

### 6.1 Diferencias anatómicas que deben verse

| Región | Femenina, tendencia | Masculina, tendencia | Prioridad |
|---|---|---|---|
| Ángulo subpúbico | Más abierto, forma de "U" | Más cerrado, forma de "V" | **Alta** |
| Entrada de la pelvis | Más amplia y redondeada | Más estrecha, en forma de corazón | **Alta** |
| Escotadura ciática mayor | Más ancha | Más estrecha | **Alta** |
| Sacro | Más corto y ancho | Más largo y estrecho | **Alta** |
| Cráneo | Rasgos en general más suaves | Arco superciliar, mastoides y mandíbula más marcados | Media |
| Talla y robustez | Menores en promedio | Mayores en promedio | Media |

Las filas de pelvis y sacro proceden de fuentes consultadas. Las de cráneo y robustez son conocimiento anatómico general y **deben contrastarse con una referencia** antes de usarse como contenido.

**Precisión.** Son tendencias con mucho solapamiento, no categorías perfectas. Las medias del ángulo subpúbico cambian según el estudio: 67.9° y 82.9° en uno; 101° y 138° en otro con otra población y método. La Lens debe hablar de "typical" y "estimate", no de certeza, ni confundir el sexo estimado con el género.

### 6.2 Opciones para el esqueleto femenino

| Opción | Ventajas | Inconvenientes | Valoración |
|---|---|---|---|
| **A. Escalar el actual** | Muy rápida | No es una pelvis femenina; es un modelo masculino pequeño | Insuficiente. **No presentarla como esqueleto femenino** |
| **B. Deformar el actual con medidas** | Una sola topología y licencia | Pelvis esculpida, precisión difícil de defender | Plan de respaldo |
| **C. Híbrido con Visible Human Female** | Pelvis, sacro, piernas y pies de una mujer real; CC BY 4.0 | Hay que unirlo a la parte superior adaptada | **Recomendada** |
| **D. Segmentar la TC completa** | Femenino de cuerpo entero real | Trabajo largo y limpieza difícil | Solo si sobra tiempo |
| **E. Modelo comercial** | Aspecto acabado | La licencia puede impedir subirlo al repositorio | Evitar |
| **F. NIH 3D 3DPX-004896 y 3DPX-016666** | Femeninos | CC BY-NC-ND y CC BY-NC-SA | Descartar |

**Datos de la opción C [Fuente]**

- Repositorio: `https://digitalcommons.du.edu/visiblehuman/1` (mujer) y `/2` (hombre).
- Mujer de 59 años, 62 pulgadas, unos **157 cm**. Hombre de 39 años, 71 pulgadas, unos **180 cm**.
- 28 huesos por persona, de la pelvis a los pies: coxales, sacro, cóccix, fémures, rótulas, tibias, peronés y tarso. Metatarsianos y falanges vienen agrupados.
- "Final 3D STL Models" del conjunto femenino: 87.8 MB.
- También hay TC femenina alineada de cabeza a pies (301.9 MB), útil para la opción D.

**Por qué encaja**

- El fémur, la pelvis y los pies femeninos se usan **a su tamaño original real**.
- El conjunto masculino equivalente resuelve la duda sobre la pelvis actual: dos pelvis reales, del mismo laboratorio y método.

**Limitaciones que hay que declarar**

- El torso, los brazos y el cráneo femeninos serían una **adaptación escalada del modelo masculino**. No es un esqueleto femenino completo de una persona.
- Es una mujer de 59 años; no representa a todas.
- Los datos provienen de personas reales fallecidas del Visible Human Project. Tratarlos con respeto y sin humor en el video.

CC BY 4.0 puede integrarse en una adaptación CC BY-SA 4.0 conservando los créditos **[Inferencia, no es asesoría legal]**.

### 6.3 Alturas objetivo

| Versión | Altura del esqueleto | Justificación |
|---|---|---|
| Masculina | **169.6 cm**, sin cambios | Tamaño nativo del asset |
| Femenina | **unos 155 a 157 cm**, según el ensamblaje | Coherente con una estatura de 157 cm y con piernas y pelvis sin reescalar |

- Media mundial de adultos nacidos en 1996: **159 cm en mujeres y 171 cm en hombres** [Fuente: Our World in Data]. Las dos versiones quedan cerca.
- La estatura en vida incluye tejidos blandos, por lo que el esqueleto mide algo menos.
- Factor inicial para la parte superior: 156 / 169.6 = **0.92**. Ajustarlo para que L5 encaje con el sacro. No escalar la pelvis para que encaje.
- Llamarlo "life-size reference skeleton", no "tamaño promedio universal".

### 6.4 Lista de trabajo para Codex CLI (`gpt-6.3-astra`, medium)

**Reglas para todas las tareas**

- Trabajar en una carpeta nueva. No sobrescribir `Esqueleto humano.blend`, los FBX ni los scripts de `taller\`.
- Un script reproducible por etapa, con informe de medidas.
- Blender en metros. Z hacia arriba en Blender; el exportador glTF convierte a Y hacia arriba.

| # | Tarea | Aceptación |
|---|---|---|
| **3D-1** | **Prueba de escala.** Exportar cubo de 1 m, regla de 1.70 m y un fémur en GLB | 100 y 170 unidades en Lens Studio; fémur de 45.6 |
| **3D-2** | **Base masculina ligera.** Partir de los **FBX originales**, no de la malla subdividida. Reutilizar la clasificación de `base.py` | Altura de 1.696 m ± 2 mm |
| **3D-3** | **Quitar lo que no se ve:** huesecillos del oído, núcleos pulposos, raíces dentales, interior craneal | Sin cambio visible a 60 cm |
| **3D-4** | **Validar la pelvis masculina.** Medir ángulo subpúbico, entrada pélvica y escotadura; comparar con Visible Human Male | Decisión escrita: conservar o sustituir |
| **3D-5** | **Obtener los huesos femeninos** de Denver. Registrar URL, DOI, licencia, fecha y SHA-256 | 28 huesos, unidades y lado comprobados |
| **3D-6** | **Ensamblar el esqueleto femenino.** Alinear pose, apoyar los pies en Z=0, unir L5 con S1 y adaptar la parte superior | Sin huecos ni intersecciones evidentes; pelvis y fémures a tamaño original |
| **3D-7** | **Reducir por región** según la tabla siguiente | Hasta 45 000 triángulos por esqueleto; silueta validada en renders |
| **3D-8** | **Unir por región seleccionable** | De 25 a 40 mallas con los mismos nombres en ambos |
| **3D-9** | **Color exportable:** hornear oclusión y tono en color por vértice, o en un atlas de 1024 | Un material, sin nodos procedimentales, legible sobre fondo claro |
| **3D-10** | **Colliders y anclas:** caja o cápsula por región y un punto por etiqueta | Mínimo 6 cm para uso a 110 cm |
| **3D-11** | **Exportar** `skeleton_female.glb` y `skeleton_male.glb`, sin Draco primero | Menos de 3 MB cada uno; importan sin avisos |
| **3D-12** | **Catálogo** `structures.json` | IDs únicos y correspondencia completa con las mallas |
| **3D-13** | **`THIRD_PARTY_NOTICES.md` en inglés** | Autor, fuente, licencia y cambios por componente |

**Presupuesto inicial por esqueleto**

| Región | Triángulos |
|---|---:|
| Pelvis y sacro | 12 000 |
| Cráneo y mandíbula, unidos | 10 000 |
| Costillas, esternón y cartílagos | 8 000 |
| Columna y discos | 6 000 |
| Fémures, rótulas, tibias y peronés | 3 500 |
| Hombros y brazos | 2 500 |
| Manos y pies | 3 000 |
| **Total** | **45 000** |

**Nombres de nodo:** `F_pelvis_hip_L`, `M_pelvis_hip_L`, y así sucesivamente. ASCII, sin espacios, tildes ni puntos medios. Los nombres actuales contienen espacios, tildes y `·`: no usarlos como claves en código.

**Origen común:** centro entre los pies, a nivel del suelo, en ambos esqueletos. Comprobar en Lens Studio hacia qué lado mira el modelo.

### 6.5 Pivotes articulares, solo si se elige movimiento

No hacen falta para la dirección recomendada. Si se añade una articulación:

- **Codo:** eje por el centro de tróclea y capítulo. Mover cúbito, radio y mano.
- **Rodilla:** eje transversal por los cóndilos femorales. Es una simplificación: la rodilla real también rueda y se desliza. La rótula necesita su propio movimiento.
- Usar objetos vacíos como padres, sin skinning. Los orígenes actuales, en el centro de cada caja, **no sirven**.

---

## 7. Brecha de alcance y recomendación

### 7.1 Especificación frente a objetivo

| Elemento de AnatomyLab AR | Aporta al objetivo 1:1 F/M | Decisión |
|---|---|---|
| Colocación en suelo y escala 1:1 | Esencial | **Mantener** |
| Versiones femenina y masculina | Esencial, **pero la especificación no la menciona** | **Añadir** |
| Selección y etiquetas | Alto | Mantener por región |
| Evaluación espacial | Alto | Reducir a un solo reto |
| Capas y aislamiento | Medio | Solo atenuar lo que no se estudia |
| Lección guiada | Medio | Tres paradas breves |
| Codo y rodilla | Bajo; se parece a Hingra | Dejar fuera |
| Voz | Bajo; puede no funcionar en preview | Dejar fuera |
| Tutor de IA, RAG, FastAPI, base de datos | Bajo; mucho riesgo | Dejar fuera |
| Manipulación con dos manos y zoom | No demostrable; rompe el 1:1 | Dejar fuera |

La especificación reúne unas ocho áreas funcionales. El skill pack pide un solo momento bien hecho y Design premia una experiencia coherente. **Hacer menos mejora la puntuación.**

### 7.2 Propuesta de experiencia

Es material para que el participante responda a `plan-lens` **con sus propias palabras**, no un brief terminado.

- **Problema:** los libros muestran las diferencias del esqueleto como dibujos pequeños y planos. No se percibe su tamaño real ni su forma en volumen.
- **Para quién:** estudiantes de anatomía, enfermería, medicina, antropología o arte.
- **Por qué gafas:** el esqueleto tiene tu escala, está en tu suelo y se examina caminando y agachándose.

| Paso | Qué ocurre |
|---|---|
| 1. Colocar | Pinch en el suelo. Aparecen dos esqueletos de tamaño real, uno al lado del otro |
| 2. Acercarse | Al llegar a la pelvis, el resto se atenúa y aparece una etiqueta corta |
| 3. Comparar | Un botón superpone el contorno de la otra pelvis a la misma escala |
| 4. Reto | Desaparecen las etiquetas y queda un esqueleto. "Look closely. Female or male?" |
| 5. Respuesta | Se ilumina la evidencia en el hueso, con lenguaje de estimación |
| 6. Reinicio | Nuevo orden y nueva ronda |

### 7.3 Prioridades

| Nivel | Contenido |
|---|---|
| **P0, imprescindible** | Dos esqueletos 1:1, colocación en suelo, comparación de pelvis, etiquetas breves, reinicio |
| **P1, muy recomendable** | Superposición del contorno, reto sin etiquetas, sonido espacial |
| **P2, si sobra tiempo** | Segunda parada en cráneo, español e inglés, ficha de altura |
| **Fuera** | IA, voz, backend, cuentas, progreso, simulación articular, dos manos |

**Versión mínima de rescate:** si el femenino completo no llega, mostrar el masculino entero y las **dos pelvis reales de Denver** a 1:1. Ofrece la comparación principal sin fingir un esqueleto femenino completo.

### 7.4 Criterios de "terminado", comprobables en preview

1. Tras un pinch en el suelo, los dos esqueletos aparecen apoyados y miden lo previsto en centímetros.
2. Al acercarse a la pelvis, aparece una sola etiqueta y el resto se atenúa.
3. **Compare** superpone el contorno de la otra pelvis sin cambiar la escala.
4. En el reto se puede responder y ver la evidencia iluminada.
5. **Restart** devuelve la experiencia al inicio.

---

## 8. Riesgos y preguntas abiertas

### 8.1 Riesgos

| Riesgo | Nivel | Mitigación |
|---|---|---|
| **Propiedad intelectual.** El reglamento pide que el envío sea "solely owned"; las mallas son CC BY-SA de terceros | **Alto** | Pedir aclaración escrita **ya**. Separar código propio y assets |
| La idea se percibe como repetida | **Alto** | Enfocar en la comparación F/M; revisar galerías; llevar la idea al 8 de enero |
| Presentar un modelo masculino escalado como femenino | **Alto** | Opción C y declarar qué partes son adaptadas |
| La pelvis "masculina" no es típica | Medio-alto | Tarea 3D-4 |
| Componentes no comerciales de Z-Anatomy | Medio | Excluir huesecillos del oído |
| Exceso de alcance | **Alto** | Congelar P0 antes de construir |
| Lens Studio y CLAD sin instalar | **Alto** | Es el primer paso; bloquea incluso `plan-lens` |
| Rendimiento del equipo con gráficos integrados | Medio | Probar pronto un GLB ligero en el preview |
| Escala equivocada al importar | Medio | Tarea 3D-1 |
| Campo de visión estrecho | Medio | Llegada desde lejos y estudio por regiones |
| Trabajo 3D hecho fuera de CLAD | Bajo-medio | Divulgarlo; hacer escena, scripts e interacción con CLAD |
| Contenido anatómico incorrecto | Medio | Pocas afirmaciones, con fuente y revisión humana |

**Sobre la propiedad intelectual.** A favor: el reglamento admite material con permiso del titular y software de código abierto cumpliendo su licencia, y Devpost indicó que los modelos 3D con licencia están bien. En contra: el texto literal exige titularidad exclusiva y prevalece sobre otros materiales. La sección 11.6 pide consultar por escrito las ambigüedades antes del cierre.

Mensaje sugerido para `support@devpost.com` y `jholmes@devpost.com`; lo envía el participante:

> My Lens uses third-party human skeleton meshes licensed CC BY-SA 4.0 (Z-Anatomy, derived from BodyParts3D) and CC BY 4.0 (University of Denver). I adapted them in Blender. All Lens code and design is new and built with CLAD during the submission period. Is this allowed under the Submission Ownership and Intellectual Property sections if I credit the sources, disclose the assets and keep the adapted meshes under CC BY-SA 4.0?

### 8.2 Calendario por hitos

| Fecha límite | Hito |
|---|---|
| 28 dic | Lens Studio, MCP, CLAD y skill pack funcionando. Consulta de licencias enviada |
| 30 dic | Prueba de escala superada y `plan-lens` completado |
| 4 ene | Base masculina ligera y huesos femeninos obtenidos |
| 7 ene | Flujo básico en preview, aunque sea con modelos provisionales |
| **8 ene, 10:00 a. m.** | Before It Ships: presentar la idea |
| 14 ene | Los dos esqueletos finales integrados |
| 18 ene | P0 completo y pruebas LEAF. **Congelar funciones** |
| **21 ene, 10:00 a. m.** | Will It Ship: llevar la Lens y un primer video |
| 23 ene | Video, repositorio y descripción terminados |
| **24 ene** | **Enviar, un día antes** |
| 25 ene, 4:00 p. m. | Cierre oficial |

Son metas propuestas a partir de las fechas oficiales, no estimaciones de esfuerzo.

### 8.3 Preguntas para el participante

1. ¿Hiciste algo de este proyecto antes del 22 de diciembre a las 9:00 a. m.?
2. ¿Aceptas un femenino híbrido y declarado, o necesitas que todos los huesos sean de una mujer?
3. ¿Te convence centrar la experiencia en comparar pelvis y en el reto?
4. ¿Cuál es tu conexión personal con el tema? Será el centro del video.
5. ¿Participas solo o en equipo?
6. ¿Repositorio público o privado?
7. ¿Narrarás en inglés o en español con subtítulos?
8. ¿Conoces a alguien de anatomía que pueda revisar los textos?
9. ¿Tendrás acceso a unas SPECS? No es obligatorio.

---

## 9. Insumos para arquitectura y entrega

### 9.1 Decisiones propuestas para la fase de arquitectura

| Tema | Propuesta |
|---|---|
| Carpeta | Proyecto nuevo creado por Lens Studio, **fuera de `bones`**, que será el repositorio |
| Ejecución | Todo local: TypeScript en la Lens, sin red ni backend |
| Unidades | Centímetros. Escala del contenido fija en 1 |
| Datos | Un JSON o módulo local con regiones, textos y evidencias |
| Estado | Una máquina de estados única |
| Interacción | Interaction Kit y UI Kit, compatibles con ratón y LEAF |
| Assets | Dos GLB intercambiables, con los mismos nombres de región |

**Estados:** `PLACING → OVERVIEW → STUDY(region) → COMPARE → CHALLENGE → REVEAL → OVERVIEW`

**Módulos sugeridos**

| Módulo | Responsabilidad |
|---|---|
| `PlacementController` | Consulta al suelo, vista previa, confirmación y posición de respaldo |
| `SkeletonView` | Mostrar, atenuar y resaltar regiones |
| `ProximityGuide` | Decidir la región activa según distancia y mirada |
| `CompareController` | Alinear y superponer la otra pelvis |
| `ChallengeController` | Elegir caso, recibir respuesta y mostrar evidencia |
| `LabelPresenter` | Una etiqueta legible a la vez |
| `ExperienceState` | Transiciones y reinicio |

**Contrato mínimo de datos**

```ts
interface RegionInfo {
  id: "pelvis" | "skull";
  nodeNames: { female: string[]; male: string[] };
  anchorNode: { female: string; male: string };
  label: { en: string; es?: string };
  cue: { female: string; male: string }; // "typically", nunca absoluto
  source: { title: string; url: string };
}
```

**Decisiones técnicas que debe cerrar la arquitectura**

- Cómo atenuar: la transparencia en muchas mallas superpuestas cuesta rendimiento. Probar primero un color más tenue sobre material opaco.
- Superposición: usar un contorno o malla simplificada de la pelvis, no otro esqueleto completo.
- Alinear las pelvis por un punto anatómico común, por ejemplo el centro del borde superior del sacro.
- Desactivar los objetos ocultos y sus colliders.

**Estructura del repositorio**

```
<proyecto-lens>/
  *.esproj, Assets/, Packages/     # según los genere Lens Studio
  devpost/design-brief.md          # obligatorio, en la raíz
  docs/architecture.md
  tools/blender/                   # scripts 3D
  README.md
  LICENSE                          # código propio
  THIRD_PARTY_NOTICES.md           # assets y licencias
```

- Subir los GLB finales. Los FBX originales no son necesarios: basta con enlace y SHA-256.
- **No subir `.mcp.json` sin revisarlo.** La configuración del MCP usa un token de autorización; excluirlo en `.gitignore` si lo contiene.
- Los GLB adaptados deben indicar CC BY-SA 4.0; el código puede llevar otra licencia.

**SHA-256 de origen**

| Archivo | SHA-256 |
|---|---|
| `SkeletalSystem100.fbx` | `294a649765cd060a62a4095da52b9c8ef2d97769aa447e196448aa5f7d596dea` |
| `Joints100.fbx` | `f4ba7a910cdaef99e31530f368628780d9f06b5d77853f8b721f47f67137e823` |
| `Esqueleto humano.blend` | `f62632b8d15d5f5319414c80e2355d3db8016da53667078a5a2abe18047d0836` |

### 9.2 Reparto por fases

| Fase | Herramienta | Entrada | Salida |
|---|---|---|---|
| Idea y brief | Claude Code con `plan-lens`, **respondido por el participante** | Secciones 3 y 7 | `devpost/design-brief.md` |
| Arquitectura | Claude Code, Opus 5.6, high | Brief, secciones 4 y 9 | `docs/architecture.md` |
| 3D | Codex CLI, `gpt-6.3-astra`, medium | Sección 6 | Dos GLB, catálogo y créditos |
| Construcción | Claude Code, Opus 5.5, high, **con CLAD y MCP** | Brief, arquitectura y GLB | Lens y pruebas LEAF |

Snap advierte que una construcción completa con CLAD puede tardar 30 minutos o más [Oficial].

### 9.3 Guion orientativo del video

| Tiempo | Contenido |
|---|---|
| 0:00-0:10 | Los dos esqueletos aparecen en la habitación, en el preview |
| 0:10-0:30 | Quién eres, qué problema resuelve y para quién |
| 0:30-1:15 | Colocar, acercarse y comparar pelvis, sin cortes engañosos |
| 1:15-1:35 | Reto y respuesta |
| 1:35-1:50 | Qué aprendiste y límites honestos |
| 1:50-1:55 | Créditos de modelos |

Apuntar a 1:55 como máximo. El texto debe escribirlo el participante.

### 9.4 Checklist de entrega

**Preparación**
- [ ] Lens Studio 5.25 o posterior, preview en SPECS 27
- [ ] `lens-studio` conectado y `ls-clad` instalado
- [ ] Skill pack instalado y `plan-lens` completado
- [ ] Respuesta de Devpost sobre licencias guardada
- [ ] Galerías de rondas anteriores revisadas

**Proyecto**
- [ ] Alturas verificadas en centímetros
- [ ] Flujo completo sin errores desde un inicio limpio
- [ ] Pruebas LEAF para cada criterio
- [ ] Interfaz en inglés y sin texto oscuro
- [ ] Probado también en el entorno `Plane` y en una habitación

**Repositorio**
- [ ] Proyecto de Lens Studio y `devpost/` en la raíz
- [ ] README y avisos de terceros en inglés
- [ ] Sin tokens, credenciales ni datos personales
- [ ] Público, o compartido con los dos correos

**Video y formulario**
- [ ] YouTube público, comprobado en ventana privada
- [ ] Menos de 2:00, no 3:00
- [ ] El preview se ve funcionando
- [ ] Audio en inglés o subtítulos en inglés
- [ ] Sin música ni marcas no autorizadas
- [ ] Descripción: qué hace, para quién, qué aprendiste y assets preexistentes
- [ ] Enviado, no solo guardado como borrador

---

## 10. Fuentes

### Hackathon
- Reglas, resumen, recursos y fechas, leídas de las copias locales: https://learn-specs.devpost.com/ , https://learn-specs.devpost.com/rules , https://learn-specs.devpost.com/resources , https://learn-specs.devpost.com/details/dates
- Skill pack, leído completo (SKILL, referencias y plantilla): https://github.com/challengepost/learn-specs
- Grabaciones enlazadas, **no vistas**: https://youtu.be/IP4W6JxsgvI , https://youtu.be/vPid--LgCfo , https://youtu.be/exAYCGeP70Y

### Lens Studio y SPECS, documentación vigente
- CLAD en Claude Code: https://docs.lensstudio.com/build-with-ai/clad/set-up/developer-mode-with-claude-code
- Agentes y skills de CLAD: https://docs.lensstudio.com/build-with-ai/clad/about/agents-and-skills
- LEAF: https://docs.lensstudio.com/build-with-ai/clad/tools/test-your-lens-with-leaf
- Crear un proyecto SPECS: https://docs.lensstudio.com/get-started/set-up/set-up-lens-studio-for-specs
- Preview para SPECS: https://docs.lensstudio.com/get-started/connect-and-test/preview-lenses-for-specs
- World Query: https://docs.lensstudio.com/develop/capabilities/ar/world/world-query
- Colocación en superficies: https://docs.lensstudio.com/design/design-principles/surface-placement
- Distancias: https://docs.lensstudio.com/design/design-principles/distance-and-units
- Campo de visión: https://docs.lensstudio.com/design/introduction/field-of-view
- Interacciones: https://docs.lensstudio.com/design/design-principles/interactions
- Color aditivo: https://docs.lensstudio.com/design/introduction/additive-display-and-color
- Tipografía: https://docs.lensstudio.com/design/design-system/typography
- Importar glTF: https://docs.lensstudio.com/develop/foundation/lens-studio-workflow/assets-pipeline/gltf-import
- Importar FBX: https://docs.lensstudio.com/develop/foundation/lens-studio-workflow/assets-pipeline/fbx-3d-object-import
- Exportar desde Blender: https://docs.lensstudio.com/develop/foundation/lens-studio-workflow/assets-pipeline/blender-3d-object-export
- Rendimiento en SPECS: https://docs.lensstudio.com/publish/performance-and-optimization/optimizing-lens-performance
- Guía general, 100 000 triángulos: https://docs.lensstudio.com/publish/performance-and-optimization/performance-optimization-guide
- Modelos y texturas: https://docs.lensstudio.com/design/assets-optimization/3d-models-and-textures
- True Size Objects, no compatible con SPECS: https://docs.lensstudio.com/resources/examples/true-size-objects

### Spectacles 2024, documentación legacy
- Tamaños y posiciones: https://developers.snap.com/spectacles/best-practices/design-for-spectacles/positioning-sizing-content
- Buenas prácticas: https://developers.snap.com/spectacles/best-practices/design-for-spectacles/design-best-practices
- Publicación, 25 MB y 60 FPS: https://developers.snap.com/spectacles/get-started/start-building/publishing-lens

### Modelos y licencias
- FBX de Z-Anatomy: https://github.com/LluisV/Z-Anatomy/tree/PC-Version/Resources/Models/FBX
- Z-Anatomy, licencias y componentes: https://github.com/Z-Anatomy/Models-of-human-anatomy
- BodyParts3D: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html
- Licencia vigente de BodyParts3D: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Visible Human Female, Denver: https://digitalcommons.du.edu/visiblehuman/1
- Visible Human Male, Denver: https://digitalcommons.du.edu/visiblehuman/2
- Artículo del conjunto de Denver: https://pmc.ncbi.nlm.nih.gov/articles/PMC9849470
- CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/

### Anatomía y estatura
- Estatura mundial: https://ourworldindata.org/human-height
- Ángulo subpúbico en TC, 67.9° y 82.9°, dato tomado del resultado de búsqueda; el artículo parece tener una errata en una desviación estándar: https://brieflands.com/articles/ijr-82368.html
- Comparación de pelvis: https://med.libretexts.org/Bookshelves/Anatomy_and_Physiology/Anatomy_and_Physiology_(Boundless)/7:_Skeletal_System_-_Parts_of_the_Skeleton/7.7:_The_Hip/7.7E:_Comparison_of_Female_and_Male_Pelves

### Consultadas solo a través de resultados de búsqueda
- NICT, modelo masculino de 172.8 cm: https://emc.nict.go.jp/bio/data/data02_e.html
- Ángulo subpúbico en otras poblaciones: https://pmc.ncbi.nlm.nih.gov/articles/PMC7118257 , https://pmc.ncbi.nlm.nih.gov/articles/PMC5768563 , https://pmc.ncbi.nlm.nih.gov/articles/PMC9200013
- NIH 3D: https://3d.nih.gov/entries/3DPX-004896 , https://3d.nih.gov/entries/3DPX-016666
- Hingra: https://devpost.com/software/hingra
- Lens anatómica en Spectacles: https://www.fastcompany.com/91191399/snap-spectacles-2024-snapchat-ar , https://www.engadget.com/social-media/snaps-fifth-generation-spectacles-bring-your-hands-into-into-augmented-reality-180026541.html , https://arinsider.co/2024/09/17/snap-uplevels-ar-hands-on-with-spectacles-gen-5/
- Presentación de SPECS, 51°: https://newsroom.snap.com/introducing-specs-augmented-reality-glasses

### Límites de esta investigación
- Sin Lens Studio instalado no se probó ninguna importación, colocación ni rendimiento.
- No se vieron las grabaciones ni se leyeron las galerías de proyectos.
- No se descargaron los modelos de Denver: contenido y licencia se leyeron en sus páginas.
- Las medidas anatómicas de la malla son aproximadas y no tienen validación clínica.
- Lo relativo a licencias es una lectura técnica, no asesoría legal.
