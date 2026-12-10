import { useEffect, useState } from "react";
import { Clock3, Check, User, Building2, Calendar, ChevronDown, ChevronUp, FileText } from "lucide-react";
import { listarOrdenesPendientes, marcarOrdenPagada } from "../../../api/ordenes";
import "./CuentasPorCobrar.css";

function formatearFecha(isoString) {
  return new Date(isoString).toLocaleString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const ETIQUETA_COBRO = { efectivo: "en efectivo", transferencia: "por transferencia" };

function formatearMoneda(valor) {
  return `$${Number(valor).toLocaleString("es-CO")}`;
}

function diasDeAntiguedad(isoString) {
  const fecha = new Date(isoString);
  const ahora = new Date();
  const dias = Math.floor((ahora - fecha) / (1000 * 60 * 60 * 24));
  return dias;
}

export default function CuentasPorCobrar() {
  const [ordenes, setOrdenes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [marcandoId, setMarcandoId] = useState(null);
  const [cobrandoId, setCobrandoId] = useState(null); // orden que está eligiendo cómo pagó
  const [expandidoId, setExpandidoId] = useState(null);

  const [mensaje, setMensaje] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    cargarDatos();
  }, []);

  async function cargarDatos() {
    setCargando(true);
    setError(null);
    try {
      const data = await listarOrdenesPendientes();
      setOrdenes(data);
    } catch (err) {
      setError("No se pudieron cargar las cuentas por cobrar");
    } finally {
      setCargando(false);
    }
  }

  async function marcarPagada(ordenId, metodoCobro) {
    setMarcandoId(ordenId);
    setError(null);
    setMensaje(null);
    try {
      await marcarOrdenPagada(ordenId, metodoCobro);
      setCobrandoId(null);
      setMensaje(`Pedido cobrado ${ETIQUETA_COBRO[metodoCobro]}. Cuenta desde hoy en los reportes.`);
      setOrdenes((actual) => actual.filter((o) => o.id !== ordenId));
    } catch (err) {
      setError(err.response?.data?.error || "No se pudo marcar el pedido como pagado");
    } finally {
      setMarcandoId(null);
    }
  }

  function toggleExpandido(ordenId) {
    setExpandidoId((actual) => (actual === ordenId ? null : ordenId));
  }

  const totalPendiente = ordenes.reduce((sum, o) => sum + Number(o.total), 0);

  /* Agrupar por cliente para ver quién debe más */
  const porCliente = {};
  ordenes.forEach((o) => {
    const nombre = o.cliente_nombre || "Sin cliente";
    if (!porCliente[nombre]) porCliente[nombre] = 0;
    porCliente[nombre] += Number(o.total);
  });
  const clientesOrdenados = Object.entries(porCliente).sort((a, b) => b[1] - a[1]);

  return (
    <div className="cxc-container">
      <header className="cxc-header">
        <div>
          <h1>Cuentas por cobrar</h1>
          <p>Pedidos a crédito pendientes de pago</p>
        </div>
      </header>

      <div className="cxc-resumen">
        <div className="cxc-resumen-total">
          <span>Total pendiente</span>
          <strong>{formatearMoneda(totalPendiente)}</strong>
        </div>
        <div className="cxc-resumen-contador">
          <span>{ordenes.length}</span>
          <small>{ordenes.length === 1 ? "cuenta" : "cuentas"}</small>
        </div>
      </div>

      {mensaje && <div className="cxc-mensaje-exito">{mensaje}</div>}
      {error && <div className="cxc-mensaje-error">{error}</div>}

      {clientesOrdenados.length > 1 && (
        <div className="cxc-por-cliente">
          <span className="cxc-por-cliente-titulo">Quién debe más</span>
          {clientesOrdenados.slice(0, 5).map(([nombre, total]) => (
            <div key={nombre} className="cxc-por-cliente-fila">
              <span>{nombre}</span>
              <strong>{formatearMoneda(total)}</strong>
            </div>
          ))}
        </div>
      )}

      <div className="cxc-lista">
        {cargando ? (
          <p className="cxc-sin-datos">Cargando...</p>
        ) : ordenes.length === 0 ? (
          <div className="cxc-vacio">
            <Check size={22} />
            <strong>No hay cuentas pendientes</strong>
            <span>Todos los créditos están al día.</span>
          </div>
        ) : (
          ordenes.map((orden) => {
            const dias = diasDeAntiguedad(orden.fecha);
            const marcandoEsta = marcandoId === orden.id;
            const expandido = expandidoId === orden.id;

            return (
              <div key={orden.id} className="cxc-tarjeta">
                <button
                  type="button"
                  className="cxc-fila-principal cxc-fila-clicable"
                  onClick={() => toggleExpandido(orden.id)}
                  aria-expanded={expandido}
                >
                  <div className="cxc-cliente">
                    <span className="cxc-cliente-icono">
                      {orden.cliente_tipo === "juridica" ? <Building2 size={16} /> : <User size={16} />}
                    </span>
                    <span className="cxc-cliente-nombre">{orden.cliente_nombre || "Sin cliente"}</span>
                  </div>

                  <span className="cxc-fila-derecha">
                    <span className="cxc-total">{formatearMoneda(orden.total)}</span>
                    {expandido ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </span>
                </button>

                <div className="cxc-detalle">
                  <span>Pedido #{orden.id}</span>
                  <span>·</span>
                  <span>{orden.trabajadora_nombre}</span>
                </div>

                <div className="cxc-detalle cxc-fecha">
                  <Calendar size={12} />
                  {formatearFecha(orden.fecha)}
                  {dias > 0 && (
                    <span className={`cxc-badge-antiguedad ${dias > 15 ? "critico" : ""}`}>
                      hace {dias} {dias === 1 ? "día" : "días"}
                    </span>
                  )}
                </div>

                {expandido && (
                  <div className="cxc-expandido">
                    <div className="cxc-productos-lista">
                      {orden.ventas?.map((v) => (
                        <div key={v.id} className="cxc-producto-fila">
                          <span className="cxc-producto-cantidad">{v.cantidad} ×</span>
                          <span className="cxc-producto-nombre">{v.producto_nombre}</span>
                          <span className="cxc-producto-total">{formatearMoneda(v.total)}</span>
                        </div>
                      ))}
                    </div>

                    {orden.descripcion && (
                      <div className="cxc-nota">
                        <FileText size={13} />
                        <span>{orden.descripcion}</span>
                      </div>
                    )}

                    {(orden.cliente_documento || orden.cliente_celular || orden.cliente_direccion) && (
                      <div className="cxc-cliente-datos">
                        {orden.cliente_documento && (
                          <span>
                            {orden.cliente_tipo === "juridica" ? "NIT" : "Cédula"}: {orden.cliente_documento}
                          </span>
                        )}
                        {orden.cliente_celular && <span>Cel: {orden.cliente_celular}</span>}
                        {orden.cliente_direccion && <span>{orden.cliente_direccion}</span>}
                      </div>
                    )}
                  </div>
                )}

                <div className="cxc-acciones">
                  {cobrandoId === orden.id ? (
                  <div className="cxc-metodos">
                    <span>¿Cómo pagó?</span>
                    <button type="button" className="cxc-metodo" onClick={() => marcarPagada(orden.id, "efectivo")} disabled={marcandoEsta}>
                      Efectivo
                    </button>
                    <button type="button" className="cxc-metodo" onClick={() => marcarPagada(orden.id, "transferencia")} disabled={marcandoEsta}>
                      Transferencia
                    </button>
                    <button type="button" className="cxc-metodo-cancelar" onClick={() => setCobrandoId(null)} disabled={marcandoEsta}>
                      Cancelar
                    </button>
                  </div>
                  ) : (
                  <button
                    className="cxc-btn-pagar"
                    onClick={() => setCobrandoId(orden.id)}
                    disabled={marcandoEsta}
                  >
                    <Check size={14} />
                    {marcandoEsta ? "Marcando..." : "Marcar como pagada"}
                  </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}