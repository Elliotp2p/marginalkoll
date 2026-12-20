import { useState, type FormEvent } from 'react'
import { CONTACT_EMAIL, CONTACT_PHONE, mailtoUrl } from '../../config'
import { Icon } from '../Icon'
import { Reveal } from './Reveal'

export function ContactSection() {
  const [form, setForm] = useState({ name: '', company: '', phone: '', size: '', message: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [opened, setOpened] = useState(false)

  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!form.name.trim()) next.name = 'Fyll i ert namn.'
    if (!form.company.trim()) next.company = 'Fyll i företagets namn.'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    const body = [
      form.message.trim() || 'Hej! Vi är intresserade av Marginalkoll.',
      '',
      `Namn: ${form.name.trim()}`,
      `Företag: ${form.company.trim()}`,
      form.size ? `Antal anställda: ${form.size}` : '',
      form.phone.trim() ? `Telefon: ${form.phone.trim()}` : '',
    ]
      .filter((l, i) => l !== '' || i === 1)
      .join('\n')
    window.location.href = mailtoUrl(`Marginalkoll – ${form.company.trim()}`, body)
    setOpened(true)
  }

  return (
    <section className="section contact" id="kontakt">
      <div className="container contact__inner">
        <Reveal className="contact__copy">
          <p className="eyebrow">Kontakt</p>
          <h2 className="section-title">Prata med oss</h2>
          <p className="section-lead">
            Vill ni vara med i piloten, se en genomgång av demon eller ställa en fråga? Skriv några rader så hör vi av oss.
          </p>
          <ul className="contact__direct">
            <li>
              <Icon name="mail" size={18} />
              <a href={mailtoUrl('Fråga om Marginalkoll')}>{CONTACT_EMAIL}</a>
            </li>
            {CONTACT_PHONE && (
              <li>
                <Icon name="info" size={18} />
                <a href={`tel:${CONTACT_PHONE.replace(/\s/g, '')}`}>{CONTACT_PHONE}</a>
              </li>
            )}
          </ul>
        </Reveal>
        <Reveal className="contact__form-wrap" delay={80}>
          <form className="contact-form" onSubmit={submit} noValidate>
            <div className="form-grid form-grid--2">
              <label className="field">
                <span className="field__label">Namn *</span>
                <input
                  className={`input${errors.name ? ' is-invalid' : ''}`}
                  value={form.name}
                  onChange={(e) => set('name')(e.target.value)}
                  autoComplete="name"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? 'err-name' : undefined}
                />
                {errors.name && <span id="err-name" className="field-error">{errors.name}</span>}
              </label>
              <label className="field">
                <span className="field__label">Företag *</span>
                <input
                  className={`input${errors.company ? ' is-invalid' : ''}`}
                  value={form.company}
                  onChange={(e) => set('company')(e.target.value)}
                  autoComplete="organization"
                  aria-invalid={!!errors.company}
                  aria-describedby={errors.company ? 'err-company' : undefined}
                />
                {errors.company && <span id="err-company" className="field-error">{errors.company}</span>}
              </label>
              <label className="field">
                <span className="field__label">Telefon (valfritt)</span>
                <input className="input" type="tel" value={form.phone} onChange={(e) => set('phone')(e.target.value)} autoComplete="tel" />
              </label>
              <label className="field">
                <span className="field__label">Antal anställda (valfritt)</span>
                <select className="input" value={form.size} onChange={(e) => set('size')(e.target.value)}>
                  <option value="">Välj</option>
                  <option>1–9</option>
                  <option>10–49</option>
                  <option>50–249</option>
                  <option>250 eller fler</option>
                </select>
              </label>
            </div>
            <label className="field">
              <span className="field__label">Meddelande</span>
              <textarea
                className="input"
                rows={4}
                value={form.message}
                onChange={(e) => set('message')(e.target.value)}
                placeholder="T.ex. hur ni följer upp projekt i dag och vad ni vill veta mer om."
              />
            </label>
            <button type="submit" className="btn btn--primary btn--lg">
              <Icon name="mail" size={18} /> Skriv meddelandet i e-post
            </button>
            <p className="muted small" role="status">
              {opened
                ? 'Ert e-postprogram bör ha öppnats med meddelandet ifyllt. Öppnades inget? Skriv direkt till ' + CONTACT_EMAIL + '.'
                : 'Formuläret öppnar ert e-postprogram med meddelandet ifyllt. Inget skickas förrän ni trycker på skicka där.'}
            </p>
          </form>
        </Reveal>
      </div>
    </section>
  )
}
