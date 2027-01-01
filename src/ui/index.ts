// Démarrage de la fenêtre principale.
import { lang, tr } from '../shared/i18n';
import { initCaptures } from './captures';
import { $, $select } from './dom';
import { initEditor } from './editor';
import { initFilters } from './filters';
import { render } from './map';
import { initMapInput } from './map-input';
import { initOptions } from './options';
import { initPicker } from './picker';
import { adopt, initSharing } from './sharing';
import { initShortcuts, setKeys, showMode } from './shortcuts';
import { initShotEditor } from './shot-editor';
import { map, prefs, restoreAbilities, state, type Agent, type GameMap } from './state';
import { applyColors } from './theme';
import { translatePage } from './translate';
import { initUpdates } from './updates';
import { initViewer } from './viewer';

async function fetchData<T>(path: string): Promise<T> {
  const answer = await fetch('https://valorant-api.com/v1/' + path);
  return (await answer.json()).data;
}
/** Maps jouables et agents, dans la langue de l'interface. */
async function loadGameData(): Promise<void> {
  const language = lang === 'en' ? 'en-US' : 'fr-FR';
  const [maps, agents] = await Promise.all([
    fetchData<GameMap[]>('maps'),
    fetchData<Agent[]>('agents?isPlayableCharacter=true&language=' + language),
  ]);
  const byName = (a: { displayName: string }, b: { displayName: string }) => a.displayName.localeCompare(b.displayName);
  state.maps = maps.filter((m) => m.displayIcon && m.tacticalDescription).sort(byName);
  state.agents = agents.sort(byName);
  for (const a of state.agents) a.abilities = a.abilities.filter((b) => b.slot !== 'Passive' && b.displayIcon);
}

/** Remplit une liste et y choisit la valeur mémorisée, si elle existe encore. */
function fill(selector: string, items: { displayName: string; uuid: string }[], value?: string): void {
  const field = $select(selector);
  field.append(...items.map((x) => new Option(x.displayName, x.uuid)));
  if (value && items.some((x) => x.uuid === value)) field.value = value;
}

async function start(): Promise<void> {
  try {
    const { goals = {}, colors = {} } = await api.settings();
    Object.assign(state, { goals, colors });
    applyColors(colors);
    await loadGameData();
    adopt(await api.load());
    fill('#mapSel', state.maps, prefs.map);
    fill('#agSel', state.agents, prefs.agent[map().uuid]);
    restoreAbilities();
    setKeys(await api.keys());
    showMode();
    render();
  } catch (e) {
    $('#hint').textContent = tr('Chargement impossible : {error}', { error: (e as Error).message });
  }
}

translatePage();
$('#hide').onclick = () => api.hide();
$('#quit').onclick = () => api.quit();
initViewer();
initEditor();
initShotEditor();
initMapInput();
initShortcuts();
initPicker();
initCaptures();
initUpdates();
initSharing();
initFilters();
initOptions();
start();
