/**
 * Speech synthesis, for the waiting-room call-out.
 *
 * Everything is defensive: browsers without a speech engine (headless runs, locked-down
 * kiosks) and browsers that expose the API but have no voice installed must both be silent
 * rather than throw, and one announcement at a time — a second call replaces the first.
 */
type SpeakOptions = {
  lang?: string;
  /** 1 is the engine's default pace; a room reads better a touch slower */
  rate?: number;
  onError?: () => void;
};

export function speak(
  text: string,
  { lang = "fr-FR", rate = 0.95, onError }: SpeakOptions = {},
): boolean {
  if (typeof window === "undefined") return false;
  const synth = window.speechSynthesis;
  const Utterance = window.SpeechSynthesisUtterance;
  if (!synth || !Utterance) return false;

  try {
    synth.cancel();
    const utterance = new Utterance(text);
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.onerror = (event) => { if (event.error !== "canceled" && event.error !== "interrupted") onError?.(); };
    const voices = synth.getVoices?.() ?? [];
    const voice =
      voices.find((candidate) => candidate.lang === lang) ??
      voices.find((candidate) => candidate.lang?.startsWith(lang.slice(0, 2)));
    if (voice) utterance.voice = voice;
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
