const mapDataArray = [
    [
        "******************************",
        "W_________****_____________*_W",
        "*_*****___****___*****____**_*",
        "*_____*______________*_______*",
        "*_****_********_*****_**_*****",
        "*_*_________*____________*___*",
        "*_*_*******_*_*****_******___*",
        "*___________*______________***",
        "****_*****_******_**_**_******",
        "*_______**__________**___*___*",
        "*___***_**____o_____**_*_*__**",
        "*___***_**__________**_*____**",
        "**_***__***_******_****___*__*",
        "*___*___*___*____*__**____**_*",
        "*_*_*___*_**____**__**___**__*",
        "*_*_*___*______*____**_______*",
        "*_*_**_*****__*****_******___*",
        "*_*______**___**____**_**__***",
        "*_******_*_______*___________*",
        "W__________****_____****_____W",
        "******************************"
    ],
    [
        "******************************",
        "W____*__________*______*_____W",
        "*____*___****___*__**___****_*",
        "*__***_____**___*__**________*",
        "*_______******__**_**_****___*",
        "*___**__*______*____*____*___*",
        "**_****_*_****_*_****_*__**__*",
        "*_______*______________*_____*",
        "*__********_******_**_**_*****",
        "*_______**__________**___*___*",
        "*___***_**_____o____**_*_*__**",
        "*___***_**__________**_*____**",
        "**_***__***_******_****___*__*",
        "*_______________*___**____**_*",
        "*_****___*_****_*_***____**__*",
        "*_*______*______*___**_______*",
        "*_**_____**********_******___*",
        "*_*___**___**___**____**_**__*",
        "*_*_*______________*_________*",
        "W___**___****___******___***_W",
        "******************************"
    ],
    [
        "******************************",
        "W_____*___________***________W",
        "*_****_*_**_*****_***__*****_*",
        "*__________*__________*_____ *",
        "*_*****_***_*********__****_**",
        "*__*__________*_______**_____*",
        "*__*___*****__*___******_**__*",
        "*______*_________*________*__*",
        "*****_**_*****_****_******__*",
        "*_____**_______**_____*_____ *",
        "*___****___o___**__**_*___**_*",
        "*______*_______***_***____**_*",
        "**_***_**_****__**_*____***__*",
        "*___*_____*__*_____*____**__**",
        "*_*_*____*__**___*___**___*__*",
        "*_*_*____*______***____*_____*",
        "*_*_****_****__*****__******_*",
        "*_*_______**____**______**___*",
        "*_******________*______**____*",
        "W_________*****____**_____*__W",
        "******************************"
    ],    
    [
        "******************************",
        "W_________****_____________*_W",
        "*_*****___****___*****____**_*",
        "*_____*______________*_______*",
        "*_****_********_*****_*_******",
        "*_*_________*____________*___*",
        "*_*_*******_*_************___*",
        "*___________*______________***",
        "****_*****_******_**_**_******",
        "*_______**__________**___*___*",
        "*___***_**____o_____**_*_*__**",
        "*___***_**__________**_*____**",
        "**_***__***_******_****___*__*",
        "*___*___*___*____*__**____**_*",
        "*_*_*___*_**____**__**___**__*",
        "*_*_*___*______*____**_______*",
        "*_*_**_*****__*****_******___*",
        "*_*______**___**____**_**__***",
        "*_******_*_______*___________*",
        "W__________****_____****_____W",
        "******************************"
    ]
];

/**
 * Genera un laberinto nuevo de 30x21 con la MISMA forma que los hechos a mano: borde de muros, cuatro túneles «W» en las
 * esquinas (donde aparecen las preguntas), la nave «o» cerca del centro y pasillos de una casilla de ancho.
 *
 * Método: laberinto «perfecto» por búsqueda en profundidad sobre las casillas impares (todas quedan conectadas, sin zonas
 * aisladas ni salas abiertas) al que luego se le abren algunos callejones sin salida para crear vueltas (así las naves no
 * arrinconan a nadie y hay más de un camino). La columna 28 queda libre para enlazar los túneles de la derecha.
 * @param {function(): number} [azar] fuente de azar (por defecto Math.random; las pruebas pasan una con semilla)
 * @returns {string[]} 21 filas de 30 caracteres
 */
function generarMapaAleatorio(azar) {
    var rnd = azar || Math.random, FILAS = 21, COLS = 30;
    var g = [], r, c;
    for (r = 0; r < FILAS; r++) {
        g.push([]);
        for (c = 0; c < COLS; c++) g[r].push('*');
    }
    var DIRS = [[-2, 0], [2, 0], [0, -2], [0, 2]];
    function dentro(f, col) { return f >= 1 && f <= FILAS - 2 && col >= 1 && col <= 27 && f % 2 === 1 && col % 2 === 1; }
    // 1. Pasillos: DFS iterativo desde una casilla al azar.
    var f0 = 1 + 2 * Math.floor(rnd() * 10), c0 = 1 + 2 * Math.floor(rnd() * 14);
    g[f0][c0] = '_';
    var pila = [[f0, c0]];
    while (pila.length) {
        var tope = pila[pila.length - 1], vecinos = [];
        DIRS.forEach(function (d) {
            var nf = tope[0] + d[0], nc = tope[1] + d[1];
            if (dentro(nf, nc) && g[nf][nc] === '*') vecinos.push([nf, nc, tope[0] + d[0] / 2, tope[1] + d[1] / 2]);
        });
        if (!vecinos.length) { pila.pop(); continue; }
        var v = vecinos[Math.floor(rnd() * vecinos.length)];
        g[v[2]][v[3]] = '_'; g[v[0]][v[1]] = '_';
        pila.push([v[0], v[1]]);
    }
    // 2. Vueltas: a la mayoría de los callejones sin salida se les abre un muro hacia una casilla vecina.
    for (r = 1; r <= FILAS - 2; r += 2) {
        for (c = 1; c <= 27; c += 2) {
            var abiertos = DIRS.filter(function (d) { return dentro(r + d[0], c + d[1]) && g[r + d[0] / 2][c + d[1] / 2] === '_'; }).length;
            if (abiertos !== 1 || rnd() > 0.7) continue;
            var cerrados = DIRS.filter(function (d) { return dentro(r + d[0], c + d[1]) && g[r + d[0] / 2][c + d[1] / 2] === '*'; });
            if (!cerrados.length) continue;
            var d = cerrados[Math.floor(rnd() * cerrados.length)];
            g[r + d[0] / 2][c + d[1] / 2] = '_';
        }
    }
    // 3. Columna derecha libre, túneles en las esquinas y la nave en una casilla de pasillo cerca del centro.
    for (r = 1; r <= FILAS - 2; r++) g[r][28] = '_';
    [[1, 0], [1, COLS - 1], [FILAS - 2, 0], [FILAS - 2, COLS - 1]].forEach(function (p) { g[p[0]][p[1]] = 'W'; });
    g[9][13] = 'o';
    return g.map(function (fila) { return fila.join(''); });
}

// Mapa de la partida: 4 hechos a mano + 2 «generados» (un mapa nuevo cada vez). Fisher-Yates + memoria (EvAzar): no repite el id de la
// partida anterior. Se COPIA: el juego lo muta (marca al jugador).
var mapData = (function () {
    var ids = [0, 1, 2, 3, 'g1', 'g2'];
    var id = window.EvAzar
        ? EvAzar.elegirSinRepetir('laberinto:mapa', ids, 1, function (i) { return String(i); })[0]
        : ids[Math.floor(Math.random() * ids.length)];
    return typeof id === 'number' ? mapDataArray[id].slice() : generarMapaAleatorio();
}());
var mapaLose = Array(21).fill().map((_, i) => i === 0 || i === 20 ? "******************************" : "*                            *");

const $table = $("#mapa");
const $player = $("#player");
let playerPosition = { row: 0, col: 0 };
let dragonPositions = [];
let intervaloDragones;
let intervaloTimer;
let segundos = 0;
let minutos = 5;
let juego_iniciado = false;

// Dificultad por nivel: Principiante = 4 naves que se mueven cada 1,5 s; Experto = 5 naves cada 1 s. Ambos con 3 vidas.
var VELOCIDAD_NAVES_MS = 1500;
var VIDAS_INICIALES = 3;
var DURACION_INVULNERABLE_MS = 3000;
var vidas = VIDAS_INICIALES;
var invulnerable = false;

function pintarVidas() {
    $('#marcador_vidas').text(vidas);
    $('#lab-vidas').attr('aria-label', 'Vidas: ' + vidas);
}

/**
 * Una nave alcanzó a la jugadora/el jugador: pierde una vida y queda protegido unos segundos (la nave parpadea) para que no le
 * quiten todas de golpe. Sin vidas se acaba la partida. Se ignora si no hay partida en marcha o ya está protegido.
 */
function chocar() {
    if (!juego_iniciado || invulnerable || vidas <= 0) return;
    vidas--;
    pintarVidas();
    reproducir_audio('../sounds/explosion.mp3');
    if (vidas <= 0) {
        generarMapaLose(1);
        clearInterval(intervaloDragones);
        clearInterval(intervaloTimer);
        clearInterval(intervalo_colision);
        return;
    }
    invulnerable = true;
    $player.addClass('invulnerable');
    setTimeout(function () { invulnerable = false; $player.removeClass('invulnerable'); }, DURACION_INVULNERABLE_MS);
}

const rotaciones = {
    ArrowUp: "315deg",
    ArrowLeft: "225deg",
    ArrowDown: "135deg",
    ArrowRight: "45deg"
};

function generarMapaLose(tipo) {
    mapData = mapaLose;
    setTimeout(()=>{
        $player.hide();
        dragonPositions.forEach(({ id }) => $(`#dragon${id}`).hide());
        $table.css("opacity", "0");
        setTimeout(() => {
            $table.empty().addClass("fondo");
            mapData.forEach(row => {
                const $tr = $("<tr>");
                row.split("").forEach(cell => {
                    $tr.append($("<td>").addClass(cell === "*" ? "wall" : "vacio"));
                });
                $table.append($tr);
            });

            if(tipo === 1){
                texto_final = 'Te quedaste sin vidas: las naves alienígenas te alcanzaron, <br> vuelve a intentarlo, esta vez las esquivarás';
            } else if(tipo === 2){
                texto_final = 'Se te acabo el tiempo, <br> vuelve a intentarlo, esta vez lo haras mejor';
            }

            var div = $('<div class="texto_final"></div>');
            div.append($('<h2 class="texto_final_titulo">¡Lo siento!</h2>')); // h2: el único h1 de la página es el del HUD
            div.append($('<p id="texto_final_text">'+texto_final+'</p>'));
            div.append($('<button type="button" class="ev-btn lab-btn" onclick="window.location.reload(1)">Volver a intentarlo <i class="fas fa-undo-alt" aria-hidden="true"></i></button>'));
            $table.append(div);
            
            setTimeout(() => {
                $table.css("opacity", "1");
            }, 300);
        }, 1000);
    }, 200)
}

function createMap(numero_dragones) {
    $table.empty();
    mapData.forEach((row, rowIndex) => {
        const $tr = $("<tr>");
        row.split("").forEach((cell, colIndex) => {
            const $td = $("<td>");
            if (cell === "*") $td.addClass("wall");
            else if (cell === "W") $td.addClass("state");
            else if (cell === "o") playerPosition = { row: rowIndex, col: colIndex };
            else if (cell === "D") dragonPositions.push({ row: rowIndex, col: colIndex });
            $tr.append($td);
        });
        $table.append($tr);
    });
    positionPlayer();
    generateDragonCoordinates(numero_dragones);
    seleccionarCoordenadaAzar();
}

function positionPlayer() {
    const $td = $table.find(`tr:eq(${playerPosition.row}) td:eq(${playerPosition.col})`);
    if ($td.length) {
        const rect = $td[0].getBoundingClientRect();
        const tableRect = $table[0].getBoundingClientRect();
        $player.css({
            top: `${rect.top - tableRect.top}px`,
            left: `${rect.left - tableRect.left}px`
        });
    }
}

function generateDragonCoordinates(numero_dragones) {
    let dragonsPlaced = 0;
    let id = 0;

    while (dragonsPlaced < numero_dragones) {
        const x = Math.floor(Math.random() * (mapData[0].length - 1) + 1);
        const y = Math.floor(Math.random() * (mapData.length - 1) + 1);

        if ((y < 9 || y > 11) && (x < 10 || x > 20) && 
            !['*', 'W', 'o', 'D'].includes(mapData[y][x])) {
            mapData[y] = mapData[y].substring(0, x) + 'D' + mapData[y].substring(x + 1);
            dragonPositions.push({ row: y, col: x, id: id++ });
            dragonsPlaced++;
        }
    }
    positionDragons();
}

function positionDragons() {
    dragonPositions.forEach(({ row, col, id }) => {
        const $td = $table.find(`tr:eq(${row}) td:eq(${col})`);
        const rect = $td[0].getBoundingClientRect();
        const tableRect = $table[0].getBoundingClientRect();

        $("<img>", {
            src: "css/fantasma.gif",
            class: "dragon",
            id: "dragon" + id
        }).css({
            top: `${rect.top - tableRect.top}px`,
            left: `${rect.left - tableRect.left}px`
        }).appendTo(".game-container");
    });
}

function mover(newRow, newCol, sigue_igual) {
    if (newRow < 0 || newRow >= mapData.length || newCol < 0 || newCol >= mapData[0].length || mapData[newRow][newCol] === "*") return;
    
    playerPosition = { row: newRow, col: newCol };
    const actualizar = () => {
        positionPlayer();
        actualizarMapa(newRow, newCol);
    };

    sigue_igual ? actualizar() : setTimeout(actualizar, 100);
}

$(document).on("keydown", (event) => {
    if (!juego_iniciado || !rotaciones[event.key]) return;
    event.preventDefault(); // las flechas no deben desplazar la página mientras se juega

    const { row, col } = playerPosition;
    let newRow = row;
    let newCol = col;

    switch(event.key) {
        case "ArrowUp": newRow--; break;
        case "ArrowLeft": newCol--; break;
        case "ArrowDown": newRow++; break;
        case "ArrowRight": newCol++; break;
    }

    const sigue_igual = $player.css("transform") === `rotate(${rotaciones[event.key]})`;
    if (!sigue_igual) $player.css("transform", `rotate(${rotaciones[event.key]})`);
    mover(newRow, newCol, sigue_igual);
});


var posiciones_preguntas =  [
    [1,0],
    [1,29],
    [19,0],
    [19,29]
];

var posicion_pregunta_ir = [1,0];

/** Dice en texto (visible y para lectores de pantalla) a qué esquina hay que ir. */
function anunciarDestino() {
    var arriba = posicion_pregunta_ir[0] < 10, izquierda = posicion_pregunta_ir[1] < 15;
    $('#lab-destino').text('Ve a la esquina ' + (arriba ? 'superior' : 'inferior') + ' ' + (izquierda ? 'izquierda' : 'derecha') + '.');
}

function seleccionarCoordenadaAzar() {
    var td = $("#mapa tr:eq(" + posicion_pregunta_ir[0] + ") td:eq(" + posicion_pregunta_ir[1] + ")");
    td.removeClass("aumentar_disminuir");

    var coordenadas = posiciones_preguntas;
    var indiceAleatorio;
    var coordenadaSeleccionada;

    do {
        indiceAleatorio = Math.floor(Math.random() * coordenadas.length);
        coordenadaSeleccionada = coordenadas[indiceAleatorio];
    } while (coordenadaSeleccionada[0] == posicion_pregunta_ir[0] && coordenadaSeleccionada[1] == posicion_pregunta_ir[1]);
    
    
    posicion_pregunta_ir = coordenadaSeleccionada;
    anunciarDestino();
    
    var td = $("#mapa tr:eq(" + posicion_pregunta_ir[0] + ") td:eq(" + posicion_pregunta_ir[1] + ")");
    td.addClass("aumentar_disminuir");
}

function actualizarMapa(nuevaFila, nuevaColumna) {
    mapData[playerPosition.row] = mapData[playerPosition.row].replace("o", "_");
    playerPosition = { row: nuevaFila, col: nuevaColumna };
    mapData[nuevaFila] = mapData[nuevaFila].substring(0, nuevaColumna) + "o" + mapData[nuevaFila].substring(nuevaColumna + 1);

    const preguntas = posicion_pregunta_ir;

    if (preguntas[0] == playerPosition.row && preguntas[1] == playerPosition.col) {
        setTimeout(() => {
            var td = $("#mapa tr:eq(" + posicion_pregunta_ir[0] + ") td:eq(" + posicion_pregunta_ir[1] + ")");
            td.removeClass("aumentar_disminuir");
            mostrar_pregunta();
        }, 700);
        clearInterval(intervaloDragones);
        intervaloDragones = null;
    } else if (!intervaloDragones) {
        moverDragones();
        intervaloDragones = setInterval(moverDragones, VELOCIDAD_NAVES_MS);
    }
}

function moverDragones() {
    const nuevaData = mapData.map(row => row.split(""));
    dragonPositions.forEach(({ row, col, id }) => {
        const movimientos = BuscarCaminoMasCercanoAJugador(col, row, nuevaData);
        if (movimientos?.length > 0) {
            const move = movimientos[0];
            const newRow = row + (move === "arriba" ? -1 : move === "abajo" ? 1 : 0);
            const newCol = col + (move === "izquierda" ? -1 : move === "derecha" ? 1 : 0);
            
            if (nuevaData[newRow][newCol] !== "D") {
                nuevaData[row][col] = "_";
                nuevaData[newRow][newCol] = "D";
                actualizarMapadragones(newRow, newCol, row, col, id);
            }
        }
    });
}

function actualizarMapadragones(nuevaFila, nuevaColumna, viejaFila, viejaColumna, id) {
    mapData[viejaFila] = mapData[viejaFila].substring(0, viejaColumna) + "_" + mapData[viejaFila].substring(viejaColumna + 1);
    mapData[nuevaFila] = mapData[nuevaFila].substring(0, nuevaColumna) + "D" + mapData[nuevaFila].substring(nuevaColumna + 1);

    const $dragon = $(`#dragon${id}`);
    const $td = $table.find(`tr:eq(${nuevaFila}) td:eq(${nuevaColumna})`);
    const rect = $td[0].getBoundingClientRect();
    const tableRect = $table[0].getBoundingClientRect();

    $dragon.css({
        top: `${rect.top - tableRect.top}px`,
        left: `${rect.left - tableRect.left}px`
    });

    dragonPositions[id] = { ...dragonPositions[id], col: nuevaColumna, row: nuevaFila };

    setTimeout(() => {
        if (nuevaFila === playerPosition.row && nuevaColumna === playerPosition.col) chocar();
    }, Math.min(1500, VELOCIDAD_NAVES_MS));
}

function BuscarCaminoMasCercanoAJugador(xD, yD, map) {
    const queue = [{ x: xD, y: yD, path: [] }];
    const visited = new Set();
    const movimientos = [
        { dx: 0, dy: -1, dir: "arriba" },
        { dx: 0, dy: 1, dir: "abajo" },
        { dx: -1, dy: 0, dir: "izquierda" },
        { dx: 1, dy: 0, dir: "derecha" }
    ];

    while (queue.length > 0) {
        const { x, y, path } = queue.shift();
        if (x === playerPosition.col && y === playerPosition.row) return path;
        
        if (!visited.has(`${x},${y}`)) {
            visited.add(`${x},${y}`);
            movimientos.forEach(({ dx, dy, dir }) => {
                const nx = x + dx, ny = y + dy;
                if (nx >= 0 && nx < map[0].length && ny >= 0 && ny < map.length && 
                    map[ny][nx] !== "*" && !visited.has(`${nx},${ny}`)) {
                    queue.push({ x: nx, y: ny, path: [...path, dir] });
                }
            });
        }
    }
    return null;
}

function playPause() {
    const $play = $('#play_pause');
    if ($play.hasClass('play')) {
        $play.removeClass('play').addClass('pausa');
        iniciarTimer();
        iniciar_contador_juego();
        intervaloDragones = setInterval(moverDragones, VELOCIDAD_NAVES_MS);
    } else {
        $play.removeClass('pausa').addClass('play');
        pauseTimer();
        detener_contador_juego();
        clearInterval(intervaloDragones);
    }
}

function iniciarTimer() {
    juego_iniciado = true;
    const $timer = $('#timer_text');

    intervalo_colision = setInterval(verificar_naves_colision, 800);

    intervaloTimer = setInterval(() => {
        if (segundos === 0) {
            if (minutos === 0) {
                clearInterval(intervaloTimer);
                return;
            }
            minutos--;
            segundos = 59;
        } else {
            segundos--;
        }

        $timer.html(`${minutos.toString().padStart(2, '0')}:${segundos.toString().padStart(2, '0')}`);

        if (minutos === 0 && segundos === 0) {
            var pregunta = $('#pregunta');

            clearInterval(intervaloTimer);
            clearInterval(intervalo_colision);
            ruta_audio = '../sounds/game_over.mp3';
            reproducir_audio(ruta_audio);
            generarMapaLose(2);
            pregunta.css('background-color', 'transparent');
            setTimeout(() => {
                var left = pregunta.css('left');
                if(left == '0px'){
                    pregunta.css('left', '-100vw');
                }
            }, 1800);
        }
    }, 1000);
}

function pauseTimer() {
    juego_iniciado = false;
    clearInterval(intervalo_colision);
    clearInterval(intervaloTimer);
}

function replay() {
    Swal.fire({
        title: '¿Seguro que quieres volver al menu principal?',
        icon: 'warning',
        showCancelButton: true, 
        confirmButtonColor: '#000000',
        cancelButtonColor: '#9d9d9d',
        confirmButtonText: 'Si',
        cancelButtonText: 'No',
    }).then((result) => {
        if (result.isConfirmed) {
            window.location.href = '/juegos';
        }
    });
}

var preguntas = [];
var preguntas_array = [];

// Cargar los datos del juego
var datosJuego;
fetch('js/preguntas.json')
    .then(response => response.json())
    .then(data => {
        datosJuego = data;
        cargarCategorias();
    })
    .catch(error => console.error('Error cargando los datos:', error));


function cargarCategorias() {
    var categoriasContainer = document.getElementById('categorias_container');
    categoriasContainer.innerHTML = '';
    Object.keys(datosJuego).forEach(categoria => {
        var col4 = document.createElement('div');
        col4.className = 'col-4';
        var button = document.createElement('button');  
        var imagen = document.createElement('img');
        imagen.className = 'img-categoria';
        imagen.src = datosJuego[categoria].mapa;
        button.appendChild(imagen);
        button.className = 'btn-categoria';

        var p = document.createElement('p');
        p.className = 'nombre-categoria';
        p.style.width = '80%';
        p.textContent = datosJuego[categoria].nombre;
        button.appendChild(p);
        
        button.dataset.categoria = categoria;
        button.addEventListener('click', () => seleccionarCategoria(categoria));
        col4.appendChild(button);
        categoriasContainer.appendChild(col4);
    });

    pantalla_completa('#2d2d2d', '#7b7b7b', 'bold').then(function(result) {
        $('#miModal2').modal('show');
    });
    preguntas = datosJuego;
}

var categoria_query = '';
function seleccionarCategoria(categoria) {
    $('#miModal2').modal('hide');
    preguntas = datosJuego[categoria];
    categoria_query = datosJuego[categoria].nombre;
    $('#miModal').modal('show');
}

var nivel_seleccionado = "";
function seleccionar_nivel(nivel) {

    if(nivel == 1){
        nivel_seleccionado = "Principiante";
        VELOCIDAD_NAVES_MS = 1500;
    }else if(nivel == 2){
        nivel_seleccionado = "Experto";
        VELOCIDAD_NAVES_MS = 1000;
    }
    vidas = VIDAS_INICIALES;
    pintarVidas();

    // TOTAL_PREGUNTAS al azar del banco, sin repetir las de la partida anterior de esta categoría y nivel.
    var banco = preguntas["nivel_"+nivel];
    preguntas_array = EvAzar.elegirSinRepetir('laberinto:' + categoria_query + ':' + nivel, banco, TOTAL_PREGUNTAS, function (p) { return p.pregunta; });
    preguntas_array = preguntas_array.map(function (pregunta_item) {
        return Object.assign({}, pregunta_item, { opciones: EvAzar.barajar(pregunta_item.opciones) });
    });

    $('#miModal').modal('hide');
    
    createMap(nivel + 3);
    reproducir_audio_loop();

    setTimeout(() => {
        $("#contenedor_general").css("opacity", "1");
    }, 500);
}


var pregunta = 0;
function mostrar_pregunta() {
    const $contenedor_pregunta = $('#pregunta');
    const $pregunta = $('#pregunta_text');
    $pregunta.addClass('pregunta_animacion');
    const $opciones_container = $('#opciones_container');
    
    var pregunta_actual = preguntas_array[pregunta];
    var pregunta_text = pregunta_actual.pregunta;
    var opciones = pregunta_actual.opciones;
    
    $pregunta.html('');
    $pregunta.append(pregunta_text);
    pregunta_respondida = false;


    var html_opciones = '';
    opciones.forEach(opcion => {
        html_opciones += `<div class="col-md-6"><button class="btn_opcion" onclick="verificarRespuesta(this, ${opcion.correcta})">${opcion.texto}</button></div>`;
    })

    $opciones_container.html(html_opciones);

    $contenedor_pregunta.addClass('pregunta_animacion');
    $contenedor_pregunta.css('left', '0');
    setTimeout(() => {
        $contenedor_pregunta.css('background-color', 'rgba(0, 0, 0, 0.6)');
    }, 4000);
    pregunta++;
}

// Reglas de la partida. Puntaje de 0 a 1000 (el máximo que acepta la API): 800 por acertar todo + hasta 200 por rapidez,
// ambos proporcionales a la fracción de aciertos (quien no acierta nada no cobra bono por terminar rápido).
var TOTAL_PREGUNTAS = 6;
var ACIERTOS_PARA_GANAR = 4;
var TIEMPO_TOTAL_S = 300; // los 5:00 del temporizador

/** Puntaje 0–1000 a partir de los aciertos y los segundos jugados. */
function calcularPuntaje(aciertos, total, segundosJugados) {
    var fraccion = Math.max(0, Math.min(1, aciertos / total));
    var rapidez = Math.max(0, Math.min(1, 1 - segundosJugados / TIEMPO_TOTAL_S));
    return Math.round(fraccion * (800 + 200 * rapidez));
}

function formatoTiempo(total) {
    var m = Math.floor(total / 60), s = total % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

var contador_preguntas = 0;
var pregunta_respondida = false; // evita contar dos veces la misma pregunta (doble clic u otra opción)
var preguntas_correctas = 0;
var preguntas_incorrectas = 0;
var $marcador1 = $('#marcador1');
var $marcador2 = $('#marcador2');
function verificarRespuesta(boton, respuesta) {
    if (pregunta_respondida) return;
    pregunta_respondida = true;
    $('#opciones_container .btn_opcion').prop('disabled', true);
    contador_preguntas++;
    var div = $('<div></div>');
    var ruta_audio = '';
    if (respuesta) {
        ruta_audio = '../sounds/ok.mp3';
        div.addClass('respuesta_correcta');
        preguntas_correctas++;
        $marcador1.html(preguntas_correctas);
    } else {
        ruta_audio = '../sounds/over.mp3';
        div.addClass('respuesta_incorrecta');
        preguntas_incorrectas++;
        $marcador2.html(preguntas_incorrectas);
    }

    reproducir_audio(ruta_audio);

    $(boton).append(div);
    
    const $contenedor_pregunta = $('#pregunta');
    $contenedor_pregunta.css('background-color', 'rgba(0, 0, 0, 0)');

    setTimeout(() => {
        $contenedor_pregunta.css('left', '-100vw');
        setTimeout(() => {
            $contenedor_pregunta.removeClass('pregunta_animacion');
            $contenedor_pregunta.css('left', '100vw');

            if (contador_preguntas >= TOTAL_PREGUNTAS) {
                $player.css("transition", "all 2s linear");
                $player.css("left", "100vw");
                $player.css("top", "50vh");
                setTimeout(() => {
                    mostrar_finalJuego();
                    clearInterval(intervaloDragones);
                    clearInterval(intervaloTimer);
                    clearInterval(intervalo_colision);
                }, 2000);
            }else{
                seleccionarCoordenadaAzar();
            }
        }, 4000);
    }, 1000);
}

function mostrar_finalJuego() {
    const $contenedor_pregunta = $('#pregunta');
    const $pregunta = $('#pregunta_text');
    $pregunta.addClass('pregunta_animacion');
    const $opciones_container = $('#opciones_container');
    
    // Se calcula ya (no dentro del setTimeout) para mostrar el mismo tiempo y puntaje que se guardarán.
    contador_juego = Math.max(0, contador_juego - 4); // sin negativos: la API rechaza tiempos < 0
    var puntaje_final = calcularPuntaje(preguntas_correctas, TOTAL_PREGUNTAS, contador_juego);
    var pregunta_text = 'Has contestado ' + preguntas_correctas + ' de ' + TOTAL_PREGUNTAS + ' preguntas correctamente <br>' +
        'Tiempo: ' + formatoTiempo(contador_juego) + ' · Puntaje: ' + puntaje_final + ' <br>';
    var opciones = ['Si, Jugar', 'No, salir'];
    
    var html_opciones = '';
    html_opciones += `<div class="col-md-6"><button type="button" class="ev-btn lab-btn" onclick="window.location.reload(1)">${opciones[0]}</button></div>`;
    html_opciones += `<div class="col-md-6"><button type="button" class="ev-btn ev-btn--secondary lab-btn" onclick="location.href='/juegos'">${opciones[1]}</button></div>`;
    
    $opciones_container.html(html_opciones);

    var imagen_perdio_gano = $('#perdio_gano');
    imagen_perdio_gano.css('display', 'block');

    var ruta_audio = '';

    if(preguntas_correctas >= ACIERTOS_PARA_GANAR){
        imagen_perdio_gano.attr('src', 'css/gano.png');
        ruta_audio = '../sounds/victory.mp3';
        pregunta_text += '¡Felicidades! Has ganado el juego <br> ¿deseas jugar de nuevo?';
    }else{
        imagen_perdio_gano.attr('src', 'css/perdio.png');
        ruta_audio = '../sounds/game_over.mp3';
        pregunta_text += 'Lo sentimos no has alcanzado el objetivo <br> ¿deseas volver a intentarlo?';
    }

    setTimeout(() => {
        guardar_resultado("laberinto", puntaje_final, contador_juego, nivel_seleccionado, categoria_query);
    }, 4000);

    $pregunta.html('');
    $pregunta.append(pregunta_text);

    $contenedor_pregunta.addClass('pregunta_animacion');
    $contenedor_pregunta.css('left', '0');
    $pregunta.css('font-size', '20px');
    $pregunta.css('font-weight', 'bold');
    $pregunta.css('text-align', 'center');
    $pregunta.css('font-family', 'DS-Digital');
    setTimeout(() => {
        reproducir_audio(ruta_audio);
        $contenedor_pregunta.css('background-color', 'rgba(0, 0, 0, 0.6)');
    }, 4000);
}


var intervalo_colision = null;

function verificar_naves_colision(){
    const naves = Array.from(document.querySelectorAll('.dragon'));
    const jugador = document.querySelector('.player');
    const colision = naves.some(nave => {
        const naveRect = nave.getBoundingClientRect();
        const jugadorRect = jugador.getBoundingClientRect();
        return (
            naveRect.left <= jugadorRect.right &&
            naveRect.right >= jugadorRect.left &&
            naveRect.top <= jugadorRect.bottom &&
            naveRect.bottom >= jugadorRect.top
        );
    });

    if(colision) chocar();
}

function mover_nave(movimiento){
    if (!juego_iniciado) return;

    const { row, col } = playerPosition;
    let newRow = row;
    let newCol = col;

    switch(movimiento) {
        case "ArrowUp": newRow--; break;
        case "ArrowLeft": newCol--; break;
        case "ArrowDown": newRow++; break;
        case "ArrowRight": newCol++; break;
    }

    const sigue_igual = $player.css("transform") === `rotate(${rotaciones[movimiento]})`;
    if (!sigue_igual) $player.css("transform", `rotate(${rotaciones[movimiento]})`);
    mover(newRow, newCol, sigue_igual);
}

var audio_nave = document.createElement('audio');
function reproducir_audio_loop(){
    audio_nave.pause();
    audio_nave.src = '../sounds/fondo_nave.mp3';
    audio_nave.loop = true;
    audio_nave.play().catch(function () { /* el navegador bloqueó el audio: el juego sigue sin sonido */ });
    audio_nave.volume = 0.5;
}

function reproducir_audio(ruta){
    var audio = document.createElement('audio');
    audio.pause();
    audio.src = ruta;
    audio.volume = 0.29;
    audio.play().catch(function () { /* sin sonido si el navegador lo bloquea */ });
}


var contador_juego = 0;
var intervalo_contador_juego = null;
function iniciar_contador_juego(){
    intervalo_contador_juego = setInterval(() => {
        contador_juego++;
    }, 1000);
}

function detener_contador_juego(){
    clearInterval(intervalo_contador_juego);
}

/**
 * Deslizar el dedo sobre el mapa mueve la nave: cada vez que el dedo recorre (casi) una casilla en una dirección, un paso en esa
 * dirección (eje dominante). Solo táctil/lápiz: con ratón no hace nada. El CSS pone `touch-action: none` en el tablero para que
 * el gesto no desplace la página. La cruceta y las flechas siguen funcionando igual.
 */
(function () {
    var zona = document.getElementById('game-container');
    if (!zona) return;
    var ancla = null;
    function umbral() {
        var celda = parseFloat(getComputedStyle(document.getElementById('contenido-principal') || document.body).getPropertyValue('--lab-cell'));
        return Math.max(18, (celda || 24) * 0.9);
    }
    zona.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse') return;
        ancla = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    zona.addEventListener('pointermove', function (e) {
        if (!ancla || e.pointerId !== ancla.id) return;
        var dx = e.clientX - ancla.x, dy = e.clientY - ancla.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < umbral()) return;
        var tecla = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
        mover_nave(tecla);
        ancla.x = e.clientX; ancla.y = e.clientY;
    });
    ['pointerup', 'pointercancel'].forEach(function (n) {
        zona.addEventListener(n, function (e) { if (ancla && e.pointerId === ancla.id) ancla = null; });
    });
}());
