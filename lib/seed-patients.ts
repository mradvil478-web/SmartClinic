import { demoPathologiesByPatient } from "./demo-pathologies";
import type { Allergen, Pathology } from "./mock-data";

/**
 * The rest of a patient's dossier — what the record shows beyond the row in "My patients". Filed
 * separately so the panel stays a light list; a record added during the session simply has no
 * entry here and falls back to what the desk typed.
 */
export type PatientFile = {
  /** ISO day of birth */
  born?: string;
  sex?: string;
  /** where the patient lives, as the ordonnance prints it */
  address?: string;
  phone?: string;
  email?: string;
  /** blood group, "A+" … */
  blood?: string;
  allergies?: Allergen[];
  /** what the patient went through — active, or cured */
  pathologies?: Pathology[];
  /** the doctor who follows the patient */
  doctorId?: string;
  /** "Mar 2021" */
  since?: string;
  notes?: string;
};

/** An allergen gets its id as the record creates it, so a list can be edited by id, not by name. */
let allergenSeq = 0;
export const allergen = (
  name: string,
  kind: Allergen["kind"],
  reaction: string,
  since: string,
  doctorId = "m-1",
): Allergen => ({
  id: `al-${++allergenSeq}`,
  name,
  kind,
  reaction,
  since,
  doctorId,
});

export const patientFiles: Record<string, PatientFile> = {
  "p-1": {
    born: "1968-03-14",
    sex: "Femme",
    address: "22 Rue Larhi Ben M'hidi, Constantine",
    phone: "+213 550 12 34 56",
    email: "amira.haddad@gmail.com",
    blood: "A+",
    allergies: [
      allergen("Pénicilline", "allergy", "Éruption cutanée et gonflement", "2021-03-15"),
      allergen(
        "Gluten",
        "intolerance",
        "Réaction non précisée",
        "2026-12-09",
        "m-1",
      ),
    ],
    doctorId: "m-1",
    since: "mars 2021",
    notes: "Metformine 1 000 mg deux fois par jour ; HbA1c à 7,1 %.",
    /* three things she went through: two still running, one cured a long time ago */
    pathologies: [
      {
        id: "pa-1",
        diagnosisId: "DIA-0005",
        name: "Diabète de type 2",
        events: [
          {
            id: "pe-1",
            date: "2019-06-02",
            time: "10:15",
            kind: "diagnosed",
            note: "Glycémie à jeun à 9,4 mmol/L, HbA1c à 8,2 %.",
            doctorId: "m-1",
          },
          {
            id: "pe-2",
            date: "2026-10-19",
            time: "08:40",
            kind: "treated",
            note: "Metformine à 1 000 mg deux fois par jour ; HbA1c ramenée à 7,1 %.",
            doctorId: "m-1",
          },
          { id: "pe-status-1", date: "2026-10-19", time: "08:40", kind: "status-changed", clinicalStatus: "active", note: "Pathologie en cours de suivi.", doctorId: "m-1" },
        ],
      },
      {
        id: "pa-2",
        diagnosisId: "DIA-0001",
        name: "Hypertension essentielle",
        events: [
          {
            id: "pe-3",
            date: "2021-03-14",
            time: "09:05",
            kind: "diagnosed",
            note: "Tension à 148/94 sur trois mesures ; traitement par périndopril instauré.",
            doctorId: "m-1",
          },
          { id: "pe-status-2", date: "2021-03-14", time: "09:05", kind: "status-changed", clinicalStatus: "active", note: "Pathologie en cours de suivi.", doctorId: "m-1" },
        ],
      },
      {
        id: "pa-3",
        diagnosisId: "DIA-0692",
        name: "Appendicite aiguë",
        events: [
          {
            id: "pe-4",
            date: "1998-04-11",
            time: "02:30",
            kind: "diagnosed",
            note: "Hospitalisation durant la nuit, intervention à 06 h 00.",
            doctorId: "m-2",
          },
          {
            id: "pe-5",
            date: "1998-05-02",
            time: "09:00",
            kind: "status-changed",
            clinicalStatus: "resolved",
            note: "Plaie cicatrisée, suivi postopératoire terminé.",
            doctorId: "m-2",
          },
        ],
      },
    ],
  },
  "p-2": {
    born: "1962-07-02",
    sex: "Homme",
    address: "5 Cité des Jardins, Bloc B, Sétif",
    phone: "+213 550 22 45 10",
    email: "lucas.moreau@gmail.com",
    blood: "O+",
    allergies: [],
    doctorId: "m-1",
    since: "janv. 2021",
    notes: "Tension moyenne de 128/82 sous périndopril.",
  },
  "p-3": {
    born: "1995-01-27",
    sex: "Femme",
    address: "14 Rue de la Liberté, Alger",
    phone: "+213 551 33 21 08",
    email: "sofia.rossi@gmail.com",
    blood: "B+",
    allergies: [
      allergen(
        "Acariens",
        "allergy",
        "Rhinite, éternuements le matin",
        "2022-09-15",
      ),
    ],
    doctorId: "m-3",
    since: "sept. 2022",
    notes: "Asthme bien contrôlé ; salbutamol si besoin, débit expiratoire de pointe à 480 L/min.",
    pathologies: [
      {
        id: "pa-4",
        diagnosisId: "DIA-0009",
        name: "Asthme",
        events: [
          {
            id: "pe-6",
            date: "2016-11-03",
            time: "16:40",
            kind: "diagnosed",
            note: "Déclenché par l’effort ; débit expiratoire de pointe à 440 L/min.",
            doctorId: "m-3",
          },
          {
            id: "pe-7",
            date: "2026-09-15",
            time: "09:40",
            kind: "treated",
            note: "Contrôlé par Ventoline seule.",
            doctorId: "m-3",
          },
          { id: "pe-status-4", date: "2026-09-15", time: "09:40", kind: "status-changed", clinicalStatus: "active", note: "Pathologie en cours de suivi.", doctorId: "m-3" },
        ],
      },
    ],
  },
  "p-4": {
    born: "1999-05-09",
    sex: "Femme",
    address: "8 Rue des Oliviers, Béjaïa",
    phone: "+213 551 90 44 12",
    email: "y.kaci@gmail.com",
    blood: "A-",
    allergies: [
      allergen(
        "Ibuprofène",
        "allergy",
        "Respiration sifflante et oppression thoracique",
        "2019-07-15",
      ),
      allergen("Nickel", "intolerance", "Démangeaisons sous une montre", "2023-01-15"),
    ],
    doctorId: "m-1",
    since: "févr. 2023",
    notes: "Deux crises par mois ; sumatriptan dès l’apparition des symptômes.",
  },
  "p-5": {
    born: "1985-08-18",
    sex: "Homme",
    address: "31 Boulevard du 1er Novembre, Sétif",
    phone: "+213 552 66 30 21",
    email: "idris.bensalem@gmail.com",
    blood: "AB+",
    allergies: [],
    doctorId: "m-1",
    since: "juin 2025",
    notes: "Ligament croisé antérieur gauche opéré le 12 juin ; kinésithérapie deux fois par semaine.",
  },
  "p-6": {
    born: "2018-04-03",
    sex: "Homme",
    phone: "+213 553 12 77 64",
    email: "bernard.family@gmail.com",
    blood: "O-",
    allergies: [
      allergen("Laine", "intolerance", "Démangeaisons au contact", "2018-11-15"),
      allergen("Savon parfumé", "intolerance", "Peau rouge et sèche", "2020-03-15"),
    ],
    doctorId: "m-2",
    since: "oct. 2024",
    notes: "Émollient deux fois par jour ; conduite à tenir en cas de poussée communiquée aux parents.",
  },
  "p-7": {
    born: "1955-02-21",
    sex: "Homme",
    phone: "+213 553 48 09 33",
    email: "f.meziane@gmail.com",
    blood: "B-",
    allergies: [
      allergen(
        "Produit de contraste",
        "allergy",
        "Urticaire ; sensation de gorge serrée une fois",
        "2017-02-15",
      ),
    ],
    doctorId: "m-1",
    since: "avr. 2020",
    notes: "Stade 3b ; créatinine à 168 µmol/L, suivi tous les trois mois.",
  },
  "p-8": {
    born: "1992-08-12",
    sex: "Femme",
    phone: "+213 554 21 65 87",
    email: "clara.petit@gmail.com",
    blood: "O+",
    allergies: [
      allergen("Sels de fer", "intolerance", "Nausées et crampes abdominales", "2022-04-15"),
    ],
    doctorId: "m-1",
    since: "nov. 2025",
    notes: "Ferritine à 9 µg/L ; supplémentation en fer par voie orale instaurée, contrôle dans six semaines.",
  },
  "p-9": {
    born: "1981-06-30",
    sex: "Femme",
    phone: "+213 554 77 12 40",
    email: "rania.bouzid@gmail.com",
    blood: "A+",
    allergies: [],
    doctorId: "m-1",
    since: "juil. 2019",
    notes: "Lévothyroxine 75 µg ; TSH à 2,4 mUI/L.",
  },
  "p-10": {
    born: "1974-03-08",
    sex: "Homme",
    phone: "+213 555 09 88 26",
    email: "j.marchand@gmail.com",
    blood: "A-",
    allergies: [],
    doctorId: "m-1",
    since: "mai 2024",
    notes: "Douleur mécanique ; kinésithérapie, réévaluation dans six semaines.",
  },
  "p-11": {
    born: "1997-09-24",
    sex: "Femme",
    phone: "+213 555 61 43 19",
    email: "nadia.zerrouki@gmail.com",
    blood: "B+",
    allergies: [],
    doctorId: "m-1",
    since: "août 2026",
    notes: "Grossesse de 28 semaines ; carnet glycémique à chaque consultation.",
  },
  "p-12": {
    born: "1988-10-05",
    sex: "Homme",
    phone: "+213 556 34 27 90",
    email: "hugo.lefevre@gmail.com",
    blood: "O+",
    allergies: [],
    doctorId: "m-1",
    since: "mars 2023",
    notes: "Oméprazole 20 mg ; disparition des symptômes nocturnes.",
  },
  "p-13": {
    born: "1960-01-16",
    sex: "Femme",
    phone: "+213 556 88 55 02",
    email: "salima.benali@gmail.com",
    blood: "AB-",
    allergies: [],
    doctorId: "m-1",
    since: "oct. 2021",
    notes: "Ostéodensitométrie : T-score −2,6 ; calcium et vitamine D chaque jour.",
  },
  "p-14": {
    born: "2002-07-19",
    sex: "Homme",
    phone: "+213 557 40 11 73",
    email: "t.girard@gmail.com",
    blood: "A+",
    allergies: [allergen("Codéine", "intolerance", "Vomissements", "2021-05-15")],
    doctorId: "m-1",
    since: "janv. 2026",
    notes: "Symptômes épisodiques ; tenue d’un journal des facteurs déclenchants commencée.",
  },
  "p-15": {
    born: "1964-04-27",
    sex: "Femme",
    phone: "+213 557 93 62 15",
    email: "aicha.khemis@gmail.com",
    blood: "O+",
    allergies: [],
    doctorId: "m-3",
    since: "févr. 2020",
    notes: "BPCO de stade GOLD 2 ; technique d’inhalation vérifiée à chaque consultation.",
  },
  "p-16": {
    born: "1969-10-11",
    sex: "Homme",
    phone: "+213 558 17 04 88",
    email: "mehdi.saidi@gmail.com",
    blood: "B+",
    allergies: [],
    doctorId: "m-1",
    since: "déc. 2021",
    notes: "Amlodipine 5 mg ; mesures à domicile autour de 130 mmHg.",
  },
  "p-17": {
    born: "2007-03-02",
    sex: "Femme",
    phone: "+213 558 55 91 30",
    email: "elodie.roux@gmail.com",
    blood: "A+",
    allergies: [
      allergen("Latex", "allergy", "Urticaire et démangeaisons", "2024-06-12"),
    ],
    doctorId: "m-2",
    since: "juin 2024",
    notes: "Eczéma des mains ; dermocorticoïde lors des poussées.",
  },
  "p-18": {
    born: "1965-08-14",
    sex: "Homme",
    phone: "+213 559 22 36 47",
    email: "karim.haddad@gmail.com",
    blood: "O-",
    allergies: [],
    doctorId: "m-1",
    since: "mars 2018",
    notes: "Metformine 850 mg ; dépistage ophtalmologique à prévoir.",
  },
  "p-19": {
    born: "1990-02-09",
    sex: "Femme",
    phone: "+213 559 74 20 58",
    email: "leila.amrani@gmail.com",
    blood: "B+",
    allergies: [
      allergen(
        "Pollen",
        "allergy",
        "Éternuements et démangeaisons oculaires chaque printemps",
        "2019-04-03",
      ),
    ],
    doctorId: "m-3",
    since: "avr. 2022",
    notes: "Symptômes saisonniers ; dose de budésonide augmentée au printemps.",
  },
  "p-20": {
    born: "1982-06-23",
    sex: "Homme",
    phone: "+213 560 11 74 92",
    email: "victor.adam@gmail.com",
    blood: "A-",
    allergies: [],
    doctorId: "m-1",
    since: "août 2025",
    notes: "Ménisque droit opéré ; amplitude articulaire complète retrouvée.",
  },
  "p-21": {
    born: "1978-09-06",
    sex: "Femme",
    phone: "+213 560 63 25 84",
    email: "samira.ouldali@gmail.com",
    blood: "O+",
    allergies: [],
    doctorId: "m-1",
    since: "sept. 2024",
    notes: "Carence en vitamine B12 ; injection trimestrielle.",
  },
  "p-22": {
    born: "1956-05-15",
    sex: "Homme",
    phone: "+213 661 20 47 33",
    email: "paul.mercier@gmail.com",
    blood: "B-",
    allergies: [
      allergen("Sulfamides", "allergy", "Éruption cutanée généralisée", "2015-08-19"),
    ],
    doctorId: "m-1",
    since: "févr. 2019",
    notes: "Fibrillation auriculaire paroxystique ; fréquence cardiaque contrôlée sous apixaban.",
  },
  "p-23": {
    born: "1993-09-28",
    sex: "Femme",
    phone: "+213 661 78 12 06",
    email: "ines.tabet@gmail.com",
    blood: "A+",
    allergies: [],
    doctorId: "m-2",
    since: "juil. 2025",
    notes: "Psoriasis en plaques ; calcipotriol et émollient.",
  },
  "p-24": {
    born: "1971-07-31",
    sex: "Homme",
    phone: "+213 662 45 90 17",
    email: "yacine.brahimi@gmail.com",
    blood: "O+",
    allergies: [
      allergen("Aspirine", "intolerance", "Saignement gastrique constaté une fois", "2016-10-24"),
    ],
    doctorId: "m-1",
    since: "mars 2023",
    notes: "Uricémie à 420 µmol/L ; dose d’allopurinol ajustée.",
  },
};

// Append only to the initial demo files; changes made during a session are never migrated.
for (const [patientId, examples] of Object.entries(demoPathologiesByPatient())) {
  const file = patientFiles[patientId];
  if (file) file.pathologies = [...(file.pathologies ?? []), ...examples];
}
