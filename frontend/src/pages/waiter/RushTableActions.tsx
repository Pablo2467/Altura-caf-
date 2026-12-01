import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useTranslation } from "react-i18next";
import { apiPost } from "../../services/api";
import Icon from "../../components/Icon";

type RequestType = "ATTENTION" | "REQUEST_BILL";

interface Props {
  tableId: number;
}

export default function RushTableActions({ tableId }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const request = useMutation({
    mutationFn: (type: RequestType) =>
      apiPost(`/rush/tables/${tableId}/request`, { type }),

    onSuccess: () => qc.invalidateQueries({ queryKey: ["rush"] }),
  });

  return (
    <section className="kg-ops mb-5 rounded-2xl border border-line bg-surface p-4">
      <div className="mb-4 flex items-start gap-3">
        <span className="kg-gold kg-play-icon size-11">
          <Icon name="bell" className="size-6" />
        </span>

        <div className="min-w-0">
          <h2 className="font-bold">{t("rush.manualRequests")}</h2>

          <p className="mt-1 text-xs text-muted">{t("rush.manualHint")}</p>
        </div>
      </div>

      <div className="grid gap-3 pb-1 sm:grid-cols-2">
        <button
          type="button"
          disabled={request.isPending}
          onClick={() => request.mutate("ATTENTION")}
          className="kg-preparing kg-play-action min-h-12 gap-2 rounded-xl px-3 py-3 text-sm"
        >
          <Icon name="staff" className="size-5" />

          {request.isPending && request.variables === "ATTENTION"
            ? t("premium.processing")
            : t("rush.registerAttention")}
        </button>

        <button
          type="button"
          disabled={request.isPending}
          onClick={() => request.mutate("REQUEST_BILL")}
          className="kg-pending kg-play-action min-h-12 gap-2 rounded-xl px-3 py-3 text-sm"
        >
          <Icon name="receipt" className="size-5" />

          {request.isPending && request.variables === "REQUEST_BILL"
            ? t("premium.processing")
            : t("rush.registerBill")}
        </button>
      </div>

      {request.isSuccess && (
        <p role="status" className="mt-3 text-sm font-semibold text-tone-green">
          {t("rush.requestSuccess")}
        </p>
      )}

      {request.isError && (
        <p role="alert" className="mt-3 text-sm font-semibold text-tone-red">
          {t("rush.error")}
        </p>
      )}
    </section>
  );
}
