/**
 * cm-obra.js — la CONSTRUCCIÓN de «Completa la oración» (2026-12-14): cada mundo arma algo distinto con 10 piezas, una por
 * oración. Una oración acertada pone su pieza; una fallada deja su hueco (la silueta punteada). Al final se ve lo logrado.
 *
 *   playa: castillo de arena · espacio: cohete · montaña: cabaña de troncos · pradera: molino · aula: salón · desierto: oasis
 *
 * Cada escena es un <svg viewBox="0 0 400 300" role="img"> con un fondo y 10 grupos <g class="cm-p" data-pieza="1…10">
 * (pintados en ese orden: cada pieza puede tapar a las anteriores). Estados por clase (los pinta css/ev/piel-juego-completa.css):
 *   sin clase → aún no se juega (invisible) · is-puesta → acertada (cae con un rebote) · is-hueco → fallada (silueta punteada)
 * El <svg> lleva data-fin="1" al terminar (celebrar()), y un aria-label que dice cuántas piezas hay puestas.
 *
 * API (global `CmObra`): MUNDOS, PIEZAS, NOMBRES, crear(caja, mundo) -> { poner(i), hueco(i), reiniciar(), cambiarMundo(m),
 *   celebrar(), puestas(), svg }   (i = número de la pieza, de 1 a 10)
 * Sin dependencias; solo crea nodos con el texto fijo de este archivo (nada de datos de usuario).
 */
(function (raiz) {
    'use strict';

    var PIEZAS = 10;
    var NOMBRES = { playa: 'castillo de arena', espacio: 'cohete', montana: 'cabaña', pradera: 'molino', aula: 'salón de clase', desierto: 'oasis' };

    /** Fondo de cada mundo (lo que no se construye) y sus 10 piezas, en el orden en que se ponen. */
    var MUNDOS = {
        playa: {
            fondo: '<defs><linearGradient id="cmf-pl-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86cff2"/><stop offset="1" stop-color="#e6f7ff"/></linearGradient><linearGradient id="cmf-pl-mar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a93c6"/><stop offset="1" stop-color="#6ccbec"/></linearGradient><linearGradient id="cmf-pl-arena" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8e2ad"/><stop offset="1" stop-color="#e6bf78"/></linearGradient></defs><rect width="400" height="300" fill="url(#cmf-pl-cielo)"/><circle cx="345" cy="55" r="36" fill="#fff3b0" opacity=".45"/><circle cx="345" cy="55" r="24" fill="#ffd45c"/><g fill="#fff" opacity="0.92"><ellipse cx="80" cy="48" rx="22" ry="9"/><ellipse cx="68" cy="44" rx="12" ry="9"/><ellipse cx="88" cy="40" rx="14" ry="11"/></g><g fill="#fff" opacity="0.92"><ellipse cx="215" cy="32" rx="17.6" ry="7.2"/><ellipse cx="205.4" cy="28.8" rx="9.600000000000001" ry="7.2"/><ellipse cx="221.4" cy="25.6" rx="11.200000000000001" ry="8.8"/></g><path d="M120 82q6 -6 12 0q6 -6 12 0" fill="none" stroke="#4a4a5a" stroke-width="2" stroke-linecap="round"/><path d="M150 96q4.199999999999999 -4.199999999999999 8.399999999999999 0q4.199999999999999 -4.199999999999999 8.399999999999999 0" fill="none" stroke="#4a4a5a" stroke-width="2" stroke-linecap="round"/><path d="M250 70q3.5999999999999996 -3.5999999999999996 7.199999999999999 0q3.5999999999999996 -3.5999999999999996 7.199999999999999 0" fill="none" stroke="#4a4a5a" stroke-width="2" stroke-linecap="round"/><rect y="150" width="400" height="42" fill="url(#cmf-pl-mar)"/><path d="M8 151q30-22 64 0z" fill="#6aa58e"/><path d="M40 136v12" stroke="#7a5230" stroke-width="2"/><path d="M40 136q-8-2-12 4m12-4q8-3 12 3m-12-3q-2-7 4-9" stroke="#3e8a4f" stroke-width="2.5" fill="none"/><path d="M290 147h36l-6 7h-24z" fill="#8a5a2b"/><path d="M308 146V112l17 32z" fill="#fff"/><path d="M306 146V118l-13 26z" fill="#ffe0d6"/><path d="M0 162q25-8 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0" fill="none" stroke="#e8f7ff" stroke-width="3"/><path d="M0 176q25-6 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0" fill="none" stroke="#e8f7ff" stroke-width="2" opacity=".55"/><path d="M0 186q100-14 200-4t200-6V300H0z" fill="url(#cmf-pl-arena)"/><path d="M0 186q100-14 200-4t200-6v7q-100 8-200 4T0 194z" fill="#fff" opacity=".7"/><path d="M0 193q100-12 200-3t200-6v9q-100 8-200 3T0 203z" fill="#d9b46e" opacity=".45"/><g fill="#d6ad66"><circle cx="70" cy="230" r="1.6"/><circle cx="150" cy="282" r="1.6"/><circle cx="310" cy="236" r="1.6"/><circle cx="250" cy="290" r="1.4"/><circle cx="30" cy="292" r="1.5"/><circle cx="370" cy="250" r="1.4"/></g><path d="M18 300q6-70 30-118" fill="none" stroke="#8a5a2b" stroke-width="8" stroke-linecap="round"/><path d="M18 300q6-70 30-118" fill="none" stroke="#a87444" stroke-width="3" stroke-dasharray="3 6"/><g fill="#3f9a4e"><path d="M48 182q-30-6-46 14 22-10 46-14z"/><path d="M48 182q28-12 50 2-26-4-50-2z"/><path d="M48 182q-8-28-34-34 20 12 34 34z"/><path d="M48 182q14-26 42-28-24 8-42 28z"/></g><circle cx="44" cy="186" r="4" fill="#7a4f25"/><circle cx="52" cy="187" r="4" fill="#6b4420"/><path d="M46 268l4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1z" fill="#f2915f"/><path d="M362 288a9 9 0 0 1 18 0z" fill="#f7c6b0"/><path d="M371 288v-8" stroke="#d98c6e" stroke-width="1.5"/>',
            piezas: [
                '<rect x="110" y="215" width="180" height="40" rx="4" fill="#e2b56a"/>',
                '<rect x="135" y="170" width="130" height="46" fill="#ecc27a"/>',
                '<rect x="95" y="140" width="45" height="115" rx="2" fill="#e2b56a"/>',
                '<rect x="260" y="140" width="45" height="115" rx="2" fill="#e2b56a"/>',
                '<path d="M185 216v-18a15 15 0 0 1 30 0v18z" fill="#a77a3e"/>',
                '<path d="M95 140v-12h12v12zm16 0v-12h12v12zm16 0v-12h13v12z" fill="#d9a85c"/>',
                '<path d="M260 140v-12h12v12zm16 0v-12h12v12zm16 0v-12h13v12z" fill="#d9a85c"/>',
                '<rect x="172" y="120" width="56" height="50" fill="#f0c98a"/><path d="M172 120v-12h12v12zm22 0v-12h12v12zm22 0v-12h12v12z" fill="#d9a85c"/>',
                '<path d="M200 108V62" stroke="#6b4a2b" stroke-width="3"/><path d="M200 62l30 10-30 10z" fill="#e74c3c"/>',
                '<path d="M318 266a16 16 0 0 1 32 0z" fill="#f7b8a0"/><path d="M334 266v-15m-8 15 4-13m12 13-4-13" stroke="#d98c6e" stroke-width="2"/>',
            ],
        },
        espacio: {
            fondo: '<defs><linearGradient id="cmf-es-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080c1f"/><stop offset="1" stop-color="#221a4a"/></linearGradient><radialGradient id="cmf-es-neb"><stop offset="0" stop-color="#7d4dc9" stop-opacity=".55"/><stop offset="1" stop-color="#7d4dc9" stop-opacity="0"/></radialGradient><radialGradient id="cmf-es-neb2"><stop offset="0" stop-color="#d1499b" stop-opacity=".4"/><stop offset="1" stop-color="#d1499b" stop-opacity="0"/></radialGradient><linearGradient id="cmf-es-suelo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5f78"/><stop offset="1" stop-color="#33374b"/></linearGradient><linearGradient id="cmf-es-cola" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#cfe9ff" stop-opacity=".9"/></linearGradient></defs><rect width="400" height="300" fill="url(#cmf-es-cielo)"/><ellipse cx="110" cy="100" rx="130" ry="70" fill="url(#cmf-es-neb)"/><ellipse cx="300" cy="180" rx="120" ry="60" fill="url(#cmf-es-neb2)"/><g fill="#fff"><circle cx="40" cy="40" r="1.6"/><circle cx="90" cy="110" r="1.2"/><circle cx="150" cy="30" r="1.8"/><circle cx="300" cy="60" r="1.4"/><circle cx="360" cy="140" r="1.8"/><circle cx="250" cy="20" r="1.1"/><circle cx="60" cy="190" r="1.3"/><circle cx="340" cy="210" r="1.2"/><circle cx="20" cy="120" r="1"/><circle cx="120" cy="160" r="1.1"/><circle cx="200" cy="90" r="0.9"/><circle cx="270" cy="130" r="1.2"/><circle cx="390" cy="40" r="1.1"/><circle cx="230" cy="200" r="1"/><circle cx="175" cy="230" r="0.9"/><circle cx="15" cy="230" r="1.2"/><circle cx="110" cy="60" r="0.8"/><circle cx="380" cy="100" r="1"/><circle cx="290" cy="240" r="0.9"/><circle cx="260" cy="95" r="0.8"/></g><g stroke="#fff" stroke-width="1.4" stroke-linecap="round"><path d="M150 25v10m-5-5h10"/><path d="M360 135v10m-5-5h10"/><path d="M60 185v10m-5-5h10"/></g><path d="M282 22 236 50" stroke="url(#cmf-es-cola)" stroke-width="4" stroke-linecap="round"/><circle cx="235" cy="51" r="3.5" fill="#eaf6ff"/><circle cx="70" cy="70" r="17" fill="#3d8be0"/><path d="M58 62q6-6 12 0t4 10q-6 4-10-2t-6-8zm16 14q6-2 9 4-4 4-9 2z" fill="#58b85c"/><circle cx="70" cy="70" r="17" fill="none" stroke="#9fd3ff" stroke-width="2" opacity=".6"/><circle cx="330" cy="70" r="20" fill="#b38cff"/><path d="M312 64q18 6 36 0" stroke="#9a72ea" stroke-width="4" fill="none"/><ellipse cx="330" cy="70" rx="32" ry="7" fill="none" stroke="#e2d4ff" stroke-width="3"/><path d="M0 262q60-12 120-3t130-2 150-6V300H0z" fill="url(#cmf-es-suelo)"/><g fill="#2a2e40"><ellipse cx="70" cy="278" rx="16" ry="5"/><ellipse cx="320" cy="282" rx="12" ry="4"/><ellipse cx="370" cy="268" rx="7" ry="2.5"/><ellipse cx="28" cy="292" rx="9" ry="3"/></g><g fill="none" stroke="#757b96" stroke-width="1.5"><path d="M54 276q16-6 32 0"/><path d="M308 280q12-5 24 0"/></g>',
            piezas: [
                '<rect x="140" y="245" width="120" height="12" rx="3" fill="#7a8296"/><path d="M150 257l-8 12m108-12 8 12" stroke="#7a8296" stroke-width="4"/>',
                '<path d="M178 245h44l-8-20h-28z" fill="#8c94a8"/>',
                '<rect x="180" y="180" width="40" height="45" fill="#eef1f6"/>',
                '<rect x="180" y="135" width="40" height="45" fill="#e1e6ee"/>',
                '<circle cx="200" cy="158" r="11" fill="#5ad1ff" stroke="#8c94a8" stroke-width="3"/>',
                '<path d="M180 192l-24 38 24-5z" fill="#e74c3c"/>',
                '<path d="M220 192l24 38-24-5z" fill="#e74c3c"/>',
                '<rect x="180" y="105" width="40" height="30" fill="#eef1f6"/><path d="M180 120h40" stroke="#c7ced9" stroke-width="2"/>',
                '<path d="M180 105q20-45 40 0z" fill="#e74c3c"/>',
                '<path d="M200 66V44" stroke="#c7ced9" stroke-width="2.5"/><path d="M200 44h18v11h-18z" fill="#ffd23f"/>',
            ],
        },
        montana: {
            fondo: '<defs><linearGradient id="cmf-mo-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fcbee"/><stop offset="1" stop-color="#e9f6fc"/></linearGradient><linearGradient id="cmf-mo-prado" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86c36a"/><stop offset="1" stop-color="#5e9e4a"/></linearGradient></defs><rect width="400" height="300" fill="url(#cmf-mo-cielo)"/><circle cx="330" cy="48" r="20" fill="#fff6c8"/><g fill="#fff" opacity="0.92"><ellipse cx="70" cy="40" rx="22" ry="9"/><ellipse cx="58" cy="36" rx="12" ry="9"/><ellipse cx="78" cy="32" rx="14" ry="11"/></g><g fill="#fff" opacity="0.92"><ellipse cx="270" cy="60" rx="15.399999999999999" ry="6.3"/><ellipse cx="261.6" cy="57.2" rx="8.399999999999999" ry="6.3"/><ellipse cx="275.6" cy="54.4" rx="9.799999999999999" ry="7.699999999999999"/></g><path d="M140 60q6 -6 12 0q6 -6 12 0" fill="none" stroke="#4a4a5a" stroke-width="2" stroke-linecap="round"/><path d="M165 72q4.199999999999999 -4.199999999999999 8.399999999999999 0q4.199999999999999 -4.199999999999999 8.399999999999999 0" fill="none" stroke="#4a4a5a" stroke-width="2" stroke-linecap="round"/><path d="M-10 230 50 130l40 40 50-80 60 70 50-60 70 90 50-40 50 80z" fill="#c3d0dd"/><path d="M140 90l-18 28 10-4 8 8 8-8 10 6z" fill="#fff"/><path d="M250 100l-17 20 9-2 8 7 7-6 10 3z" fill="#fff"/><path d="M-10 245 90 100l60 70 70-110 100 130 50-50 50 110z" fill="#93a9bb"/><path d="M220 60l-22 30 12-5 10 9 10-8 12 6z" fill="#fff"/><path d="M90 100l-16 24 9-3 7 6 8-6 8 3z" fill="#fff"/><g fill="#3f6e3c"><path d="M0 250l10 -34 10 34z"/><path d="M16 250l9 -28 9 28z"/><path d="M30 250l11 -38 11 38z"/><path d="M330 250l10 -32 10 32z"/><path d="M348 250l11 -40 11 40z"/><path d="M368 250l9 -30 9 30z"/><path d="M384 250l10 -36 10 36z"/></g><g fill="#4f8549"><path d="M8 252l8 -24 8 24z"/><path d="M40 252l8 -22 8 22z"/><path d="M340 252l8 -24 8 24z"/><path d="M376 252l8 -22 8 22z"/></g><rect y="240" width="400" height="60" fill="url(#cmf-mo-prado)"/><path d="M188 249h24l16 51h-56z" fill="#c9b08a"/><path d="M194 262h8m4 14h10m-20 12h8" stroke="#a88f6a" stroke-width="2"/><g stroke="#8a5a2b" stroke-width="3"><path d="M20 290v-26m30 26v-26m30 26v-26"/><path d="M14 270h72m-72 12h72" stroke-width="2.5"/></g><g fill="#fff"><circle cx="300" cy="275" r="2.5"/><circle cx="330" cy="286" r="2.5"/><circle cx="120" cy="282" r="2.5"/></g><g fill="#ffcf3f"><circle cx="312" cy="290" r="2.5"/><circle cx="105" cy="270" r="2.5"/><circle cx="360" cy="268" r="2.5"/></g><ellipse cx="350" cy="292" rx="14" ry="6" fill="#9aa19a"/>',
            piezas: [
                '<rect x="110" y="235" width="180" height="14" rx="3" fill="#8d8d86"/>',
                '<rect x="120" y="215" width="160" height="20" rx="10" fill="#9a6233"/>',
                '<rect x="120" y="195" width="160" height="20" rx="10" fill="#8a5528"/>',
                '<rect x="120" y="175" width="160" height="20" rx="10" fill="#9a6233"/>',
                '<rect x="120" y="155" width="160" height="20" rx="10" fill="#8a5528"/>',
                '<rect x="185" y="195" width="30" height="40" rx="2" fill="#5a3418"/><circle cx="209" cy="216" r="2" fill="#f2c14e"/>',
                '<rect x="135" y="168" width="28" height="24" fill="#ffe58a" stroke="#5a3418" stroke-width="3"/><path d="M149 168v24m-14-12h28" stroke="#5a3418" stroke-width="2"/>',
                '<path d="M104 160 200 100v60z" fill="#b0413e"/>',
                '<path d="M200 100l96 60H200z" fill="#932f2c"/>',
                '<rect x="245" y="105" width="16" height="32" fill="#777"/><circle cx="256" cy="92" r="7" fill="#fff" opacity=".85"/><circle cx="266" cy="76" r="9" fill="#fff" opacity=".7"/>',
            ],
        },
        pradera: {
            fondo: '<defs><linearGradient id="cmf-pr-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ed6ff"/><stop offset="1" stop-color="#e8f8ff"/></linearGradient><linearGradient id="cmf-pr-suelo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#85c95a"/><stop offset="1" stop-color="#5fa83d"/></linearGradient></defs><rect width="400" height="300" fill="url(#cmf-pr-cielo)"/><circle cx="350" cy="52" r="30" fill="#fff5b8" opacity=".5"/><circle cx="350" cy="52" r="20" fill="#ffd84d"/><g fill="#fff" opacity="0.92"><ellipse cx="80" cy="60" rx="22" ry="9"/><ellipse cx="68" cy="56" rx="12" ry="9"/><ellipse cx="88" cy="52" rx="14" ry="11"/></g><g fill="#fff" opacity="0.92"><ellipse cx="250" cy="38" rx="17.6" ry="7.2"/><ellipse cx="240.4" cy="34.8" rx="9.600000000000001" ry="7.2"/><ellipse cx="256.4" cy="31.6" rx="11.200000000000001" ry="8.8"/></g><path d="M290 90q3.5999999999999996 -3.5999999999999996 7.199999999999999 0q3.5999999999999996 -3.5999999999999996 7.199999999999999 0" fill="none" stroke="#4a4a5a" stroke-width="2" stroke-linecap="round"/><path d="M0 215q70-40 150-12t130-18 120 4v111H0z" fill="#b5e08f"/><path d="M0 230q100-50 200-10t200-20v100H0z" fill="#8fd16a"/><rect y="255" width="400" height="45" fill="url(#cmf-pr-suelo)"/><path d="M330 232v-30" stroke="#7a4a24" stroke-width="7"/><g fill="#4e9d3b"><circle cx="330" cy="190" r="22"/><circle cx="314" cy="202" r="15"/><circle cx="348" cy="203" r="15"/></g><g fill="#e8413a"><circle cx="322" cy="186" r="3"/><circle cx="340" cy="196" r="3"/><circle cx="326" cy="204" r="3"/></g><path d="M56 240v-20" stroke="#7a4a24" stroke-width="5"/><g fill="#5aaa45"><circle cx="56" cy="212" r="15"/><circle cx="46" cy="220" r="10"/><circle cx="66" cy="220" r="10"/></g><g stroke="#a07a4f" stroke-width="3"><path d="M270 285v-22m24 22v-22m24 22v-22m24 22v-22m24 22v-22m24 22v-22"/><path d="M264 268h140m-140 10h140" stroke-width="2.5"/></g><g stroke="#4f9a34" stroke-width="2" fill="none" stroke-linecap="round"><path d="M20 290q2-10-2-16m4 16q2-10 6-14"/><path d="M140 296q2-10-2-16m4 16q2-10 6-14"/><path d="M240 290q2-10-2-16m4 16q2-10 6-14"/></g><g fill="#ff8fb1"><circle cx="60" cy="268" r="4"/><circle cx="330" cy="290" r="4"/><circle cx="125" cy="286" r="3.5"/></g><g fill="#ffe14d"><circle cx="100" cy="280" r="3.5"/><circle cx="295" cy="262" r="3.5"/><circle cx="30" cy="276" r="3"/></g><g fill="#b98cff"><circle cx="250" cy="282" r="3.5"/><circle cx="170" cy="292" r="3"/></g><g fill="#ff9f43"><path d="M110 120q-8-8-10 0t10 0zm0 0q8-8 10 0t-10 0z"/></g><g fill="#5ab4ff"><path d="M290 150q-7-7-9 0t9 0zm0 0q7-7 9 0t-9 0z"/></g>',
            piezas: [
                '<rect x="158" y="245" width="84" height="12" rx="3" fill="#9c8a72"/>',
                '<path d="M165 245h70l-7-50h-56z" fill="#f1e3c8"/>',
                '<path d="M172 195h56l-8-55h-40z" fill="#e8d6b4"/>',
                '<path d="M190 245v-20a10 10 0 0 1 20 0v20z" fill="#7a4a24"/>',
                '<circle cx="200" cy="170" r="8" fill="#6cc3ff" stroke="#7a4a24" stroke-width="3"/>',
                '<path d="M170 141 200 106l30 35z" fill="#c0392b"/>',
                '<circle cx="200" cy="125" r="6" fill="#555"/>',
                '<path d="M200 125 150 75l10-10 46 52z" fill="#fff" stroke="#9aa" stroke-width="2"/>',
                '<path d="M200 125l50 50-10 10-46-52z" fill="#fff" stroke="#9aa" stroke-width="2"/>',
                '<path d="M200 125l50-50 10 10-52 46zm0 0-50 50-10-10 52-46z" fill="#fff" stroke="#9aa" stroke-width="2"/>',
            ],
        },
        aula: {
            fondo: '<defs><linearGradient id="cmf-au-pared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8ecd8"/><stop offset="1" stop-color="#efdcbd"/></linearGradient><linearGradient id="cmf-au-piso" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfa274"/><stop offset="1" stop-color="#b4855a"/></linearGradient><linearGradient id="cmf-au-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd0f5"/><stop offset="1" stop-color="#d9f2ff"/></linearGradient></defs><rect width="400" height="300" fill="url(#cmf-au-pared)"/><rect y="180" width="400" height="50" fill="#e3c79f"/><rect y="178" width="400" height="5" fill="#cfae80"/><path d="M0 14q50 14 100 0t100 0 100 0 100 0" fill="none" stroke="#8a6a4a" stroke-width="1.5"/><path d="M6 14l12 0-6 14z" fill="#e8413a"/><path d="M31 17l12 0-6 14z" fill="#3a86e8"/><path d="M56 14l12 0-6 14z" fill="#ffd23f"/><path d="M81 17l12 0-6 14z" fill="#4fb35f"/><path d="M106 14l12 0-6 14z" fill="#b98cff"/><path d="M131 17l12 0-6 14z" fill="#ff9f43"/><path d="M156 14l12 0-6 14z" fill="#e8413a"/><path d="M181 17l12 0-6 14z" fill="#3a86e8"/><path d="M206 14l12 0-6 14z" fill="#ffd23f"/><path d="M231 17l12 0-6 14z" fill="#4fb35f"/><path d="M256 14l12 0-6 14z" fill="#b98cff"/><path d="M281 17l12 0-6 14z" fill="#ff9f43"/><path d="M306 14l12 0-6 14z" fill="#e8413a"/><path d="M331 17l12 0-6 14z" fill="#3a86e8"/><path d="M356 14l12 0-6 14z" fill="#ffd23f"/><path d="M381 17l12 0-6 14z" fill="#4fb35f"/><rect x="14" y="60" width="62" height="90" rx="3" fill="#fff"/><rect x="19" y="65" width="52" height="80" fill="url(#cmf-au-cielo)"/><g fill="#fff" opacity="0.92"><ellipse cx="45" cy="92" rx="12.100000000000001" ry="4.95"/><ellipse cx="38.4" cy="89.8" rx="6.6000000000000005" ry="4.95"/><ellipse cx="49.4" cy="87.6" rx="7.700000000000001" ry="6.050000000000001"/></g><path d="M45 65v80M19 105h52" stroke="#fff" stroke-width="4"/><rect x="10" y="148" width="70" height="6" rx="2" fill="#e3d5bf"/><rect x="326" y="104" width="62" height="58" rx="3" fill="#fff8e6" stroke="#c9a676" stroke-width="2"/><g font-family="sans-serif" font-weight="700" font-size="15"><text x="333" y="126" fill="#e8413a">A</text><text x="350" y="126" fill="#3a86e8">B</text><text x="367" y="126" fill="#4fb35f">C</text><text x="333" y="150" fill="#ff9f43">1</text><text x="350" y="150" fill="#b98cff">2</text><text x="367" y="150" fill="#e8413a">3</text></g><rect y="230" width="400" height="70" fill="url(#cmf-au-piso)"/><path d="M0 252h400M0 276h400" stroke="#a4774c" stroke-width="2"/><path d="M60 230v22m110 0v24m120-46v22m60 0v24M30 276v24m170-24v24m140-24v24" stroke="#a4774c" stroke-width="1.6"/><ellipse cx="200" cy="272" rx="150" ry="16" fill="#c0504d" opacity=".25"/>',
            piezas: [
                '<rect x="90" y="55" width="220" height="110" rx="4" fill="#8a5a2b"/>',
                '<rect x="98" y="63" width="204" height="94" fill="#2f5d46"/>',
                '<path d="M115 85h60m-60 20h90m-90 20h40" stroke="#f4f4ee" stroke-width="3" stroke-linecap="round"/><path d="M240 90l20 20m0-20-20 20" stroke="#ffe066" stroke-width="3"/>',
                '<rect x="150" y="205" width="150" height="12" rx="2" fill="#a0693a"/><path d="M160 217v35m130-35v35" stroke="#7d4e26" stroke-width="6"/>',
                '<rect x="92" y="203" width="44" height="8" rx="2" fill="#e67e22"/><path d="M98 211v40m32-40v40M96 203v-32" stroke="#b35f15" stroke-width="5"/>',
                '<rect x="162" y="196" width="44" height="9" rx="1" fill="#3a86e8"/><rect x="166" y="188" width="38" height="8" rx="1" fill="#e8413a"/>',
                '<path d="M270 205v-4" stroke="#7d4e26" stroke-width="4"/><circle cx="270" cy="186" r="15" fill="#4aa3df"/><path d="M262 178q8 4 6 10t8 8" fill="none" stroke="#6fcf6f" stroke-width="5"/>',
                '<circle cx="345" cy="70" r="18" fill="#fff" stroke="#333" stroke-width="3"/><path d="M345 70V58m0 12 8 5" stroke="#333" stroke-width="2.5" stroke-linecap="round"/>',
                '<path d="M330 205h26l-3 25h-20z" fill="#c0703a"/><ellipse cx="337" cy="194" rx="7" ry="13" fill="#3e9b4f"/><ellipse cx="350" cy="196" rx="7" ry="12" fill="#4fb35f"/>',
                '<circle cx="230" cy="198" r="7" fill="#e74c3c"/><path d="M230 191q4-6 8-5" fill="none" stroke="#3e9b4f" stroke-width="2.5"/>',
            ],
        },
        desierto: {
            fondo: '<defs><linearGradient id="cmf-de-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf8f"/><stop offset="1" stop-color="#fff1d2"/></linearGradient><linearGradient id="cmf-de-suelo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3cf8f"/><stop offset="1" stop-color="#e3b06a"/></linearGradient></defs><rect width="400" height="300" fill="url(#cmf-de-cielo)"/><path d="M180 55q6 -6 12 0q6 -6 12 0" fill="none" stroke="#6a4a3a" stroke-width="2" stroke-linecap="round"/><path d="M215 42q4.199999999999999 -4.199999999999999 8.399999999999999 0q4.199999999999999 -4.199999999999999 8.399999999999999 0" fill="none" stroke="#6a4a3a" stroke-width="2" stroke-linecap="round"/><path d="M220 200v-60h20l6-10h50l6 10h18v60z" fill="#d68e55"/><path d="M290 200v-70h6l6 10h18v60z" fill="#bf7a44"/><path d="M330 200v-40h10l4-8h30l4 8h14v40z" fill="#c98450"/><path d="M0 200v-48h30l5-8h22l5 8h8v48z" fill="#cf8a52"/><path d="M226 150h80m-76 14h70m40 4h40" stroke="#b56e3a" stroke-width="2" opacity=".6"/><path d="M0 205q80-40 160-10t140-20 100 10v120H0z" fill="#e9b872"/><rect y="232" width="400" height="68" fill="url(#cmf-de-suelo)"/><path d="M40 262q10-4 20 0m260 10q10-4 20 0" stroke="#d9a663" stroke-width="2" fill="none"/><path d="M120 285l10-6 6 4 10-5m100 10 8-5 8 3" stroke="#c9944f" stroke-width="1.6" fill="none"/><g stroke="#3f8f3c" stroke-linecap="round" fill="none"><path d="M28 300v-92" stroke-width="12"/><path d="M28 262h-14v-22" stroke-width="8"/><path d="M28 248h14v-24" stroke-width="8"/><path d="M378 300v-70" stroke-width="10"/><path d="M378 270h12v-18" stroke-width="7"/></g><g stroke="#5bb054" stroke-width="2" fill="none" opacity=".7"><path d="M26 296v-84"/><path d="M376 296v-62"/></g><g fill="#f6efe2"><ellipse cx="66" cy="288" rx="8" ry="6"/><rect x="62" y="291" width="8" height="4" rx="1"/></g><g fill="#6b4a3a"><circle cx="63" cy="287" r="1.6"/><circle cx="69" cy="287" r="1.6"/></g><g fill="none" stroke="#a8783e" stroke-width="1.6"><circle cx="352" cy="284" r="9"/><path d="M344 280q8-6 16 8m-15 2q6-12 14-12"/></g>',
            piezas: [
                '<ellipse cx="200" cy="248" rx="104" ry="26" fill="#8bc34a"/>',
                '<ellipse cx="200" cy="248" rx="86" ry="17" fill="#4fb3d9"/><path d="M160 246q10-4 20 0m30 4q10-4 20 0" stroke="#c9ecff" stroke-width="2" fill="none"/>',
                '<path d="M140 240q-10-50 10-90" fill="none" stroke="#8a5a2b" stroke-width="8" stroke-linecap="round"/>',
                '<g fill="#3e9b4f"><path d="M150 150q-30-6-44 14 24-12 44-14z"/><path d="M150 150q30-8 46 10-26-8-46-10z"/><path d="M150 150q-12-26-36-28 22 8 36 28z"/><path d="M150 150q10-26 34-28-20 10-34 28z"/></g>',
                '<path d="M262 240q10-40-6-70" fill="none" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round"/>',
                '<g fill="#4fb35f"><path d="M256 170q-26-4-38 12 20-10 38-12z"/><path d="M256 170q26-6 40 8-22-6-40-8z"/><path d="M256 170q-8-22-30-24 18 8 30 24z"/><path d="M256 170q10-22 30-22-18 8-30 22z"/></g>',
                '<ellipse cx="96" cy="258" rx="16" ry="9" fill="#a39b8e"/><ellipse cx="312" cy="262" rx="12" ry="7" fill="#8f877a"/>',
                '<path d="M300 228l32-48 32 48z" fill="#f6efe2" stroke="#c9b28f" stroke-width="2"/><path d="M325 228l7-20 7 20z" fill="#b65a2f"/>',
                '<g fill="#5aa64a"><circle cx="178" cy="232" r="6"/><circle cx="186" cy="229" r="7"/><circle cx="228" cy="234" r="6"/></g>',
                '<circle cx="60" cy="55" r="22" fill="#ffb703"/><circle cx="60" cy="55" r="30" fill="none" stroke="#ffd166" stroke-width="3" stroke-dasharray="4 7"/>',
            ],
        },
    };

    var NS = 'http://www.w3.org/2000/svg';

    function crear(caja, mundo) {
        var actual = MUNDOS[mundo] ? mundo : 'playa';
        var estados = [];   // estados[i] = 'puesta' | 'hueco' | undefined (i de 1 a PIEZAS)
        var svg = caja.ownerDocument.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', '0 0 400 300');
        svg.setAttribute('role', 'img');
        svg.setAttribute('class', 'cm-obra-svg');
        caja.appendChild(svg);

        function etiqueta() {
            var n = puestas();
            svg.setAttribute('aria-label', 'Construcción del ' + NOMBRES[actual] + ': ' + n + (n === 1 ? ' pieza puesta' : ' piezas puestas') + ' de ' + PIEZAS + '.');
        }
        function puestas() { return estados.filter(function (e) { return e === 'puesta'; }).length; }

        /** Vuelve a pintar todo el mundo actual conservando el estado de cada pieza (sin animar). */
        function pintar() {
            var m = MUNDOS[actual], html = '<g class="cm-fondo">' + m.fondo + '</g>';
            m.piezas.forEach(function (p, i) {
                var e = estados[i + 1];
                html += '<g class="cm-p' + (e ? ' is-' + e + ' is-quieta' : '') + '" data-pieza="' + (i + 1) + '">' + p + '</g>';
            });
            svg.setAttribute('data-mundo', actual);
            svg.innerHTML = html;   // texto fijo de este archivo
            etiqueta();
        }
        function marcar(i, estado) {
            if (i < 1 || i > PIEZAS) { return; }
            estados[i] = estado;
            var g = svg.querySelector('[data-pieza="' + i + '"]');
            if (g) { g.setAttribute('class', 'cm-p is-' + estado); }
            etiqueta();
        }

        pintar();
        return {
            svg: svg,
            puestas: puestas,
            poner: function (i) { marcar(i, 'puesta'); },
            hueco: function (i) { marcar(i, 'hueco'); },
            reiniciar: function () { estados = []; svg.removeAttribute('data-fin'); pintar(); },
            celebrar: function () { svg.setAttribute('data-fin', '1'); },
            cambiarMundo: function (m) { if (MUNDOS[m] && m !== actual) { actual = m; pintar(); } },
        };
    }

    raiz.CmObra = { MUNDOS: MUNDOS, PIEZAS: PIEZAS, NOMBRES: NOMBRES, crear: crear };
}(window));
