import type { Member } from "./mock-data";

type DisplayMember = Pick<Member, "id" | "name" | "role">;
/** Identité complète pour les données enregistrées et documents, jamais modifiée par l'affichage. */
export function memberFullName(member: DisplayMember, signedInId: string | null = null): string {
  const name = member.role === "doctor" ? member.name.trim().replace(/^dr\.?\s+/i, "") : member.name;
  return `${member.role === "doctor" ? "Dr. " : ""}${name}${member.id === signedInId ? " (Vous)" : ""}`;
}
/** Présentation compacte uniquement ; un nom unique est conservé en entier. */
export function memberDisplayName(member: DisplayMember, signedInId: string | null): string {
  if (member.role !== "doctor") return memberFullName(member, signedInId);
  const parts = member.name.trim().replace(/^dr\.?\s+/i, "").split(/\s+/).filter(Boolean);
  const first = parts.shift() ?? "";
  const initial = Array.from(first)[0]?.toLocaleUpperCase("fr") ?? "";
  const name = parts.length ? `${initial}. ${parts.join(" ")}` : first;
  return `Dr. ${name}${member.id === signedInId ? " (Vous)" : ""}`;
}
