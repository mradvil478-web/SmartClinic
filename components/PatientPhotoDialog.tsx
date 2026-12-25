"use client";

import { useEffect, useRef, useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import type { Patient } from "@/lib/mock-data";
import { Modal } from "./Modal";
import { useDiscardChanges } from "./DiscardChangesDialog";
import { PHOTO_LIMIT, readPhoto } from "./MemberAvatar";
import { PatientAvatar } from "./PatientAvatar";

const button =
  "clinical-touch min-h-[40px] cursor-pointer rounded-full bg-[#f1f4f8] px-[12px] py-[7px] font-text text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";
export function PatientPhotoDialog({
  patient,
  onClose,
}: {
  patient: Patient;
  onClose: () => void;
}) {
  const { dispatch } = useDashboard();
  const [photo, setPhoto] = useState(patient.photo);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useRef(true);
  const sequence = useRef(0);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      sequence.current++;
    };
  }, []);
  const choose = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const current = ++sequence.current;
    setError("");
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type)) {
      setError("Choisissez une image JPG, PNG ou WebP.");
      setBusy(false);
      return;
    }
    if (file.size > PHOTO_LIMIT) {
      setError("Choisissez une image de 8 Mo maximum.");
      setBusy(false);
      return;
    }
    setBusy(true);
    try {
      const result = await readPhoto(file);
      if (active.current && sequence.current === current) setPhoto(result);
    } catch {
      if (active.current && sequence.current === current)
        setError(
          "Impossible de lire cette image. Choisissez un autre fichier JPG, PNG ou WebP.",
        );
    } finally {
      if (active.current && sequence.current === current) setBusy(false);
    }
  };
  const changed = photo !== patient.photo;
  const { requestClose, dialog: discardDialog } = useDiscardChanges(changed || busy, onClose);
  return (
    <><Modal
      open
      onClose={requestClose}
      labelledBy="patient-photo-title"
      title="Photo du patient"
      subtitle={`${patient.name} · ${patient.mrn}`}
      footer={
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
          <button type="button" className={button} onClick={requestClose}>
            Annuler
          </button>
          <button
            type="button"
            disabled={!changed || busy}
            className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-navy px-[12px] py-[7px] font-text text-[13px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] disabled:cursor-not-allowed disabled:opacity-40"
            onClick={() => {
              if (!changed || busy) return;
              dispatch({ type: "patientPhoto", patientId: patient.id, photo });
              onClose();
            }}
          >
            Enregistrer la photo
          </button>
        </div>
      }
    >
      <div className="px-[20px] py-[16px]">
        <div className="flex flex-wrap items-center gap-[12px]">
          <PatientAvatar patient={{ id: patient.id, name: patient.name, photo }} size={64} />
          <div className="min-w-0 flex-1">
            <p className="font-text text-[12px] font-semibold text-[#232c44]">
              {photo ? "Aperçu de la photo" : "Aucune photo"}
            </p>
            <p className="mt-[4px] font-text text-[13px] leading-[1.5] text-[#59626e]">
              JPG, PNG ou WebP, 8 Mo maximum. L’image est recadrée au centre.
            </p>
          </div>
        </div>
        <div className="mt-[12px] flex flex-wrap items-center gap-[8px]">
          <label
            className={
              button +
              " inline-flex focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#232c44]"
            }
          >
            {photo ? "Choisir une autre photo" : "Choisir une photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={choose}
              className="sr-only"
            />
          </label>
          {photo && (
            <button
              type="button"
              className={button}
              onClick={() => {
                sequence.current++;
                setBusy(false);
                setPhoto(undefined);
                setError("");
              }}
            >
              Supprimer la photo
            </button>
          )}
        </div>
        {busy && (
          <p
            role="status"
            className="mt-[8px] font-text text-[13px] text-[#59626e]"
          >
            Préparation de la photo…
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mt-[8px] font-text text-[13px] text-[#a83232]"
          >
            {error}
          </p>
        )}
        <p className="mt-[12px] rounded-[8px] bg-[#f7f9fb] px-[10px] py-[9px] font-text text-[13px] leading-[1.5] text-[#59626e]">
          N’ajoutez une photo qu’avec l’autorisation appropriée du patient. Les photos ne sont conservées que pendant cette session de démonstration et ne constituent pas une preuve d’identité. Vérifiez l’identité selon la procédure habituelle du cabinet.
        </p>
      </div>
    </Modal>{discardDialog}</>
  );
}
