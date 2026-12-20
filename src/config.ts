/**
 * Plats för uppgifter som ägaren av Marginalkoll måste fylla i.
 *
 * VIKTIGT: Kontrollera e-postadressen innan sidan publiceras. Den används i
 * kontaktformuläret och i alla "Kontakta oss"-länkar. Formuläret öppnar
 * besökarens e-postprogram – det finns ingen server som tar emot det.
 */
export const CONTACT_EMAIL = 'kontakt@marginalkoll.se'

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
