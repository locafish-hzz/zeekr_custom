/**
 * Viewport state contract shared by every model viewer.
 *
 * The dashboard cards always post messages of type `zeekr-7x-state` (the
 * historical name is part of the existing card/viewer protocol), even for
 * other models.  Model-specific state normalization stays with the model
 * profile; this module only owns message binding, nested-state merging and
 * the common `display` query parameter.
 */
export const VIEWER_MESSAGE_TYPE = "zeekr-7x-state";

export function bindViewerMessages(handler) {
  const listener = (event) => {
    const data = event.data || {};
    if (data.type !== VIEWER_MESSAGE_TYPE) return;
    handler(data.state || {});
  };
  window.addEventListener("message", listener);
  return () => window.removeEventListener("message", listener);
}

export function mergeStateSections(current, incoming, sectionKeys = []) {
  const merged = { ...current, ...incoming };
  for (const key of sectionKeys) {
    merged[key] = {
      ...((current && current[key]) || {}),
      ...((incoming && incoming[key]) || {}),
    };
  }
  return merged;
}

export function displayModeFromSearch(search = window.location.search) {
  return new URLSearchParams(search).get("display");
}
