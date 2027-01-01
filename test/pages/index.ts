// Variante de la page principale pour les tests : la même, avec son état et ses fonctions accessibles depuis la page.
// Jamais incluse dans l'application (voir scripts/build.mjs).
import '../../src/ui/index';
import { gameProblem, keyProblem, mergeKeys } from '../../src/shared/keys';
import { CALLOUTS } from '../../src/ui/callouts';
import { goalSet, goalsFor } from '../../src/ui/goals';
import { recording } from '../../src/ui/key-options';
import { render } from '../../src/ui/map';
import { addImage } from '../../src/ui/shot-editor';
import { agent, list, map, S, state } from '../../src/ui/state';
import { $ } from '../../src/ui/dom';
import { base, zoomK } from '../../src/ui/svg';
import { applyColors, luminance } from '../../src/ui/theme';
import { open } from '../../src/ui/viewer';

Object.assign(window, {
  $,
  addImage,
  agent,
  applyColors,
  base,
  CALLOUTS,
  gameProblem,
  goalSet,
  goalsFor,
  keyProblem,
  list,
  luminance,
  map,
  mergeKeys,
  open,
  render,
  S,
  zoomK,
});
const live: Record<string, () => unknown> = {
  agents: () => state.agents,
  data: () => state.data,
  draft: () => state.draft,
  maps: () => state.maps,
  keys: () => state.keys,
  recording: () => recording,
};
for (const name in live) Object.defineProperty(window, name, { get: live[name] });
