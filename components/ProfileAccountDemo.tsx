"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDashboard } from "@/lib/dashboard-context";
import { demoPasswordDigest } from "@/lib/demo-password";
import { MemberAvatar, PHOTO_LIMIT, readPhoto } from "./MemberAvatar";
import type { Member } from "@/lib/mock-data";

/** Commandes réservées au profil actuellement simulé, sans authentification réelle. */
export function ProfileAccountDemo({ member }: { member: Member }) {
  const { state, dispatch } = useDashboard();
  const input = useRef<HTMLInputElement>(null);
  const requestToken = useRef(0);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const saved = state.demoPasswords[member.id];
  const button = "clinical-touch min-h-[40px] rounded-full px-4 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";
  const reset = () => { requestToken.current++; setBusy(false); setOpen(false); setCurrent(""); setNext(""); setConfirmation(""); setError(""); };
  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > PHOTO_LIMIT) { dispatch({type:"toast", text:"Choisissez une image de 8 Mo maximum."}); return; }
    try { const photo = await readPhoto(file); dispatch({type:"memberPhoto", id:member.id, photo}); }
    catch { dispatch({type:"toast", text:"Impossible de lire cette photo. Essayez un fichier JPG ou PNG."}); }
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (next.length < 8 || next.length > 128) { setError("Saisissez 8 à 128 caractères fictifs."); return; }
    if (next !== confirmation) { setError("Les deux nouveaux mots de passe fictifs ne correspondent pas."); return; }
    setBusy(true); setError("");
    const token = ++requestToken.current;
    try {
      if (saved && (await demoPasswordDigest(current, saved.salt)).digest !== saved.digest) { setError("Mot de passe fictif actuel incorrect."); setBusy(false); return; }
      const demoPassword = await demoPasswordDigest(next);
      if (token !== requestToken.current) return;
      dispatch({type:"demoPasswordUpdate", id:member.id, demoPassword}); reset();
    } catch { if (token === requestToken.current) setError("Simulation indisponible dans ce navigateur."); }
    finally { if (token === requestToken.current) setBusy(false); }
  };
  return <div className="rounded-[10px] bg-[#f7f9fb] p-3 md:col-span-2">
    <h3 className="text-[13px] font-semibold text-[#152238]">Photo et mot de passe fictif</h3>
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <MemberAvatar member={member} size={44} />
      <button type="button" onClick={() => input.current?.click()} className={`${button} bg-white ring-1 ring-inset ring-[#cbd3dd]`}>{member.photo ? "Remplacer ma photo" : "Ajouter ma photo"}</button>
      {member.photo && <button type="button" onClick={() => dispatch({type:"memberPhoto", id:member.id})} className={`${button} text-[#9b1c1c] hover:bg-[#fff0ef]`}>Retirer ma photo</button>}
      <input ref={input} type="file" accept="image/*" aria-label="Choisir ma photo" className="hidden" onChange={upload} />
    </div>
    <p className="mt-2 text-[12px] leading-[1.45] text-[#59626e]">La photo reste dans cette session. Seul ce profil peut la modifier dans la démonstration.</p>
    <p className="mt-3 text-[12px] leading-[1.45] text-[#59626e]">Mot de passe fictif : aucune connexion réelle ni protection d’accès. N’utilisez jamais un vrai mot de passe. La simulation disparaît au rechargement.</p>
    {!open ? <button type="button" onClick={() => setOpen(true)} className={`${button} mt-2 bg-white ring-1 ring-inset ring-[#cbd3dd]`}>{saved ? "Modifier mon mot de passe fictif" : "Définir un mot de passe fictif"}</button> : <form onSubmit={submit} className="mt-3 flex max-w-[420px] flex-col gap-2">
      {saved && <label className="text-[12px] font-semibold text-[#344054]">Mot de passe fictif actuel<Input type="password" autoComplete="current-password" required value={current} onChange={e=>setCurrent(e.target.value)} className="mt-1 min-h-[40px]" /></label>}
      <label className="text-[12px] font-semibold text-[#344054]">Nouveau mot de passe fictif<Input type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={next} onChange={e=>setNext(e.target.value)} className="mt-1 min-h-[40px]" /></label>
      <label className="text-[12px] font-semibold text-[#344054]">Confirmer le mot de passe fictif<Input type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={confirmation} onChange={e=>setConfirmation(e.target.value)} className="mt-1 min-h-[40px]" /></label>
      {error && <p role="alert" className="text-[12px] text-[#b42318]">{error}</p>}
      <div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" size={null} onClick={reset} className={button}>Annuler</Button><Button type="submit" size={null} disabled={busy} className={`${button} bg-navy text-white`}>Enregistrer</Button></div>
    </form>}
  </div>;
}
