/**
 * Plats för uppgifter som ägaren av Marginalkoll måste fylla i.
 *
 * VIKTIGT: Kontrollera e-postadressen innan sidan publiceras. Den används i
 * kontaktformuläret och i alla "Kontakta oss"-länkar. Formuläret öppnar
 * besökarens e-postprogram – det finns ingen server som tar emot det.
 *
 * Adressen sätts antingen med miljövariabeln VITE_CONTACT_EMAIL vid bygget
 * (t.ex. i Netlify/Cloudflare) eller genom att ändra DEFAULT_CONTACT_EMAIL här.
 * `npm run build` varnar så länge platshållaren används.
 */
const DEFAULT_CONTACT_EMAIL = 'kontakt@marginalkoll.se'

export const CONTACT_EMAIL: string = import.meta.env.VITE_CONTACT_EMAIL?.trim() || DEFAULT_CONTACT_EMAIL

/** Valfritt telefonnummer. Lämna tomt för att dölja det på sidan. */
export const CONTACT_PHONE: string = ''

export const PRODUCT_NAME = 'Marginalkoll'

export function mailtoUrl(subject: string, body = ''): string {
  const params = new URLSearchParams()
  params.set('subject', subject)
  if (body) params.set('body', body)
  // URLSearchParams kodar mellanslag som "+", vilket många e-postprogram visar bokstavligt.
  return `mailto:${CONTACT_EMAIL}?${params.toString().replace(/\+/g, '%20')}`
}
