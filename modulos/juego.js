// modulos/juego.js

export class Juego {
  constructor(idCanvas) {
    this.canvas = document.getElementById(idCanvas);
    this.ctx = this.canvas.getContext('2d');
    this.ancho = this.canvas.width;
    this.alto = this.canvas.height;
    this.tamanoPersonaje = 32;
    this.velocidad = 4; // píxeles por frame
    this.personaje = {
      x: 50,
      y: 50,
      color: '#fafafa',
      vx: 0,
      vy: 0
    };
    this.teclas = {};
    // Sol
    this.sol = {
      lado: 0, // 0: arriba, 1: derecha, 2: abajo, 3: izquierda
      pos: 0, // posición a lo largo del lado
      velocidad: 3, // píxeles por frame
      tamano: 32,
      color: '#ffe066',
      margen: 24 // distancia fuera del tablero
    };
    // Obstáculos
    this.obstaculos = [
      { x: 200, y: 100, w: 60, h: 120 },
      { x: 500, y: 80,  w: 80, h: 60 },
      { x: 300, y: 300, w: 100, h: 40 },
      { x: 120, y: 350, w: 60, h: 100 },
      { x: 600, y: 250, w: 50, h: 120 }
    ];
    // Fragmentos de memoria (no pueden estar dentro de obstáculos)
    this.fragmentos = this._generarFragmentosValidos(5);
    // Puerta de salida (posición fija por ahora)
    this.puerta = { x: this.ancho - 70, y: this.alto - 70, w: 36, h: 48, visible: false };
    this._teclaPresionada = this._teclaPresionada.bind(this);
    this._teclaSoltada = this._teclaSoltada.bind(this);
    this._bucle = this._bucle.bind(this);
    this._animacion = null;
    this.invulnerable = true;
    this.muertes = 0;
    this.primeraAccion = false;
    this.muerto = false;
    this._animacionMensajeInvulnerable = null;
    this._opacidadMensajeInvulnerable = 1;
    this._sentidoOpacidad = -1;
    this.completado = false;
    this.estado = 'IDLE';
  }

  iniciar() {
    window.addEventListener('keydown', this._teclaPresionada);
    window.addEventListener('keyup', this._teclaSoltada);
    if (!this._escapeListenerActivo) {
      window.addEventListener('keydown', this._teclaEscapeMenu, true);
      this._escapeListenerActivo = true;
    }
    this._animacion = requestAnimationFrame(this._bucle);
    this.invulnerable = true;
    this.primeraAccion = false;
    this.muerto = false;
    this.muertes = 0;
    this.puerta.visible = false;
    this._mostrarMuertes();
    this._ocultarMensajeMuerte();
    this._mostrarMensajeInvulnerable();
    this._mostrarContadorFragmentos();
    this.estado = 'INICIADO'; 
  }

  reiniciar() {
    this.personaje.x = 50;
    this.personaje.y = 50;
    this.personaje.vx = 0;
    this.personaje.vy = 0;
    this.teclas = {};
    this.invulnerable = true;
    this.primeraAccion = false;
    this.muerto = false;
    this.completado = false;
    // Regenerar fragmentos en posiciones válidas
    this.fragmentos = this._generarFragmentosValidos(5);
    // Ocultar puerta
    this.puerta.visible = false;
    this.dibujar();
    this._mostrarMuertes();
    this._ocultarMensajeMuerte();
    this._mostrarMensajeInvulnerable();
    this._mostrarContadorFragmentos();
  }

  _teclaPresionada(e) {
    if ((this.muerto || this.completado) && this.estado == 'INICIADO') {
      if (e.key.toLowerCase() === 'r' && this.muerto) {
        this.reiniciar();
      }
      return;
    }
    this.teclas[e.key.toLowerCase()] = true;
    if (!this.primeraAccion && (['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(e.key.toLowerCase()))) {
      this.invulnerable = false;
      this.primeraAccion = true;
      this._ocultarMensajeInvulnerable();
    }
  }

  _teclaSoltada(e) {
    this.teclas[e.key.toLowerCase()] = false;
  }

  _actualizarMovimiento() {
    if (this.muerto || this.completado || this.estado == 'IDLE' || this.estado == 'MENU') return;
    let vx = 0, vy = 0;
    if (this.teclas['arrowup'] || this.teclas['w']) vy -= 1;
    if (this.teclas['arrowdown'] || this.teclas['s']) vy += 1;
    if (this.teclas['arrowleft'] || this.teclas['a']) vx -= 1;
    if (this.teclas['arrowright'] || this.teclas['d']) vx += 1;
    // Normalizar para que en diagonal no sea más rápido
    if (vx !== 0 && vy !== 0) {
      vx *= Math.SQRT1_2;
      vy *= Math.SQRT1_2;
    }
    let nuevoX = this.personaje.x + vx * this.velocidad;
    let nuevoY = this.personaje.y + vy * this.velocidad;
    // Limitar a los bordes
    nuevoX = Math.max(0, Math.min(this.ancho - this.tamanoPersonaje, nuevoX));
    nuevoY = Math.max(0, Math.min(this.alto - this.tamanoPersonaje, nuevoY));
    // Verificar colisión total
    let colisiona = this.obstaculos.some(obs =>
      nuevoX < obs.x + obs.w &&
      nuevoX + this.tamanoPersonaje > obs.x &&
      nuevoY < obs.y + obs.h &&
      nuevoY + this.tamanoPersonaje > obs.y
    );
    if (!colisiona) {
      this.personaje.x = nuevoX;
      this.personaje.y = nuevoY;
    } else {
      // Intentar solo X
      let soloX = this.personaje.x + vx * this.velocidad;
      soloX = Math.max(0, Math.min(this.ancho - this.tamanoPersonaje, soloX));
      let colisionaX = this.obstaculos.some(obs =>
        soloX < obs.x + obs.w &&
        soloX + this.tamanoPersonaje > obs.x &&
        this.personaje.y < obs.y + obs.h &&
        this.personaje.y + this.tamanoPersonaje > obs.y
      );
      // Intentar solo Y
      let soloY = this.personaje.y + vy * this.velocidad;
      soloY = Math.max(0, Math.min(this.alto - this.tamanoPersonaje, soloY));
      let colisionaY = this.obstaculos.some(obs =>
        this.personaje.x < obs.x + obs.w &&
        this.personaje.x + this.tamanoPersonaje > obs.x &&
        soloY < obs.y + obs.h &&
        soloY + this.tamanoPersonaje > obs.y
      );
      if (!colisionaX && vx !== 0) {
        this.personaje.x = soloX;
      }
      if (!colisionaY && vy !== 0) {
        this.personaje.y = soloY;
      }
    }
    // Recolectar fragmentos
    let recogidoAlguno = false;
    for (const f of this.fragmentos) {
      if (!f.recogido && this._colisionaConFragmento(f)) {
        f.recogido = true;
        recogidoAlguno = true;
      }
    }
    if (recogidoAlguno) {
      this.dibujar();
      this._mostrarContadorFragmentos();
    }
    // Mostrar puerta si todos los fragmentos han sido recogidos
    if (this.fragmentos.every(f => f.recogido)) {
      if (!this.puerta.visible) {
        this.puerta.visible = true;
        this.dibujar();
      }
    }
    // Verificar llegada a la puerta
    if (this.puerta.visible && this._colisionaConPuerta()) {
      this.completado = true;
      this._mostrarMensajeCompletado();
      return;
    }
    // Verificar si está en sombra (solo si no es invulnerable)
    if (this.invulnerable) {
      console.log('Invulnerabilidad inicial');
    } else if (this._estaEnSombra()) {
      console.log('En sombra');
    } else {
      console.log('En luz');
      this.muertes++;
      this.muerto = true;
      this._mostrarMuertes();
      this._mostrarMensajeMuerte();
      return;
    }
    // Actualizar sol
    const perimetro = 2 * (this.ancho + this.alto);
    let avance = this.sol.velocidad;
    let lado = this.sol.lado;
    let pos = this.sol.pos + avance;
    let max;
    while (true) {
      if (lado === 0) max = this.ancho;
      else if (lado === 1) max = this.alto;
      else if (lado === 2) max = this.ancho;
      else max = this.alto;
      if (pos < max) break;
      pos -= max;
      lado = (lado + 1) % 4;
    }
    this.sol.lado = lado;
    this.sol.pos = pos;
  }

  _bucle() {
    this._actualizarMovimiento();
    this.dibujar();
    this._animacion = requestAnimationFrame(this._bucle);
  }

  dibujar() {
    // Fondo
    this.ctx.fillStyle = '#222';
    this.ctx.fillRect(0, 0, this.ancho, this.alto);
    // Sol
    let xSol, ySol;
    const m = this.sol.margen;
    if (this.sol.lado === 0) { // arriba
      xSol = this.sol.pos;
      ySol = -m;
    } else if (this.sol.lado === 1) { // derecha
      xSol = this.ancho + m;
      ySol = this.sol.pos;
    } else if (this.sol.lado === 2) { // abajo
      xSol = this.ancho - this.sol.pos;
      ySol = this.alto + m;
    } else { // izquierda
      xSol = -m;
      ySol = this.alto - this.sol.pos;
    }
    // Proyección de sombras
    this.ctx.save();
    this.ctx.globalAlpha = 0.55;
    this.ctx.fillStyle = '#111';
    for (const obs of this.obstaculos) {
      // Para cada esquina del obstáculo
      const esquinas = [
        { x: obs.x, y: obs.y }, // sup izq
        { x: obs.x + obs.w, y: obs.y }, // sup der
        { x: obs.x + obs.w, y: obs.y + obs.h }, // inf der
        { x: obs.x, y: obs.y + obs.h } // inf izq
      ];
      // Para cada lado, proyectar dos esquinas
      for (let i = 0; i < 4; i++) {
        const a = esquinas[i];
        const b = esquinas[(i + 1) % 4];
        // Vector desde el sol a la esquina
        const va = { x: a.x - xSol, y: a.y - ySol };
        const vb = { x: b.x - xSol, y: b.y - ySol };
        // Proyectar lejos (fuera del canvas)
        const largo = 2000;
        const pa = { x: a.x + va.x * largo, y: a.y + va.y * largo };
        const pb = { x: b.x + vb.x * largo, y: b.y + vb.y * largo };
        // Dibujar polígono de sombra para este lado
        this.ctx.beginPath();
        this.ctx.moveTo(a.x, a.y);
        this.ctx.lineTo(b.x, b.y);
        this.ctx.lineTo(pb.x, pb.y);
        this.ctx.lineTo(pa.x, pa.y);
        this.ctx.closePath();
        this.ctx.fill();
      }
    }
    this.ctx.restore();
    // Sol
    this.ctx.beginPath();
    this.ctx.arc(xSol, ySol, this.sol.tamano, 0, Math.PI * 2);
    this.ctx.fillStyle = this.sol.color;
    this.ctx.shadowColor = '#ffe06688';
    this.ctx.shadowBlur = 24;
    this.ctx.fill();
    this.ctx.shadowBlur = 0;
    // Obstáculos
    this.ctx.fillStyle = '#444';
    for (const obs of this.obstaculos) {
      this.ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
    }
    // Fragmentos de memoria
    for (const f of this.fragmentos) {
      if (!f.recogido) {
        this.ctx.save();
        this.ctx.beginPath();
        this.ctx.arc(f.x, f.y, 14, 0, Math.PI * 2);
        this.ctx.fillStyle = '#7ee7ff';
        this.ctx.shadowColor = '#7ee7ff';
        this.ctx.shadowBlur = 16;
        this.ctx.fill();
        this.ctx.shadowBlur = 0;
        this.ctx.lineWidth = 2;
        this.ctx.strokeStyle = '#fff';
        this.ctx.stroke();
        this.ctx.restore();
      }
    }
    // Puerta de salida
    if (this.puerta.visible) {
      this.ctx.save();
      this.ctx.fillStyle = '#ffe066';
      this.ctx.strokeStyle = '#bfae3b';
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.rect(this.puerta.x, this.puerta.y, this.puerta.w, this.puerta.h);
      this.ctx.fill();
      this.ctx.stroke();
      // Detalle de arco
      this.ctx.beginPath();
      this.ctx.arc(this.puerta.x + this.puerta.w/2, this.puerta.y, this.puerta.w/2, Math.PI, 0);
      this.ctx.fillStyle = '#ffe066';
      this.ctx.fill();
      this.ctx.stroke();
      this.ctx.restore();
    }
    // Personaje
    this.ctx.fillStyle = this.personaje.color;
    this.ctx.fillRect(
      this.personaje.x,
      this.personaje.y,
      this.tamanoPersonaje,
      this.tamanoPersonaje
    );
  }

  _estaEnSombra() {
    // Revisar las 4 esquinas del personaje
    const buffer = document.createElement('canvas');
    buffer.width = this.ancho;
    buffer.height = this.alto;
    const ctx = buffer.getContext('2d');
    // Fondo: blanco (luz)
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, this.ancho, this.alto);
    // Proyectar sombras: negro (sombra)
    let xSol, ySol;
    const m = this.sol.margen;
    if (this.sol.lado === 0) { xSol = this.sol.pos; ySol = -m; }
    else if (this.sol.lado === 1) { xSol = this.ancho + m; ySol = this.sol.pos; }
    else if (this.sol.lado === 2) { xSol = this.ancho - this.sol.pos; ySol = this.alto + m; }
    else { xSol = -m; ySol = this.alto - this.sol.pos; }
    ctx.fillStyle = '#000';
    ctx.globalAlpha = 1.0;
    for (const obs of this.obstaculos) {
      const esquinas = [
        { x: obs.x, y: obs.y },
        { x: obs.x + obs.w, y: obs.y },
        { x: obs.x + obs.w, y: obs.y + obs.h },
        { x: obs.x, y: obs.y + obs.h }
      ];
      for (let i = 0; i < 4; i++) {
        const a = esquinas[i];
        const b = esquinas[(i + 1) % 4];
        const va = { x: a.x - xSol, y: a.y - ySol };
        const vb = { x: b.x - xSol, y: b.y - ySol };
        const largo = 2000;
        const pa = { x: a.x + va.x * largo, y: a.y + va.y * largo };
        const pb = { x: b.x + vb.x * largo, y: b.y + vb.y * largo };
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.lineTo(pa.x, pa.y);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Obstáculos sólidos: también sombra (negro)
    ctx.fillStyle = '#000';
    for (const obs of this.obstaculos) {
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
    }
    // Revisar las 4 esquinas del personaje
    const esquinas = [
      [this.personaje.x, this.personaje.y],
      [this.personaje.x + this.tamanoPersonaje - 1, this.personaje.y],
      [this.personaje.x, this.personaje.y + this.tamanoPersonaje - 1],
      [this.personaje.x + this.tamanoPersonaje - 1, this.personaje.y + this.tamanoPersonaje - 1]
    ];
    for (const [px, py] of esquinas) {
      const data = ctx.getImageData(Math.floor(px), Math.floor(py), 1, 1).data;
      // Si alguna esquina es blanca, está en luz
      if (data[0] > 128) return false;
    }
    // Todas las esquinas están en sombra
    return true;
  }

  _colisionaConFragmento(frag) {
    // Colisión simple: si el centro del personaje está cerca del centro del fragmento
    const cx = this.personaje.x + this.tamanoPersonaje / 2;
    const cy = this.personaje.y + this.tamanoPersonaje / 2;
    const dx = cx - frag.x;
    const dy = cy - frag.y;
    return Math.sqrt(dx*dx + dy*dy) < 24;
  }

  _colisionaConPuerta() {
    // Centro del personaje dentro de la puerta
    const cx = this.personaje.x + this.tamanoPersonaje / 2;
    const cy = this.personaje.y + this.tamanoPersonaje / 2;
    return (
      cx > this.puerta.x &&
      cx < this.puerta.x + this.puerta.w &&
      cy > this.puerta.y &&
      cy < this.puerta.y + this.puerta.h
    );
  }

  _generarFragmentosValidos(cantidad) {
    const fragmentos = [];
    let intentos = 0;
    while (fragmentos.length < cantidad && intentos < 500) {
      intentos++;
      const x = 40 + Math.random() * (this.ancho - 80);
      const y = 40 + Math.random() * (this.alto - 80);
      const radio = 18;
      // No debe estar dentro de ningún obstáculo
      const colisiona = this.obstaculos.some(obs =>
        x + radio > obs.x && x - radio < obs.x + obs.w &&
        y + radio > obs.y && y - radio < obs.y + obs.h
      );
      // No debe estar muy cerca del personaje inicial
      const distPers = Math.sqrt((x-66)*(x-66) + (y-66)*(y-66));
      if (!colisiona && distPers > 60) {
        fragmentos.push({ x, y, recogido: false });
      }
    }
    return fragmentos;
  }

  _mostrarMuertes() {
    let div = document.getElementById('contador-muertes');
    if (!div) {
      div = document.createElement('div');
      div.id = 'contador-muertes';
      div.style.position = 'fixed';
      div.style.top = '24px';
      div.style.left = '24px';
      div.style.color = '#ffe066';
      div.style.fontSize = '1.5em';
      div.style.fontFamily = 'monospace';
      div.style.background = 'rgba(32,32,32,0.7)';
      div.style.padding = '0.4em 1em';
      div.style.borderRadius = '10px';
      div.style.zIndex = 1000;
      document.body.appendChild(div);
    }
    div.style.display = 'block';
    div.textContent = `Muertes: ${this.muertes}`;
  }

  _mostrarMensajeMuerte() {
    let div = document.getElementById('mensaje-muerte');
    if (!div) {
      div = document.createElement('div');
      div.id = 'mensaje-muerte';
      div.style.position = 'fixed';
      div.style.top = '50%';
      div.style.left = '50%';
      div.style.transform = 'translate(-50%, -50%)';
      div.style.color = '#ffe066';
      div.style.fontSize = '2.5em';
      div.style.fontFamily = 'monospace';
      div.style.background = 'rgba(32,32,32,0.92)';
      div.style.padding = '1.2em 2.5em 0.7em 2.5em';
      div.style.borderRadius = '18px';
      div.style.zIndex = 2000;
      div.style.textAlign = 'center';
      div.innerHTML = '<div>Has muerto</div><div style="font-size:0.5em;margin-top:0.7em;">Pulsa <b>R</b> para volver a empezar</div>';
      document.body.appendChild(div);
    } else {
      div.style.display = 'block';
    }
  }

  _ocultarMensajeMuerte() {
    let div = document.getElementById('mensaje-muerte');
    if (div) div.style.display = 'none';
  }

  _mostrarMensajeInvulnerable() {
    let div = document.getElementById('mensaje-invulnerable');
    if (!div) {
      div = document.createElement('div');
      div.id = 'mensaje-invulnerable';
      div.style.position = 'fixed';
      div.style.top = '50%';
      div.style.left = '50%';
      div.style.transform = 'translateX(-50%)';
      div.style.color = '#ffe066';
      div.style.fontSize = '1.5em';
      div.style.fontFamily = 'monospace';
      div.style.background = 'rgba(32,32,32,0.85)';
      div.style.padding = '0.7em 2em';
      div.style.borderRadius = '12px';
      div.style.zIndex = 1500;
      div.style.textAlign = 'center';
      div.textContent = 'Eres invulnerable hasta que te muevas';
      document.body.appendChild(div);
    } else {
      div.style.display = 'block';
    }
    this._opacidadMensajeInvulnerable = 1;
    this._sentidoOpacidad = -1;
    this._animarMensajeInvulnerable();
  }

  _animarMensajeInvulnerable() {
    const div = document.getElementById('mensaje-invulnerable');
    if (!div || !this.invulnerable) return;
    this._opacidadMensajeInvulnerable += this._sentidoOpacidad * 0.025;
    if (this._opacidadMensajeInvulnerable <= 0.3) {
      this._opacidadMensajeInvulnerable = 0.3;
      this._sentidoOpacidad = 1;
    } else if (this._opacidadMensajeInvulnerable >= 1) {
      this._opacidadMensajeInvulnerable = 1;
      this._sentidoOpacidad = -1;
    }
    div.style.opacity = this._opacidadMensajeInvulnerable;
    this._animacionMensajeInvulnerable = requestAnimationFrame(() => this._animarMensajeInvulnerable());
  }

  _ocultarMensajeInvulnerable() {
    const div = document.getElementById('mensaje-invulnerable');
    if (div) div.style.display = 'none';
    if (this._animacionMensajeInvulnerable) {
      cancelAnimationFrame(this._animacionMensajeInvulnerable);
      this._animacionMensajeInvulnerable = null;
    }
  }

  _mostrarContadorFragmentos() {
    let div = document.getElementById('contador-fragmentos');
    if (!div) {
      div = document.createElement('div');
      div.id = 'contador-fragmentos';
      div.style.position = 'fixed';
      div.style.top = '24px';
      div.style.right = '24px';
      div.style.color = '#7ee7ff';
      div.style.fontSize = '1.5em';
      div.style.fontFamily = 'monospace';
      div.style.background = 'rgba(32,32,32,0.7)';
      div.style.padding = '0.4em 1em';
      div.style.borderRadius = '10px';
      div.style.zIndex = 1000;
      document.body.appendChild(div);
    }
    const total = this.fragmentos.length;
    const recogidos = this.fragmentos.filter(f => f.recogido).length;
    div.textContent = `${recogidos} / ${total}`;
  }

  _mostrarMensajeCompletado() {
    let div = document.getElementById('mensaje-completado');
    if (!div) {
      div = document.createElement('div');
      div.id = 'mensaje-completado';
      div.style.position = 'fixed';
      div.style.top = '50%';
      div.style.left = '50%';
      div.style.transform = 'translate(-50%, -50%)';
      div.style.color = '#7ee7ff';
      div.style.fontFamily = 'monospace';
      div.style.background = 'rgba(24,24,32,0.98)';
      div.style.padding = '1.2em 2.5em 1.2em 2.5em';
      div.style.borderRadius = '22px';
      div.style.zIndex = 3000;
      div.style.textAlign = 'center';
      div.style.boxShadow = '0 0 32px 8px #7ee7ff99, 0 0 0 4px #7ee7ff, 0 0 0 8px #222';
      div.innerHTML = '<div style="text-shadow: 0 0 16px #7ee7ff, 0 0 4px #fff;">¡Has completado el nivel!</div>' +
        '<button id="btn-volver-menu" style="margin-top:1.2em;font-size:1.1em;padding:0.7em 2.5em;border-radius:12px;border:none;background:linear-gradient(90deg,#7ee7ff 0%,#b2fefa 100%);color:#181818;font-weight:bold;box-shadow:0 0 16px #7ee7ff,0 0 4px #fff;cursor:pointer;transition:transform 0.1s;outline:none;">Volver al menú</button>';
      document.body.appendChild(div);
    } else {
      div.style.display = 'block';
    }
    // Bloquear movimiento
    this.completado = true;
    // Evento para volver al menú
    const btn = document.getElementById('btn-volver-menu');
    if (btn) {
      btn.onmouseenter = () => { btn.style.transform = 'scale(1.08)'; };
      btn.onmouseleave = () => { btn.style.transform = 'scale(1)'; };
      btn.onclick = () => {
        this._volverAlMenu();
      };
    }
  }

  _teclaEscapeMenu = (e) => {
    if (e.key === 'Escape') {
      this._volverAlMenu();
    }
  }

  _volverAlMenu() {
    // Eliminar mensaje de victoria
    let div = document.getElementById('mensaje-completado');
    if (div) div.remove();
    // Eliminar mensaje de muerte
    let muerteDiv = document.getElementById('mensaje-muerte');
    if (muerteDiv) muerteDiv.remove();
    // Eliminar mensaje invulnerable
    let invDiv = document.getElementById('mensaje-invulnerable');
    if (invDiv) invDiv.remove();
    // Ocultar contador de muertes
    let muertesDiv = document.getElementById('contador-muertes');
    if (muertesDiv) muertesDiv.style.display = 'none';
    // Eliminar contador de fragmentos
    let contadorFragmentos = document.getElementById('contador-fragmentos');
    if (contadorFragmentos) contadorFragmentos.remove();
    // Mostrar menú principal y ocultar pantalla de juego
    const menu = document.getElementById('menu-principal');
    const pantallaJuego = document.getElementById('pantalla-juego');
    if (menu && pantallaJuego) {
      menu.style.display = 'flex';
      pantallaJuego.style.display = 'none';
    }
    // Quitar listener de escape para evitar duplicados
    if (this._escapeListenerActivo) {
      window.removeEventListener('keydown', this._teclaEscapeMenu, true);
      this._escapeListenerActivo = false;
    }
    this.estado = 'MENU';
  }
}
