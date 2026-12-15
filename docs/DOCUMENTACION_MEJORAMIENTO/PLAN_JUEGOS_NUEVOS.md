# Plan de juegos nuevos de Explora

Fecha: 2026-12-15 · Estado: **en curso**. Implementados: el juego 1, «Descubre el pueblo», el juego 2, «Haz llegar el agua», y el juego 3, «Ruta por Colombia» (ver REGISTRO_CAMBIOS.md, 2026-12-15). Su contenido está pendiente de revisión por un especialista.

## 1. Objetivo

Agregar juegos que cumplan dos condiciones a la vez:

1. **Mecánica nueva:** que no se parezca a la de ningún juego actual.
2. **Tema del proyecto:** que enseñe los temas que Explora ya trabaja.

**Mecánicas que ya existen y no se repiten:** recorrer un laberinto, colorear banderas, rompecabezas, sopa de letras, ubicar puntos en el mapa, adivinar la palabra, completar la oración, parejas, ordenar y clasificar lo que cae.

**Temas del proyecto:** mapa político, evolución de la bandera, parques nacionales, hidrografía, etnias, relieve y clima, además de departamentos y capitales, fauna y flora, historia y cultura.

## 2. Resumen y orden propuesto

| Orden | Juego | Tema | Mecánica nueva | Esfuerzo |
|---|---|---|---|---|
| 1 | Descubre el pueblo | Etnias | Deducción por descarte | Medio |
| 2 | Haz llegar el agua | Hidrografía | Girar piezas para conectar | Medio |
| 3 | Ruta por Colombia | Mapa político | Planear un recorrido | Medio |
| 4 | La estación del tiempo | Clima | Estimar con deslizadores | Bajo |
| 5 | Fotógrafo de parques | Parques nacionales | Apuntar y disparar a tiempo | Alto |
| 6 | Taller del abanderado | Evolución de la bandera | Armar por capas | Medio |
| 7 | Sube la montaña | Relieve y clima | Plataformas y escalada | Alto |

El orden pone primero los juegos más distintos de los actuales y que piden pocos dibujos; al final, los que piden más ilustración o más ajuste. El esfuerzo es una estimación relativa.

## 3. Los juegos

Los niveles son los mismos en todos: Principiante, Intermedio y Experto. Las cantidades son un punto de partida y se ajustan al probar.

### 3.1 Descubre el pueblo (etnias)

- **Cómo se juega:** hay varias tarjetas de pueblos indígenas a la vista y el juego elige uno en secreto. El jugador escoge preguntas de sí o no («¿Vive en la Sierra Nevada?») y va descartando tarjetas hasta señalar el pueblo.
- **Qué se aprende:** dónde vive cada pueblo, su lengua y sus tradiciones; también a razonar con pistas.
- **Niveles:** 8, 12 y 16 tarjetas, con cada vez menos preguntas permitidas.
- **Puntaje:** más puntos cuantas menos preguntas se usen; señalar un pueblo equivocado quita una vida.
- **Datos que ya hay:** las preguntas de etnias de `juego_ahorcado/pistas.json` y `completa/completa.json` sirven de referencia.
- **Datos por escribir:** de 16 a 20 pueblos con unos 8 rasgos cada uno.
- **Cuidados:** tratar a los pueblos con respeto y sin estereotipos. Cada pareja de pueblos debe diferenciarse en al menos un rasgo, y conviene comprobarlo con una prueba automática.

### 3.2 Haz llegar el agua (hidrografía)

- **Cómo se juega:** el agua nace en la montaña. Se giran los tramos del río hasta conectarlo con su vertiente. Al lograrlo, el agua corre y aparece un dato del río real.
- **Qué se aprende:** a qué vertiente va cada río: Caribe, Pacífico, Orinoco, Amazonas o Catatumbo.
- **Niveles:** tableros de 4×4, 5×5 y 6×6. En Experto hay dos ríos a la vez y varias vertientes posibles.
- **Puntaje:** por conectar el río, con bonificación por pocos giros y por tiempo.
- **Datos que ya hay:** los ríos y las vertientes de `pistas.json` y las longitudes de `ordena/datos.json`.
- **Datos por escribir:** tabla de río → nacimiento, vertiente y dato curioso.
- **Cuidados:** generar cada tablero a partir de una solución y luego desordenarlo, para que siempre se pueda resolver. El tablero es un esquema, no el trazado real, y hay que decirlo en pantalla.

### 3.3 Ruta por Colombia (mapa político)

- **Cómo se juega:** «Viaja de Nariño a La Guajira». Se elige un departamento vecino tras otro hasta llegar. Solo valen los que comparten límite.
- **Qué se aprende:** ubicación de los departamentos, sus límites y sus capitales.
- **Niveles:** viajes cortos con nombres visibles; viajes medianos; viajes largos sin nombres y con paradas obligatorias.
- **Puntaje:** máximo si la ruta es la más corta posible; baja con cada departamento de más.
- **Datos que ya hay:** el mapa `parejas/mapa.svg` y las capitales de `parejas/datos.json`.
- **Datos por escribir:** la lista de departamentos que limitan entre sí.
- **Cuidados:** San Andrés y Providencia no tiene límites terrestres, así que queda fuera de las rutas. Hay que comprobar que los límites sean recíprocos y que siempre exista un camino.

### 3.4 La estación del tiempo (clima)

- **Cómo se juega:** aparece una ciudad con su altitud y su región. Se mueven el termómetro y el pluviómetro para estimar su temperatura y su lluvia. Luego se muestra el valor real.
- **Qué se aprende:** que la temperatura baja con la altitud y que la lluvia cambia mucho entre regiones.
- **Niveles:** solo temperatura; temperatura y lluvia; las dos sin ver la altitud.
- **Puntaje:** según la cercanía al valor real, con un margen que se reduce en cada nivel.
- **Datos que ya hay:** las altitudes de las capitales en `ordena/datos.json`.
- **Datos por escribir:** temperatura media y lluvia anual de cada ciudad.
- **Cuidados:** tomar todos los valores de una misma fuente oficial, como el IDEAM, y guardar la fuente en el banco.

### 3.5 Fotógrafo de parques (parques nacionales)

- **Cómo se juega:** en el paisaje de un parque asoman animales y plantas por un instante. Se fotografían solo los que viven allí. Al final queda un álbum con un dato de cada especie.
- **Qué se aprende:** la fauna y la flora de cada parque y por qué se protege.
- **Niveles:** más especies a la vez, apariciones más cortas y más especies intrusas.
- **Puntaje:** suma por foto correcta, con bonificación por racha; una intrusa quita una vida.
- **Datos que ya hay:** los parques de `pistas.json` y las especies de `clasifica/datos.json`, que están clasificadas **por región, no por parque**.
- **Datos por escribir:** tabla de parque → especies comprobadas.
- **Cuidados:** es el que más dibujos pide. Con movimiento reducido, las especies deben quedarse quietas y sin límite de tiempo.

### 3.6 Taller del abanderado (evolución de la bandera)

- **Cómo se juega:** se da una época y piezas de tela: franjas, cruces, estrellas y escudos. Se arma la bandera de ese momento capa por capa, del fondo al escudo.
- **Qué se aprende:** cómo cambió la bandera y a qué momento histórico corresponde cada una.
- **Niveles:** con modelo a la vista; con un modelo que se ve unos segundos; solo con el nombre y el año.
- **Puntaje:** por pieza bien colocada, con bonificación por terminar sin errores.
- **Datos que ya hay:** las preguntas de la bandera de `pistas.json` y `completa.json`.
- **Datos por escribir:** la composición de cada bandera histórica (piezas, proporciones, orden y año).
- **Cuidados:** es el más cercano a «Conoce las banderas». Para que sea distinto, el reto debe ser elegir y superponer piezas, no colorear. Hay que verificar cada diseño con una fuente histórica.

### 3.7 Sube la montaña (relieve y clima)

- **Cómo se juega:** un explorador sube desde el valle hasta la nieve saltando entre rocas. En cada piso térmico elige la ropa, el cultivo o el animal correcto para seguir; si se equivoca, resbala.
- **Qué se aprende:** los pisos térmicos, sus altitudes y lo que crece o vive en cada uno.
- **Niveles:** más separación entre rocas, menos tiempo y opciones más parecidas.
- **Puntaje:** por altura alcanzada y por respuestas seguidas sin fallar.
- **Datos que ya hay:** la categoría «Pisos térmicos» de `clasifica/datos.json`, con 90 tarjetas.
- **Datos por escribir:** la ropa adecuada para cada piso.
- **Cuidados:** necesita buen control con teclado y con toque en tableta, y una forma de jugar sin saltos para movimiento reducido.

## 4. Qué lleva cada juego

| Pieza | Dónde va | Base que se reutiliza |
|---|---|---|
| Lógica | `public/juegos/juegos/<slug>/juego.js` | `EvPartida` (categorías, niveles, final y ranking) y `EvAzar` (no repetir) |
| Banco | `public/juegos/juegos/<slug>/datos.json` | Formato de Clasifica, con la fuente de los datos |
| Vista | `resources/views/juegos/juego/<slug>.blade.php` | `layouts/juego.blade.php` (mundos y pantalla completa) |
| Piel | `public/css/ev/piel-juego-<slug>.css` | `UbTableros`, `LabFondo` y las escenas por mundo de Clasifica |
| Ficha | `app/Support/CatalogoJuegos.php` | La de Clasifica |
| Portada | `public/juegos/images/portadas/<slug>.svg` | Las portadas animadas actuales |
| Pruebas del banco | `tests/Feature/BancosJuegosNuevosTest.php` | `test_clasifica_banco` |
| Pruebas en navegador | `tests/Browser/juego-<slug>.spec.js` | `juego-clasifica.spec.js` |
| Registro | `docs/DOCUMENTACION_MEJORAMIENTO/REGISTRO_CAMBIOS.md` | — |

## 5. Pasos para cada juego

1. Acordar las reglas, las categorías y los niveles.
2. Reunir y verificar los datos, y escribir el banco con su prueba.
3. Programar la partida completa, sin adornos, con sus pruebas.
4. Vestirla para los 6 mundos: espacio, playa, pradera, montaña, aula y desierto.
5. Hacer la portada animada y la ficha del portal.
6. Revisar en PC y en tableta grande, pasar las pruebas y anotar el cambio.

## 6. Cuándo se da por terminado

- Tiene 3 niveles y contenido suficiente para no repetir lo mismo en dos partidas seguidas.
- Se puede jugar entero con teclado, con ratón y con toque.
- Respeta el movimiento reducido y los textos se leen en los 6 mundos.
- Guarda el puntaje y aparece en el ranking.
- Cada dato tiene su fuente anotada.
- Pasan sus pruebas y las del portal.

## 7. Decisiones pendientes

1. Por cuál juego empezar. La recomendación es **Descubre el pueblo**.
2. Si se hacen los siete o solo los tres primeros.
3. Quién revisa los contenidos sensibles, sobre todo los de etnias e historia.
