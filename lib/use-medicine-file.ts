"use client";
import { useEffect, useMemo, useState } from "react";
import { ACTIVE_MEDICINE_SOURCE_SHA256, isActiveFileMedicine } from "./active-medicine-policy";
import { type MedicineFile, type MedicineFileEntry } from "./medicine-file";

export function medicineFileName(item: MedicineFileEntry): string {
  return [item.brand, item.dci && `DCI ${item.dci}`, item.dosage, item.form, item.packaging].filter(Boolean).join(" · ");
}

/** Read the supplied file once per mounted view; file status is not regulatory verification. */
export function useMedicineFile() {
  const [file, setFile] = useState<MedicineFile | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    fetch("/data/medicaments-product.json", { signal: abort.signal }).then(r => { if (!r.ok) throw new Error("file"); return r.json() as Promise<MedicineFile>; }).then(data => {
      if (!Array.isArray(data.products) || data.sha256 !== ACTIVE_MEDICINE_SOURCE_SHA256) throw new Error("catalogue non synchronisé");
      setFile(data);
    }).catch(() => { if (!abort.signal.aborted) setError(true); });
    return () => abort.abort();
  }, []);
  const products = useMemo(() => (file?.products ?? []).filter(item => item.availability === "active" && isActiveFileMedicine(`csv:${item.id}`)).map(item => ({
    id: `csv:${item.id}`, name: medicineFileName(item), container: undefined,
    brand: item.brand,
    searchFields: [item.dci, item.dci_base_key, item.dosage, item.form, item.packaging, item.lab, item.reg_no],
    meta: `Actif selon le fichier · ${item.lab || "laboratoire non renseigné"} · date de fin indiquée : ${item.date_end || "non renseignée"}`,
  })), [file]);
  return { products, fileProducts: file?.products ?? [], loading: !file && !error, error };
}
