"use client";
import { useTransition } from "react";
import { exportPromoCsvAction } from "@/app/admin/(protected)/promo-codes/actions";
import { Button } from "@/components/ui/button";

export function ExportCsvButton() {
  const [pending, start] = useTransition();
  const run = () => start(async () => {
    const url = URL.createObjectURL(new Blob([await exportPromoCsvAction()], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `evo-promo-codes-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  });
  return <Button variant="outline" onClick={run} disabled={pending}>{pending ? "Exporting…" : "Export CSV"}</Button>;
}
