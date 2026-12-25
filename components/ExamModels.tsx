"use client";
import { EmptyState } from "./EmptyState";
import { FormReadiness } from "./FormReadiness";

import { useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { examStarters, type ExamModel } from "@/lib/exam-models";
import { Modal } from "./Modal";

const button =
  "clinical-touch min-h-[40px] cursor-pointer rounded-full bg-white px-[10px] py-[6px] font-text text-[13px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#dce3eb] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";
const field =
  "w-full min-h-[40px] rounded-[8px] bg-white px-[10px] py-[8px] font-text text-[16px] sm:text-[13px] text-[#232c44] ring-1 ring-inset ring-[#dce3eb] focus:outline-none focus:ring-2 focus:ring-[#232c44]";

export function ExamModels({
  doctorId,
  specialty,
}: {
  doctorId: string;
  specialty: string;
}) {
  const { state, dispatch } = useDashboard();
  const [editor, setEditor] = useState<{
    id?: string;
    title: string;
    body: string;
  } | null>(null);
  const [remove, setRemove] = useState<ExamModel | null>(null);
  const [error, setError] = useState("");
  const models = state.examModels.filter((item) => item.doctorId === doctorId);
  const editable =
    state.signedInId === doctorId &&
    state.members.some(
      (member) => member.id === doctorId && member.role === "doctor",
    );
  const openEditor = (draft: { id?: string; title: string; body: string }) => {
    setError("");
    setEditor(draft);
  };
  const readiness = editor ? [!editor.title.trim() && "Saisissez le nom du modèle.", !editor.body.trim() && "Saisissez le texte de l’examen.", models.some(model => model.id !== editor.id && model.title.toLocaleLowerCase() === editor.title.trim().toLocaleLowerCase()) && "Un modèle portant ce nom existe déjà."] : [];
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editor) return;
    const title = editor.title.trim(),
      body = editor.body.trim();
    if (!title || !body) {
      setError("Saisissez un nom et le texte de l’examen.");
      return;
    }
    if (
      models.some(
        (model) =>
          model.id !== editor.id &&
          model.title.toLocaleLowerCase() === title.toLocaleLowerCase(),
      )
    ) {
      setError("Un modèle portant ce nom existe déjà.");
      return;
    }
    dispatch({
      type: "examModelSave",
      model: {
        id: editor.id ?? `exam-${crypto.randomUUID()}`,
        doctorId,
        title,
        body,
      },
    });
    setEditor(null);
  };
  return (
    <section
      className="rounded-[10px] bg-[#f7f9fb] px-[13px] py-[12px]"
      aria-label="Modèles d’examen clinique"
    >
      <div className="flex flex-wrap items-center gap-[8px]">
        <div className="min-w-0 flex-1">
          <h3 className="font-text text-[12px] font-semibold text-[#0b1020]">
            Modèles d’examen clinique
          </h3>
          <p className="mt-[4px] font-text text-[12px] leading-[1.5] text-[#59626e]">
            Textes réutilisables pour les consultations · {specialty}
          </p>
        </div>
        {editable && (
          <button
            type="button"
            className={button}
            onClick={() => openEditor({ title: "", body: "" })}
          >
            Nouveau modèle
          </button>
        )}
      </div>
      <p className="mt-[8px] font-text text-[12px] leading-[1.5] text-[#59626e]">
        Commencez avec une suggestion liée à la spécialité ou rédigez votre propre texte. Les suggestions ne contiennent aucun constat ; relisez et complétez chaque modèle pour le patient. Les modèles sont conservés uniquement pendant cette session.
      </p>
      <h4 className="mt-[12px] font-text text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">
        Suggestions de départ
      </h4>
      <div className="mt-[6px] flex flex-wrap gap-[6px]">
        {examStarters(specialty).map((starter) => (
          <button
            key={starter.title}
            type="button"
            disabled={!editable}
            className={
              button + " disabled:cursor-not-allowed disabled:opacity-50"
            }
            onClick={() => openEditor(starter)}
          >
            Utiliser la suggestion « {starter.title} »
          </button>
        ))}
      </div>
      <h4 className="mt-[13px] font-text text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">
        Vos modèles · {models.length}
      </h4>
      {models.length === 0 ? (
        <EmptyState compact className="mt-[6px]" title="Aucun modèle d’examen" description="Aucun modèle d’examen enregistré pour le moment." />
      ) : (
        <ul className="mt-[6px] flex flex-col gap-[6px]">
          {models.map((model) => (
            <li
              key={model.id}
              className="flex flex-wrap items-start gap-[8px] rounded-[8px] bg-white px-[11px] py-[9px] ring-1 ring-inset ring-[#e4e9f0]"
            >
              <div className="min-w-[150px] flex-1">
                <p className="break-words font-text text-[13px] font-semibold text-[#0b1020]">
                  {model.title}
                </p>
                <p className="mt-[3px] whitespace-pre-wrap break-words font-text text-[12px] leading-[1.4] text-[#5c6571]">
                  {model.body}
                </p>
              </div>
              {editable && (
                <>
                  <button
                    type="button"
                    className={button}
                    onClick={() => openEditor(model)}
                  >
                    Modifier<span className="sr-only"> {model.title}</span>
                  </button>
                  <button
                    type="button"
                    className={button}
                    onClick={() => setRemove(model)}
                  >
                    Supprimer<span className="sr-only"> {model.title}</span>
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <Modal
        touchClose
        open={!!editor}
        onClose={() => setEditor(null)}
        labelledBy="exam-model-editor"
        title={editor?.id ? "Modifier le modèle d’examen" : "Nouveau modèle d’examen"}
        subtitle="Utilisez les suggestions ou votre propre texte. N’incluez aucune information propre à un patient dans un modèle réutilisable."
        onSubmit={save}
        footer={
          <>
            <button
              type="button"
              className={button}
              onClick={() => setEditor(null)}
            >
              Annuler
            </button>
            <button type="submit" disabled={readiness.some(Boolean)} className={`${button} disabled:cursor-not-allowed disabled:opacity-50`}>
              Enregistrer modèle
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-[12px] px-[20px] py-[16px]">
          <FormReadiness messages={readiness} />
          <label className="font-text text-[13px] font-semibold text-[#232c44]">
            Nom du modèle
            <input
              data-autofocus
              className={field + " mt-[5px]"}
              maxLength={100}
              value={editor?.title ?? ""}
              onChange={(e) =>
                setEditor(
                  (current) => current && { ...current, title: e.target.value },
                )
              }
            />
          </label>
          <label className="font-text text-[13px] font-semibold text-[#232c44]">
            Texte de l’examen
            <textarea
              className={field + " mt-[5px] min-h-[180px] resize-y"}
              maxLength={5000}
              value={editor?.body ?? ""}
              onChange={(e) =>
                setEditor(
                  (current) => current && { ...current, body: e.target.value },
                )
              }
            />
          </label>
          {error && (
            <p role="alert" className="font-text text-[13px] text-[#a83232]">
              {error}
            </p>
          )}
        </div>
      </Modal>
      <Modal
        touchClose
        open={!!remove}
        onClose={() => setRemove(null)}
        labelledBy="exam-model-delete"
        title="Supprimer le modèle d’examen ?"
        subtitle="Les notes de consultation existantes ne seront pas modifiées."
        footer={
          <>
            <button
              type="button"
              className={button}
              onClick={() => setRemove(null)}
            >
              Annuler
            </button>
            <button
              type="button"
              className={button}
              onClick={() => {
                if (remove)
                  dispatch({ type: "examModelRemove", id: remove.id });
                setRemove(null);
              }}
            >
              Supprimer modèle
            </button>
          </>
        }
      >
        <p className="break-words px-[20px] py-[16px] font-text text-[12px] text-[#232c44]">
          {remove?.title}
        </p>
      </Modal>
    </section>
  );
}
