/** Small DOM helpers shared by the model viewers. */

export function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

export function setHidden(id, hidden) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle("hidden", Boolean(hidden));
}

export function setClassActive(id, active, className = "active") {
  const el = document.getElementById(id);
  if (el) el.classList.toggle(className, Boolean(active));
}

export function createIndicatorChip(container, label, { warn = false } = {}) {
  const chip = document.createElement("div");
  chip.className = "chip";
  const dot = document.createElement("span");
  dot.className = "dot";
  if (warn) dot.classList.add("warn");
  const text = document.createElement("span");
  text.textContent = label;
  chip.append(dot, text);
  container.appendChild(chip);
  return { chip, dot };
}
