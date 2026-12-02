import { useMemo, useRef, useState } from "react";

import { Link, useNavigate, useParams } from "react-router-dom";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useTranslation } from "react-i18next";

import { apiGet, apiPatch, apiPost } from "../../services/api";

import { useAuthStore } from "../../stores/authStore";

import CustomerSessionPanel from "./CustomerSessionPanel";

import type {
  Category,
  OrderStatus,
  PaymentMethod,
  Product,
  TableOrderResponse,
} from "../../types";

import { formatMoney } from "../../utils/format";

import { TABLE_VISUALS, visualOfOrder } from "../../utils/tableStatus";

import { METHOD_ICON } from "../../utils/payment";

import Icon from "../../components/Icon";
import StateBlock from "../../components/StateBlock";
import RushTableActions from "./RushTableActions";

/* =========================================
   CONFIGURACION
   ========================================= */

const STEPS = ["PENDING", "PREPARING", "READY", "DELIVERED"] as const;

const METHODS: PaymentMethod[] = ["CASH", "CARD", "TRANSFER"];

/* =========================================
   PROGRESO DEL PEDIDO
   ========================================= */

function Progress({ status }: { status: OrderStatus }) {
  const { t } = useTranslation();

  const current = STEPS.findIndex((s) => s === status);

  return (
    <ol className="flex items-start gap-1.5">
      {STEPS.map((step, index) => {
        const visual = TABLE_VISUALS[visualOfOrder(step)];

        const done = index <= current;

        return (
          <li
            key={step}
            className="flex flex-1 flex-col items-center gap-1 text-center"
          >
            <span
              className={`h-2 w-full rounded-full ${
                done ? visual.bar : "bg-overlay/10"
              }`}
            />

            <span
              className={`text-[11px] font-semibold ${
                done ? visual.number : "text-muted"
              }`}
            >
              {t(`waiter.progress.${step}`)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* =========================================
   COMPONENTE PRINCIPAL
   ========================================= */

export default function TableOrder() {
  const { tableId } = useParams();

  return <TableOrderContent key={tableId} />;
}

function TableOrderContent() {
  const { t, i18n } = useTranslation();

  const lang = i18n.resolvedLanguage;
  const isEn = (lang ?? "es").startsWith("en");

  const { tableId } = useParams();
  const id = Number(tableId);

  const navigate = useNavigate();
  const qc = useQueryClient();

  const user = useAuthStore((s) => s.user);

  const cartRef = useRef<HTMLElement>(null);

  const [cart, setCart] = useState<
    Record<
      number,
      {
        quantity: number;
        notes: string;
      }
    >
  >({});

  const [activeCat, setActiveCat] = useState<number | "all">("all");

  const [method, setMethod] = useState<PaymentMethod>("CASH");

  /* =====================================
     CONSULTAS
     ===================================== */

  const tableOrder = useQuery({
    queryKey: ["table-order", id, user?.id, user?.branchId],

    queryFn: () => apiGet<TableOrderResponse>(`/tables/${id}/order`),

    enabled: Number.isInteger(id) && id > 0 && Boolean(user?.branchId),

    refetchInterval: 5000,
  });

  const menu = useQuery({
    queryKey: ["menu"],

    queryFn: () => apiGet<Category[]>("/public/menu"),
  });

  const order = tableOrder.data?.order ?? null;
  const table = tableOrder.data?.table;
  const total = tableOrder.data?.total ?? 0;
  const orderId = order?.id;

  const productsById = useMemo(() => {
    const map = new Map<number, Product>();

    menu.data?.forEach((category) => {
      category.products.forEach((product) => {
        map.set(product.id, product);
      });
    });

    return map;
  }, [menu.data]);

  const nameOf = (product: Product) => (isEn ? product.nameEn : product.nameEs);

  /* =====================================
     CARRITO
     ===================================== */

  const add = (productId: number) =>
    setCart((current) => ({
      ...current,

      [productId]: {
        quantity: (current[productId]?.quantity ?? 0) + 1,

        notes: current[productId]?.notes ?? "",
      },
    }));

  const remove = (productId: number) =>
    setCart((current) => {
      const item = current[productId];

      if (!item) return current;

      if (item.quantity <= 1) {
        const next = { ...current };
        delete next[productId];

        return next;
      }

      return {
        ...current,

        [productId]: {
          ...item,
          quantity: item.quantity - 1,
        },
      };
    });

  const setNote = (productId: number, notes: string) =>
    setCart((current) =>
      current[productId]
        ? {
            ...current,

            [productId]: {
              ...current[productId],
              notes,
            },
          }
        : current,
    );

  const cartLines = Object.entries(cart).flatMap(([productId, line]) => {
    const product = productsById.get(Number(productId));

    return product ? [{ product, ...line }] : [];
  });

  const cartCount = Object.values(cart).reduce(
    (sum, line) => sum + line.quantity,
    0,
  );

  const cartTotal = cartLines.reduce(
    (sum, line) => sum + line.quantity * line.product.price,
    0,
  );

  /* =====================================
     ACTUALIZACION DE DATOS
     ===================================== */

  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({
        queryKey: ["tables"],
      }),

      qc.invalidateQueries({
        queryKey: ["table-order", id],
      }),

      qc.invalidateQueries({
        queryKey: ["rush"],
      }),

      qc.invalidateQueries({
        queryKey: ["barista-orders"],
      }),
    ]);

  /* =====================================
     ENVIAR PEDIDO
     ===================================== */

  const send = useMutation({
    mutationFn: () =>
      apiPost("/orders", {
        tableId: id,

        items: cartLines.map((line) => ({
          productId: line.product.id,
          quantity: line.quantity,
          notes: line.notes.trim() || undefined,
        })),
      }),

    onSuccess: () => {
      setCart({});
    },

    onSettled: refresh,
  });

  /* =====================================
     CONFIRMAR ENTREGA
     ===================================== */

  const deliver = useMutation({
    mutationFn: () => {
      if (!orderId) {
        throw new Error("Missing order");
      }

      return apiPatch(`/orders/${orderId}/deliver`);
    },

    onSettled: refresh,
  });

  /* =====================================
     REGISTRAR PAGO
     ===================================== */

  const pay = useMutation({
    mutationFn: () => {
      if (!orderId) {
        throw new Error("Missing order");
      }

      return apiPost(`/orders/${orderId}/pay`, { method });
    },

    onSuccess: async () => {
      await refresh();

      navigate(`/waiter?view=rush&table=${id}`);
    },

    onError: refresh,
  });

  const busy = send.isPending || deliver.isPending || pay.isPending;

  const hasError = send.isError || deliver.isError || pay.isError;

  /* =====================================
     ESTADOS DE CARGA
     ===================================== */

  if (!user?.branchId) {
    return <p className="text-muted">{t("rush.noBranch")}</p>;
  }

  if (tableOrder.isLoading) {
    return (
      <StateBlock loading error={false} onRetry={() => tableOrder.refetch()} />
    );
  }

  if (tableOrder.isError || !table) {
    return (
      <div className="space-y-4">
        <StateBlock
          loading={false}
          error
          onRetry={() => tableOrder.refetch()}
        />

        <Link to="/waiter?view=tables" className="font-semibold text-accent">
          ← {t("waiter.back")}
        </Link>
      </div>
    );
  }

  /* =====================================
     BLOQUEAR MESA EN LIMPIEZA
     ===================================== */

  if (table.status === "CLEANING") {
    return (
      <div className="kg-ops mx-auto max-w-xl space-y-4">
        <div className="kg-gold kg-play-card rounded-2xl p-6">
          <span className="kg-play-icon mb-4 size-12">
            <Icon name="refresh" className="size-6" />
          </span>

          <h1 className="text-2xl font-extrabold">
            {t("waiter.table", {
              number: String(table.number).padStart(2, "0"),
            })}
          </h1>

          <p className="mt-3 text-sm font-semibold">
            {t("rush.cleaningBlocked")}
          </p>

          <Link
            to={`/waiter?view=rush&table=${table.id}`}
            className="kg-play-action mt-5 min-h-12 w-full rounded-xl px-4 py-3 text-sm"
          >
            {t("rush.cleanTable")}
          </Link>
        </div>

        <Link
          to="/waiter?view=tables"
          className="inline-block font-semibold text-accent"
        >
          ← {t("waiter.back")}
        </Link>
      </div>
    );
  }

  const kind = order ? visualOfOrder(order.status) : "free";

  const vis = TABLE_VISUALS[kind];

  const categories = (menu.data ?? []).filter(
    (category) => activeCat === "all" || category.id === activeCat,
  );

  /* =====================================
     INTERFAZ PRINCIPAL
     ===================================== */

  return (
    <div className="kg-ops min-w-0 pb-24 lg:pb-0">
      {/* ENCABEZADO DE MESA */}

      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/waiter?view=tables"
          className="inline-flex min-h-10 items-center rounded-xl border border-line px-4 text-sm font-semibold text-muted hover:bg-raised"
        >
          ← {t("waiter.back")}
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t("waiter.table", {
              number: String(table.number).padStart(2, "0"),
            })}
          </h1>

          <span
            className={`${vis.filledBadge} rounded-lg px-3 py-1.5 text-xs font-bold`}
          >
            {vis.icon} {t(`waiter.states.${kind}`)}
          </span>
        </div>
      </header>

      {/* SOLICITUDES DE RUSH */}

      {order && (
        <CustomerSessionPanel
          key={`session-${id}-${order.id}`}
          tableId={id}
          orderId={order.id}
        />
      )}

      {order && <RushTableActions key={id} tableId={id} />}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* =================================
            CATALOGO DE PRODUCTOS
            ================================= */}

        <section className="min-w-0">
          <StateBlock
            loading={menu.isLoading}
            error={menu.isError}
            onRetry={() => menu.refetch()}
          />

          <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setActiveCat("all")}
              className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold ${
                activeCat === "all"
                  ? "bg-action text-on-action"
                  : "border border-line bg-surface text-muted"
              }`}
            >
              {t("all")}
            </button>

            {menu.data?.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => setActiveCat(category.id)}
                className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold ${
                  activeCat === category.id
                    ? "bg-action text-on-action"
                    : "border border-line bg-surface text-muted"
                }`}
              >
                {isEn ? category.nameEn : category.nameEs}
              </button>
            ))}
          </div>

          {categories.map((category) => (
            <div key={category.id} className="mb-8">
              <h2 className="mb-3 text-lg font-bold text-accent">
                {isEn ? category.nameEn : category.nameEs}
              </h2>

              <div className="grid gap-3 sm:grid-cols-2">
                {category.products.map((product) => {
                  const qty = cart[product.id]?.quantity ?? 0;

                  return (
                    <article
                      key={product.id}
                      className={`flex min-w-0 flex-col justify-between rounded-2xl border p-4 ${
                        qty > 0
                          ? "border-caramelo/60 bg-caramelo/10"
                          : "border-line bg-surface"
                      }`}
                    >
                      <div>
                        <h3 className="font-bold">{nameOf(product)}</h3>

                        <p className="mt-1 line-clamp-2 text-xs text-muted">
                          {isEn ? product.descriptionEn : product.descriptionEs}
                        </p>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-extrabold text-accent">
                          {formatMoney(product.price, lang)}
                        </span>

                        {qty === 0 ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => add(product.id)}
                            className="kg-gold kg-play-action min-h-10 rounded-xl px-3 py-2 text-sm"
                          >
                            + {t("waiter.add")}
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              aria-label={`− ${nameOf(product)}`}
                              disabled={busy}
                              onClick={() => remove(product.id)}
                              className="size-10 rounded-xl border border-line bg-raised text-lg font-bold"
                            >
                              −
                            </button>

                            <span className="w-6 text-center font-bold tabular-nums">
                              {qty}
                            </span>

                            <button
                              type="button"
                              aria-label={`+ ${nameOf(product)}`}
                              disabled={busy}
                              onClick={() => add(product.id)}
                              className="kg-gold kg-play-action size-10 rounded-xl text-lg"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </section>

        {/* =================================
            CUENTA DE LA MESA
            ================================= */}

        <aside
          ref={cartRef}
          className="min-w-0 scroll-mt-20 lg:sticky lg:top-24 lg:self-start"
        >
          <div className="space-y-5 rounded-3xl border border-line bg-surface p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Icon name="receipt" className="size-5 text-accent" />
              {t("waiter.account")}
            </h2>

            {order && <Progress status={order.status} />}

            {/* PRODUCTOS REGISTRADOS */}

            {order && (
              <section>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
                  {t("waiter.alreadyOrdered")}
                </h3>

                <ul className="space-y-2 text-sm">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex justify-between gap-3">
                      <div className="min-w-0">
                        <span className="wrap-break-word">
                          {item.quantity}× {nameOf(item.product)}
                        </span>

                        {item.notes && (
                          <p className="mt-1 wrap-break-word text-xs italic text-muted">
                            {item.notes}
                          </p>
                        )}
                      </div>

                      <span className="shrink-0 text-muted">
                        {formatMoney(item.quantity * item.unitPrice, lang)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 flex justify-between border-t border-line pt-3 font-bold">
                  <span>{t("waiter.total")}</span>
                  <span className="text-accent">
                    {formatMoney(total, lang)}
                  </span>
                </div>
              </section>
            )}

            {/* NUEVO PEDIDO */}

            <section>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
                {t("waiter.newOrder")}
              </h3>

              {cartLines.length === 0 ? (
                <p className="text-sm text-muted">{t("waiter.emptyCart")}</p>
              ) : (
                <>
                  <ul className="space-y-3">
                    {cartLines.map((line) => (
                      <li
                        key={line.product.id}
                        className="rounded-xl border border-line bg-raised p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold">
                            {nameOf(line.product)}
                          </span>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              aria-label={`− ${nameOf(line.product)}`}
                              disabled={busy}
                              onClick={() => remove(line.product.id)}
                              className="size-9 rounded-lg border border-line bg-surface text-lg"
                            >
                              −
                            </button>

                            <span className="w-5 text-center font-bold">
                              {line.quantity}
                            </span>

                            <button
                              type="button"
                              aria-label={`+ ${nameOf(line.product)}`}
                              disabled={busy}
                              onClick={() => add(line.product.id)}
                              className="kg-gold kg-play-action size-9 rounded-lg text-lg"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <input
                          value={line.notes}
                          disabled={busy}
                          onChange={(event) =>
                            setNote(line.product.id, event.target.value)
                          }
                          aria-label={t("waiter.notePlaceholder")}
                          placeholder={t("waiter.notePlaceholder")}
                          className="mt-3 w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
                        />
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => send.mutate()}
                    disabled={busy}
                    className="kg-gold kg-play-action mt-4 min-h-12 w-full gap-2 rounded-xl px-3 py-3 text-sm"
                  >
                    <Icon name="arrow" className="size-5" />

                    {send.isPending
                      ? t("waiter.sending")
                      : `${t("waiter.send")} · ${formatMoney(cartTotal, lang)}`}
                  </button>
                </>
              )}
            </section>

            {/* ESPERANDO A COCINA */}

            {(order?.status === "PENDING" || order?.status === "PREPARING") && (
              <p className="kg-preparing kg-play-badge flex items-center gap-2 rounded-xl p-3 text-sm">
                <Icon name="coffee" className="size-5" />
                {t("waiter.waitingKitchen")}
              </p>
            )}

            {/* PRODUCTOS SIN ENVIAR */}

            {cartCount > 0 &&
              (order?.status === "READY" || order?.status === "DELIVERED") && (
                <p className="kg-play-note rounded-xl p-3 text-xs">
                  {t("rush.unsentCart")}
                </p>
              )}

            {/* CONFIRMAR ENTREGA */}

            {order?.status === "READY" && (
              <button
                type="button"
                onClick={() => deliver.mutate()}
                disabled={busy || cartCount > 0}
                className="kg-ready kg-play-action min-h-12 w-full gap-2 rounded-xl px-3 py-3 text-base"
              >
                <Icon name="bell" className="size-5" />

                {deliver.isPending
                  ? t("waiter.delivering")
                  : t("waiter.deliver")}
              </button>
            )}

            {/* REGISTRAR PAGO */}

            {order?.status === "DELIVERED" && (
              <section className="space-y-3 border-t border-line pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-muted">
                  {t("waiter.payWith")}
                </h3>

                <div className="grid grid-cols-3 gap-2">
                  {METHODS.map((paymentMethod) => (
                    <button
                      key={paymentMethod}
                      type="button"
                      disabled={busy}
                      aria-pressed={method === paymentMethod}
                      onClick={() => setMethod(paymentMethod)}
                      className={`min-w-0 rounded-xl px-1.5 py-3 text-center text-[11px] font-bold ${
                        method === paymentMethod
                          ? "kg-free kg-play-chip"
                          : "border border-line bg-raised text-muted"
                      }`}
                    >
                      <span className="mb-1 block text-xl">
                        {METHOD_ICON[paymentMethod]}
                      </span>

                      {t(`waiter.methods.${paymentMethod}`)}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => pay.mutate()}
                  disabled={busy || cartCount > 0}
                  className="kg-free kg-play-action min-h-13 w-full gap-2 rounded-xl px-3 py-3 text-base"
                >
                  <Icon name="check" className="size-5" />

                  {pay.isPending
                    ? t("waiter.charging")
                    : t("waiter.charge", {
                        amount: formatMoney(total, lang),
                      })}
                </button>
              </section>
            )}

            {hasError && (
              <p
                role="alert"
                className="kg-urgent kg-play-badge rounded-xl p-3 text-sm"
              >
                {t("waiter.actionError")}
              </p>
            )}
          </div>
        </aside>
      </div>

      {/* BARRA INFERIOR PARA MOVILES */}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 p-3 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() =>
            cartRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            })
          }
          className="flex min-h-12 w-full items-center justify-between rounded-xl bg-action px-4 py-3 font-bold text-on-action"
        >
          <span className="flex items-center gap-2">
            <Icon name="receipt" className="size-5" />
            {t("waiter.viewOrder")}
          </span>

          {cartCount > 0 && (
            <span>
              {cartCount} · {formatMoney(cartTotal, lang)}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
