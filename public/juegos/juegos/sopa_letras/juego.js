/*
 * Lógica de la página «sopa_letras» (Fase 13).
 * Antes era el <script> inline de ~235 líneas al final de sopa_letras/index.html; se extrajo SIN cambios (incluido el
 * código muerto `readText`) y se carga en la MISMA posición, tras terminar_juego.js. Sus rutas relativas
 * (`datos.json`, `../assets/…`) resuelven contra la URL de la página, /juegos/juegos/sopa_letras/. El nombre del juego
 * enviado a /api/resultados («Sopa de letras») sigue escrito aquí.
 *
 * 2026-12-12 (sopa «vestida»): Genio saluda con una frase solo la primera vez en este navegador (`ev-sopa-saludo`); las
 * categorías van en el diálogo #categoriaModal (antes un SweetAlert); al completar la sopa (evento `sl:completa` de
 * wordfindgame.js) se deja ver la ola y se abre la ventana común; ya no hay pantalla #final propia. Con ?sl-prueba=1 expone
 * window.SlDebug para las pruebas de navegador.
 */
var words = [];
var gamePuzzle;
$(document).ready(function () {

  var SALUDO = 'ev-sopa-saludo';
  var saludado = false;
  try { saludado = !!localStorage.getItem(SALUDO); } catch (e) { /* sin storage: saluda siempre */ }

  pantalla_completa('#422612', '#8a5025', 'none').then(function (result) {
    if (saludado) {
      cerrardo = true;   // sin saludo: directo a las categorías
      elegir();
    } else {
      iniciar_animacion();
    }
  });


  function iniciar_animacion() {
    // Se marca al saludar de verdad (no al cargar): quien se va antes de verlo lo verá la próxima vez.
    try { localStorage.setItem(SALUDO, '1'); } catch (e) { /* sin storage */ }
    setTimeout(() => {
      $('#principal').fadeToggle(1000);
      $('#fondo_blanco').fadeToggle(3000);
      setTimeout(() => {
        const divAnimado = document.querySelector('.overlay');
        divAnimado.style.animationName = 'moverDerecha';
        divAnimado.style.animationDirection = 'normal';
        divAnimado.style.display = 'block';
        setTimeout(() => {
          const divAnimado2 = document.querySelector('.nube');
          divAnimado2.style.animationName = 'moverArriba';
          divAnimado2.style.animationDirection = 'normal';
          divAnimado2.style.display = 'block';
          setTimeout(() => {
            divAnimado.style.backgroundImage = "url(../assets/images/normal2.webp)"
            maquina2("bienvenida", '¡Hola! Soy Genio. <br> Elige un tema y busca las palabras escondidas.', 45, 1);
          }, 3000)
        }, 2000)
      })
    }, 200)
  }
});

function maquina2(contenedor, texto, intervalo, n) {
  var i = 0,
    // Creamos el timer
    timer = setInterval(function () {
      if (i < texto.length) {
        // Si NO hemos llegado al final del texto..
        // Vamos añadiendo letra por letra y la _ al final.
        $("#" + contenedor).html(texto.substr(0, i++) + "_");
      } else {
        // En caso contrario..
        // Salimos del Timer y quitamos la barra baja (_)
        clearInterval(timer);
        $("#" + contenedor).html(texto);
        if (!cerrardo) {
          document.querySelector('#btnomitir').style.display = "none";
          setTimeout(() => {
            cerrar_anuncio();
          }, 3000)
        }
        // Auto invocamos la rutina n veces (0 para infinito)
        if (--n != 0) {
          setTimeout(function () {
            maquina2(contenedor, texto, intervalo, n);
          }, 3600);
        }
      }
    }, intervalo);
}

let cerrardo = false;
function cerrar_anuncio() {
  if (!cerrardo) {
    cerrardo = true;
    const divAnimado2 = document.querySelector('.nube');
    divAnimado2.style.animationName = 'moverabajo';
    const divAnimado = document.querySelector('.overlay');
    divAnimado.style.backgroundImage = "url(../assets/images/normal1.webp)";
    $('#fondo_blanco').fadeToggle(3000);
    setTimeout(function () {
      divAnimado.style.animationName = 'moverIzquierda';
      divAnimado.style.animationDirection = 'normal';
      setTimeout(() => {
        $('#principal').fadeToggle(1000);
        elegir();
      }, 2000)
    }, 2000);
  }
}

var categorias = [];

function cargar_categorias() {
  return new Promise((resolve, reject) => {
    $.getJSON("datos.json", function (data) {
      resolve(data);
    }).fail(function (jqXHR, textStatus, error) {
      reject(error);
    });
  });
}

/** Abre un diálogo de Bootstrap. */
function abrirModal(id) {
  var el = document.getElementById(id);
  el.addEventListener('shown.bs.modal', function () { el.dataset.abierto = '1'; }, { once: true });
  bootstrap.Modal.getOrCreateInstance(el).show();
}
/** Bootstrap ignora `hide()` mientras el diálogo aún se está abriendo: en ese caso se espera a que termine. */
function cerrarModal(id) {
  var el = document.getElementById(id), m = bootstrap.Modal.getOrCreateInstance(el);
  if (el.dataset.abierto) { m.hide(); } else { el.addEventListener('shown.bs.modal', function () { m.hide(); }, { once: true }); }
}

/** Pinta las tarjetas de categoría en #categorias (icono por máscara, como el rompecabezas) y abre #categoriaModal. */
async function elegir() {
  categorias = await cargar_categorias();
  var caja = document.getElementById('categorias');
  caja.textContent = '';
  Object.keys(categorias).forEach(function (clave) {
    var boton = document.createElement('button'), icono = document.createElement('span'), nombre = document.createElement('span');
    boton.type = 'button'; boton.className = 'jv-choice jv-choice--cat'; boton.dataset.categoria = clave;
    icono.className = 'sl-icono'; icono.setAttribute('aria-hidden', 'true');
    icono.style.maskImage = icono.style.webkitMaskImage = 'url("' + categorias[clave].mapa + '")';
    nombre.className = 'jv-choice__name'; nombre.textContent = categorias[clave].nombre;
    boton.append(icono, nombre);
    boton.addEventListener('click', function () { seleccionar(clave); });
    caja.appendChild(boton);
  });
  // Las tarjetas se abren ya vestidas: sl-vestido.js prepara material e iconos (2,5 s como mucho).
  await (window.SlVestido ? window.SlVestido.listo : Promise.resolve());
  abrirModal('categoriaModal');
}

var tipo_de_juego = null;
function seleccionar(tipo) {
  if (tipo_de_juego) { return; }
  tipo_de_juego = tipo;
  // Sin parpadeo del velo entre las dos ventanas (js/ev/marco-juego.js).
  EVJuego.cambiarVentana('categoriaModal', 'nivelModal', abrirModal, cerrarModal);
}

var nivel_seleccionado = 0;
function selectNivel(tiempo) {
  if (nivel_seleccionado) { return; }
  cerrarModal('nivelModal');
  clearInterval(intervalo);
  iniciar_juego();
  iniciarContador(tiempo);
  // 10 minutos: Principiante · 7: Intermedio · 5: Experto (el nombre se guarda con el resultado).
  nivel_seleccionado = tiempo == 10 ? "Principiante" : (tiempo == 7 ? "Intermedio" : "Experto");
}


var intervalo;
var tiempo;
function iniciarContador(minutos) {
  tiempo = minutos * 60;

  intervalo = setInterval(() => {
    const min = String(Math.floor(tiempo / 60)).padStart(2, '0');
    const seg = String(tiempo % 60).padStart(2, '0');
    var tiempo_actual = `${min}:${seg}`;
    document.getElementById('contador').innerHTML = tiempo_actual;
    tiempo--;

    if (tiempo < 0) {
      let audio2 = new Audio("../sounds/game_over.mp3");
      audio2.volume = 0.29;
      audio2.play();
      clearInterval(intervalo);

      Swal.fire({
        html: '<img src="../assets/images/derrota.webp" style="width: 400px;"> <br> <h2 style="font-size: 2.2rem; text-align: center; line-height: 45px;">¡Opps, se ha acabado el tiempo! <br> ¿Quieres volver a intentarlo?</h2>',
        confirmButtonText: 'Si, jugar',
        confirmButtonColor: '#34230d',
        cancelButtonText: 'No, salir',
        showCancelButton: true,
        cancelButtonColor: '#5a391f',
        allowOutsideClick: false,
      }).then((result) => {
        if (result.isConfirmed) {
          window.location.reload(1);
        } else {
          window.location.href = '/juegos';
        }
      });
    }
  }, 1000);
}

let audio = document.createElement('audio');
var categoria_query = '';
function iniciar_juego() {
  var categoria = categorias[tipo_de_juego];
  categoria_query = categoria.nombre;
  var palabras = randomValueGenerator(categoria.palabras);

  audio.pause();
  audio.src = "../sounds/fondo_sopa_letras.mp3";
  audio.play();
  audio.loop = true;
  audio.volume = 0.2;

  setTimeout(() => {
    swal.close();
    // 10 palabras distintas: algunos temas repiten palabras en datos.json y, repetidas, la lista las mostraba dos veces.
    words = [];
    for (var i = 0; i < palabras.length && words.length < 10; i++) {
      var palabra = palabras[i].toLowerCase();
      if (words.indexOf(palabra) === -1) { words.push(palabra); }
    }

    $('#Juegos').show();
    gamePuzzle = wordfindgame.create(words, '#juego', '#Palabras');
    iniciar_contador_juego();
  }, 1000)
}

function randomValueGenerator(vector) {
  return vector.sort(function () { return Math.random() - 0.5 });
};

$('#solve').click(function () { wordfindgame.solve(gamePuzzle, words); });


var contador_juego = 0;
var intervalo_contador_juego = null;
function iniciar_contador_juego() {
  intervalo_contador_juego = setInterval(() => {
    contador_juego++;
  }, 1000);
}

function detener_contador_juego() {
  clearInterval(intervalo_contador_juego);
}

function terminar_juego() {
  clearInterval(intervalo_contador_juego);
  clearInterval(intervalo);
  guardar_resultado("Sopa de letras", 10, contador_juego, nivel_seleccionado, categoria_query, 1);
}

// Al completar la sopa: se deja ver la ola de las fichas y se abre la ventana común «¡Partida terminada!».
document.addEventListener('sl:completa', function () { setTimeout(terminar_juego, 1500); });

if (/[?&]sl-prueba=1(&|$)/.test(location.search)) {
  window.SlDebug = {
    /** Palabras aún sin encontrar con sus casillas en orden: [{palabra, casillas: HTMLElement[]}]. */
    soluciones: function () {
      return wordfind.solve(gamePuzzle, words).found.filter(function (s) {
        return !$('#Palabras .' + s.word).hasClass('wordFound');
      }).map(function (s) {
        var casillas = [], next = wordfind.orientations[s.orientation];
        for (var j = 0; j < s.word.length; j++) {
          var q = next(s.x, s.y, j);
          casillas.push(document.querySelector('#juego [x="' + q.x + '"][y="' + q.y + '"]'));
        }
        return { palabra: s.word, casillas: casillas };
      });
    },
    /** Casillas de `palabra` en orden, esté encontrada o no. */
    casillasDe: function (palabra) {
      var s = wordfind.solve(gamePuzzle, words).found.filter(function (x) { return x.word === palabra; })[0];
      if (!s) { return []; }
      var casillas = [], next = wordfind.orientations[s.orientation];
      for (var j = 0; j < s.word.length; j++) {
        var q = next(s.x, s.y, j);
        casillas.push(document.querySelector('#juego [x="' + q.x + '"][y="' + q.y + '"]'));
      }
      return casillas;
    },
    /** Marca `palabra` como si se arrastrara con el ratón por sus casillas. */
    encontrar: function (palabra) {
      var s = SlDebug.soluciones().filter(function (x) { return x.palabra === palabra; })[0];
      if (!s) { return false; }
      // jQuery escucha `mouseenter` como `mouseover` (con relatedTarget vacío cuenta como entrar).
      var raton = function (tipo, el) { el.dispatchEvent(new MouseEvent(tipo, { bubbles: true, cancelable: true })); };
      raton('mousedown', s.casillas[0]);
      s.casillas.slice(1).forEach(function (c) { raton('mouseover', c); });
      raton('mouseup', s.casillas[s.casillas.length - 1]);
      return true;
    }
  };
}
