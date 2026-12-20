/**
 * Vista de detalle de un producto.
 * El identificador se lee del parámetro ?id= de la URL.
 */

import { obtenerProductoPorId } from './api.js';
import { plantillaDetalle, escapar } from './catalog.js';
import { agregarAlCarrito, cantidadEnCarrito } from './cart.js';

export async function iniciarDetalle() {
  const contenedor = document.getElementById('detalle');
  if (!contenedor) return;

  const id = new URLSearchParams(window.location.search).get('id');

  if (!id) {
    contenedor.innerHTML = `
      <div class="estado">
        <p class="estado__titulo">Producto no especificado</p>
        <p>Vuelve a la <a href="/tienda.html">tienda</a> para elegir un producto.</p>
      </div>
    `;
    return;
  }

  contenedor.innerHTML = '<div class="estado"><p>Cargando producto…</p></div>';

  try {
    const { data } = await obtenerProductoPorId(id);

    contenedor.innerHTML = plantillaDetalle(data);
    activarCompra(data);
    document.title = `${data.nombre} — Casa Matriarcada`;

    // Actualiza las migas de pan con el nombre real
    const miga = document.getElementById('miga-actual');
    if (miga) miga.textContent = data.nombre;

  } catch (error) {
    contenedor.innerHTML = `
      <div class="estado">
        <p class="estado__titulo">No se pudo cargar el producto</p>
        <p>${escapar(error.message)}</p>
        <p><a href="/tienda.html">Volver a la tienda</a></p>
      </div>
    `;
  }
}

/* ---------- Formulario "Agregar al carrito" ---------- */

function activarCompra(producto) {
  const formulario = document.getElementById('form-compra');
  if (!formulario) return; // producto agotado: no hay formulario

  const campo = formulario.querySelector('#cantidad');
  const mensaje = formulario.querySelector('#mensaje-compra');
  const { _id: id, stock } = producto;

  const mostrar = (texto, tipo) => {
    mensaje.className = `compra__mensaje compra__mensaje--${tipo}`;
    mensaje.innerHTML = texto;
  };

  // Botones − y +: suben o bajan la cantidad sin salir del rango 1..stock
  formulario.addEventListener('click', (evento) => {
    const boton = evento.target.closest('.cantidad__boton');
    if (!boton) return;
    const actual = parseInt(campo.value, 10) || 1;
    const nueva = actual + Number(boton.dataset.paso);
    campo.value = Math.min(Math.max(nueva, 1), stock);
    mensaje.textContent = '';
  });

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault(); // evita que el formulario recargue la página

    // Validación de la cantidad escrita
    const valor = campo.value.trim();
    const cantidad = Number(valor);

    if (valor === '' || !Number.isInteger(cantidad) || cantidad < 1) {
      mostrar('Escribe una cantidad válida: un número entero desde 1.', 'error');
      campo.focus();
      return;
    }

    const disponibles = stock - cantidadEnCarrito(id);
    if (cantidad > disponibles) {
      mostrar(
        disponibles > 0
          ? `Solo quedan ${disponibles} ${disponibles === 1 ? 'unidad disponible' : 'unidades disponibles'} para agregar.`
          : 'Ya tienes en el carrito todas las unidades disponibles.',
        'error'
      );
      campo.focus();
      return;
    }

    const resultado = agregarAlCarrito(id, cantidad, stock);
    if (resultado.ok) {
      mostrar(`${resultado.mensaje} <a href="/carrito.html">Ver carrito</a>`, 'exito');
      campo.value = 1;
    } else {
      mostrar(resultado.mensaje, 'error');
    }
  });
}