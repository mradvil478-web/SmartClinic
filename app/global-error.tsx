"use client";

/** Dernier filet : une erreur du layout racine, sans feuille de style de l’application. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="fr">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#edeff3", color: "#232c44" }}>
        <main role="alert" style={{ display: "grid", minHeight: "100dvh", placeItems: "center", padding: 16 }}>
          <section style={{ maxWidth: 520, background: "#fff", borderRadius: 14, padding: 20, border: "1px solid #e4e9f0" }}>
            <h1 style={{ margin: 0, fontSize: 17, fontWeight: 500 }}>SmartClinic n’a pas pu démarrer</h1>
            <p style={{ marginTop: 8, fontSize: 13, lineHeight: 1.5, color: "#59626e" }}>
              Rechargez la page pour reprendre la démonstration. Les données de session non enregistrées seront perdues.
              {error.digest ? ` Référence technique : ${error.digest}.` : ""}
            </p>
            <button type="button" onClick={reset} style={{ marginTop: 14, minHeight: 40, borderRadius: 999, border: 0, background: "#232c44", color: "#fff", padding: "8px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
              Recharger
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
