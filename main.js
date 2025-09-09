// main.js
import { Juego } from './modulos/juego.js';

const menu = document.getElementById('menu-principal');
const pantallaJuego = document.getElementById('pantalla-juego');
const btnJugar = document.getElementById('btn-jugar');
const btnEditarNivel = document.getElementById('btn-editar-nivel');
const pantallaEditor = document.getElementById('pantalla-editor');
const canvasEditor = document.getElementById('canvas-editor');
const btnAgregarObstaculo = document.getElementById('btn-agregar-obstaculo');
const btnAgregarFragmento = document.getElementById('btn-agregar-fragmento');

let juego = null;

btnJugar.addEventListener('click', () => {
  menu.style.display = 'none';
  pantallaJuego.style.display = 'flex';
  // Siempre crear una nueva instancia de Juego para evitar listeners duplicados y estado residual
  juego = new Juego('tablero-juego');
  juego.iniciar();
});

// Volver al menú desde el editor (puedes agregar un botón en el editor para esto)
function volverAlMenuDesdeEditor() {
  pantallaEditor.style.display = 'none';
  menu.style.display = 'flex';
}

// Asegurar que el botón editar nivel funcione
btnEditarNivel.addEventListener('click', () => {
  menu.style.display = 'none';
  pantallaJuego.style.display = 'none';
  pantallaEditor.style.display = 'flex';
});

// Crear botón para volver al menú desde el editor si no existe
let btnVolverEditor = document.getElementById('btn-volver-menu-editor');
if (!btnVolverEditor) {
  btnVolverEditor = document.createElement('button');
  btnVolverEditor.id = 'btn-volver-menu-editor';
  btnVolverEditor.textContent = 'Volver al menú';
  btnVolverEditor.style.marginTop = '1.5em';
  btnVolverEditor.className = 'btn-menu';
  document.getElementById('editor-controles').appendChild(btnVolverEditor);
}
btnVolverEditor.onclick = volverAlMenuDesdeEditor;

// --- Lógica de edición de obstáculos en el editor ---
let editorObstaculos = [];
let editorSeleccionado = null;
let editorArrastrando = false;
let offsetX = 0, offsetY = 0;

let modoColocacion = null; // 'obstaculo' o 'fragmento'
let previewElemento = null;

function dibujarEditor() {
  const ctx = canvasEditor.getContext('2d');
  ctx.clearRect(0, 0, canvasEditor.width, canvasEditor.height);
  // Fondo
  ctx.fillStyle = '#222';
  ctx.fillRect(0, 0, canvasEditor.width, canvasEditor.height);
  // Obstáculos
  for (const obs of editorObstaculos) {
    ctx.save();
    ctx.fillStyle = obs === editorSeleccionado ? '#7ee7ff' : '#444';
    ctx.strokeStyle = obs === editorSeleccionado ? '#fff' : '#222';
    ctx.lineWidth = obs === editorSeleccionado ? 3 : 1;
    ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
    ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
    ctx.restore();
  }
  // Fragmentos de memoria
  for (const f of editorFragmentos) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(f.x, f.y, 14, 0, Math.PI * 2);
    ctx.fillStyle = f === editorFragmentoSeleccionado ? '#7ee7ff' : '#7ee7ff99';
    ctx.shadowColor = '#7ee7ff';
    ctx.shadowBlur = f === editorFragmentoSeleccionado ? 16 : 8;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = f === editorFragmentoSeleccionado ? '#fff' : '#fff6';
    ctx.stroke();
    ctx.restore();
  }
  // Preview de colocación
  if (modoColocacion && previewElemento) {
    ctx.save();
    if (modoColocacion === 'obstaculo') {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#7ee7ff';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.fillRect(previewElemento.x, previewElemento.y, previewElemento.w, previewElemento.h);
      ctx.strokeRect(previewElemento.x, previewElemento.y, previewElemento.w, previewElemento.h);
    } else if (modoColocacion === 'fragmento') {
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(previewElemento.x, previewElemento.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#7ee7ff';
      ctx.shadowColor = '#7ee7ff';
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
    ctx.restore();
  }
}

// Crear controles de tamaño si no existen
function crearControlesTamanio() {
  const controles = document.getElementById('editor-controles');
  if (!document.getElementById('input-obs-w')) {
    const labelW = document.createElement('label');
    labelW.textContent = 'Ancho:';
    const inputW = document.createElement('input');
    inputW.type = 'number';
    inputW.id = 'input-obs-w';
    inputW.min = 10;
    inputW.max = 400;
    inputW.value = 60;
    inputW.style.width = '4em';
    inputW.oninput = () => {
      if (editorSeleccionado) {
        editorSeleccionado.w = parseInt(inputW.value) || 10;
        dibujarEditor();
      }
    };
    controles.appendChild(labelW);
    controles.appendChild(inputW);
  }
  if (!document.getElementById('input-obs-h')) {
    const labelH = document.createElement('label');
    labelH.textContent = 'Alto:';
    const inputH = document.createElement('input');
    inputH.type = 'number';
    inputH.id = 'input-obs-h';
    inputH.min = 10;
    inputH.max = 400;
    inputH.value = 60;
    inputH.style.width = '4em';
    inputH.oninput = () => {
      if (editorSeleccionado) {
        editorSeleccionado.h = parseInt(inputH.value) || 10;
        dibujarEditor();
      }
    };
    controles.appendChild(labelH);
    controles.appendChild(inputH);
  }
}

// Actualizar inputs de tamaño al seleccionar obstáculo
function actualizarInputsTamanio() {
  const inputW = document.getElementById('input-obs-w');
  const inputH = document.getElementById('input-obs-h');
  if (editorSeleccionado && inputW && inputH) {
    inputW.value = editorSeleccionado.w;
    inputH.value = editorSeleccionado.h;
    inputW.disabled = false;
    inputH.disabled = false;
  } else if (inputW && inputH) {
    inputW.value = '';
    inputH.value = '';
    inputW.disabled = true;
    inputH.disabled = true;
  }
}

let editorFragmentos = [];
let editorFragmentoSeleccionado = null;
let editorArrastrandoFragmento = false;
let offsetFragX = 0, offsetFragY = 0;

// --- Sincronización de sliders e inputs para tamaño de obstáculos ---
const sliderObsW = document.getElementById('slider-obs-w');
const sliderObsH = document.getElementById('slider-obs-h');
const inputObsW = document.getElementById('input-obs-w');
const inputObsH = document.getElementById('input-obs-h');

function actualizarControlesTamanio() {
  if (editorSeleccionado) {
    sliderObsW.value = editorSeleccionado.w;
    inputObsW.value = editorSeleccionado.w;
    sliderObsH.value = editorSeleccionado.h;
    inputObsH.value = editorSeleccionado.h;
    sliderObsW.disabled = false;
    inputObsW.disabled = false;
    sliderObsH.disabled = false;
    inputObsH.disabled = false;
  } else {
    sliderObsW.value = 60;
    inputObsW.value = 60;
    sliderObsH.value = 60;
    inputObsH.value = 60;
    sliderObsW.disabled = true;
    inputObsW.disabled = true;
    sliderObsH.disabled = true;
    inputObsH.disabled = true;
  }
}

sliderObsW.addEventListener('input', () => {
  if (editorSeleccionado) {
    editorSeleccionado.w = parseInt(sliderObsW.value) || 10;
    inputObsW.value = sliderObsW.value;
    dibujarEditor();
  }
});
inputObsW.addEventListener('input', () => {
  if (editorSeleccionado) {
    editorSeleccionado.w = parseInt(inputObsW.value) || 10;
    sliderObsW.value = inputObsW.value;
    dibujarEditor();
  }
});
sliderObsH.addEventListener('input', () => {
  if (editorSeleccionado) {
    editorSeleccionado.h = parseInt(sliderObsH.value) || 10;
    inputObsH.value = sliderObsH.value;
    dibujarEditor();
  }
});
inputObsH.addEventListener('input', () => {
  if (editorSeleccionado) {
    editorSeleccionado.h = parseInt(inputObsH.value) || 10;
    sliderObsH.value = inputObsH.value;
    dibujarEditor();
  }
});

canvasEditor.addEventListener('mousedown', (e) => {
  const rect = canvasEditor.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  // Seleccionar obstáculo si se hace click sobre uno
  editorSeleccionado = null;
  for (const obs of editorObstaculos) {
    if (mx >= obs.x && mx <= obs.x + obs.w && my >= obs.y && my <= obs.y + obs.h) {
      editorSeleccionado = obs;
      offsetX = mx - obs.x;
      offsetY = my - obs.y;
      editorArrastrando = true;
      break;
    }
  }
  // Seleccionar fragmento con click
  editorFragmentoSeleccionado = null;
  for (const f of editorFragmentos) {
    if (Math.hypot(mx - f.x, my - f.y) < 16) {
      editorFragmentoSeleccionado = f;
      offsetFragX = mx - f.x;
      offsetFragY = my - f.y;
      editorArrastrandoFragmento = true;
      break;
    }
  }
  // Si se hace click en el área de colocación de un nuevo elemento
  if (modoColocacion && previewElemento) {
    if (modoColocacion === 'obstaculo') {
      editorObstaculos.push({ ...previewElemento });
      editorSeleccionado = editorObstaculos[editorObstaculos.length - 1];
      actualizarInputsTamanio();
    } else if (modoColocacion === 'fragmento') {
      editorFragmentos.push({ ...previewElemento });
      editorFragmentoSeleccionado = editorFragmentos[editorFragmentos.length - 1];
      actualizarContadorFragmentos();
    }
    modoColocacion = null;
    previewElemento = null;
    dibujarEditor();
    actualizarControlesTamanio();
    return;
  }
  dibujarEditor();
  actualizarInputsTamanio();
  actualizarContadorFragmentos();
  actualizarControlesTamanio();
});

canvasEditor.addEventListener('mousemove', (e) => {
  if (editorArrastrando && editorSeleccionado) {
    const rect = canvasEditor.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    editorSeleccionado.x = mx - offsetX;
    editorSeleccionado.y = my - offsetY;
    dibujarEditor();
  }
  if (editorArrastrandoFragmento && editorFragmentoSeleccionado) {
    const rect = canvasEditor.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    editorFragmentoSeleccionado.x = mx - offsetFragX;
    editorFragmentoSeleccionado.y = my - offsetFragY;
    dibujarEditor();
  }
  if (modoColocacion && previewElemento) {
    const rect = canvasEditor.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    if (modoColocacion === 'obstaculo') {
      previewElemento.x = mx - previewElemento.w / 2;
      previewElemento.y = my - previewElemento.h / 2;
    } else if (modoColocacion === 'fragmento') {
      previewElemento.x = mx;
      previewElemento.y = my;
    }
    dibujarEditor();
  }
});

canvasEditor.addEventListener('mouseup', () => {
  editorArrastrando = false;
  editorArrastrandoFragmento = false;
});

// Doble click para agregar obstáculo
canvasEditor.addEventListener('dblclick', (e) => {
  const rect = canvasEditor.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  if (e.shiftKey) {
    editorFragmentos.push({ x: mx, y: my });
    dibujarEditor();
    actualizarInputsTamanio();
    actualizarContadorFragmentos();
    actualizarControlesTamanio();
    return;
  }
  editorObstaculos.push({ x: mx - 30, y: my - 30, w: 60, h: 60 });
  dibujarEditor();
  actualizarInputsTamanio();
  actualizarControlesTamanio();
});

// Suprimir para eliminar obstáculo seleccionado
window.addEventListener('keydown', (e) => {
  if (pantallaEditor.style.display === 'flex' && e.key === 'Delete' && editorSeleccionado) {
    editorObstaculos = editorObstaculos.filter(o => o !== editorSeleccionado);
    editorSeleccionado = null;
    dibujarEditor();
    actualizarInputsTamanio();
    actualizarControlesTamanio();
  }
  // Eliminar fragmento seleccionado con Delete
  if (pantallaEditor.style.display === 'flex' && e.key === 'Delete' && editorFragmentoSeleccionado) {
    editorFragmentos = editorFragmentos.filter(f => f !== editorFragmentoSeleccionado);
    editorFragmentoSeleccionado = null;
    dibujarEditor();
    actualizarContadorFragmentos();
    actualizarControlesTamanio();
  }
});

// Redibujar al abrir el editor
btnEditarNivel.addEventListener('click', () => {
  editorObstaculos = [];
  editorSeleccionado = null;
  dibujarEditor();
  crearControlesTamanio();
  actualizarInputsTamanio();
  editorFragmentos = [];
  editorFragmentoSeleccionado = null;
  actualizarContadorFragmentos();
  actualizarControlesTamanio();
});

// Contador de fragmentos
function actualizarContadorFragmentos() {
  let div = document.getElementById('contador-fragmentos-editor');
  if (!div) {
    div = document.createElement('div');
    div.id = 'contador-fragmentos-editor';
    div.style.color = '#7ee7ff';
    div.style.fontSize = '1.2em';
    div.style.fontFamily = 'monospace';
    div.style.background = 'rgba(32,32,32,0.7)';
    div.style.padding = '0.3em 1em';
    div.style.borderRadius = '10px';
    div.style.marginLeft = '1em';
    document.getElementById('editor-controles').appendChild(div);
  }
  div.textContent = `Fragmentos: ${editorFragmentos.length}`;
}

btnAgregarObstaculo.addEventListener('click', () => {
  modoColocacion = 'obstaculo';
  previewElemento = { x: canvasEditor.width / 2 - 30, y: canvasEditor.height / 2 - 30, w: 60, h: 60 };
  dibujarEditor();
});

btnAgregarFragmento.addEventListener('click', () => {
  modoColocacion = 'fragmento';
  previewElemento = { x: canvasEditor.width / 2, y: canvasEditor.height / 2 };
  dibujarEditor();
});

const sliderSolVel = document.getElementById('slider-sol-vel');
const inputSolVel = document.getElementById('input-sol-vel');
const selectSolDir = document.getElementById('select-sol-dir');

// Estado del sol en el editor
let editorSol = {
  velocidad: 3,
  direccion: 'cw' // 'cw' = horario, 'ccw' = antihorario
};

function actualizarControlesSol() {
  sliderSolVel.value = editorSol.velocidad;
  inputSolVel.value = editorSol.velocidad;
  selectSolDir.value = editorSol.direccion;
}

sliderSolVel.addEventListener('input', () => {
  editorSol.velocidad = parseFloat(sliderSolVel.value);
  inputSolVel.value = sliderSolVel.value;
});
inputSolVel.addEventListener('input', () => {
  editorSol.velocidad = parseFloat(inputSolVel.value);
  sliderSolVel.value = inputSolVel.value;
});
selectSolDir.addEventListener('change', () => {
  editorSol.direccion = selectSolDir.value;
});

btnEditarNivel.addEventListener('click', () => {
  actualizarControlesSol();
});
