// Petits raccourcis pour lire et créer des éléments de la page.

/** Élément de la page. Il est écrit dans nos fichiers HTML, donc toujours présent. */
export const $ = <T extends Element = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
export const $$ = <T extends Element = HTMLElement>(selector: string): T[] => [
  ...document.querySelectorAll<T>(selector),
];
export const $button = (selector: string) => $<HTMLButtonElement>(selector);
export const $input = (selector: string) => $<HTMLInputElement>(selector);
export const $select = (selector: string) => $<HTMLSelectElement>(selector);
export const $dialog = (selector: string) => $<HTMLDialogElement>(selector);

/** Crée un élément avec ses propriétés et son contenu. */
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<Omit<HTMLElementTagNameMap[K], 'style'>> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...children);
  return e;
}

export const distance = (a: number[], b: number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
