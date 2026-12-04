import { useEffect, useState } from "react";

import { useLocation, useNavigate, useParams } from "react-router-dom";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { customerApi, CustomerApiError } from "../../services/customerApi";

import {
  isQrToken,
  useCustomerSessionStore,
} from "../../stores/customerSessionStore";

import { useQrText } from "../../i18n/qrTranslations";

import { formatQrMoney, sessionTokenFromHash } from "../../utils/qr";

import type { CustomerOrder, CustomerRequestType } from "../../types/qr";

import Icon from "../../components/Icon";

import LanguageSwitcher from "../../components/LanguageSwitcher";

import ThemeSwitcher from "../../components/ThemeSwitcher";
import { useBrandDocument } from "../../hooks/useBrandDocument";
import type { BrandIdentity } from "../../types/branding";

function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  const { s } = useQrText();

  return (
    <div
      role="alert"
      className="space-y-3 rounded-2xl border border-red-500/20 bg-red-500/10 p-4"
    >
      <p className="text-sm text-tone-red">{message}</p>

      {retry && (
        <button
          type="button"
          onClick={retry}
          className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold"
        >
          {s.retry}
        </button>
      )}
    </div>
  );
}

// ==========================================
// MENU PUBLICO
// ==========================================

function CustomerMenu() {
  const { s, lang } = useQrText();

  const english = lang.startsWith("en");

  const [categoryId, setCategoryId] = useState<number | "all">("all");

  const menu = useQuery({
    queryKey: ["customer-public-menu"],

    queryFn: ({ signal }) => customerApi.getMenu(signal),

    staleTime: 30000,
    retry: false,
  });

  if (menu.isPending) {
    return (
      <p className="rounded-2xl border border-line bg-surface p-5 text-muted">
        {s.loading}
      </p>
    );
  }

  if (menu.isError) {
    return <ErrorBox message={s.error} retry={() => void menu.refetch()} />;
  }

  const categories = menu.data.filter(
    (category) => category.products.length > 0,
  );

  const shown = categories.filter(
    (category) => categoryId === "all" || category.id === categoryId,
  );

  return (
    <section className="space-y-5">
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          aria-pressed={categoryId === "all"}
          onClick={() => setCategoryId("all")}
          className={`min-h-11 shrink-0 rounded-xl px-4 text-sm font-semibold ${
            categoryId === "all"
              ? "bg-action text-on-action"
              : "border border-line bg-surface text-muted"
          }`}
        >
          {s.all}
        </button>

        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            aria-pressed={categoryId === category.id}
            onClick={() => setCategoryId(category.id)}
            className={`min-h-11 shrink-0 rounded-xl px-4 text-sm font-semibold ${
              categoryId === category.id
                ? "bg-action text-on-action"
                : "border border-line bg-surface text-muted"
            }`}
          >
            {english ? category.nameEn : category.nameEs}
          </button>
        ))}
      </div>

      {shown.length === 0 && (
        <p className="rounded-2xl border border-line bg-surface p-6 text-center text-muted">
          {s.noProducts}
        </p>
      )}

      {shown.map((category) => (
        <div key={category.id} className="space-y-3">
          <h2 className="text-xl font-bold tracking-tight">
            {english ? category.nameEn : category.nameEs}
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            {category.products.map((product) => {
              const name = english ? product.nameEn : product.nameEs;

              const description = english
                ? product.descriptionEn
                : product.descriptionEs;

              return (
                <article
                  key={product.id}
                  className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-surface p-3"
                >
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="size-24 shrink-0 rounded-xl bg-raised object-cover"
                      onError={(event) => {
                        event.currentTarget.style.visibility = "hidden";
                      }}
                    />
                  ) : (
                    <div className="flex size-24 shrink-0 items-center justify-center rounded-xl bg-raised">
                      <Icon name="coffee" className="size-8 text-accent" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <h3 className="break-words font-bold">{name}</h3>

                    <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted">
                      {description}
                    </p>

                    <p className="mt-2 font-bold tabular-nums text-accent">
                      {formatQrMoney(product.price, lang)}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}

// ==========================================
// PROGRESO DEL PEDIDO
// ==========================================

function OrderProgress({ status }: { status: CustomerOrder["status"] }) {
  const { s } = useQrText();

  const stages = ["PENDING", "PREPARING", "READY", "DELIVERED"] as const;

  const current = stages.findIndex((stage) => stage === status);

  const color =
    status === "READY"
      ? "bg-violet-700"
      : status === "DELIVERED"
        ? "bg-green-700"
        : status === "PREPARING"
          ? "bg-blue-600"
          : "bg-amber-600";

  return (
    <div className="space-y-3">
      <div className={`rounded-2xl p-4 text-white ${color}`}>
        <div className="flex items-center gap-2">
          <Icon
            name={status === "DELIVERED" ? "check" : "clock"}
            className="size-6"
          />

          <p className="text-lg font-bold">{s.status[status]}</p>
        </div>
      </div>

      <div aria-label={s.status[status]} className="grid grid-cols-4 gap-2">
        {stages.map((stage, index) => (
          <div key={stage}>
            <div
              className={`h-2 rounded-full ${
                index <= current ? "bg-emerald-600" : "bg-raised"
              }`}
            />

            <p className="mt-2 break-words text-[10px] font-medium text-muted sm:text-xs">
              {s.status[stage]}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function CustomerOrderPanel({
  qrToken,
  token,
  revision,
}: {
  qrToken: string;
  token: string;
  revision: number;
}) {
  const { s, lang } = useQrText();

  const english = lang.startsWith("en");

  const qc = useQueryClient();

  const disconnect = useCustomerSessionStore((state) => state.disconnect);
  const queryKey = ["customer-order", qrToken, revision];

  const order = useQuery({
    queryKey,

    queryFn: ({ signal }) => customerApi.getOrder(qrToken, token, signal),

    refetchInterval: 4000,
    refetchOnWindowFocus: true,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

  const unauthorized =
    order.error instanceof CustomerApiError && order.error.status === 401;

  useEffect(() => {
    if (unauthorized) {
      disconnect(token);
    }
  }, [unauthorized, disconnect, token]);

  const request = useMutation({
    mutationFn: (type: CustomerRequestType) =>
      customerApi.sendRequest(qrToken, token, type),

    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey,
        exact: true,
      });
    },

    onError: (error) => {
      if (error instanceof CustomerApiError && error.status === 401) {
        disconnect(token);
      }
    },
  });

  if (order.isPending) {
    return (
      <p className="rounded-2xl border border-line bg-surface p-5 text-muted">
        {s.loading}
      </p>
    );
  }

  if (order.isError) {
    const message = unauthorized
      ? s.sessionExpired
      : order.error instanceof CustomerApiError && order.error.status === 0
        ? s.network
        : s.error;

    return (
      <ErrorBox
        message={message}
        retry={unauthorized ? undefined : () => void order.refetch()}
      />
    );
  }

  const data = order.data;

  const attention = data.pendingRequests.find(
    (item) => item.type === "ATTENTION",
  );

  const bill = data.pendingRequests.find(
    (item) => item.type === "REQUEST_BILL",
  );

  const canRequestBill = data.status === "DELIVERED";

  let requestError = "";

  if (request.isError) {
    const error = request.error;

    if (error instanceof CustomerApiError) {
      if (error.status === 429) {
        requestError =
          error.retryAfter !== null
            ? `${s.cooldown} (${error.retryAfter}s)`
            : s.cooldown;
      } else if (error.status === 409) {
        requestError = s.conflict;
      } else if (error.status === 401) {
        requestError = s.sessionExpired;
      } else if (error.status === 0) {
        requestError = s.network;
      } else {
        requestError = s.error;
      }
    } else {
      requestError = s.error;
    }
  }

  return (
    <section className="space-y-5">
      <OrderProgress status={data.status} />

      <article className="space-y-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{s.myOrder}</h2>

          <button
            type="button"
            onClick={() => void order.refetch()}
            disabled={order.isFetching}
            aria-label={s.refresh}
            className="flex size-10 items-center justify-center rounded-xl border border-line text-muted disabled:opacity-50"
          >
            <Icon name="refresh" />
          </button>
        </div>

        {data.items.length === 0 && (
          <p className="text-sm text-muted">{s.noItems}</p>
        )}

        {data.items.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-3 border-b border-line pb-3"
          >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-raised text-sm font-bold">
              {item.quantity}×
            </div>

            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold">
                {english ? item.nameEn : item.nameEs}
              </p>

              <p className="text-xs text-muted">
                {formatQrMoney(item.unitPrice, lang)}
              </p>
            </div>

            <p className="shrink-0 text-sm font-bold tabular-nums">
              {formatQrMoney(item.subtotal, lang)}
            </p>
          </div>
        ))}

        <div className="rounded-xl bg-canvas p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            {s.total}
          </p>

          <p className="mt-1 text-3xl font-black tabular-nums text-accent">
            {formatQrMoney(data.total, lang)}
          </p>
        </div>
      </article>

      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={request.isPending || !!attention}
          onClick={() => request.mutate("ATTENTION")}
          className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-blue-600 p-4 text-sm font-bold text-white shadow-sm hover:brightness-110 disabled:opacity-60"
        >
          <Icon name="bell" className="size-6" />

          {attention
            ? s.attentionPending
            : request.isPending && request.variables === "ATTENTION"
              ? s.processing
              : s.attention}
        </button>

        <button
          type="button"
          disabled={request.isPending || !canRequestBill || !!bill}
          onClick={() => request.mutate("REQUEST_BILL")}
          className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-emerald-700 p-4 text-sm font-bold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
        >
          <Icon name="receipt" className="size-6" />

          {bill
            ? s.billPending
            : request.isPending && request.variables === "REQUEST_BILL"
              ? s.processing
              : s.bill}
        </button>
      </div>

      {!canRequestBill && (
        <p className="rounded-xl border border-line bg-surface p-3 text-xs text-muted">
          {s.billBlocked}
        </p>
      )}

      {(attention || bill) && (
        <div role="status" className="space-y-3 rounded-xl bg-green-500/10 p-4">
          {[attention, bill].map((pending) =>
            pending ? (
              <div key={pending.type} className="flex items-start gap-2">
                <Icon
                  name="check"
                  className="size-5 shrink-0 text-tone-green"
                />

                <div>
                  <p className="text-sm font-semibold text-tone-green">
                    {pending.type === "ATTENTION"
                      ? s.attentionPending
                      : s.billPending}
                  </p>

                  <p className="mt-1 text-xs text-muted">
                    {pending.status === "CLAIMED" ? s.beingAttended : s.waiting}
                  </p>
                </div>
              </div>
            ) : null,
          )}
        </div>
      )}

      {requestError && <ErrorBox message={requestError} />}

      <button
        type="button"
        onClick={() => disconnect(token)}
        className="min-h-11 w-full rounded-xl border border-line text-xs font-semibold text-muted hover:bg-raised"
      >
        {s.disconnect}
      </button>
    </section>
  );
}

function CustomerTablePage({ qrToken }: { qrToken: string }) {
  const { s } = useQrText();

  const navigate = useNavigate();

  const location = useLocation();

  const session = useCustomerSessionStore((state) => state.session);

  const revision = useCustomerSessionStore((state) => state.revision);

  const connect = useCustomerSessionStore((state) => state.connect);

  const disconnect = useCustomerSessionStore((state) => state.disconnect);

  const [tab, setTab] = useState<"menu" | "order">(
    location.hash || session?.qrToken === qrToken ? "order" : "menu",
  );

  // Capturar el token del fragmento URL,
  // guardarlo y limpiar la direccion.

  useEffect(() => {
    if (!location.hash) return;

    if (window.location.hash !== location.hash) {
      return;
    }

    const token = sessionTokenFromHash(location.hash);

    if (token) {
      connect(qrToken, token);
    } else {
      disconnect();
    }

    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: "",
      },
      {
        replace: true,
      },
    );
  }, [
    qrToken,
    location.hash,
    location.pathname,
    location.search,
    connect,
    disconnect,
    navigate,
  ]);

  const context = useQuery({
    queryKey: ["customer-table", qrToken],

    queryFn: ({ signal }) => customerApi.getTable(qrToken, signal),

    enabled: !location.hash,
    retry: false,
    refetchInterval: 15000,
  });

  // La identidad comercial procede del contexto público de la mesa.
  const branding = (
    context.data as typeof context.data & {
      branding?: BrandIdentity | null;
    }
  )?.branding;
  const brandName = branding?.name?.trim() || "Kodelia Gastro";
  useBrandDocument(branding);

  const connected = !location.hash && session?.qrToken === qrToken;

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-4 pb-8 pt-4 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-action text-on-action">
            <Icon name="coffee" className="size-7" />
          </div>

          <div className="min-w-0">
            <p className="font-bold break-words">{brandName}</p>

            {brandName !== "Kodelia Gastro" && (
              <p className="text-xs text-muted">Kodelia Gastro</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ThemeSwitcher />
          <LanguageSwitcher />
        </div>
      </header>

      {context.isPending ? (
        <p className="mt-6 rounded-2xl border border-line bg-surface p-5 text-muted">
          {s.loading}
        </p>
      ) : context.isError ? (
        <div className="mt-6">
          <ErrorBox
            message={
              context.error instanceof CustomerApiError &&
              context.error.status === 404
                ? s.notFound
                : s.error
            }
            retry={() => void context.refetch()}
          />
        </div>
      ) : (
        <>
          <div className="mt-6 flex items-center gap-2 rounded-xl border border-line bg-surface p-3">
            <Icon name="pin" className="size-5 shrink-0 text-accent" />

            <p className="text-sm font-semibold">
              {context.data.branchName}
              {" · "}
              {s.table} {String(context.data.tableNumber).padStart(2, "0")}
            </p>
          </div>

          <section className="my-6 rounded-3xl bg-action p-5 text-on-action sm:p-7">
            <Icon name="coffee" className="mb-4 size-8" />

            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              {s.hero}
            </h1>

            <p className="mt-2 text-sm opacity-90">{s.heroDescription}</p>
          </section>

          <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-surface p-1.5">
            <button
              type="button"
              aria-pressed={tab === "menu"}
              onClick={() => setTab("menu")}
              className={`min-h-12 rounded-xl px-2 text-sm font-bold ${
                tab === "menu" ? "bg-action text-on-action" : "text-muted"
              }`}
            >
              {s.menu}
            </button>

            <button
              type="button"
              aria-pressed={tab === "order"}
              onClick={() => setTab("order")}
              className={`min-h-12 rounded-xl px-2 text-sm font-bold ${
                tab === "order" ? "bg-action text-on-action" : "text-muted"
              }`}
            >
              {s.myOrder}
            </button>
          </div>

          {tab === "menu" ? (
            <CustomerMenu />
          ) : connected && session ? (
            <CustomerOrderPanel
              key={`${qrToken}-${revision}`}
              qrToken={qrToken}
              token={session.token}
              revision={revision}
            />
          ) : (
            <div className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-center">
              <Icon name="receipt" className="mx-auto size-10 text-accent" />

              <h2 className="text-lg font-bold">{s.menuOnly}</h2>

              <p className="text-sm leading-relaxed text-muted">
                {s.sessionRequired}
              </p>

              {revision > 0 && (
                <p className="text-xs text-muted">{s.sessionExpired}</p>
              )}

              <button
                type="button"
                onClick={() => setTab("menu")}
                className="min-h-11 w-full rounded-xl bg-action px-4 text-sm font-bold text-on-action"
              >
                {s.menu}
              </button>
            </div>
          )}
        </>
      )}

      <footer className="mt-10 border-t border-line py-5 text-center text-xs font-medium text-muted">
        {s.powered}
      </footer>
    </main>
  );
}

export default function CustomerTable() {
  const { qrToken } = useParams();

  const { s } = useQrText();

  if (!isQrToken(qrToken)) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <ErrorBox message={s.notFound} />
      </main>
    );
  }

  return <CustomerTablePage key={qrToken} qrToken={qrToken} />;
}
