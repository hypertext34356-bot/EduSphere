export {};

const element = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;

const hideButton = element<HTMLButtonElement>("hide-dock");
const showButton = element<HTMLButtonElement>("show-dock");
const more = element<HTMLDivElement>("more");

function setFocusMode(on: boolean): void {
  document.body.classList.toggle("focus", on);
  showButton.hidden = !on;
}

function closeMore(): void {
  if (more.matches(":popover-open")) more.hidePopover();
}

hideButton.addEventListener("click", () => {
  closeMore();
  setFocusMode(true);
});

showButton.addEventListener("click", () => setFocusMode(false));

// Close the menu after choosing an action.
["save", "open", "rename-page", "delete-page"].forEach(id =>
  element(id).addEventListener("click", closeMore));

element("graph-form").addEventListener("submit", closeMore);
