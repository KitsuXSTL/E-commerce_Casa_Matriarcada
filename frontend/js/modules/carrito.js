/**
 * Página del carrito (carrito.html).
 *
 * El navegador solo guarda { id, cantidad }. Aquí se consulta cada producto
 * a la API para mostrar nombre, foto y PRECIO REAL: el precio nunca sale
 * del navegador del cliente.
 */

import { obtenerProductoPorId } from './api.js';
import { pesos, escapar } from './catalog.js';
import {
  obtenerCarrito, cambiarCantidad, eliminarDelCarrito, vaciarCarrito
} from './cart.js';

let contenedor;
let productos = new Map(); // id → producto traído de la API
let avisos = [];           // mensajes sobre ajustes automáticos

export async function iniciarCarrito() {
  contenedor = document.getElementById('carrito');
  if (!contenedor) return;

  contenedor.addEventListener('click', alHacerClic);
  await cargar();
}

/* ---------- Carga de datos ---------- */

async function cargar() {
  const items = obtenerCarrito();

  if (!items.length) {
    pintarVacio();
    return;
  }

  contenedor.innerHTML = '<div class="estado"><p>Cargando tu carrito…</p></div>';

  // Todas las consultas en paralelo; allSettled no se detiene si una falla
  const resultados = await Promise.allSettled(
    items.map((item) => obtenerProductoPorId(item.id))
  );

  // 404 / 400 = el producto ya no existe. Cualquier otro fallo = problema de conexión.
  const falloDeRed = resultados.some(
    (r) => r.status === 'rejected' && ![400, 404].includes(r.reason?.status)
  );

  if (falloDeRed) {
    contenedor.innerHTML = `
      <div class="estado">
        <p class="estado__titulo">No se pudo cargar tu carrito</p>
        <p>Revisa tu conexión e inténtalo de nuevo.</p>
        <p><button type="button" class="boton boton--contorno" data-accion="reintentar">Reintentar</button></p>
      </div>
    `;
    return;
  }

  productos = new Map();
  avisos = [];

  resultados.forEach((resultado, i) => {
    if (resultado.status !== 'fulfilled') return;
    const producto = resultado.value.data;
    productos.set(items[i].id, producto);

    // Si el stock bajó desde que se agregó, se ajusta la cantidad
    const { cantidad } = items[i];
    if (producto.stock > 0 && cantidad > producto.stock) {
      cambiarCantidad(items[i].id, producto.stock);
      avisos.push(
        `Ajustamos la cantidad de «${producto.nombre}» a ${producto.stock}, que es lo que hay disponible.`
      );
    }
  });

  pintar();
}

/* ---------- Pintado ---------- */

function pintarVacio() {
  contenedor.innerHTML = `
    <div class="estado">
      <p class="estado__titulo">Tu carrito está vacío</p>
      <p>Aún no has agregado piezas. Explora la tienda y encuentra algo especial.</p>
      <p><a class="boton boton--principal" href="/tienda.html">Ir a la tienda</a></p>
    </div>
  `;
}

function plantillaItem(item) {
  const producto = productos.get(item.id);

  // Producto retirado del catálogo o eliminado
  if (!producto) {
    return `
      <li class="carrito__item carrito__item--aviso">
        <p class="carrito__nodisponible">Este producto ya no está disponible.</p>
        <button type="button" class="carrito__quitar" data-accion="quitar" data-id="${escapar(item.id)}">Quitar</button>
      </li>
    `;
  }

  const { _id, nombre, precio, stock, imagenes = [] } = producto;
  const enlace = `/producto.html?id=${encodeURIComponent(_id)}`;

  const visual = imagenes.length
    ? `<img src="${escapar(imagenes[0])}" alt="${escapar(nombre)}" loading="lazy">`
    : `<div class="producto__sinimagen" aria-hidden="true">${escapar(nombre.charAt(0))}</div>`;

  // Sin stock: no se puede comprar, solo quitar
  if (stock === 0) {
    return `
      <li class="carrito__item carrito__item--aviso">
        <a class="carrito__foto" href="${enlace}">${visual}</a>
        <div class="carrito__info">
          <a class="carrito__nombre" href="${enlace}">${escapar(nombre)}</a>
          <p class="carrito__nodisponible">Agotado: no se incluirá en tu compra.</p>
        </div>
        <button type="button" class="carrito__quitar" data-accion="quitar" data-id="${escapar(item.id)}">Quitar</button>
      </li>
    `;
  }

  const subtotal = precio * item.cantidad;

  return `
    <li class="carrito__item">
      <a class="carrito__foto" href="${enlace}">${visual}</a>

      <div class="carrito__info">
        <a class="carrito__nombre" href="${enlace}">${escapar(nombre)}</a>
        <p class="carrito__unitario">${pesos.format(precio)} c/u</p>
      </div>

      <div class="cantidad" role="group" aria-label="Cantidad de ${escapar(nombre)}">
        <button type="button" class="cantidad__boton" data-accion="menos" data-id="${escapar(item.id)}"
                aria-label="Disminuir cantidad de ${escapar(nombre)}">−</button>
        <span class="cantidad__valor" aria-live="polite">${item.cantidad}</span>
        <button type="button" class="cantidad__boton" data-accion="mas" data-id="${escapar(item.id)}"
                aria-label="Aumentar cantidad de ${escapar(nombre)}"
                ${item.cantidad >= stock ? 'disabled' : ''}>+</button>
      </div>

      <p class="carrito__subtotal">${pesos.format(subtotal)}</p>

      <button type="button" class="carrito__quitar" data-accion="quitar" data-id="${escapar(item.id)}"
              aria-label="Quitar ${escapar(nombre)} del carrito">Quitar</button>
    </li>
  `;
}

function calcularTotal(items) {
  // Solo cuentan productos que existen y tienen stock
  return items.reduce((suma, item) => {
    const producto = productos.get(item.id);
    return producto && producto.stock > 0 ? suma + producto.precio * item.cantidad : suma;
  }, 0);
}

function pintar(enfocar) {
  const items = obtenerCarrito();

  if (!items.length) {
    pintarVacio();
    return;
  }

  const unidades = items.reduce((s, i) => {
    const p = productos.get(i.id);
    return p && p.stock > 0 ? s + i.cantidad : s;
  }, 0);

  contenedor.innerHTML = `
    ${avisos.length ? `<div class="carrito__avisos" role="status">${avisos.map((a) => `<p>${escapar(a)}</p>`).join('')}</div>` : ''}

    <div class="carrito">
      <ul class="carrito__lista">
        ${items.map(plantillaItem).join('')}
      </ul>

      <aside class="resumen-compra" aria-label="Resumen de la compra">
        <h2 class="resumen-compra__titulo">Resumen</h2>
        <div class="resumen-compra__fila">
          <span>${unidades} ${unidades === 1 ? 'unidad' : 'unidades'}</span>
          <span>${pesos.format(calcularTotal(items))}</span>
        </div>
        <p class="resumen-compra__nota">El costo de envío se calcula al finalizar la compra.</p>
        <div class="resumen-compra__total">
          <span>Total</span>
          <strong>${pesos.format(calcularTotal(items))}</strong>
        </div>
        <button type="button" class="boton boton--principal resumen-compra__pagar" disabled>Finalizar compra</button>
        <p class="resumen-compra__nota">El pago estará disponible muy pronto.</p>
        <button type="button" class="resumen-compra__vaciar" data-accion="vaciar">Vaciar carrito</button>
        <a class="resumen-compra__seguir" href="/tienda.html">Seguir comprando</a>
      </aside>
    </div>
  `;

  // Tras repintar se pierde el foco: se devuelve al mismo botón (teclado y lectores de pantalla)
  if (enfocar) {
    const boton = contenedor.querySelector(`[data-accion="${enfocar.accion}"][data-id="${enfocar.id}"]:not(:disabled)`);
    (boton || contenedor.querySelector('.carrito__lista'))?.focus?.();
  }
}

/* ---------- Acciones ---------- */

function alHacerClic(evento) {
  const boton = evento.target.closest('[data-accion]');
  if (!boton) return;

  const { accion, id } = boton.dataset;
  const actual = obtenerCarrito().find((i) => i.id === id)?.cantidad ?? 0;
  const stock = productos.get(id)?.stock ?? 0;

  switch (accion) {
    case 'reintentar':
      cargar();
      return;

    case 'mas':
      if (actual < stock) cambiarCantidad(id, actual + 1);
      break;

    case 'menos':
      cambiarCantidad(id, actual - 1); // con 0 se elimina solo
      break;

    case 'quitar':
      eliminarDelCarrito(id);
      break;

    case 'vaciar':
      if (!window.confirm('¿Seguro que quieres vaciar el carrito?')) return;
      vaciarCarrito();
      break;

    default:
      return;
  }

  avisos = []; // los avisos solo se muestran la primera vez
  pintar(accion === 'mas' || accion === 'menos' ? { accion, id } : null);
}