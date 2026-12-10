from sqlalchemy import and_, case, or_
from app.infrastructure.models import Orden, Venta


def _cobro_de_credito():
    """True cuando la orden es a crédito y ya se cobró (tiene fecha de cobro)."""
    return and_(Orden.metodo_pago == "credito", Orden.cobrada_en.isnot(None))


def fecha_efectiva_venta():
    """Fecha en que el dinero entró: la del cobro si fue a crédito,
    la de la venta en los demás casos. Requiere outerjoin a Orden."""
    return case((_cobro_de_credito(), Orden.cobrada_en), else_=Venta.fecha)


def fecha_efectiva_orden():
    """Igual, para consultas que parten de Orden."""
    return case((_cobro_de_credito(), Orden.cobrada_en), else_=Orden.fecha)


def metodo_efectivo_venta():
    """Cómo entró el dinero: método de cobro si fue a crédito, si no el de la venta."""
    return case((_cobro_de_credito(), Orden.metodo_cobro), else_=Venta.metodo_pago)


def venta_cobrada():
    """Excluye créditos pendientes. Requiere outerjoin a Orden.
    Una venta sin orden nunca se excluye."""
    return or_(Orden.id.is_(None), Orden.metodo_pago != "credito", Orden.pagada.is_(True))


def orden_cobrada():
    return or_(Orden.metodo_pago != "credito", Orden.pagada.is_(True))