export const LANGUAGE_DISMISSAL_KEY = 'rustfs-language-banner-dismissed'

export function shouldOfferChineseSite(language: string) {
  if (!language.toLowerCase().startsWith('zh')) return false
  try {
    return window.localStorage.getItem(LANGUAGE_DISMISSAL_KEY) !== 'true'
  } catch {
    // The language prompt is optional. Never block hydration or privacy choices.
    return false
  }
}

export function rememberLanguageDismissal() {
  try {
    window.localStorage.setItem(LANGUAGE_DISMISSAL_KEY, 'true')
  } catch {
    // The component still dismisses the prompt for the current visit.
  }
}
