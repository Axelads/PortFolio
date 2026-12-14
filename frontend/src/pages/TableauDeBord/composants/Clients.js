import React from 'react';
import Icone from './Icone';
import { Badge, Pastille } from './elements';
import { formaterIlYa, formaterJourMois } from '../outils';

// Onglet « Clients » (maquette Figma, page « Clients ») : logique commune à la vue d'ensemble et à la fiche, et les
// petits composants « Clients/* » (frise, puce, carte, demande, entrée de journal, étape, accès, publication, personne).
// Toutes les données viennent de l'espace client, par l'API du tableau de bord.

const JOUR = 86_400_000;
const versDate = (v) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T12:00:00Z` : String(v).replace(' ', 'T'));
const debutDuJour = (t = Date.now()) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export const TYPES_DEMANDE = [
  { cle: 'texte_court', libelle: 'Texte court' },
  { cle: 'texte_long', libelle: 'Texte long' },
  { cle: 'liste', libelle: 'Liste' },
  { cle: 'fichiers', libelle: 'Fichiers' },
  { cle: 'lien', libelle: 'Lien' },
  { cle: 'choix', libelle: 'Choix' },
];
export const libelleType = (type) => TYPES_DEMANDE.find((t) => t.cle === type)?.libelle || type;
export const OUVERTES = ['a_remplir', 'commencee'];

/** Jours de retard d'une demande encore ouverte (0 si elle est dans les temps ou sans échéance). */
export function joursDeRetard(demande, maintenant = Date.now()) {
  if (!demande.echeance || !OUVERTES.includes(demande.etat)) return 0;
  const ecart = debutDuJour(maintenant) - debutDuJour(versDate(demande.echeance).getTime());
  return ecart > 0 ? Math.round(ecart / JOUR) : 0;
}

/** Date relative courte : « aujourd'hui », « hier », sinon « le 03/12 ». */
export function quandCourt(date) {
  if (!date) return '';
  const jours = Math.round((debutDuJour() - debutDuJour(versDate(date).getTime())) / JOUR);
  if (jours === 0) return 'aujourd’hui';
  if (jours === 1) return 'hier';
  if (jours === -1) return 'demain';
  return `le ${formaterJourMois(date)}`;
}

/** Titre cité entre guillemets, sauf s'il en contient déjà (« Texte « Notre histoire » » se lit mal). */
export const citer = (titre = '') => (/[«»"]/.test(titre) ? titre : `« ${titre} »`);

/** Noms joints à la française : « Paul et Claire », « Paul, Claire et Inès ». */
export const joindre = (noms) => (noms.length <= 1 ? noms.join('') : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`);

// ─────────────── Mémoire locale : ce qu'Axel a déjà vu ───────────────
// Seulement des dates, dans ce navigateur : sert à distinguer une réponse nouvelle d'une réponse déjà lue.
const CLE_VU = 'tdb-clients-vu';
export function lireVus() {
  try {
    return JSON.parse(window.localStorage.getItem(CLE_VU)) || {};
  } catch {
    return {};
  }
}
export function marquerVu(cle, instant = Date.now()) {
  try {
    window.localStorage.setItem(CLE_VU, JSON.stringify({ ...lireVus(), [cle]: instant }));
  } catch {
    // stockage refusé : la carte restera « Réponse reçue » jusqu'à la prochaine visite
  }
}

/** Réponses reçues depuis la dernière ouverture de la fiche (sans visite connue : celles des 7 derniers jours). */
export function reponsesNouvelles(projet, vus = lireVus(), maintenant = Date.now()) {
  const depuis = vus[projet.slug] || maintenant - 7 * JOUR;
  return projet.demandes.filter((d) => ['remplie', 'commencee'].includes(d.etat) && (d.modifie_le || d.repondu_le) && versDate(d.modifie_le || d.repondu_le).getTime() > depuis);
}

// ─────────────── État d'une carte client ───────────────
export const ETATS_CLIENT = {
  agir: { libelle: 'À toi d’agir', ton: 'accent', filtre: 'À toi d’agir' },
  recu: { libelle: 'Réponse reçue', ton: 'en-ligne', filtre: 'Réponse reçue' },
  attente: { libelle: 'En attente du client', ton: 'alerte', filtre: 'Attente client' },
  a_jour: { libelle: 'À jour', ton: 'neutre', filtre: 'À jour' },
};

const personnesEnAttente = (projet) => projet.personnes.filter((p) => ['lien_expire', 'lien_valable', 'sans_lien'].includes(p.etat));

/** Priorité fixée dans la maquette : À toi d'agir > Réponse reçue > Attente client > À jour. */
export function etatClient(projet, vus) {
  if (projet.publications.some((b) => b.etat === 'a_corriger') || projet.demandes.some((d) => d.etat === 'sans_objet')) return 'agir';
  if (reponsesNouvelles(projet, vus).length) return 'recu';
  if (projet.demandes.some((d) => OUVERTES.includes(d.etat)) || projet.acces.some((a) => a.etat !== 'connecte') || personnesEnAttente(projet).length) return 'attente';
  return 'a_jour';
}

/** Puces d'une carte, de la plus pressante à la moins pressante. */
export function pucesClient(projet, vus) {
  const puces = [];
  const prenom = (nom) => nom || 'Le client';
  for (const b of projet.publications.filter((x) => x.etat === 'a_corriger')) puces.push({ ton: 'accent', texte: `Modification demandée · ${b.type}` });
  for (const d of projet.demandes.filter((x) => x.etat === 'sans_objet')) puces.push({ ton: 'accent', texte: `${prenom(d.repondu_par)} n’a pas ${citer(d.titre)}` });
  for (const d of projet.demandes.filter((x) => joursDeRetard(x) > 0)) puces.push({ ton: 'panne', texte: `${d.titre} · ${joursDeRetard(d)} j de retard` });
  for (const d of reponsesNouvelles(projet, vus)) puces.push({ ton: 'en-ligne', texte: `${prenom(d.repondu_par)} a ${d.etat === 'remplie' ? 'rempli' : 'commencé'} ${citer(d.titre)} · ${formaterIlYa(d.modifie_le || d.repondu_le)}` });
  for (const p of personnesEnAttente(projet)) {
    puces.push({ ton: 'alerte', texte: `${p.prenom} n’a pas encore activé son espace${p.etat === 'lien_expire' ? ` · lien expiré ${quandCourt(p.lien_expire_le)}` : ''}` });
  }
  for (const d of projet.demandes.filter((x) => OUVERTES.includes(x.etat) && !joursDeRetard(x))) {
    puces.push({ ton: 'alerte', texte: d.echeance ? `${d.titre} · pour le ${formaterJourMois(d.echeance)}` : `${d.titre} · demandé le ${formaterJourMois(d.cree_le)}` });
  }
  const aConnecter = projet.acces.filter((a) => a.etat !== 'connecte');
  if (aConnecter.length) puces.push({ ton: 'alerte', texte: `${aConnecter.length} accès à connecter : ${aConnecter.map((a) => a.service).join(', ')}` });
  return puces;
}

/** Étape courante : la première en cours, sinon la première à venir, sinon la dernière. */
export function etapeCourante(etapes = []) {
  const i = etapes.findIndex((e) => e.etat === 'en_cours');
  const j = i >= 0 ? i : etapes.findIndex((e) => e.etat === 'a_venir');
  const rang = j >= 0 ? j : etapes.length - 1;
  return { rang: rang + 1, total: etapes.length, etape: etapes[rang] };
}

/** « Martine · dernière visite hier », « Jean et Luc · Jean, dernière visite hier ». */
export function resumePersonnes(personnes) {
  const actives = personnes.filter((p) => p.etat !== 'desactivee');
  if (!actives.length) return 'Personne n’a encore accès';
  const noms = joindre(actives.slice(0, 3).map((p) => p.prenom)) + (actives.length > 3 ? ` +${actives.length - 3}` : '');
  const vus = actives.filter((p) => p.vue_le).sort((a, b) => versDate(b.vue_le) - versDate(a.vue_le));
  if (!vus.length) return `${noms} · pas encore de visite`;
  const visite = `dernière visite ${quandCourt(vus[0].vue_le)}`;
  return actives.length > 1 ? `${noms} · ${vus[0].prenom}, ${visite}` : `${noms} · ${visite}`;
}

/** Libellé d'un bouton de relance une fois la relance tentée : écrit en clair, la limite reste tenue par l'espace. */
export function etiquetteRelance(r) {
  const dans3j = formaterJourMois(Date.now() + 3 * JOUR);
  if (r.prevenus?.length) return `Relancé le ${formaterJourMois(Date.now())} · possible le ${dans3j}`;
  const prochaine = r.non_prevenus?.find((n) => n.prochaine)?.prochaine;
  return prochaine ? `Rappel déjà envoyé · possible le ${formaterJourMois(prochaine)}` : 'Plafond du jour atteint · réessaie demain';
}

/** Ce qui attend une relance : demandes en retard, liens d'activation expirés. */
export function aRelancer(projets) {
  const elements = [];
  for (const p of projets) {
    for (const d of p.demandes.filter((x) => joursDeRetard(x) > 0)) {
      const destinataires = p.personnes.filter((x) => x.etat !== 'desactivee').map((x) => x.prenom);
      elements.push({ sorte: 'demande', cle: `d-${d.id}`, projet: p, demande: d, titre: `${d.titre} · ${p.nom}`, detail: `Demandée pour le ${formaterJourMois(d.echeance)}`, temps: `${joursDeRetard(d)} j de retard`, action: `Rappeler ${citer(d.titre)} à ${joindre(destinataires)}` });
    }
    for (const x of p.personnes.filter((y) => y.etat === 'lien_expire')) {
      elements.push({ sorte: 'lien', cle: `l-${x.id}`, projet: p, personne: x, titre: `Lien d’activation de ${x.prenom} · ${p.nom}`, detail: `Envoyé le ${formaterJourMois(x.lien_envoye_le)}, expiré le ${formaterJourMois(x.lien_expire_le)}`, temps: `expiré ${quandCourt(x.lien_expire_le)}`, action: `Renvoyer un lien d’activation à ${x.prenom}` });
    }
  }
  return elements;
}

/** Teinte de la tuile d'un client, stable d'une visite à l'autre (tirée de son identifiant). */
export function teinte(slug = '') {
  const teintes = [55, 150, 255, 300, 20, 200];
  let somme = 0;
  for (const c of slug) somme = (somme * 31 + c.charCodeAt(0)) >>> 0;
  return teintes[somme % teintes.length];
}

// ═══════════════ Composants ═══════════════

export const Tuile = ({ projet, taille = 40 }) => (
  <span className="tdb-tuile-client" style={{ '--teinte': teinte(projet.slug), '--taille': `${taille}px` }} aria-hidden="true">
    {(projet.nom || '?').trim().slice(0, 1).toUpperCase()}
  </span>
);

/** Frise (Clients/Frise) : un segment par étape, l'étape en cours en couleur secondaire. */
export const Frise = ({ etapes }) => (
  <span className="tdb-frise" aria-hidden="true">
    {etapes.map((e, i) => (
      <span key={`${e.titre}-${i}`} className={`tdb-frise__segment tdb-frise__segment--${e.etat}`} />
    ))}
  </span>
);

/** Puce (Clients/Puce) : point de couleur + texte. */
export const Puce = ({ ton = 'neutre', children }) => (
  <span className={`tdb-puce tdb-puce--${ton}`}>
    <span className="tdb-puce__point" aria-hidden="true" />
    {children}
  </span>
);

/** Carte client (Clients/Carte client). Trois puces au plus. */
export const CarteClient = ({ projet, etat, puces, onOuvrir, i = 0 }) => {
  const { rang, total, etape } = etapeCourante(projet.etapes);
  const e = ETATS_CLIENT[etat];
  return (
    <a
      href={projet.lien}
      className={`tdb-client tdb-client--${etat}`}
      style={{ '--i': i }}
      onClick={(ev) => {
        if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        onOuvrir(projet, ev.currentTarget);
      }}
    >
      <span className="tdb-client__tete">
        <Tuile projet={projet} />
        <span className="tdb-client__noms">
          <span className="tdb-client__nom">{projet.nom}</span>
          {projet.type && <span className="tdb-client__type">{projet.type}</span>}
        </span>
        <Badge ton={e.ton}>{e.libelle}</Badge>
      </span>
      <span className="tdb-client__avancement">
        {total > 0 && <Frise etapes={projet.etapes} />}
        <span className="tdb-client__etape">{total ? `Étape ${rang} sur ${total} · ${etape?.titre || ''}` : 'Pas encore d’étapes'}</span>
        <span className="tdb-client__personnes">
          <Icone nom="utilisateurs" taille={14} />
          {resumePersonnes(projet.personnes)}
        </span>
      </span>
      <span className="tdb-client__puces">
        {puces.length ? puces.slice(0, 3).map((p) => <Puce key={p.texte} ton={p.ton}>{p.texte}</Puce>) : <Puce>Rien en attente</Puce>}
      </span>
    </a>
  );
};

// ─────────────── Fiche ───────────────
const ICONES_DEMANDE = { a_remplir: 'cloche', commencee: 'telechargement', remplie: 'valide', sans_objet: 'alerte', annulee: 'corbeille' };

/** Badge d'état d'une demande (Clients/Demande). */
export function badgeDemande(d) {
  const retard = joursDeRetard(d);
  if (retard) return { ton: 'panne', texte: `En retard de ${retard} j` };
  if (d.etat === 'remplie') return { ton: 'en-ligne', texte: `${d.type === 'fichiers' ? 'Reçu' : 'Remplie'} le ${formaterJourMois(d.modifie_le || d.repondu_le)}` };
  if (d.etat === 'commencee') return { ton: 'accent', texte: d.type === 'fichiers' ? `${d.fichiers?.length || 0} fichier${(d.fichiers?.length || 0) > 1 ? 's' : ''} reçu${(d.fichiers?.length || 0) > 1 ? 's' : ''}` : 'Commencée' };
  if (d.etat === 'sans_objet') return { ton: 'alerte', texte: 'Sans objet' };
  if (d.etat === 'annulee') return { ton: 'neutre', texte: 'Annulée' };
  return { ton: 'alerte', texte: d.echeance ? `Pour le ${formaterJourMois(d.echeance)}` : 'À remplir' };
}

const tailleLisible = (octets) => (octets >= 1024 * 1024 ? `${(octets / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo` : `${Math.max(1, Math.round(octets / 1024))} Ko`);

/** Réponse du client sous la demande : texte, liste, lien, choix, ou fichiers à télécharger. */
const Reponse = ({ demande, onTelecharger }) => {
  const v = demande.valeur || {};
  const qui = demande.repondu_par ? `${demande.type === 'fichiers' ? 'Envoyé' : 'Réponse'} ${demande.type === 'fichiers' ? 'par' : 'de'} ${demande.repondu_par}` : 'Réponse';
  if (demande.etat === 'sans_objet') {
    return (
      <div className="tdb-demande__reponse">
        <p className="tdb-demande__qui">{demande.repondu_par || 'Le client'} ne l’a pas · {quandCourt(demande.modifie_le || demande.repondu_le)}</p>
        {demande.message && <p className="tdb-demande__texte">« {demande.message} »</p>}
      </div>
    );
  }
  if (demande.type === 'fichiers') {
    if (!demande.fichiers?.length) return null;
    return (
      <div className="tdb-demande__reponse">
        <p className="tdb-demande__qui">{qui} · {formaterJourMois(demande.fichiers.at(-1).envoye_le)}</p>
        <ul className="tdb-demande__fichiers">
          {demande.fichiers.map((f) => (
            <li key={f.id}>
              <button type="button" className="tdb-demande__fichier" onClick={() => onTelecharger(f)}>
                <Icone nom="telechargement" taille={14} />
                <span>{f.nom}</span>
                <span className="tdb-demande__taille">{tailleLisible(f.taille)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (!demande.valeur) return null;
  return (
    <div className="tdb-demande__reponse">
      <p className="tdb-demande__qui">{qui} · {formaterJourMois(demande.modifie_le || demande.repondu_le)}</p>
      {v.texte && <p className="tdb-demande__texte">{v.texte}</p>}
      {v.elements && (
        <ul className="tdb-demande__liste">
          {v.elements.map((e, i) => <li key={`${i}-${e}`}>{e}</li>)}
        </ul>
      )}
      {v.url && (
        <a className="tdb-demande__texte tdb-demande__lien" href={v.url} target="_blank" rel="noopener noreferrer nofollow">
          {v.url}
        </a>
      )}
      {v.choix && <p className="tdb-demande__texte">{v.choix}</p>}
    </div>
  );
};

/** Texte à copier d'une réponse (texte, liste, lien, choix). */
export const texteReponse = (d) => {
  const v = d.valeur || {};
  return v.texte || v.elements?.join('\n') || v.url || v.choix || '';
};

/** Demande (Clients/Demande) : état, action principale, réponse du client. */
export const Demande = ({ demande, occupe, relance, onAction, onModifier, onTelecharger }) => {
  const badge = badgeDemande(demande);
  const retard = joursDeRetard(demande) > 0;
  // L'échéance d'une demande ouverte et dans les temps est déjà dans le badge (« Pour le 10/12 »).
  const echeanceDansMeta = demande.echeance && !(OUVERTES.includes(demande.etat) && !retard);
  const meta = [libelleType(demande.type), demande.obligatoire ? 'obligatoire' : 'facultative', `demandée le ${formaterJourMois(demande.cree_le)}${echeanceDansMeta ? `, pour le ${formaterJourMois(demande.echeance)}` : ''}`];
  const action = demande.etat === 'annulee'
    ? { cle: 'retablir', libelle: 'Rétablir' }
    : demande.etat === 'sans_objet'
      ? { cle: 'redemander', libelle: 'Redemander' }
      : OUVERTES.includes(demande.etat) && retard
        ? { cle: 'relancer', libelle: 'Relancer' }
        : demande.etat === 'remplie' && demande.type !== 'fichiers' && texteReponse(demande)
          ? { cle: 'copier', libelle: 'Copier' }
          : null;
  return (
    <li className={`tdb-demande tdb-demande--${demande.etat}${retard ? ' tdb-demande--retard' : ''}`}>
      <div className="tdb-demande__tete">
        <span className="tdb-demande__icone" aria-hidden="true">
          <Icone nom={retard ? 'alerte' : ICONES_DEMANDE[demande.etat]} taille={16} />
        </span>
        <span className="tdb-demande__textes">
          <span className="tdb-demande__titre">{demande.titre}</span>
          <span className="tdb-demande__meta">{meta.join(' · ')}</span>
        </span>
        <Badge ton={badge.ton}>{badge.texte}</Badge>
        <span className="tdb-demande__actions">
          {action && (
            <button type="button" className={`tdb-bouton tdb-bouton--fantome${relance && action.cle === 'relancer' ? ' tdb-bouton--fait' : ''}`} disabled={occupe || Boolean(relance && action.cle === 'relancer')} onClick={() => onAction(action.cle, demande)}>
              {relance && action.cle === 'relancer' ? relance : action.libelle}
            </button>
          )}
          {demande.etat !== 'annulee' && (
            <button type="button" className="tdb-bouton tdb-bouton--fantome" disabled={occupe} onClick={() => onModifier(demande)}>
              Modifier
            </button>
          )}
        </span>
      </div>
      <Reponse demande={demande} onTelecharger={onTelecharger} />
    </li>
  );
};

/** Entrée de journal (Clients/Entrée de journal) : « fait » (coche) ou « prévu » (cercle pointillé). */
export const EntreeJournal = ({ entree, occupe, onFait, onRetirer }) => (
  <li className={`tdb-journal-client__entree tdb-journal-client__entree--${entree.genre}`} data-cle={entree.id}>
    <span className="tdb-journal-client__repere" aria-hidden="true">
      {entree.genre === 'fait' && <Icone nom="valide" taille={12} />}
    </span>
    <span className="tdb-ligne__textes">
      <span className="tdb-journal-client__texte">
        {entree.texte}
        <span className="tdb-visuellement-cache">{entree.genre === 'prevu' ? ' (prévu)' : ' (fait)'}</span>
      </span>
      <span className="tdb-ligne__detail">{entree.genre === 'prevu' ? entree.quand || 'Prévu' : formaterIlYa(entree.date)}</span>
    </span>
    {entree.genre === 'prevu' && (
      <>
        <Badge ton="accent">Prévu</Badge>
        <button type="button" className="tdb-bouton tdb-bouton--fantome" disabled={occupe} onClick={() => onFait(entree)}>
          C’est fait
        </button>
      </>
    )}
    <button type="button" className="tdb-icone-bouton tdb-journal-client__retirer" disabled={occupe} onClick={() => onRetirer(entree)} aria-label={`Retirer « ${entree.texte} » du journal`}>
      <Icone nom="corbeille" taille={14} />
    </button>
  </li>
);

const ETATS_ETAPE = { fait: { libelle: 'Fait', pastille: 'en-ligne' }, en_cours: { libelle: 'En cours', pastille: 'alerte' }, a_venir: { libelle: 'À venir', pastille: 'inconnu' } };
export const ETAPE_SUIVANTE = { a_venir: 'en_cours', en_cours: 'fait', fait: 'a_venir' };

/** Étape (Clients/Étape) : un clic sur l'état le fait tourner, un clic sur le titre ouvre la modification. */
export const EtapeClient = ({ etape, occupe, onCycle, onModifier }) => {
  const e = ETATS_ETAPE[etape.etat] || ETATS_ETAPE.a_venir;
  return (
    <li className={`tdb-etape-client tdb-etape-client--${etape.etat}`}>
      <span className="tdb-etape-client__repere" aria-hidden="true">
        {etape.etat === 'fait' && <Icone nom="valide" taille={12} />}
      </span>
      <button type="button" className="tdb-etape-client__textes" onClick={onModifier} disabled={occupe} aria-label={`Modifier l’étape « ${etape.titre} »`}>
        <span className="tdb-etape-client__titre">{etape.titre}</span>
        {etape.detail && <span className="tdb-ligne__detail">{etape.detail}</span>}
      </button>
      <button type="button" className="tdb-etat-pilule" onClick={onCycle} disabled={occupe} aria-label={`${etape.titre} : ${e.libelle}. Passer à « ${ETATS_ETAPE[ETAPE_SUIVANTE[etape.etat]].libelle} »`}>
        <Pastille etat={e.pastille} taille="petite" />
        {e.libelle}
      </button>
    </li>
  );
};

const ETATS_ACCES = { a_connecter: { libelle: 'À connecter', pastille: 'inconnu' }, en_attente: { libelle: 'En attente', pastille: 'alerte' }, connecte: { libelle: 'Connecté', pastille: 'en-ligne' }, echec: { libelle: 'Échec', pastille: 'panne' } };

/** Ligne d'accès (Clients/Ligne d'accès) : l'état se change dans la liste. */
export const LigneAcces = ({ acces, occupe, onEtat }) => (
  <li className="tdb-acces-client">
    <span className="tdb-acces-client__initiale" aria-hidden="true">{acces.initiale}</span>
    <span className="tdb-ligne__textes">
      <span className="tdb-ligne__titre">{acces.service}</span>
      {acces.detail && <span className="tdb-ligne__detail">{acces.detail}</span>}
    </span>
    <span className="tdb-acces-client__etat">
      <Pastille etat={ETATS_ACCES[acces.etat]?.pastille || 'inconnu'} taille="petite" />
      <select className="tdb-acces-client__choix" value={acces.etat} disabled={occupe} onChange={(e) => onEtat(acces, e.target.value)} aria-label={`État de l’accès ${acces.service}`}>
        {Object.entries(ETATS_ACCES).map(([cle, { libelle }]) => <option key={cle} value={cle}>{libelle}</option>)}
      </select>
    </span>
  </li>
);

const ETATS_PUBLICATION = { a_valider: { ton: 'accent', libelle: 'Prévue' }, valide: { ton: 'en-ligne', libelle: 'Publiée' }, a_corriger: { ton: 'alerte', libelle: 'Modification demandée' } };

/** Ligne de publication (Clients/Ligne de publication). */
export const LignePublication = ({ publication, occupe, onEtat }) => {
  const e = ETATS_PUBLICATION[publication.etat] || ETATS_PUBLICATION.valide;
  return (
    <li className={`tdb-publication tdb-publication--${publication.etat}`}>
      <div className="tdb-publication__tete">
        <span className="tdb-ligne__textes">
          <span className="tdb-ligne__detail">{publication.type}</span>
          <span className="tdb-publication__extrait">{publication.contenu}</span>
        </span>
        <Badge ton={e.ton}>{publication.etat === 'valide' && publication.publie_le ? `Publiée le ${formaterJourMois(publication.publie_le)}` : e.libelle}</Badge>
      </div>
      {publication.etat === 'a_corriger' && publication.commentaire && (
        <p className="tdb-publication__commentaire">
          « {publication.commentaire} » {publication.repondu_par}{publication.repondu_le ? `, ${formaterJourMois(publication.repondu_le)}` : ''}
        </p>
      )}
      {publication.etat !== 'valide' && (
        <button type="button" className="tdb-bouton tdb-bouton--fantome tdb-publication__action" disabled={occupe} onClick={() => onEtat(publication, 'valide')}>
          {publication.etat === 'a_corriger' ? 'C’est corrigé' : 'Marquer publiée'}
        </button>
      )}
    </li>
  );
};

const ETATS_PERSONNE = {
  activee: { pastille: 'en-ligne', texte: (p) => `Clé d’accès créée${p.vue_le ? ` · dernière visite ${quandCourt(p.vue_le)}` : ''}` },
  lien_valable: { pastille: 'alerte', texte: (p) => `Lien envoyé, valable jusqu’au ${formaterJourMois(p.lien_expire_le)}` },
  lien_expire: { pastille: 'panne', texte: (p) => `Lien expiré ${quandCourt(p.lien_expire_le)}` },
  sans_lien: { pastille: 'inconnu', texte: () => 'Pas encore de lien d’activation' },
  desactivee: { pastille: 'inconnu', texte: () => 'Accès désactivé' },
};

/** Personne (Clients/Personne) : état de son espace et action. */
export const Personne = ({ personne, occupe, onLien, onActif }) => {
  const e = ETATS_PERSONNE[personne.etat] || ETATS_PERSONNE.sans_lien;
  return (
    <li className={`tdb-personne tdb-personne--${personne.etat}`}>
      <span className="tdb-personne__initiale" aria-hidden="true">{personne.prenom.slice(0, 1).toUpperCase()}</span>
      <span className="tdb-ligne__textes">
        <span className="tdb-ligne__titre">
          {personne.prenom} {personne.nom} · {personne.role === 'signataire' ? 'signataire' : 'interlocuteur'}
        </span>
        <span className="tdb-personne__etat">
          <Pastille etat={e.pastille} taille="petite" />
          {e.texte(personne)}
          {!personne.ia && ' · sans IA'}
        </span>
      </span>
      <span className="tdb-personne__actions">
        {personne.etat === 'desactivee' ? (
          <button type="button" className="tdb-bouton tdb-bouton--fantome" disabled={occupe} onClick={() => onActif(personne, true)}>Réactiver</button>
        ) : (
          <>
            <button type="button" className="tdb-bouton tdb-bouton--fantome" disabled={occupe} onClick={() => onLien(personne)}>Renvoyer un lien d’activation</button>
            <button type="button" className="tdb-bouton tdb-bouton--fantome tdb-personne__desactiver" disabled={occupe} onClick={() => onActif(personne, false)}>Désactiver</button>
          </>
        )}
      </span>
    </li>
  );
};
