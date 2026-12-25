"use client";

/** Documentation only: these published values do not change the demo's alert thresholds. */
export function VitalReferenceInformation() {
  return <section aria-labelledby="vital-references-title" className="mt-5 rounded-[10px] border border-[#d9e2ed] bg-white p-4 text-[13px] leading-[1.5] text-[#232c44]">
    <h3 id="vital-references-title" className="font-semibold text-[15px]">Repères scientifiques des constantes</h3>
    <p className="mt-2">Documentation indicative, non validée pour cet outil et non adaptée automatiquement à un patient. Les valeurs dépendent notamment de l’âge, du contexte, de la méthode de mesure et parfois du sexe. Elles ne remplacent pas le jugement clinique.</p>
    <p className="mt-2 font-semibold">Important : ces repères ne modifient pas les alertes existantes du prototype, qui utilisent d’autres seuils adultes de démonstration non validés. Ne pas utiliser pour une décision clinique.</p>
    <h4 className="mt-4 font-semibold">Adulte moyen en bonne santé, au repos</h4>
    <p className="mt-1">La source fournit ces repères pour l’adulte moyen, sans découpage par sexe ; ils ne sont pas des seuils individualisés.</p>
    <dl className="mt-2 grid gap-2 sm:grid-cols-2"><div><dt className="font-semibold">Pouls</dt><dd>60–100 battements/min</dd></div><div><dt className="font-semibold">Fréquence respiratoire</dt><dd>12–18 respirations/min</dd></div><div><dt className="font-semibold">Température</dt><dd>36,5–37,3 °C</dd></div><div><dt className="font-semibold">Tension artérielle</dt><dd>90/60 à 120/80 mmHg</dd></div></dl>
    <p className="mt-2">Source : <a className="underline text-[#234d80]" href="https://medlineplus.gov/ency/article/002341.htm" target="_blank" rel="noopener noreferrer">MedlinePlus, Vital signs</a>. Les conditions de mesure et les différences entre personnes doivent être prises en compte.</p>
    <h4 className="mt-4 font-semibold">Enfants : âge et sexe</h4>
    <p className="mt-1">Pour le poids, les normes de croissance de l’OMS proposent des courbes et tableaux séparés filles/garçons selon l’âge, de la naissance à 5 ans : <a className="underline text-[#234d80]" href="https://www.who.int/tools/child-growth-standards/standards/weight-for-age" target="_blank" rel="noopener noreferrer">consulter les tableaux OMS poids-pour-âge</a>. Ce sont des courbes de croissance, pas une plage universelle de normalité ni une évaluation automatique.</p>
    <p className="mt-2">Pour la tension pédiatrique, l’âge et le sexe ne suffisent pas : la taille et les conditions de mesure interviennent. Aucun seuil pédiatrique automatique n’est fourni ici.</p>
    <h4 className="mt-4 font-semibold">Autres mesures</h4><p className="mt-1">Aucune plage universelle par âge et sexe n’est fournie ici pour les autres constantes. La SpO₂ et la glycémie dépendent notamment du contexte ; le poids et la taille nécessitent des références de croissance ou une interprétation adaptée.</p>
  </section>;
}
