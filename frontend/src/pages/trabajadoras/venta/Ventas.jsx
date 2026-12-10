import { useEffect, useState } from "react";
import { ShoppingBag, Check, Clock3, Calendar, User, ChevronDown, ChevronUp, Search } from "lucide-react";
import { listarOrdenes, listarOrdenesPendientes, marcarOrdenPagada } from "../../../api/ordenes";
import "./Ventas.css";

function formatearFecha(isoString) {
  return new Date(isoString).toLocaleString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const ETIQUETA_COBRO = { efectivo: "en efectivo", transferencia: "por transferencia" };

function formatearMoneda(valor) {
  return `$${Number(valor).toLocaleString("es-CO")}`;
}

function hoyISO() {
  const hoy = new Date();
  const offset = hoy.getTimezoneOffset();
  const local = new Date(hoy.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 10);
}

function formatearDia(isoString) {
  return new Date(isoString).toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function esHoyLocal(isoString) {
  const fecha = new Date(isoString);
  const offset = fecha.getTimezoneOffset();
  const local = new Date(fecha.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 10) === hoyISO();
}

export default function Ventas() {
  const [ordenes, setOrdenes] = useState([]);
  const [creditosAntiguos, setCreditosAntiguos] = useState([]);
  const [antiguosAbierto, setAntiguosAbierto] = useState(false);
  const [filtroCliente, setFiltroCliente] = useState("");
  const [cargando, setCargando] = useState(true);
  const [marcandoId, setMarcandoId] = useState(null);
  const [cobrandoId, setCobrandoId] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    cargarDatos();
  }, []);

  async function cargarDatos(silencioso = false) {
    if (!silencioso) setCargando(true);
    setError(null);

    try {
      const [data, pendientesTodas] = await Promise.all([
        listarOrdenes(),
        listarOrdenesPendientes(),
      ]);
      setOrdenes(data.filter((o) => esHoyLocal(o.fecha)));
      // los de hoy ya salen en la lista de abajo; aquí van los de días anteriores
      setCreditosAntiguos(pendientesTodas.filter((o) => !esHoyLocal(o.fecha)));
    } catch (err) {
      setError("No se pudieron cargar las ventas de hoy");
    } finally {
      if (!silencioso) setCargando(false);
    }
  }

  async function marcarPagada(ordenId, metodoCobro) {
    setMarcandoId(ordenId);
    setError(null);
    setMensaje(null);

    try {
      await marcarOrdenPagada(ordenId, metodoCobro);
      setCobrandoId(null);
      setMensaje(`Pedido cobrado ${ETIQUETA_COBRO[metodoCobro]}`);
      await cargarDatos(true);
    } catch (err) {
      setError(err.response?.data?.error || "No se pudo marcar como pagado");
    } finally {
      setMarcandoId(null);
    }
  }

  function renderCobro(orden) {
    const marcandoEsta = marcandoId === orden.id;
    return (
      <>
                    {cobrandoId === orden.id ? (
                    <div className="tvad-metodos">
                      <span>¿Cómo pagó?</span>
                      <button type="button" className="tvad-metodo" onClick={() => marcarPagada(orden.id, "efectivo")} disabled={marcandoEsta}>
                        Efectivo
                      </button>
                      <button type="button" className="tvad-metodo" onClick={() => marcarPagada(orden.id, "transferencia")} disabled={marcandoEsta}>
                        Transferencia
                      </button>
                      <button type="button" className="tvad-metodo-cancelar" onClick={() => setCobrandoId(null)} disabled={marcandoEsta}>
                        Cancelar
                      </button>
                    </div>
                    ) : (
                    <button
                      className="tvad-btn-pagar"
                      onClick={() => setCobrandoId(orden.id)}
                      disabled={marcandoEsta}
                    >
                      <Check size={14} />
                      {marcandoEsta ? "Marcando..." : "Marcar como pagada"}
                    </button>
                    )}
      </>
    );
  }

  const textoFiltro = filtroCliente.trim().toLowerCase();
  const antiguosFiltrados = creditosAntiguos.filter((o) =>
    (o.cliente_nombre || "sin cliente").toLowerCase().includes(textoFiltro)
  );
  const totalAntiguos = creditosAntiguos.reduce((sum, o) => sum + Number(o.total), 0);

  const totalHoy = ordenes.reduce((sum, o) => sum + Number(o.total), 0);
  const pendientes = ordenes.filter((o) => o.metodo_pago === "credito" && !o.pagada);

  return (
    <div className="tvad-container">
      <header className="tvad-header">
        <h1>Ventas de hoy</h1>
        <p>
          <Calendar size={13} /> {ordenes.length} pedido{ordenes.length !== 1 ? "s" : ""} · {formatearMoneda(totalHoy)}
        </p>
      </header>

      {mensaje && <div className="tvad-mensaje-exito">{mensaje}</div>}
      {error && <div className="tvad-mensaje-error">{error}</div>}

      {pendientes.length > 0 && (
        <div className="tvad-aviso-pendientes">
          <Clock3 size={14} />
          {pendientes.length} pedido{pendientes.length !== 1 ? "s" : ""} pendiente{pendientes.length !== 1 ? "s" : ""} por cobrar hoy
        </div>
      )}

      {creditosAntiguos.length > 0 && (
        <section className="tvad-antiguos">
          <button
            type="button"
            className="tvad-antiguos-cabecera"
            onClick={() => setAntiguosAbierto((v) => !v)}
            aria-expanded={antiguosAbierto}
          >
            <span className="tvad-antiguos-titulo">
              <Clock3 size={15} />
              Cuentas por cobrar de días anteriores ({creditosAntiguos.length})
            </span>
            <span className="tvad-antiguos-derecha">
              <strong>{formatearMoneda(totalAntiguos)}</strong>
              {antiguosAbierto ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </span>
          </button>

          {antiguosAbierto && (
            <div className="tvad-antiguos-cuerpo">
              <div className="tvad-antiguos-buscador">
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Buscar por cliente..."
                  value={filtroCliente}
                  onChange={(e) => setFiltroCliente(e.target.value)}
                />
              </div>

              {antiguosFiltrados.length === 0 ? (
                <p className="tvad-sin-ventas">Ningún cliente coincide</p>
              ) : (
                antiguosFiltrados.map((orden) => (
                  <div key={orden.id} className="tvad-tarjeta">
                    <div className="tvad-fila-principal">
                      <div className="tvad-titulo">
                        <User size={15} />
                        <span>{orden.cliente_nombre || "Sin cliente"}</span>
                      </div>
                      <span className="tvad-total">{formatearMoneda(orden.total)}</span>
                    </div>

                    <div className="tvad-detalle">
                      <span>Pedido #{orden.id}</span>
                      <span>·</span>
                      <span>{formatearDia(orden.fecha)}</span>
                    </div>

                    <div className="tvad-items">
                      {orden.ventas.map((v) => (
                        <div key={v.id} className="tvad-item">
                          <span>{v.cantidad} × {v.producto_nombre}</span>
                          <span>{formatearMoneda(v.total)}</span>
                        </div>
                      ))}
                    </div>

                    {renderCobro(orden)}
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      )}

      {cargando ? (
        <p className="tvad-cargando">Cargando...</p>
      ) : (
        <div className="tvad-lista">
          {ordenes.map((orden) => {
            const esCredito = orden.metodo_pago === "credito";
            const pendiente = esCredito && !orden.pagada;
            return (
              <div key={orden.id} className="tvad-tarjeta">
                <div className="tvad-fila-principal">
                  <div className="tvad-titulo">
                    <ShoppingBag size={15} />
                    <span>Pedido #{orden.id}</span>
                  </div>
                  <span className="tvad-total">{formatearMoneda(orden.total)}</span>
                </div>

                {esCredito && (
                  <div className="tvad-fila-credito">
                    <span className={`tvad-badge ${pendiente ? "pendiente" : "pagada"}`}>
                      {pendiente ? (
                        <>
                          <Clock3 size={11} /> Pendiente por cobrar
                        </>
                      ) : (
                        <>
                          <Check size={11} /> Pagada
                          {orden.metodo_cobro && orden.metodo_cobro !== "credito" &&
                            ` · ${orden.metodo_cobro}`}
                        </>
                      )}
                    </span>
                    {orden.cliente_nombre && (
                      <span className="tvad-cliente">{orden.cliente_nombre}</span>
                    )}
                  </div>
                )}

                <div className="tvad-items">
                  {orden.ventas.map((v) => (
                    <div key={v.id} className="tvad-item">
                      <span>{v.cantidad} × {v.producto_nombre}</span>
                      <span>{formatearMoneda(v.total)}</span>
                    </div>
                  ))}
                </div>

                <div className="tvad-detalle">
                  <span className="tvad-capitalize">
                    {esCredito ? "Cuenta por cobrar" : orden.metodo_pago}
                  </span>
                  <span>·</span>
                  <span>{orden.trabajadora_nombre}</span>
                  <span>·</span>
                  <span>{formatearFecha(orden.fecha)}</span>
                </div>

                {pendiente && renderCobro(orden)}
              </div>
            );
          })}

          {ordenes.length === 0 && (
            <p className="tvad-sin-ventas">Todavía no hay ventas hoy</p>
          )}
        </div>
      )}
    </div>
  );
}