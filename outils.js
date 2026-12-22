// Commun aux pages agm et maintenance : code équipe, appel du script, rafraîchissement.
// Même adresse de script que index.html : à changer aux deux endroits (et dans prodagm/index.html).
const API_URL = 'https://script.google.com/macros/s/AKfycbxm-hmSK2ZFqADJsRBq984wQrb94H8MUPwEq8UbMpb_7QUZQLYH45oiF8oF5WtGvmQ-/exec';
const STATUTS = { Vert: 'Bon pour utilisation', Jaune: 'Utilisable, entretien nécessaire', Rouge: 'Non utilisable en l\'état' };
const SIGNES = { Vert: '✓', Jaune: '!', Rouge: '✕' };
const el = id => document.getElementById(id);
const lire = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const oublier = k => { try { localStorage.removeItem(k); } catch (e) {} };
const court = n => n.replace(/^[^-]*-/, '');
const uniques = l => l.filter((v, i) => l.indexOf(v) === i);

function creer(balise, classe, texte) {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  if (balise === 'button') e.type = 'button';
  return e;
}
function pastille(statut) {
  const p = creer('span', 'pastille ' + (statut || ''), SIGNES[statut] || '');
  p.setAttribute('role', 'img');
  p.setAttribute('aria-label', STATUTS[statut] || 'Statut non renseigné');
  return p;
}
/** Lien vers la page de l'équipement dans l'appli de saisie. */
function lienEquipement(numero, classe, texte) {
  const a = creer('a', classe || '', texte || numero);
  a.href = '../?n=' + encodeURIComponent(numero);
  return a;
}

/** Demande le code si besoin, appelle le script, puis dessine. Relit toutes les 5 minutes. */
function lancerOutil(fn, args, dessiner) {
  const code = creer('section', 'carte'); code.id = 'secCode'; code.hidden = true;
  code.innerHTML = '<label for="code">Code équipe</label><input id="code" type="password" autocomplete="off">' +
    '<p class="erreur" id="errCode"></p><button type="button" id="btnCode">Valider</button>';
  const etat = creer('p', 'carte', 'Chargement…'); etat.setAttribute('role', 'status');
  el('contenu').before(code, etat);
  let jeton = 0, charge = false;

  function demander(message) {
    etat.hidden = true; el('contenu').hidden = true; code.hidden = false;
    el('errCode').textContent = message || '';
  }
  async function charger(discret) {
    const c = lire('codeEquipe');
    if (!c) { demander(); return; }
    const moi = ++jeton;
    if (!discret) { etat.textContent = 'Chargement…'; etat.className = 'carte'; etat.hidden = false; }
    try {
      const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ fn: fn, args: [c].concat(args) }) });
      const j = await r.json();
      if (moi !== jeton) return;
      if (!j.ok) throw new Error(j.erreur || 'Erreur serveur');
      charge = true;
      etat.hidden = true; el('contenu').hidden = false;
      dessiner(j.resultat);
    } catch (e) {
      if (moi !== jeton) return;
      if (String(e.message).indexOf('CODE') !== -1) { oublier('codeEquipe'); demander('Code incorrect.'); return; }
      if (discret) return;            // l'affichage précédent reste en place
      etat.textContent = e instanceof TypeError ? 'Pas de réseau. Réessayer dans un instant.'
        : e.message === 'Fonction inconnue.' ? 'Cette page n\'est pas encore activée.' : e.message;
      etat.className = 'carte erreur'; etat.hidden = false;
    }
  }
  el('btnCode').onclick = function () {
    const c = el('code').value.trim();
    if (!c) { el('errCode').textContent = 'Saisir le code équipe.'; return; }
    ecrire('codeEquipe', c); code.hidden = true; charger();
  };
  el('code').onkeydown = e => { if (e.key === 'Enter') el('btnCode').click(); };
  setInterval(() => { if (!document.hidden && charge) charger(true); }, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && charge) charger(true); });
  charger();
}
