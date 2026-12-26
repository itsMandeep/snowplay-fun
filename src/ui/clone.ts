/** A fresh copy of the first element in a template of the page. */
export function clone(id: string) {
  const template = document.querySelector<HTMLTemplateElement>(id);
  const node = template?.content.firstElementChild?.cloneNode(true);
  return node instanceof HTMLElement ? node : undefined;
}
