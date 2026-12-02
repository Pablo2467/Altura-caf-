
import {
  useEffect,
  useRef,
  useState,
} from 'react';

import type { FormEvent } from 'react';

import { useTranslation } from 'react-i18next';

import type { StaffMember } from '../../types';

// ==========================================
// TIPOS
// ==========================================

export type StaffAction =
  | 'activate'
  | 'deactivate'
  | 'archive'
  | 'restore'
  | 'delete';

interface Props {
  member: StaffMember;
  action: StaffAction;
  saving: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

// ==========================================
// ESTILOS POR ACCION
// ==========================================

const STYLES: Record<
  StaffAction,
  {
    symbol: string;
    icon: string;
    button: string;
    warning: string;
  }
> = {
  activate: {
    symbol: '+',
    icon: 'bg-emerald-600/15 text-tone-green',
    button: 'bg-emerald-700 text-white',
    warning: 'bg-emerald-600/10 text-tone-green',
  },

  deactivate: {
    symbol: '!',
    icon: 'bg-amber-500/15 text-tone-amber',
    button: 'bg-amber-500 text-amber-950',
    warning: 'bg-amber-500/10 text-tone-amber',
  },

  archive: {
    symbol: '↓',
    icon: 'bg-amber-500/15 text-tone-amber',
    button: 'bg-amber-700 text-white',
    warning: 'bg-amber-500/10 text-tone-amber',
  },

  restore: {
    symbol: '↶',
    icon: 'bg-blue-500/15 text-tone-blue',
    button: 'bg-blue-600 text-white',
    warning: 'bg-blue-500/10 text-tone-blue',
  },

  delete: {
    symbol: '×',
    icon: 'bg-red-500/15 text-tone-red',
    button: 'bg-red-700 text-white',
    warning: 'bg-red-500/10 text-tone-red',
  },
};

// ==========================================
// MODAL
// ==========================================

export default function StaffActionModal({
  member,
  action,
  saving,
  error,
  onConfirm,
  onClose,
}: Props) {
  const { t } = useTranslation();

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const [confirmation, setConfirmation] =
    useState('');

  const style = STYLES[action];

  const isDelete = action === 'delete';

  const confirmationWord =
    t('admin.staff.deleteWord');

  const confirmed =
    !isDelete ||
    confirmation === confirmationWord;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();

    if (saving || !confirmed) {
      return;
    }

    onConfirm();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="staff-action-title"
      aria-describedby="staff-action-description"
      onCancel={(event) => {
        event.preventDefault();

        if (!saving) {
          onClose();
        }
      }}
      className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/70"
    >
      <form
        onSubmit={submit}
        className="space-y-5 p-5 sm:p-7"
      >
        <div
          aria-hidden="true"
          className={`flex size-14 items-center justify-center rounded-2xl text-3xl font-bold ${style.icon}`}
        >
          {style.symbol}
        </div>

        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-widest text-accent">
            Kodelia Gastro
          </p>

          <h2
            id="staff-action-title"
            className="text-2xl font-bold tracking-tight"
          >
            {t(`admin.staff.action.${action}.title`)}
          </h2>

          <p
            id="staff-action-description"
            className="mt-3 text-sm leading-relaxed text-muted"
          >
            {t(
              `admin.staff.action.${action}.description`,
              {
                name: member.name,
              },
            )}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-canvas p-3">
          <p className="font-semibold">
            {member.name}
          </p>

          <p className="break-all text-xs text-muted">
            {member.email}
          </p>

          <p className="mt-2 text-xs font-medium text-accent">
            {member.branch?.name ??
              t('admin.staff.unassigned')}
          </p>
        </div>

        <div
          className={`rounded-xl p-3 text-sm leading-relaxed ${style.warning}`}
        >
          {t(
            `admin.staff.action.${action}.warning`,
          )}
        </div>

        {isDelete && (
          <label className="block space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">
              {t('admin.staff.deletePrompt', {
                word: confirmationWord,
              })}
            </span>

            <input
              value={confirmation}
              onChange={(event) =>
                setConfirmation(
                  event.target.value,
                )
              }
              placeholder={confirmationWord}
              autoComplete="off"
              spellCheck={false}
              disabled={saving}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-3 text-ink outline-none focus:border-red-500"
            />
          </label>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-red-500/10 p-3 text-sm text-tone-red"
          >
            {error}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-line px-4 py-3 text-sm font-semibold text-muted hover:bg-raised disabled:opacity-50"
          >
            {t('admin.staff.cancel')}
          </button>

          <button
            type="submit"
            disabled={saving || !confirmed}
            className={`rounded-xl px-4 py-3 text-sm font-bold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 ${style.button}`}
          >
            {saving
              ? t('admin.staff.saving')
              : t(
                  `admin.staff.action.${action}.button`,
                )}
          </button>
        </div>
      </form>
    </dialog>
  );
}
