import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ApiError, apiDelete, apiGet, apiPatch, apiPost } from '../../services/api';
import type { AdminCategory, AdminProduct } from '../../types';
import { formatMoney } from '../../utils/format';
import ProductFormModal from './ProductFormModal';
import type { ProductPayload } from './ProductFormModal';

export default function AdminProducts() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const isEn = lang === 'en';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<number | 'all'>('all');
  const [editing, setEditing] = useState<AdminProduct | 'new' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const products = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => apiGet<AdminProduct[]>('/admin/products'),
  });
  const categories = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiGet<AdminCategory[]>('/admin/categories'),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin-products'] });
    qc.invalidateQueries({ queryKey: ['menu'] });
  };

  const save = useMutation({
    mutationFn: (data: ProductPayload) =>
      editing && editing !== 'new'
        ? apiPatch(`/admin/products/${editing.id}`, data)
        : apiPost('/admin/products', data),
    onSuccess: () => {
      setEditing(null);
      setFormError(null);
      refresh();
    },
    onError: () => setFormError(t('admin.products.saveError')),
  });

  const toggle = useMutation({
    mutationFn: (p: AdminProduct) => apiPatch(`/admin/products/${p.id}`, { available: !p.available }),
    onSuccess: refresh,
    onError: () => setNotice(t('admin.products.saveError')),
  });

  const remove = useMutation({
    mutationFn: (id: number) => apiDelete(`/admin/products/${id}`),
    onSuccess: () => {
      setNotice(null);
      refresh();
    },
    onError: (err) =>
      setNotice(
        err instanceof ApiError && err.status === 409
          ? t('admin.products.deleteBlocked')
          : t('admin.products.deleteError'),
      ),
  });

  const list = products.data ?? [];
  const cats = categories.data ?? [];
  const nameOf = (p: AdminProduct) => (isEn ? p.nameEn : p.nameEs);
  const catName = (c: { nameEs: string; nameEn: string }) => (isEn ? c.nameEn : c.nameEs);

  const q = search.trim().toLowerCase();
  const shown = list.filter(
    (p) =>
      (cat === 'all' || p.categoryId === cat) &&
      (!q || p.nameEs.toLowerCase().includes(q) || p.nameEn.toLowerCase().includes(q)),
  );
  const hiddenCount = list.filter((p) => !p.available).length;

  const askDelete = (p: AdminProduct) => {
    if (window.confirm(t('admin.products.confirmDelete', { name: nameOf(p) }))) remove.mutate(p.id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{t('admin.products.title')}</h1>
          <p className="text-muted">
            {t('admin.products.summary', { total: list.length, hidden: hiddenCount })}
          </p>
        </div>
        <button
          onClick={() => {
            setFormError(null);
            setEditing('new');
          }}
          disabled={cats.length === 0}
          className="rounded-full bg-action px-5 py-2 text-sm font-bold text-on-action hover:brightness-110 disabled:opacity-50"
        >
          + {t('admin.products.new')}
        </button>
      </div>

      {/* Búsqueda y filtro por categoría */}
      <div className="space-y-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('admin.products.search')}
          className="w-full rounded-full border border-line bg-surface px-5 py-2.5 text-ink outline-none placeholder:text-muted focus:border-caramelo"
        />
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
          <button
            onClick={() => setCat('all')}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ${
              cat === 'all' ? 'bg-inverse text-on-inverse' : 'bg-overlay/10 text-muted'
            }`}
          >
            {t('all')}
          </button>
          {cats.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ${
                cat === c.id ? 'bg-inverse text-on-inverse' : 'bg-overlay/10 text-muted'
              }`}
            >
              {catName(c)}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-tone-red">{notice}</p>
      )}
      {products.isError && <p className="text-tone-red">{t('admin.products.loadError')}</p>}
      {products.isSuccess && shown.length === 0 && (
        <p className="text-muted">{t('admin.products.empty')}</p>
      )}

      <div className="grid gap-3 xl:grid-cols-2">
        {shown.map((p) => (
          <article
            key={p.id}
            className={`flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition sm:p-4 ${
              p.available ? '' : 'opacity-60'
            }`}
          >
            {p.imageUrl ? (
              <img src={p.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-overlay/5 text-2xl">
                ☕
              </span>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{nameOf(p)}</p>
              <p className="text-xs text-muted">{catName(p.category)}</p>
              <p className="font-bold text-accent">{formatMoney(p.price, lang)}</p>
            </div>

            <div className="flex w-full flex-wrap items-center justify-end gap-2 min-[480px]:w-auto min-[480px]:flex-col min-[480px]:items-end">
              <button
                role="switch"
                aria-checked={p.available}
                aria-label={t('admin.products.toggle')}
                onClick={() => toggle.mutate(p)}
                disabled={toggle.isPending && toggle.variables?.id === p.id}
                className={`relative h-6 w-11 rounded-full transition ${
                  p.available ? 'bg-emerald-500' : 'bg-zinc-600'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
                    p.available ? 'left-5.5' : 'left-0.5'
                  }`}
                />
              </button>
              <span className="text-[11px] text-muted">
                {p.available ? t('admin.products.visible') : t('admin.products.hidden')}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setFormError(null);
                    setEditing(p);
                  }}
                  className="rounded-full bg-overlay/10 px-3 py-1 text-xs font-semibold text-ink hover:bg-overlay/20"
                >
                  ✏️ {t('admin.products.edit')}
                </button>
                <button
                  onClick={() => askDelete(p)}
                  className="rounded-full bg-red-500/15 px-3 py-1 text-xs font-semibold text-tone-red hover:bg-red-500/25"
                >
                  🗑
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {editing && (
        <ProductFormModal
          product={editing === 'new' ? null : editing}
          categories={cats}
          saving={save.isPending}
          error={formError}
          onSave={(data) => save.mutate(data)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
