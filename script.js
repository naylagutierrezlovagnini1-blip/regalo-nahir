/* Para Nahir — navegación, sonido, boceto para borrar y lluvia final */
(() => {
  'use strict';

  /* ==========================================================
     CONFIGURACIÓN
     Fracción de boceto que hay que borrar para revelar el mensaje.
     El mensaje escrito está en index.html (dentro de .cuaderno__mensaje).
     ========================================================== */
  const UMBRAL_REVELADO = 0.4;
  const GROSOR_GOMA = 46;
  const ANCHO = 640;
  const ALTO = 480;

  const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Sonido ----------
     Todo se genera con Web Audio, sin archivos.
     Arranca apagado y solo suena con el botón. */
  const Sonido = (() => {
    let ctx = null;
    let activo = false;
    let ultimaGoma = 0;

    function contexto() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }

    function nota(frecuencia, inicio, duracion, volumen) {
      const t = ctx.currentTime + inicio;
      const osc = ctx.createOscillator();
      const ganancia = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frecuencia, t);
      ganancia.gain.setValueAtTime(0.0001, t);
      ganancia.gain.exponentialRampToValueAtTime(volumen, t + 0.03);
      ganancia.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
      osc.connect(ganancia).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duracion + 0.05);
    }

    // Ruido filtrado: papel al pasar hojas, roce de goma al borrar
    function ruido(duracion, volumen, frecuenciaFiltro) {
      const largo = Math.floor(ctx.sampleRate * duracion);
      const buffer = ctx.createBuffer(1, largo, ctx.sampleRate);
      const datos = buffer.getChannelData(0);
      for (let i = 0; i < largo; i++) {
        datos[i] = (Math.random() * 2 - 1) * (1 - i / largo);
      }
      const fuente = ctx.createBufferSource();
      const filtro = ctx.createBiquadFilter();
      const ganancia = ctx.createGain();
      fuente.buffer = buffer;
      filtro.type = 'bandpass';
      filtro.frequency.value = frecuenciaFiltro;
      filtro.Q.value = 0.9;
      ganancia.gain.value = volumen;
      fuente.connect(filtro).connect(ganancia).connect(ctx.destination);
      fuente.start();
    }

    return {
      alternar() {
        activo = !activo;
        if (activo && contexto()) nota(660, 0, 0.5, 0.05);
        return activo;
      },
      carpeta() {
        if (activo && contexto()) nota(587.33, 0, 0.6, 0.03);
      },
      pasarHoja() {
        if (activo && contexto()) ruido(0.3, 0.14, 1800);
      },
      goma() {
        if (!activo || !contexto()) return;
        const ahora = performance.now();
        if (ahora - ultimaGoma < 200) return; // no saturar mientras se borra
        ultimaGoma = ahora;
        ruido(0.12, 0.05, 2600);
      },
      final() {
        if (!activo || !contexto()) return;
        [659.25, 783.99, 987.77, 1318.5].forEach((f, i) => nota(f, i * 0.14, 1.5, 0.045));
      }
    };
  })();

  /* ---------- Navegación entre pantallas ---------- */
  const pantallas = document.querySelectorAll('.pantalla');
  const btnVolver = document.getElementById('btnVolver');

  function irA(id) {
    const destino = document.getElementById(id);
    if (!destino) return;

    pantallas.forEach((p) => p.classList.toggle('is-active', p === destino));
    destino.scrollTop = 0;
    btnVolver.classList.toggle('is-visible', id !== 'portada' && id !== 'menu');

    const titulo = destino.querySelector('h1, h2');
    if (titulo) {
      titulo.setAttribute('tabindex', '-1');
      titulo.focus({ preventScroll: true });
    }
  }

  document.getElementById('btnLibro').addEventListener('click', () => {
    Sonido.pasarHoja();
    irA('menu');
  });

  btnVolver.addEventListener('click', () => irA('menu'));

  document.querySelectorAll('.libro').forEach((libro) => {
    libro.addEventListener('click', () => {
      Sonido.carpeta();
      libro.classList.add('is-pulsada');
      const retraso = movimientoReducido.matches ? 0 : 380;
      setTimeout(() => {
        libro.classList.remove('is-pulsada');
        irA(libro.dataset.destino);
      }, retraso);
    });
  });

  /* ---------- Botón de sonido ---------- */
  const btnSonido = document.getElementById('btnSonido');
  const textoSonido = document.getElementById('textoSonido');

  btnSonido.addEventListener('click', () => {
    const encendido = Sonido.alternar();
    btnSonido.setAttribute('aria-pressed', String(encendido));
    textoSonido.textContent = encendido ? 'Sonido activado' : 'Sonido apagado';
  });

  /* ==========================================================
     BOCETO A LÁPIZ CON GOMA
     ========================================================== */
  const lienzo = document.getElementById('boceto');
  const ctx = lienzo.getContext('2d');
  const estado = document.getElementById('estado');
  const capaLluvia = document.getElementById('lluvia');

  lienzo.width = ANCHO;
  lienzo.height = ALTO;

  let revelado = false;
  let borrando = false;
  let ultimo = null;

  // Dibuja el papel con sombreado de lápiz y algunos trazos sueltos
  function dibujarBoceto() {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#FBF5EE';
    ctx.fillRect(0, 0, ANCHO, ALTO);

    ctx.lineCap = 'round';

    // Sombreado: muchos trazos cortos y suaves, sobre todo diagonales
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * ANCHO;
      const y = Math.random() * ALTO;
      const angulo = Math.random() < 0.7
        ? Math.PI / 4 + (Math.random() - 0.5) * 0.4
        : Math.random() * Math.PI;
      const largo = 8 + Math.random() * 22;
      ctx.strokeStyle = `rgba(70, 64, 62, ${0.04 + Math.random() * 0.12})`;
      ctx.lineWidth = 0.7 + Math.random() * 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angulo) * largo, y + Math.sin(angulo) * largo);
      ctx.stroke();
    }

    // Trazos de contorno, como garabatos de cuaderno
    ctx.strokeStyle = 'rgba(60, 54, 52, 0.32)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      let x = Math.random() * ANCHO;
      let y = Math.random() * ALTO;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        const cx = x + (Math.random() - 0.5) * 160;
        const cy = y + (Math.random() - 0.5) * 160;
        x += (Math.random() - 0.5) * 120;
        y += (Math.random() - 0.5) * 120;
        ctx.quadraticCurveTo(cx, cy, x, y);
      }
      ctx.stroke();
    }

    // Grano de grafito
    ctx.fillStyle = 'rgba(60, 54, 52, 0.08)';
    for (let i = 0; i < 3000; i++) {
      ctx.fillRect(Math.random() * ANCHO, Math.random() * ALTO, 1.2, 1.2);
    }
  }

  function puntoEnLienzo(e) {
    const r = lienzo.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (ANCHO / r.width),
      y: (e.clientY - r.top) * (ALTO / r.height)
    };
  }

  // Borra un trazo de la goma entre dos puntos (o un círculo si es un punto)
  function borrarTrazo(a, b) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = GROSOR_GOMA;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (a.x === b.x && a.y === b.y) {
      ctx.beginPath();
      ctx.arc(a.x, a.y, GROSOR_GOMA / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'source-over';
  }

  // Calcula qué fracción del boceto ya está borrada (muestreando la capa)
  function comprobarProgreso() {
    if (revelado) return;
    const { data } = ctx.getImageData(0, 0, ANCHO, ALTO);
    let borrados = 0;
    let total = 0;
    for (let i = 3; i < data.length; i += 16) {
      total++;
      if (data[i] < 128) borrados++;
    }
    if (borrados / total >= UMBRAL_REVELADO) revelar();
  }

  function revelar() {
    revelado = true;
    lienzo.classList.add('is-revelado');
    estado.textContent = 'Lo encontraste.';
    Sonido.final();
    lanzarLluvia();
  }

  lienzo.addEventListener('pointerdown', (e) => {
    if (revelado) return;
    borrando = true;
    lienzo.setPointerCapture(e.pointerId);
    ultimo = puntoEnLienzo(e);
    borrarTrazo(ultimo, ultimo);
    Sonido.goma();
  });

  lienzo.addEventListener('pointermove', (e) => {
    if (!borrando || revelado) return;
    const punto = puntoEnLienzo(e);
    borrarTrazo(ultimo, punto);
    ultimo = punto;
    Sonido.goma();
  });

  function terminarTrazo() {
    if (!borrando) return;
    borrando = false;
    ultimo = null;
    comprobarProgreso();
  }

  lienzo.addEventListener('pointerup', terminarTrazo);
  lienzo.addEventListener('pointercancel', terminarTrazo);

  dibujarBoceto();

  /* ---------- Lluvia final: hojitas de libro ---------- */
  const LIBRO = '<svg viewBox="0 0 24 24"><path d="M1.5 6.2C5 4.3 8.5 4.3 12 6.6c3.5-2.3 7-2.3 10.5-.4v12.6c-3.5-1.8-7-1.8-10.5.5-3.5-2.3-7-2.3-10.5-.5z"/></svg>';
  const COLORES = ['#A21C2E', '#D26A76', '#B5394F', '#E7A6AE', '#F7AFA9'];

  function lanzarLluvia() {
    if (movimientoReducido.matches) return;

    for (let i = 0; i < 44; i++) {
      const pieza = document.createElement('span');
      pieza.className = 'pieza';
      pieza.innerHTML = LIBRO;
      pieza.style.setProperty('--x', `${(Math.random() * 100).toFixed(1)}vw`);
      pieza.style.setProperty('--tam', `${(18 + Math.random() * 14).toFixed(0)}px`);
      pieza.style.setProperty('--dur', `${(3.8 + Math.random() * 3.2).toFixed(2)}s`);
      pieza.style.setProperty('--retraso', `${(Math.random() * 1.6).toFixed(2)}s`);
      pieza.style.setProperty('--deriva', `${(Math.random() * 120 - 60).toFixed(0)}px`);
      pieza.style.setProperty('--giro', `${(Math.random() * 540 - 270).toFixed(0)}deg`);
      pieza.style.setProperty('--color', COLORES[Math.floor(Math.random() * COLORES.length)]);
      pieza.addEventListener('animationend', () => pieza.remove());
      capaLluvia.appendChild(pieza);
    }
  }
})();
