/**
 * Carrito de compras guardado en el navegador (localStorage).
 *
 * Solo se guarda el id del producto y la cantidad, NUNCA el precio:
 * el precio siempre se consulta a la API, para que nadie pueda
 * cambiarlo desde las herramientas del navegador.
 */

const CLAVE = 'casa-matriarcada:carrito';
const EVENTO = 'carrito:cambio';

/* ---------- Lectura y escritura ---------- */

function leer() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE));
    if (!Array.isArray(datos)) return [];

    // Se descarta cualquier dato con forma incorrecta (por ejemplo, editado a mano)
    return datos.filter((item) =>
      item &&
      typeof item.id === 'string' &&
      Number.isInteger(item.cantidad) &&
      item.cantidad > 0
    );
  } catch {
    // localStorage bloqueado (modo privado) o JSON dañado: carrito vacío
    return [];
  }
}

function guardar(items) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(items));
  } catch {
    // Si el navegador no deja guardar, el carrito funciona solo en esta visita
  }
  // Avisa al resto de la página (por ejemplo, al contador del header)
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: { unidades: contar(items) } }));
}

function contar(items) {
  return items.reduce((suma, item) => suma + item.cantidad, 0);
}

/* ---------- Operaciones públicas ---------- */

/** Copia de los productos del carrito: [{ id, cantidad }] */
export function obtenerCarrito() {
  return leer();
}

/** Total de unidades (2 mochilas + 1 sombrero = 3) */
export function contarUnidades() {
  return contar(leer());
}

/** Unidades de un producto que ya están en el carrito */
export function cantidadEnCarrito(id) {
  return leer().find((item) => item.id === id)?.cantidad ?? 0;
}

/**
 * Agrega unidades de un producto sin pasar del stock disponible.
 * Devuelve { ok, mensaje } para que la vista muestre el resultado.
 */
export function agregarAlCarrito(id, cantidad, stock) {
  const items = leer();
  const existente = items.find((item) => item.id === id);
  const yaEnCarrito = existente?.cantidad ?? 0;

  if (yaEnCarrito + cantidad > stock) {
    const restantes = stock - yaEnCarrito;
    return {
      ok: false,
      mensaje: restantes > 0
        ? `Solo puedes agregar ${restantes} ${restantes === 1 ? 'unidad más' : 'unidades más'}.`
        : 'Ya tienes en el carrito todas las unidades disponibles.',
    };
  }

  if (existente) existente.cantidad += cantidad;
  else items.push({ id, cantidad });

  guardar(items);
  return { ok: true, mensaje: `${cantidad === 1 ? 'Se agregó 1 unidad' : `Se agregaron ${cantidad} unidades`} al carrito.` };
}

/** Cambia la cantidad de un producto; con 0 o menos lo elimina */
export function cambiarCantidad(id, cantidad) {
  if (cantidad <= 0) return eliminarDelCarrito(id);

  const items = leer();
  const item = items.find((i) => i.id === id);
  if (!item) return;

  item.cantidad = cantidad;
  guardar(items);
}

export function eliminarDelCarrito(id) {
  guardar(leer().filter((item) => item.id !== id));
}

export function vaciarCarrito() {
  guardar([]);
}

/* ---------- Contador del header ---------- */

/** Mantiene actualizado el número sobre el ícono del carrito */
export function iniciarContador() {
  const contador = document.getElementById('contador-carrito');
  if (!contador) return;

  const pintar = () => {
    const unidades = contarUnidades();
    contador.textContent = unidades > 99 ? '99+' : String(unidades);
    contador.hidden = unidades === 0;
  };

  pintar();
  window.addEventListener(EVENTO, pintar);

  // Si el carrito cambia en otra pestaña, el navegador avisa con "storage"
  window.addEventListener('storage', (evento) => {
    if (evento.key === CLAVE) pintar();
  });
}