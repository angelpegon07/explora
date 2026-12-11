/**
 * Mar de la escena «isla» de la portada (`/`), dibujado con WebGL en `.pt-mar__olas`.
 *
 * La espuma y el color dependen de la distancia a la costa: la de Colombia viene precalculada en `img/portada/costa.png`
 * (atributo `data-costa`) y la de cada islita con faro se calcula como una elipse. Las posiciones se leen del DOM, así que el
 * mar sigue a la composición en cualquier tamaño de pantalla.
 *
 * Es decorativo: si no hay WebGL o algo falla, queda el degradado de css/portada-isla.css. Si el equipo no llega a una
 * fluidez aceptable, baja la resolución del dibujo. Con «movimiento reducido» pinta una sola imagen quieta.
 */
(function () {
    'use strict';

    var lienzo = document.querySelector('.pt-mar__olas');
    var mapa = document.querySelector('.pt-mapa');
    var faros = document.querySelectorAll('.pt-faro');
    if (!lienzo || !mapa || faros.length !== 2) return;

    var gl = lienzo.getContext('webgl', { antialias: false });
    if (!gl) return;

    // Orilla de la islita dentro del SVG del faro (viewBox 420x560): centro y radios.
    var ORILLA = { x: 210 / 420, y: 452 / 560, rx: 196 / 420, ry: 90 / 560 };

    var VERTICE = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

    var FRAGMENTO = [
        'precision highp float;',
        'uniform vec2 R;',         // tamaño del lienzo
        'uniform float T;',        // segundos
        'uniform vec2 M;',         // cursor, de -1 a 1
        'uniform vec3 C;',         // mapa: centro y alto (en altos de pantalla)
        'uniform vec4 A;',         // islitas: centro y radios
        'uniform vec4 B;',
        'uniform sampler2D I;',    // distancia a la costa de Colombia
        'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
        'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
        '  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
        'float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}',
        // Celdas que se mueven: los reflejos de luz del agua
        'float vo(vec2 p,float t){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;',
        '  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(h(i+g),h(i+g+31.));',
        '    o=.5+.42*sin(t+6.28*o);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}',
        '  return b-a;}',
        'float islita(vec2 p,vec4 e){return max(0.,length((p-e.xy)/e.zw)-1.)*(e.z+e.w)*.5;}',
        'void main(){',
        '  vec2 p=(gl_FragCoord.xy/R-.5)*vec2(R.x/R.y,-1.);',
        '  vec2 q=(p-C.xy)/C.z;',
        '  float d=texture2D(I,vec2(q.x/3.08+.5,q.y/2.+.5)).r*.94*C.z;',
        '  d=min(d,min(islita(p,A),islita(p,B))*1.5);',
        '  float nu=fb(p*3.+T*.06);',
        '  float e=d+(nu-.5)*.07;',
        // Del turquesa de la orilla al azul profundo
        '  vec3 c=mix(vec3(.55,.93,.88),vec3(.16,.74,.86),smoothstep(0.,.1,e));',
        '  c=mix(c,vec3(.04,.52,.80),smoothstep(.07,.3,e));',
        '  c=mix(c,vec3(.03,.34,.66),smoothstep(.28,.62,e));',
        '  vec2 w=p*7.+vec2(nu*1.4,T*.12);',
        '  float a=vo(w,T*.8),b=vo(w*1.9+9.,T*1.1);',
        '  float ca=pow(1.-smoothstep(0.,.22,a),2.)*.6+pow(1.-smoothstep(0.,.2,b),2.)*.3;',
        '  c+=ca*mix(.34,.09,smoothstep(0.,.45,e))*vec3(.85,1.,1.);',
        // Tres olas que llegan a la orilla, y la espuma del borde
        '  float f=0.;',
        '  for(int i=0;i<3;i++){float ph=fract(T*.11+float(i)/3.);float rd=mix(.15,.004,ph);float an=mix(.003,.009,ph);',
        '    f+=(1.-smoothstep(0.,an,abs(e-rd)))*sin(ph*3.14)*smoothstep(.3,.55,n(p*18.+float(i)*9.)+.15);}',
        '  f+=(1.-smoothstep(.006,.022,d+(nu-.5)*.02))*.8;',
        '  c=mix(c,vec3(1.),clamp(f,0.,.92));',
        // Ondas alrededor del cursor
        '  vec2 m=vec2(M.x*R.x/R.y,M.y)*.5;float l=length(p-m);',
        '  c+=.16*sin(l*90.-T*7.)*exp(-l*13.);',
        '  c*=1.-.22*smoothstep(.5,1.15,length(p));',
        '  gl_FragColor=vec4(c,1.);',
        '}'
    ].join('\n');

    function compilar(tipo, codigo) {
        var s = gl.createShader(tipo);
        gl.shaderSource(s, codigo);
        gl.compileShader(s);
        return s;
    }
    var programa = gl.createProgram();
    gl.attachShader(programa, compilar(gl.VERTEX_SHADER, VERTICE));
    gl.attachShader(programa, compilar(gl.FRAGMENT_SHADER, FRAGMENTO));
    gl.bindAttribLocation(programa, 0, 'a');
    gl.linkProgram(programa);

    // Compilar tarda cerca de un segundo en algunos equipos. Con esta extensión se hace aparte y solo se pregunta si ya
    // terminó; consultar cualquier otra cosa del programa antes de tiempo dejaría la página congelada.
    var enParalelo = gl.getExtension('KHR_parallel_shader_compile');
    function alCompilar(seguir) {
        if (enParalelo && !gl.getProgramParameter(programa, enParalelo.COMPLETION_STATUS_KHR)) {
            window.setTimeout(alCompilar, 50, seguir);
            return;
        }
        if (gl.getProgramParameter(programa, gl.LINK_STATUS)) seguir();
    }

    var u = {};
    function preparar() {
        gl.useProgram(programa);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        ['R', 'T', 'M', 'C', 'A', 'B'].forEach(function (n) { u[n] = gl.getUniformLocation(programa, n); });
    }

    var quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var escala = Math.min(window.devicePixelRatio || 1, 1.5);
    var cursor = { x: 9, y: 9 }; // fuera de la pantalla: sin ondas hasta que se mueva el ratón

    function medir() {
        var ancho = window.innerWidth;
        var alto = window.innerHeight;
        lienzo.width = Math.round(ancho * escala);
        lienzo.height = Math.round(alto * escala);
        gl.viewport(0, 0, lienzo.width, lienzo.height);
        gl.uniform2f(u.R, lienzo.width, lienzo.height);

        // Coordenadas del dibujo: origen en el centro, y hacia abajo, unidad = alto de la pantalla
        var m = mapa.getBoundingClientRect();
        gl.uniform3f(u.C, (m.left + m.width / 2 - ancho / 2) / alto, (m.top + m.height / 2) / alto - 0.5, m.height / alto);
        faros.forEach(function (faro, i) {
            var r = faro.getBoundingClientRect();
            gl.uniform4f(i ? u.B : u.A,
                (r.left + r.width * ORILLA.x - ancho / 2) / alto, (r.top + r.height * ORILLA.y) / alto - 0.5,
                r.width * ORILLA.rx / alto, r.height * ORILLA.ry / alto);
        });
    }

    function pintar(segundos) {
        gl.uniform1f(u.T, segundos);
        gl.uniform2f(u.M, cursor.x, cursor.y);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // Baja la resolución si el promedio de 40 fotogramas no llega a ~40 por segundo
    var cuenta = 0;
    var desde = 0;
    function vigilar(ms) {
        if (!desde || ms - desde > 4000) { desde = ms; cuenta = 0; return; } // primera vez, o vuelve de otra pestaña
        if (++cuenta < 40) return;
        if ((ms - desde) / cuenta > 25 && escala > 0.4) {
            escala *= 0.75;
            medir();
        }
        desde = ms;
        cuenta = 0;
    }

    function bucle(ms) {
        vigilar(ms);
        pintar(ms / 1000);
        window.requestAnimationFrame(bucle);
    }

    var costa = new Image();
    costa.onload = function () { alCompilar(empezar); };
    function empezar() {
        preparar();
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, costa);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        medir();
        window.addEventListener('resize', function () {
            medir();
            if (quieto) pintar(8);
        });
        lienzo.classList.add('is-lista');
        if (quieto) {
            pintar(8);
            return;
        }
        window.addEventListener('pointermove', function (e) {
            if (e.pointerType !== 'mouse') return;
            cursor.x = e.clientX / window.innerWidth * 2 - 1;
            cursor.y = e.clientY / window.innerHeight * 2 - 1;
        }, { passive: true });
        window.requestAnimationFrame(bucle);
    }
    costa.src = lienzo.dataset.costa;
})();
