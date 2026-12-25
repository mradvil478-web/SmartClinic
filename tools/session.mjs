/** L’application s’ouvre directement sur le compte de démonstration du médecin responsable. */
export async function enterApp(page) {
  await page.waitForSelector('nav[aria-label="Navigation principale"]');
  await new Promise((r) => setTimeout(r, 250));
  return true;
}
