{{--
    Ficha de un departamento (#modal_sitios): panel lateral con una barra horizontal de secciones (Descripción, Historia,
    Geografía…) y su contenido. SOLO existe en la portada. La rellena public/mapplic/verMas.js (contrato de ids) con los
    datos de GET /api/v1/departamentos/{id}/ficha, y las pestañas las conmuta el JS común (`.bhoechie-tab-*`,
    public/js/mapa-comun.js). El aspecto está en public/css/ev/piel-ficha.css.

    COMPORTAMIENTO (ver piel-ficha.css §1 y verMas.js):
      - Modo normal: panel IZQUIERDO NO modal (sitio del panel «Categorías», que se oculta mientras está abierta) (`data-backdrop="false" data-focus="false"`, sin velo): el mapa sigue
        navegable por fuera del panel y un clic en él no cierra la ficha. Escape y la «×» sí la cierran.
      - Modo ampliado (botón #ev_ficha_ampliar → clase `ev-ficha--ampliada`): casi pantalla completa, con velo que sí
        bloquea el mapa; un clic en el velo vuelve al panel.

    ACCESIBILIDAD DE LA BARRA DE SECCIONES: `div.list-group` es un `role="tablist"` y cada `a.list-group-item` un
    `role="tab"` (aria-selected y tabindex itinerante los mantiene mapa-comun.js); los 15 `.bhoechie-tab-content`
    son `role="tabpanel"`. El CONTRATO POSICIONAL se conserva: el n-ésimo enlace conmuta el n-ésimo contenido
    (`eq(index)`), y el texto de cada enlace lo usa verMas.js (activarPestanaFicha) para localizar la sección.

    Está copiada del HTML original de la portada (Fase 11), sin convertirla en bucles y sin tocar ids: verMas.js
    depende de ellos. Defectos heredados que se conservan a propósito y solo se reportan (no se «arreglan» aquí):
      - ids duplicados (`desEtnografia` dos veces, varios `justified-tabs-preview`);
      - verMas.js escribe en un `#modal-content-info` que no existe.
    Todo el texto es estático: el contenido dinámico lo inserta verMas.js en el navegador (escapado allí).
--}}
<div class="modal" id="modal_sitios" role="dialog" aria-labelledby="nombreDepartamento" aria-modal="false"
    data-backdrop="false" data-focus="false">
    <div class="modal-dialog modal-xl modal-dialog-centered">
        <div class="modal-content">
            <!-- Cabecera: nombre del departamento, ampliar/reducir y cerrar (mockup ficha.html .pvf-head) -->
            <header class="ev-ficha-cab">
                <h3 id="nombreDepartamento" class="ev-ficha-cab__titulo" tabindex="-1"></h3>
                <div class="ev-ficha-cab__botones">
                    <button type="button" class="ev-ficha-ampliar" id="ev_ficha_ampliar" aria-pressed="false"
                        aria-label="Ampliar ficha">
                        <i class="fa-solid fa-expand" aria-hidden="true"></i>
                    </button>
                    <button type="button" class="close cerrar_modal" data-dismiss="modal" aria-label="Cerrar">&times;</button>
                </div>
            </header>
            <!-- Modal body -->
            <div class="modal-body" style="padding: 0px;">
                <div class="container" style="margin: 0px; max-width: 100%;">
                    <div class="row">
                        <div class="bhoechie-tab-container">
                            <!-- Barra horizontal de secciones: flecha izquierda, lista con scroll y flecha derecha -->
                            <div class="bhoechie-tab-menu">
                                <button type="button" class="ev-ficha-flecha ev-ficha-flecha--izq" id="ev_ficha_flecha_izq"
                                    aria-label="Ver secciones anteriores" disabled>
                                    <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
                                </button>
                                <div class="list-group" role="tablist" aria-orientation="horizontal"
                                    aria-label="Secciones de la ficha">
                                    <a href="#" role="tab" id="ev_ficha_tab_0" aria-controls="ev_ficha_panel_0" aria-selected="true" tabindex="0"
                                        class="list-group-item active text-left">
                                        <i class="fa fa-list-alt" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Descripción</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_1" aria-controls="ev_ficha_panel_1" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-hourglass-end" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Historia</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_2" aria-controls="ev_ficha_panel_2" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-globe" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Geografía</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_3" aria-controls="ev_ficha_panel_3" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-tint" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Hidrografía</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_4" aria-controls="ev_ficha_panel_4" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-thermometer-three-quarters" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Clima</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_5" aria-controls="ev_ficha_panel_5" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-users" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Demografía</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_6" aria-controls="ev_ficha_panel_6" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-sitemap" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Etnografía</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_7" aria-controls="ev_ficha_panel_7" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-paw" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Fauna y flora</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_8" aria-controls="ev_ficha_panel_8" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-usd" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Economía</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_9" aria-controls="ev_ficha_panel_9" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-child" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Cultura</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_10" aria-controls="ev_ficha_panel_10" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-cutlery" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Gastronomía</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_11" aria-controls="ev_ficha_panel_11" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-music" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Festividades</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_12" aria-controls="ev_ficha_panel_12" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-map-signs" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Sitios</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_13" aria-controls="ev_ficha_panel_13" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-user" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Personajes célebres</span>
                                    </a>
                                    <a href="#" role="tab" id="ev_ficha_tab_14" aria-controls="ev_ficha_panel_14" aria-selected="false" tabindex="-1"
                                        class="list-group-item text-left">
                                        <i class="fa fa-map-marker" aria-hidden="true"></i> <span class="ev-ficha-tab__txt">Capital</span>
                                    </a>
                                </div>
                                <button type="button" class="ev-ficha-flecha ev-ficha-flecha--der" id="ev_ficha_flecha_der"
                                    aria-label="Ver más secciones">
                                    <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
                                </button>
                            </div>
                            <div class="bhoechie-tab">
                                <!-- flight section -->
                                <div class="bhoechie-tab-content active" role="tabpanel" id="ev_ficha_panel_0" aria-labelledby="ev_ficha_tab_0">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Descripción</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div class="text-start mt-3">
                                                <div id="contenidoDepartameto"></div>
                                                <p class="text-muted mb-2 "><strong class="text-dark">Capital
                                                        :</strong> <span class="ms-2" id="descCapital"></span></p>
                                                <p class="text-muted mb-2 "><strong class="text-dark">Población
                                                        :</strong><span class="ms-2" id="descPoblacion"></span></p>
                                                <p class="text-muted mb-2 "><strong class="text-dark">Clima
                                                        :</strong> <span class="ms-2 " id="descClima"></span></p>
                                                <p class="text-muted mb-1 "><strong class="text-dark">Temperatura
                                                        :</strong> <span class="ms-2" id="descTemperatura"></span>
                                                </p>
                                                <p class="text-muted mb-1 "><strong class="text-dark">Extensión
                                                        :</strong> <span class="ms-2" id="descExtension"></span></p>
                                            </div>
                                            <div class="tab-content">
                                                <ul class="nav nav-pills bg-nav-pills nav-fill mt-3 mb-3">
                                                    <li class="nav-item">
                                                        <a href="#divBadera" data-toggle="pill"
                                                            aria-expanded="false" class="nav-link rounded-0 active"
                                                            id="aBadera">
                                                            <span class="d-none d-md-block">Bandera</span>
                                                        </a>
                                                    </li>
                                                    <li class="nav-item">
                                                        <a href="#divEscudo" data-toggle="pill" aria-expanded="true"
                                                            class="nav-link rounded-0" id="aEscudo">
                                                            <span class="d-none d-md-block">Escudo</span>
                                                        </a>
                                                    </li>
                                                </ul>

                                                <div class="tab-content px-3">
                                                    <div class="tab-pane active" id="divBadera">
                                                        <div id="bandera"></div>
                                                    </div>
                                                    <div class="tab-pane" id="divEscudo">
                                                        <div id="escudo"></div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <!-- train section -->
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_1" aria-labelledby="ev_ficha_tab_1">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Historia</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div id="desHistoria">

                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <!-- hotel search -->
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_2" aria-labelledby="ev_ficha_tab_2">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Geografía</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div id="contUbi">
                                                <div id="desUbicacion"></div>
                                            </div>
                                            <div style="display: none;" id="contCoord">
                                                <h5 class="card-title fw-600">Coordenadas.</h5>
                                                <div id="desCoordenadas"></div>
                                            </div>
                                            <div style="display: none;" id="contLimi">
                                                <h5 class="card-title fw-600">Limites.</h5>
                                                <div id="desLimites"></div>
                                            </div>
                                            <div style="display: none;" id="contReli">
                                                <h5 class="card-title fw-600">Relieve.</h5>
                                                <div id="desRelieve"></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <!-- hotel search -->
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_3" aria-labelledby="ev_ficha_tab_3">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Hidrografía</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div id="desHidrografia"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_4" aria-labelledby="ev_ficha_tab_4">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Clima</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div id="desClima"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_5" aria-labelledby="ev_ficha_tab_5">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Demografía</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div id="desPoblacion"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_6" aria-labelledby="ev_ficha_tab_6">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Etnografía</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div id="desEtnografia"></div>
                                            <div class="tab-content" id="justified-tabs-preview">
                                                <ul class="nav nav-pills nav-justified mb-3 bg-light"
                                                    id="navEtnias">
                                                </ul>
                                                <div class="tab-content px-2" id="contNavEtnias">
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_7" aria-labelledby="ev_ficha_tab_7">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Fauna y flora</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <h5 class="card-title fw-600">Fauna</h5>
                                            <div id="desFauna"></div>
                                            <div class="tab-content" id="justified-tabs-preview">
                                                <ul class="nav nav-pills nav-justified mb-3 bg-light" id="navFauna">
                                                </ul>
                                                <div class="tab-content px-2" id="contNavFauna">
                                                </div>
                                            </div>
                                            <hr class="m-4">
                                            <h5 class="card-title fw-600">Flora</h5>
                                            <div id="desFlora"></div>
                                            <div id="desEtnografia"></div>
                                            <div class="tab-content" id="justified-tabs-preview">
                                                <ul class="nav nav-pills nav-justified mb-3 bg-light" id="navFlora">
                                                </ul>
                                                <div class="tab-content px-2" id="contNavFlora">
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_8" aria-labelledby="ev_ficha_tab_8">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Economía</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div id="desEconomia"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_9" aria-labelledby="ev_ficha_tab_9">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Cultura</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div id="contCultura">
                                                <h5 class="card-title fw-600">Descripción.</h5>
                                                <div id="desCultura"></div>
                                            </div>
                                            <div id="contArte" style="display: none;">
                                                <h5 class="card-title fw-600">Arte.</h5>
                                                <div id="desArte"></div>
                                            </div>
                                            <div id="contDanza" style="display: none;">
                                                <h5 class="card-title fw-600">Danza.</h5>
                                                <div id="desDanza"></div>
                                            </div>
                                            <div id="contMusica" style="display: none;">
                                                <h5 class="card-title fw-600">Música.</h5>
                                                <div id="desMusica"></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_10" aria-labelledby="ev_ficha_tab_10">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Gastronomía</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div id="desGastronomia"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_11" aria-labelledby="ev_ficha_tab_11">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Festividades</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div class="tab-content" id="justified-tabs-preview">
                                                <ul class="nav nav-pills nav-justified mb-3 bg-light"
                                                    id="navFestividades">
                                                </ul>
                                                <div class="tab-content px-2" id="contNavFestividades">
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_12" aria-labelledby="ev_ficha_tab_12">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Sitios de interés</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div class="tab-content" id="justified-tabs-preview">
                                                <ul class="nav nav-pills nav-justified mb-3 bg-light"
                                                    id="navSitios">
                                                </ul>
                                                <div class="tab-content px-2" id="contNavSitios">
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_13" aria-labelledby="ev_ficha_tab_13">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Personajes célebres</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div class="tab-content" id="justified-tabs-preview">
                                                <ul class="nav nav-pills nav-justified mb-3 bg-light"
                                                    id="navPersonajes">
                                                </ul>
                                                <div class="tab-content px-2" id="contNavPersonajes">
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div class="bhoechie-tab-content" role="tabpanel" id="ev_ficha_panel_14" aria-labelledby="ev_ficha_tab_14">
                                    <div>
                                        <h4 style="margin-top: 0;color:#55518a">Capital</h4>
                                        <div class="card-body" style="height: 80vh; overflow-y: auto;">
                                            <div id="desCapital"></div>
                                        </div>
                                    </div>
                                </div>

                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <!-- Pie (mockup .pvf-foot): «Hacer el test» reutiliza verTest() (lo cablea verMas.js: #ev_ficha_test) -->
            <footer class="ev-ficha-pie">
                <button type="button" class="ev-ficha-test" id="ev_ficha_test">
                    <i class="fa-solid fa-circle-question" aria-hidden="true"></i> Hacer el test
                </button>
            </footer>
        </div>
    </div>
</div>
