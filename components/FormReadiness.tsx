import { AlertCircle } from "lucide-react";

/** Compacte les anciens panneaux de prérequis en un repère discret, sans répéter les erreurs de champ. */
export function FormReadiness({ messages }: { messages: (string | undefined | boolean)[] }) {
  const count = messages.filter((message): message is string => typeof message === "string" && Boolean(message.trim())).length;
  if (!count) return null;

  return (
    <p role="status" className="flex min-h-8 items-center gap-2 text-meta leading-[1.4] text-muted-foreground">
      <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-[#8b6514]" />
      <span>{count} point{count > 1 ? "s" : ""} à vérifier avant l’enregistrement</span>
    </p>
  );
}
