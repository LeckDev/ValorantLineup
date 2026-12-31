// Langue de l'interface, partagée avec main.js : le texte français sert de clé, l'anglais est ici.
// Les lineups gardent leurs valeurs d'origine (« attaque », « Anti-trap »…) quelle que soit la langue.
const EN = {
  // Accueil
  'Retour (Échap)': 'Back (Esc)', '← Retour': '← Back', 'Mettre à jour': 'Update', 'Fermer': 'Close', 'Mise à jour disponible': 'Update available', 'La version {version} est prête à être téléchargée. L’application redémarre ensuite toute seule.': 'Version {version} is ready to download. The app then restarts by itself.',
  'Téléchargement': 'Download', 'Téléchargement…': 'Downloading…', 'Mo': 'MB', 'Téléchargement impossible. Vérifie ta connexion, puis réessaie.': 'Download failed. Check your connection, then try again.',
  'Mise à jour prête. L’application redémarrera quand tu auras fini ce que tu fais.': 'Update ready. The app will restart once you finish what you are doing.', 'Installation… L’application redémarre.': 'Installing… The app is restarting.', 'Options': 'Options', 'Quitter': 'Quit', 'Masquer ({key})': 'Hide ({key})',
  'Changer d’agent': 'Change agent', 'Changer de map': 'Change map', 'Favoris': 'Favorites', 'Création': 'Create',
  'Attaque': 'Attack', 'Défense': 'Defense', 'Arrivées': 'Targets', 'Départs': 'Positions', 'Toutes les compétences': 'All abilities',
  'Modifier les filtres': 'Edit filters', 'Créer des filtres pour {agent}': 'Create filters for {agent}',
  'Trier {n} lineup{s} sans intention': 'Sort {n} lineup{s} without a filter',
  'Maj+clic : ajouter un rebond. Clic : arrivée.': 'Shift+click: add a bounce. Click: target.', 'Clique sur le départ': 'Click the starting position',
  'Clique sur la map pour placer ton départ (clic droit : annuler)': 'Click the map to place your starting position (right-click: cancel)',
  'Aucune lineup pour ces filtres': 'No lineups match these filters', 'Mode création activé': 'Create mode on', 'Mode création désactivé': 'Create mode off',
  'Choisir une map': 'Choose a map', 'Choisir un agent': 'Choose an agent', 'Chargement impossible : {error}': 'Loading failed: {error}',
  '📷 {n} lineup(s) capturée(s) · Vider': '📷 {n} captured lineup(s) · Clear', 'Confirmer : supprimer {n} capture(s)': 'Confirm: delete {n} capture(s)',
  
  // Lineup
  'Vidéo': 'Video', 'Image': 'Image', 'Modifier': 'Edit', 'Supprimer': 'Delete', 'Confirmer la suppression': 'Confirm deletion', 'Position': 'Position', 'Résultat': 'Result', 'Visée': 'Aim',
  '{name} : agrandir / réduire': '{name}: zoom in / out', '★ Retirer des favoris': '★ Remove from favorites', '☆ Ajouter aux favoris': '☆ Add to favorites',
  'Pas d’image': 'No image', 'Pas de vidéo': 'No video', 'Intention': 'Filter', 'Intention · {n} après celle-ci': 'Filter · {n} more after this', 'Passer': 'Skip', 'Screen {n}': 'Screen {n}',
  // Formulaire
  'Ctrl+V : coller. Clic : rond. Glisser : trait. Molette : zoom. Clic droit glissé : se déplacer.': 'Ctrl+V: paste. Click: circle. Drag: line. Wheel: zoom. Right-drag: move around.',
  'Taille du rond': 'Circle size', 'Importer une image': 'Import an image', 'Retirer ce screen': 'Remove this screen', 'Compétence': 'Ability', 'Tirs et côté': 'Shots and side',
  '1 tir': '1 shot', '2 tirs (x2)': '2 shots (x2)', '3 tirs (x3)': '3 shots (x3)', 'Description': 'Description',
  'Description (se remplit avec les boutons, complète-la librement)': 'Description (filled in by the buttons, add anything you like)',
  'Redessiner la trajectoire': 'Redraw the path', 'Enregistrer (Ctrl+Entrée)': 'Save (Ctrl+Enter)', 'Annuler': 'Cancel',
  'Tir {n}': 'Shot {n}', 'Charges': 'Charges', 'Rebonds': 'Bounces', 'charge': 'charge', 'rebond': 'bounce', 'Clic droit': 'Right click',
  'Ctrl+V pour coller ta position (sinon la map sera affichée)': 'Ctrl+V to paste your position (otherwise the map is shown)',
  'Ctrl+V pour coller le résultat final (facultatif)': 'Ctrl+V to paste the final result (optional)', 'Aucun screen pour l’instant': 'No screens yet',
  // Vignettes
  'position': 'position', 'visée': 'aim', '{key} : choisir': '{key}: choose', '{key} + touche · ': '{key} + key · ', '{n} lineup{s} en attente': '{n} lineup{s} waiting',
  // Options
  'Général': 'General', 'Raccourcis': 'Shortcuts', 'Sauvegarde': 'Backup', 'Passer en anglais': 'Switch to French', 'Couleurs du menu': 'Menu colors', 'Principale': 'Primary', 'Secondaire': 'Secondary', 'Fond': 'Background',
  'Couleurs d’origine': 'Original colors', 'Le fond est assombri si besoin, pour que le texte reste lisible.': 'The background is darkened if needed, so the text stays readable.',
  'Clique sur un raccourci puis tape le nouveau. Échap : annuler. Retour arrière : désactiver.': 'Click a shortcut, then press the new one. Esc: cancel. Backspace: disable.',
  'Rétablir les raccourcis d’origine': 'Restore default shortcuts', 'Aucune': 'None', 'Appuie…': 'Press…',
  'Sauvegarde automatique': 'Automatic backup', 'Dossier de sauvegarde': 'Backup folder', 'Choisir un dossier': 'Choose a folder', 'Ne plus utiliser ce dossier': 'Stop using this folder',
  'La liste de tes lineups est copiée sur ce PC à chaque lancement et après chaque changement.': 'Your list of lineups is copied on this PC at every launch and after every change.',
  'Aucun dossier choisi : tes images ne sont pas sauvegardées.': 'No folder chosen: your images are not backed up.', 'Liste et images copiées dans : {dir}': 'List and images copied to: {dir}',
  'Copie en cours…': 'Copying…', 'Dernière sauvegarde impossible : {error}': 'Last backup failed: {error}', 'Aucune sauvegarde pour l’instant': 'No backups yet',
  'Restaurer': 'Restore', 'Confirmer : remplacer mes lineups': 'Confirm: replace my lineups', 'ce PC': 'this PC', 'dossier': 'folder',
  'Restauration terminée': 'Restore complete', '{what} dans ta liste.': '{what} in your list.', 'Restauration impossible': 'Restore failed', 'Sauvegarde impossible': 'Backup failed',
  'Partage': 'Sharing', 'Importer': 'Import', 'Exporter': 'Export', 'Export…': 'Exporting…', 'Import…': 'Importing…', 'Export impossible': 'Export failed', 'Import impossible': 'Import failed',
  'Export terminé': 'Export complete', '{what} dans le fichier ({size} Mo).': '{what} in the file ({size} MB).', '{what} introuvable{s} sur le disque.': '{what} not found on disk.',
  'Import terminé': 'Import complete', '{what} ajoutée{s}, {skipped} déjà présente{s2}.': '{what} added, {skipped} already present.',
  // Filtres
  'Filtres de {agent}': '{agent} filters', '+ Ajouter': '+ Add', 'Nom du filtre': 'Filter name', 'Supprimer ce filtre': 'Delete this filter', 'Confirmer': 'Confirm', 'Supprimer le filtre « {name} » en attaque ?': 'Delete the “{name}” filter on attack?', 'Supprimer le filtre « {name} » en défense ?': 'Delete the “{name}” filter on defense?',
  'Chaque côté a ses propres filtres : les changer en attaque ne touche pas la défense. Renommer un filtre garde ses lineups ; les touches suivent l’ordre affiché.': 'Each side has its own filters: changing them on attack leaves defense alone. Renaming a filter keeps its lineups; keys follow the order shown.',
  'Ce filtre existe déjà pour cette compétence.': 'This filter already exists for this ability.', '{n} lineups n’auront plus de filtre. Elles restent enregistrées.': '{n} lineups will no longer have a filter. They stay saved.', '1 lineup n’aura plus de filtre. Elle reste enregistrée.': '1 lineup will no longer have a filter. It stays saved.',
  // Raccourcis (keys.js)
  'En jeu': 'In game', 'Captures (mode création)': 'Captures (create mode)', 'Filtres (sur la map)': 'Filters (on the map)', 'Ouvrir ou masquer la map': 'Open or hide the map', 'Afficher ou masquer la vignette': 'Show or hide the card',
  'Vignette : position ↔ visée': 'Card: position ↔ aim', 'Vignette de la map, à filtrer': 'Map card, with filters', 'Screen de position': 'Position screen', 'Screen de visée': 'Aim screen', 'Screen du résultat': 'Result screen',
  'Lineup suivante': 'Next lineup', 'Supprimer le dernier screen': 'Delete the last screen', 'En jeu, touche à ajouter': 'In game, extra key', 'Arrivées ↔ Départs': 'Targets ↔ Positions', 'Attaque ↔ Défense': 'Attack ↔ Defense', 'Filtre {n}': 'Filter {n}',
  'Espace': 'Space', 'Inser': 'Insert', 'Suppr': 'Delete', 'Début': 'Home', 'Fin': 'End', 'Maj': 'Shift', 'Aucun': 'None',
  'Raccourci inconnu.': 'Unknown shortcut.', 'Cette touche n’est pas utilisable.': 'This key cannot be used.', 'Ce raccourci est indispensable pour ouvrir la map.': 'This shortcut is required to open the map.',
  '« {key} » serait bloquée en jeu : ajoute Alt ou Ctrl, ou choisis une touche F1 à F24.': '“{key}” would be blocked in game: add Alt or Ctrl, or pick a key from F1 to F24.', '« {key} » sert déjà à : {what}.': '“{key}” is already used for: {what}.',
  'En jeu, « {key} » servirait à la fois à : {a} et {b}.': 'In game, “{key}” would do both: {a} and {b}.', 'Ce raccourci est déjà pris par une autre application.': 'This shortcut is already used by another application.',
  // Erreurs de main.js, share.js et backup.js
  'une image a changé pendant l’export': 'an image changed during the export', 'fichier incomplet': 'incomplete file', 'ce n’est pas un export de lineups': 'this is not a lineup export', 'type de fichier refusé': 'file type not allowed',
  'la liste des lineups est illisible': 'the list of lineups cannot be read', 'sauvegarde introuvable': 'backup not found', 'dossier introuvable': 'folder not found', 'choisis un dossier en dehors de celui de l’application': 'choose a folder outside the application’s own folder'
};
let lang = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'fr';
// Texte dans la langue choisie ; {nom} est remplacé par vars.nom
const tr = (text, vars = {}, to = lang) => ((to === 'en' && EN[text]) || text).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
if (typeof document !== 'undefined' && lang === 'en') {
  document.documentElement.lang = lang;
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) { const n = texts.currentNode, s = n.data.trim(); if (EN[s]) n.data = n.data.replace(s, EN[s]); }
  for (const a of ['title', 'placeholder', 'aria-label']) for (const e of document.querySelectorAll(`[${a}]`)) e.setAttribute(a, tr(e.getAttribute(a)));
}
if (typeof module !== 'undefined') module.exports = { EN, tr, setLang: l => { lang = l; } };
