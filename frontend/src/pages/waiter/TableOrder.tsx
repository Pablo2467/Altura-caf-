import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGet, apiPatch, apiPost } from "../../services/api";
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

const STEPS = ["PENDING", "PREPARING", "READY", "DELIVERED"] as const;
const METHODS: PaymentMethod[] = ["CASH", "CARD", "TRANSFER"];

function Progress({ status }: { status: OrderStatus }) {
  const { t } = useTranslation();
  const current = STEPS.findIndex((s) => s === status);
  return (
    <ol className="flex items-start gap-1.5">
      {STEPS.map((s, i) => {
        const v = TABLE_VISUALS[visualOfOrder(s)];
        const done = i <= current;
        return (
          <li
            key={s}
            className="flex flex-1 flex-col items-center gap-1 text-center"
          >
            <span
              className={`h-2 w-full rounded-full ${done ? v.bar : "bg-overlay/10"}`}
            />
            <span
              className={`text-[11px] font-semibold ${done ? v.number : "text-muted"}`}
            >
              {t(`waiter.progress.${s}`)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function TableOrder() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const isEn = lang === "en";
  const { tableId } = useParams();
  const id = Number(tableId);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const cartRef = useRef<HTMLElement>(null);

  const [cart, setCart] = useState<
    Record<number, { quantity: number; notes: string }>
  >({});
  const [activeCat, setActiveCat] = useState<number | "all">("all");
  const [productSearch, setProductSearch] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("CASH");

  const tableOrder = useQuery({
    queryKey: ["table-order", id],
    queryFn: () => apiGet<TableOrderResponse>(`/tables/${id}/order`),
    refetchInterval: 5000,
    enabled: Number.isInteger(id),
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
    menu.data?.forEach((c) => c.products.forEach((p) => map.set(p.id, p)));
    return map;
  }, [menu.data]);

  const nameOf = (p: Product) => (isEn ? p.nameEn : p.nameEs);

  // ---- carrito ----
  const add = (pid: number) =>
    setCart((c) => ({
      ...c,
      [pid]: {
        quantity: (c[pid]?.quantity ?? 0) + 1,
        notes: c[pid]?.notes ?? "",
      },
    }));

  const remove = (pid: number) =>
    setCart((c) => {
      const cur = c[pid];
      if (!cur) return c;
      if (cur.quantity <= 1) {
        const next = { ...c };
        delete next[pid];
        return next;
      }
      return { ...c, [pid]: { ...cur, quantity: cur.quantity - 1 } };
    });

  const setNote = (pid: number, notes: string) =>
    setCart((c) => (c[pid] ? { ...c, [pid]: { ...c[pid], notes } } : c));

  const cartLines = Object.entries(cart).flatMap(([pid, line]) => {
    const product = productsById.get(Number(pid));
    return product ? [{ product, ...line }] : [];
  });
  const cartCount = cartLines.reduce((s, l) => s + l.quantity, 0);
  const cartTotal = cartLines.reduce(
    (s, l) => s + l.quantity * l.product.price,
    0,
  );

  // ---- acciones ----
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["tables"] });
    qc.invalidateQueries({ queryKey: ["table-order", id] });
  };

  const send = useMutation({
    mutationFn: () =>
      apiPost("/orders", {
        tableId: id,
        items: cartLines.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          notes: l.notes.trim() || undefined,
        })),
      }),
    onSuccess: () => {
      setCart({});
      refresh();
    },
  });

  const deliver = useMutation({
    mutationFn: () => apiPatch(`/orders/${orderId}/deliver`),
    onSuccess: refresh,
  });

  const pay = useMutation({
    mutationFn: () => apiPost(`/orders/${orderId}/pay`, { method }),
    onSuccess: () => {
      refresh();
      navigate("/waiter");
    },
  });

  const hasError = send.isError || deliver.isError || pay.isError;

  // ---- estados de carga ----
  if (tableOrder.isLoading) return <p className="text-muted">{t("loading")}</p>;
  if (tableOrder.isError || !table) {
    return (
      <div className="space-y-4">
        <p className="text-tone-red">{t("waiter.notFound")}</p>
        <Link to="/waiter" className="text-accent hover:underline">
          ← {t("waiter.back")}
        </Link>
      </div>
    );
  }

  const kind = order ? visualOfOrder(order.status) : "free";
  const vis = TABLE_VISUALS[kind];
  const searchValue = productSearch.trim().toLocaleLowerCase();

  const categories = (menu.data ?? [])
    .filter((category) => activeCat === "all" || category.id === activeCat)
    .map((category) => ({
      ...category,

      products: category.products.filter((product) =>
        nameOf(product).toLocaleLowerCase().includes(searchValue),
      ),
    }))
    .filter((category) => category.products.length > 0);

  return (
    <div className="pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-0">
      {/* Encabezado */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/waiter"
          className="rounded-full border border-line px-4 py-1.5 text-sm font-semibold text-muted hover:bg-overlay/10"
        >
          ← {t("waiter.back")}
        </Link>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("waiter.table", {
              number: String(table.number).padStart(2, "0"),
            })}
          </h1>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${vis.badge}`}
          >
            {vis.icon} {t(`waiter.states.${kind}`)}
          </span>
        </div>
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* ---------- Menú ---------- */}
        <section className="min-w-0">
          <div className="mb-5 space-y-3">
            <div className="flex items-center gap-2">
              <span className="kg-gold kg-kpi-icon">
                <Icon name="products" />
              </span>

              <h2 className="text-lg font-semibold">{t("premium.catalog")}</h2>
            </div>

            <div className="relative">
              <Icon
                name="search"
                className="pointer-events-none absolute left-3 top-3.5 size-5 text-muted"
              />

              <input
                type="search"
                aria-label={t("premium.searchProducts")}
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder={t("premium.searchProducts")}
                className="min-h-12 w-full rounded-xl border border-line bg-surface pl-11 pr-4 text-sm text-ink placeholder:text-muted"
              />
            </div>
          </div>

          <StateBlock
            loading={menu.isLoading}
            error={menu.isError}
            onRetry={() => menu.refetch()}
          />

          {menu.isSuccess && categories.length === 0 && (
            <p className="my-6 rounded-xl border border-dashed border-line p-5 text-center text-sm text-muted">
              {t("premium.noProducts")}
            </p>
          )}
          <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-2">
            <button
              onClick={() => setActiveCat("all")}
              className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold ${
                activeCat === "all"
                  ? "bg-action text-on-action"
                  : "bg-overlay/10 text-muted"
              }`}
            >
              {t("all")}
            </button>
            {menu.data?.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveCat(c.id)}
                className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold ${
                  activeCat === c.id
                    ? "bg-action text-on-action"
                    : "bg-overlay/10 text-muted"
                }`}
              >
                {isEn ? c.nameEn : c.nameEs}
              </button>
            ))}
          </div>

          {categories.map((c) => (
            <div key={c.id} className="mb-8">
              <h2 className="mb-3 text-lg font-bold text-accent">
                {isEn ? c.nameEn : c.nameEs}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {c.products.map((p) => {
                  const qty = cart[p.id]?.quantity ?? 0;
                  return (
                    <div
                      key={p.id}
                      className={`group flex min-w-0 flex-col justify-between rounded-2xl p-4 transition duration-200 ${
                        qty > 0
                          ? "kg-gold kg-state-card"
                          : "kg-surface hover:border-accent/50"
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="break-words text-base font-semibold tracking-tight">
                            {nameOf(p)}
                          </h3>

                          {qty > 0 && (
                            <span className="kg-gold kg-state-badge shrink-0 rounded-lg px-2 py-1 text-[10px] font-semibold">
                              {qty}×
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted">
                          {isEn ? p.descriptionEn : p.descriptionEs}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="font-bold text-accent">
                          {formatMoney(p.price, lang)}
                        </span>
                        {qty === 0 ? (
                          <button
                            onClick={() => add(p.id)}
                            className="kg-primary min-h-11 rounded-xl px-4 py-2 text-sm font-semibold active:scale-[0.98]"
                          >
                            + {t("waiter.add")}
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => remove(p.id)}
                              className="size-11 shrink-0 rounded-xl bg-overlay/10 text-lg font-bold"
                            ></button>
                            <span className="w-5 text-center font-bold">
                              {qty}
                            </span>
                            <button
                              onClick={() => add(p.id)}
                              className="h-9 w-9 rounded-full bg-action text-lg font-bold text-on-action"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </section>

        {/* ---------- Cuenta ---------- */}
        <aside
          ref={cartRef}
          className="min-w-0 scroll-mt-20 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto"
        >
          <div className="kg-surface space-y-5 rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
              <div className="flex items-center gap-3">
                <span className="kg-gold kg-kpi-icon">
                  <Icon name="receipt" />
                </span>

                <h2 className="text-base font-semibold">
                  {t("waiter.account")}
                </h2>
              </div>

              {cartCount > 0 && (
                <span className="kg-gold kg-state-badge rounded-lg px-2 py-1 text-xs font-semibold">
                  {cartCount}
                </span>
              )}
            </div>

            {order && <Progress status={order.status} />}

            {/* Ya pedido */}
            {order && (
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
                  {t("waiter.alreadyOrdered")}
                </h3>
                <ul className="space-y-1.5 text-sm">
                  {order.items.map((i) => (
                    <li key={i.id} className="flex justify-between gap-3">
                      <span>
                        {i.quantity}× {nameOf(i.product)}
                        {i.notes && (
                          <em className="block text-xs text-muted">
                            {i.notes}
                          </em>
                        )}
                      </span>
                      <span className="text-muted">
                        {formatMoney(i.quantity * i.unitPrice, lang)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="kg-gold kg-kpi mt-4 rounded-xl p-4">
                  <p className="text-xs font-medium text-muted">
                    {t("waiter.total")}
                  </p>

                  <p className="mt-1 break-words text-2xl font-bold tracking-tight tabular-nums text-accent">
                    {formatMoney(total, lang)}
                  </p>
                </div>
              </div>
            )}

            {/* Nuevo pedido */}
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
                {t("waiter.newOrder")}
              </h3>
              {cartLines.length === 0 ? (
                <p className="text-sm text-muted">{t("waiter.emptyCart")}</p>
              ) : (
                <>
                  <ul className="space-y-3">
                    {cartLines.map((l) => (
                      <li
                        key={l.product.id}
                        className="rounded-xl border border-line bg-raised/50 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">
                            {nameOf(l.product)}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => remove(l.product.id)}
                              className="h-8 w-8 rounded-full bg-overlay/10 text-lg"
                            >
                              −
                            </button>
                            <span className="w-5 text-center font-bold">
                              {l.quantity}
                            </span>
                            <button
                              onClick={() => add(l.product.id)}
                              className="h-8 w-8 rounded-full bg-action text-lg font-bold text-on-action"
                            >
                              +
                            </button>
                          </div>
                        </div>
                        <input
                          value={l.notes}
                          onChange={(e) =>
                            setNote(l.product.id, e.target.value)
                          }
                          placeholder={t("waiter.notePlaceholder")}
                          className="mt-3 min-h-10 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted"
                          aria-label={t("waiter.notePlaceholder")}
                        />
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => send.mutate()}
                    disabled={send.isPending}
                    className="mt-4 w-full rounded-2xl bg-action py-3 font-bold text-on-action transition hover:brightness-110 disabled:opacity-60"
                  >
                    {send.isPending
                      ? t("waiter.sending")
                      : `📤 ${t("waiter.send")} · ${formatMoney(cartTotal, lang)}`}
                  </button>
                </>
              )}
            </div>

            {/* Acciones según el estado del pedido */}
            {(order?.status === "PENDING" || order?.status === "PREPARING") && (
              <p className="rounded-xl bg-sky-500/10 px-3 py-2 text-sm text-tone-blue">
                ☕ {t("waiter.waitingKitchen")}
              </p>
            )}

            {order?.status === "READY" && (
              <button
                onClick={() => deliver.mutate()}
                disabled={deliver.isPending}
                className="w-full rounded-2xl bg-fuchsia-700 py-3.5 text-lg font-semibold text-white disabled:opacity-60"
              >
                🛎️{" "}
                {deliver.isPending
                  ? t("waiter.delivering")
                  : t("waiter.deliver")}
              </button>
            )}

            {order?.status === "DELIVERED" && (
              <div className="space-y-3 border-t border-line pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-muted">
                  {t("waiter.payWith")}
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {METHODS.map((m) => (
                    <button
                      key={m}
                      onClick={() => setMethod(m)}
                      aria-pressed={method === m}
                      className={`min-h-20 rounded-xl border-2 px-1.5 py-3 text-center text-[11px] font-semibold transition ${
                        method === m
                          ? "border-emerald-400 bg-emerald-500/15 text-tone-green"
                          : "border-line text-muted hover:bg-overlay/5"
                      }`}
                    >
                      <span className="block text-xl">{METHOD_ICON[m]}</span>
                      {t(`waiter.methods.${m}`)}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => pay.mutate()}
                  disabled={pay.isPending}
                  className="w-full rounded-2xl bg-emerald-700 py-3.5 text-lg font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
                >
                  {pay.isPending
                    ? t("waiter.charging")
                    : `✅ ${t("waiter.charge", { amount: formatMoney(total, lang) })}`}
                </button>
              </div>
            )}

            {hasError && (
              <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-tone-red">
                {t("waiter.actionError")}
              </p>
            )}
          </div>
        </aside>
      </div>

      {/* Barra inferior solo en celular */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden">
        <button
          onClick={() =>
            cartRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            })
          }
          className="kg-primary flex min-h-12 w-full items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm font-semibold"
        >
          <span>🧾 {t("waiter.viewOrder")}</span>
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
