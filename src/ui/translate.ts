// Langue de la page, donnée par main.ts dans l'adresse. Traduit les textes écrits dans le HTML.
import { EN, lang, setLang, tr } from '../shared/i18n';

export function translatePage(): void {
  setLang(new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'fr');
  if (lang !== 'en') return;
  document.documentElement.lang = lang;
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const node = texts.currentNode as Text;
    const text = node.data.trim();
    if (EN[text]) node.data = node.data.replace(text, EN[text]);
  }
  for (const name of ['title', 'placeholder', 'aria-label'])
    for (const e of document.querySelectorAll(`[${name}]`)) e.setAttribute(name, tr(e.getAttribute(name)!));
}
