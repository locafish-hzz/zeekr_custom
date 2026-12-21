/**
 * Shared model-profile contract for the Zeekr 3D viewers.
 *
 * Each model keeps its own loader/material/part rules in
 * `www/model/<model>/profile.js`; the shared viewer modules never import a
 * concrete model.  The profile object must at least identify the model and
 * supply its display title and GLB candidates.
 */
export function defineModelProfile(profile) {
  if (!profile || typeof profile !== "object") {
    throw new TypeError("model profile must be an object");
  }
  if (typeof profile.id !== "string" || !profile.id) {
    throw new TypeError("model profile requires a non-empty id");
  }
  if (typeof profile.title !== "string" || !profile.title) {
    throw new TypeError("model profile requires a non-empty title");
  }
  return Object.freeze({ ...profile });
}
