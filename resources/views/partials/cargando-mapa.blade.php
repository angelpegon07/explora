{{--
    Animación «Construyendo el mapa» de la PORTADA (`/`). Cubre solo la zona del mapa mientras Mapplic descarga y dibuja
    la ilustración de Colombia (public/maps/colombia.svg + colombia.webp, ~1,8 MB) y los JSON de los departamentos.

    Cómo funciona:
      - El marcado y el CSS (css/ev/carga-mapa.css, en el <head>) se pintan en el PRIMER render, sin esperar a ningún script.
      - public/js/ev/cargando-mapa.js lo cierra cuando mapplic.js dispara `explora:mapa-listo` (o a los 15 s como tope).
      - Va con z-index por DEBAJO de la barra superior, el panel «Categorías», el aviso y el menú radial: siguen usables.
    Accesibilidad: role="status" + aria-live="polite" anuncia «Cargando el mapa»; el resto es decorativo (aria-hidden) y
    nada recibe foco. Al terminar, el script lo oculta con `hidden` (sale del árbol de accesibilidad).
    Contorno de Colombia: trazado a partir de los 35 paths de colombia.svg (silueta continental, suavizada y simplificada
    a ~220 puntos, ~1,6 KB). Se define UNA vez en <defs> y se reutiliza con <use> (relleno, contorno y brillo);
    La forma lleva pathLength="1" y los <use> la heredan: la longitud queda normalizada a 1 y el dibujo se anima con
    stroke-dasharray/stroke-dashoffset sin conocer la longitud real.
--}}
<div class="ev-carga" id="ev-carga-mapa" role="status" aria-live="polite" data-ev-carga>
    <span class="sr-only">Cargando el mapa</span>
    <div class="ev-carga__centro" aria-hidden="true">
        <svg class="ev-carga__mapa" viewBox="0 0 343 458" focusable="false">
            <defs><path id="ev-carga-forma" pathLength="1" d="M212 7L224 10L227 15L228 18L220 24L205 29L198 41L191 44L180 60L177 78L167 94L169 95L176 93L178 97L181 97L183 98L186 110L193 119L194 126L192 129L191 135L192 142L198 144L201 150L204 153L215 152L231 154L240 151L251 155L257 154L276 176L280 178L286 175L297 176L317 174L322 172L330 173L332 179L328 185L328 193L321 199L322 207L320 218L323 223L323 228L327 239L332 242L336 251L335 254L323 266L329 267L336 275L337 292L333 284L322 292L320 296L312 290L310 292L312 296L311 296L281 296L274 295L268 296L266 298L266 312L281 314L284 318L285 325L281 326L275 323L262 328L260 330L261 348L272 356L272 363L278 372L278 378L267 436L264 450L262 452L259 451L254 446L245 446L242 444L258 416L258 415L251 411L251 410L244 409L241 405L236 403L230 404L229 407L222 407L220 404L219 405L217 403L212 401L206 406L203 406L199 409L196 410L188 408L179 409L172 405L174 400L172 392L166 392L162 390L162 385L158 378L153 377L150 374L141 370L136 358L128 352L126 349L123 349L116 344L110 345L102 342L98 341L91 334L84 332L82 332L80 336L76 337L66 336L59 333L49 332L49 327L45 324L44 321L37 321L31 318L27 312L23 312L17 309L6 299L12 293L20 293L17 282L23 273L31 270L38 270L41 268L49 254L58 244L58 239L52 234L49 229L53 224L55 219L52 199L51 196L49 194L56 187L51 175L51 173L53 172L52 171L54 166L52 163L49 163L47 159L44 158L44 153L39 147L40 142L43 140L43 135L44 135L47 138L48 138L54 133L54 130L58 128L57 123L51 113L53 109L63 119L66 121L66 124L68 124L69 126L66 128L70 129L71 126L70 117L68 114L66 113L66 112L73 109L83 101L88 93L93 89L101 89L103 88L104 84L101 81L105 68L101 69L105 65L105 62L107 57L124 43L135 47L140 46L141 44L142 39L144 37L155 39L167 38L181 28L195 23L199 18L199 13L203 12L208 9L209 10Z"/></defs>
            <use class="ev-carga__relleno" href="#ev-carga-forma"/>
            <use class="ev-carga__contorno" href="#ev-carga-forma"/>
            <use class="ev-carga__brillo" href="#ev-carga-forma"/>
            <circle class="ev-carga__punto ev-carga__punto--a" cx="125" cy="88" r="5" style="--i:0"/>
            <circle class="ev-carga__punto ev-carga__punto--b" cx="98" cy="150" r="5" style="--i:1"/>
            <circle class="ev-carga__punto ev-carga__punto--c" cx="168" cy="182" r="5" style="--i:2"/>
            <circle class="ev-carga__punto ev-carga__punto--a" cx="240" cy="205" r="5" style="--i:3"/>
            <circle class="ev-carga__punto ev-carga__punto--c" cx="82" cy="225" r="5" style="--i:4"/>
            <circle class="ev-carga__punto ev-carga__punto--b" cx="162" cy="265" r="5" style="--i:5"/>
            <circle class="ev-carga__punto ev-carga__punto--a" cx="235" cy="300" r="5" style="--i:6"/>
            <circle class="ev-carga__punto ev-carga__punto--c" cx="195" cy="345" r="5" style="--i:7"/>
            <circle class="ev-carga__punto ev-carga__punto--b" cx="225" cy="150" r="5" style="--i:8"/>
        </svg>
        <p class="ev-carga__texto">Construyendo el mapa<span class="ev-carga__puntos"><i>.</i><i>.</i><i>.</i></span></p>
        <p class="ev-carga__mensaje" data-ev-carga-mensaje>Pintando los ríos…</p>
    </div>
</div>
