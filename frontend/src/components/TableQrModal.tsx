import { useEffect, useRef, useState } from "react";

import { QRCodeCanvas } from "qrcode.react";

import { useQrText } from "../i18n/qrTranslations";

import { formatQrDate } from "../utils/qr";

interface Props {
  url: string;
  branchName: string;
  tableNumber: number;
  temporary?: boolean;
  expiresAt?: string;
  onClose: () => void;
}

export default function TableQrModal({
  url,
  branchName,
  tableNumber,
  temporary = false,
  expiresAt,
  onClose,
}: Props) {
  const { s, lang } = useQrText();

  const dialogRef = useRef<HTMLDialogElement>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [notice, setNotice] = useState("");

  const number = String(tableNumber).padStart(2, "0");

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

  const download = () => {
    if (temporary) return;

    const canvas = canvasRef.current;

    if (!canvas) return;

    const link = document.createElement("a");

    link.download = `kodelia-mesa-${number}.png`;

    link.href = canvas.toDataURL("image/png");

    link.click();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);

      setNotice(s.copied);
    } catch {
      setNotice(s.copyError);
    }
  };

  const print = () => {
    if (temporary) return;

    const canvas = canvasRef.current;

    if (!canvas) return;

    const popup = window.open("", "_blank", "width=520,height=650");

    if (!popup) {
      setNotice(s.popupBlocked);
      return;
    }

    popup.opener = null;

    const doc = popup.document;

    doc.title = `Kodelia - ${s.table} ${number}`;

    const style = doc.createElement("style");

    style.textContent = `
      body {
        font-family: Arial, sans-serif;
        margin: 0;
        color: #222;
        background: white;
        text-align: center;
      }

      main {
        width: 85mm;
        margin: 12mm auto;
        padding: 8mm;
        border: 1px solid #ccc;
        border-radius: 12px;
        box-sizing: border-box;
      }

      h1 {
        margin: 0 0 8px;
        font-size: 30px;
      }

      img {
        width: 100%;
        height: auto;
      }

      small {
        color: #555;
      }

      @media print {
        main {
          break-inside: avoid;
        }
      }
    `;

    doc.head.appendChild(style);

    const main = doc.createElement("main");

    const branch = doc.createElement("p");

    branch.textContent = branchName;

    const heading = doc.createElement("h1");

    heading.textContent = `${s.table.toUpperCase()} ${number}`;

    const image = doc.createElement("img");

    image.alt = s.permanent;

    const footer = doc.createElement("small");

    footer.textContent = s.powered;

    const instructions = doc.createElement("p");

    instructions.textContent = s.menu;

    main.append(branch, heading, image, instructions, footer);

    doc.body.replaceChildren(main);

    image.onload = () => {
      popup.focus();
      popup.print();
    };

    image.src = canvas.toDataURL("image/png");
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="table-qr-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-line bg-surface p-5 text-ink shadow-2xl backdrop:bg-black/70 sm:p-7"
    >
      <div className="space-y-5">
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-accent">
              Kodelia Gastro
            </p>

            <h2
              id="table-qr-title"
              className="mt-1 text-xl font-bold sm:text-2xl"
            >
              {temporary ? s.temporary : s.permanent}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={s.close}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line text-xl hover:bg-raised"
          ></button>
        </header>

        <div className="mx-auto my-4 aspect-square w-full max-w-[256px]">
          <QRCodeCanvas
            ref={canvasRef}
            value={url}
            size={512}
            level="M"
            marginSize={4}
            bgColor="#FFFFFF"
            fgColor="#000000"
            style={{
              width: "100%",
              height: "100%",
              aspectRatio: "1 / 1",
              display: "block",
            }}
          />
        </div>

        <p className="text-sm text-muted">
          {temporary ? s.temporaryHint : s.permanentHint}
        </p>

        {temporary && (
          <div className="rounded-xl bg-amber-500/10 p-3 text-sm text-tone-amber">
            <p>{s.privateHint}</p>

            {expiresAt && (
              <p className="mt-2 font-semibold">
                {s.expires}: {formatQrDate(expiresAt, lang)}
              </p>
            )}
          </div>
        )}

        <input
          readOnly
          aria-label={s.copy}
          value={url}
          onFocus={(event) => event.target.select()}
          className="w-full rounded-xl border border-line bg-canvas p-3 text-xs text-muted"
        />

        {notice && (
          <p role="status" className="text-sm text-muted">
            {notice}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void copy()}
            className="col-span-2 min-h-11 rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:bg-raised"
          >
            {s.copy}
          </button>

          {!temporary && (
            <>
              <button
                type="button"
                onClick={download}
                className="min-h-11 rounded-xl bg-blue-600 px-3 py-2 text-sm font-bold text-white hover:brightness-110"
              >
                {s.download}
              </button>

              <button
                type="button"
                onClick={print}
                className="min-h-11 rounded-xl bg-emerald-700 px-3 py-2 text-sm font-bold text-white hover:brightness-110"
              >
                {s.print}
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-11 w-full rounded-xl border border-line text-sm font-semibold text-muted hover:bg-raised"
        >
          {s.close}
        </button>
      </div>
    </dialog>
  );
}
