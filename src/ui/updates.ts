// Mise à jour : une popup l'annonce sans bloquer la map. Rien ne se télécharge ni ne s'installe sans son bouton.
import { tr } from '../shared/i18n';
import { $, $dialog } from './dom';
import { drawBar } from './popup';
import { state } from './state';

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function initUpdates(): void {
  let updating = false;
  const say = (text: string) => ($('#newsText').textContent = text);
  const lock = (on: boolean) => {
    updating = on;
    $('#newsGo').hidden = $('#newsClose').hidden = on;
  };
  const progress = (done: number, total: number) =>
    drawBar('#newsBar', '#newsText', tr('Téléchargement…'), done, total);

  api.onProgress((kind, done, total) => {
    if (kind === 'update') progress(done, total);
  });
  // Fermée, la popup revient au prochain lancement
  api.onUpdate((version) => {
    if (updating) return;
    say(
      tr('La version {version} est prête à être téléchargée. L’application redémarre ensuite toute seule.', {
        version,
      }),
    );
    $('#news').hidden = sessionStorage.getItem('news') === version;
    $('#newsClose').onclick = () => {
      $('#news').hidden = true;
      sessionStorage.setItem('news', version);
    };
  });
  $('#newsGo').onclick = async () => {
    lock(true);
    progress(0, 0);
    try {
      await api.downloadUpdate();
    } catch {
      lock(false);
      $('#newsBar').hidden = true;
      say(tr('Téléchargement impossible. Vérifie ta connexion, puis réessaie.'));
      return;
    }
    drawBar('#newsBar', '#newsText', '', 1, 1);
    // Le redémarrage n'interrompt ni une lineup en cours de création ni un export
    while (state.draft || state.busy || $dialog('#sure').open) {
      say(tr('Mise à jour prête. L’application redémarrera quand tu auras fini ce que tu fais.'));
      await wait(300);
    }
    say(tr('Installation… L’application redémarre.'));
    api.installUpdate();
  };
}
