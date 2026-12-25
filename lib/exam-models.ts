export type ExamModel = {
  id: string;
  doctorId: string;
  title: string;
  body: string;
};

type Starter = { title: string; body: string };
const general: Starter = {
  title: "General examination",
  body: "General appearance:\nCardiovascular:\nRespiratory:\nAbdomen:\nExtremities:\nOther findings:",
};
const bySpecialty: Record<string, Starter[]> = {
  cardiology: [
    {
      title: "Cardiovascular examination",
      body: "General appearance:\nHeart sounds and rhythm:\nPeripheral pulses:\nJugular venous pressure:\nPeripheral oedema:\nOther findings:",
    },
  ],
  dermatology: [
    {
      title: "Skin examination",
      body: "Sites examined:\nLesion morphology and distribution:\nSkin, hair and nails:\nOther findings:",
    },
  ],
  pulmonology: [
    {
      title: "Respiratory examination",
      body: "General appearance and work of breathing:\nChest inspection and expansion:\nPercussion:\nAuscultation:\nOther findings:",
    },
  ],
};

/** Onefilled prompts only: never insert presumed findings. */
export function examStarters(specialty: string): Starter[] {
  return [...(bySpecialty[specialty.trim().toLowerCase()] ?? []), general];
}
