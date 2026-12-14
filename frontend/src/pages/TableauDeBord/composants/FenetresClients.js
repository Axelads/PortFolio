import React, { useEffect, useId, useRef, useState } from 'react';
import { Onglets } from './elements';
import InterrupteurGlissant from './InterrupteurGlissant';
import { TYPES_DEMANDE, libelleType } from './Clients';
import { formaterJourMois } from '../outils';

// Fenêtres de l'onglet « Clients » : <dialog> natif ouvert en modal (focus, Échap, page inerte, retour du focus :
// fournis par le navigateur), animé à l'entrée et à la sortie dans _clients.scss.

/** Fenêtre modale. `onFermer` est appelé quand elle se ferme, quelle qu'en soit la raison (Échap, Annuler, envoi). */
export const Fenetre = ({ titre, sousTitre, onFermer, children, large = false }) => {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const dialogue = ref.current;
    if (dialogue && !dialogue.open) dialogue.showModal();
    const fermer = () => onFermer();
    dialogue?.addEventListener('close', fermer);
    return () => dialogue?.removeEventListener('close', fermer);
  }, [onFermer]);
  return (
    <dialog ref={ref} className={`tdb-fenetre${large ? ' tdb-fenetre--large' : ''}`} aria-labelledby={`${id}-titre`} closedby="any">
      <h1 className="tdb-fenetre__titre" id={`${id}-titre`}>{titre}</h1>
      {sousTitre && <p className="tdb-fenetre__sous">{sousTitre}</p>}
      {children}
    </dialog>
  );
};

/** Pied de fenêtre : « Annuler » ferme, l'action principale envoie le formulaire. */
const Pied = ({ libelle, occupe, erreur, annuler = 'Annuler', avant }) => (
  <>
    {erreur && <p className="tdb-fenetre__erreur" role="alert">{erreur}</p>}
    <div className="tdb-fenetre__pied">
      {avant}
      <button type="button" className="tdb-bouton tdb-bouton--fantome" onClick={(e) => e.currentTarget.closest('dialog')?.close()}>{annuler}</button>
      <button type="submit" className="tdb-bouton tdb-bouton--principal" disabled={occupe}>{occupe ? 'Envoi…' : libelle}</button>
    </div>
  </>
);

/** Envoie, puis ferme la fenêtre si l'API accepte ; sinon garde la saisie et affiche l'erreur. */
function useEnvoi(onEnvoyer) {
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const envoyer = async (e, corps) => {
    e.preventDefault();
    if (occupe) return;
    setOccupe(true);
    setErreur('');
    const dialogue = e.currentTarget.closest('dialog');
    const resultat = await onEnvoyer(corps);
    setOccupe(false);
    if (resultat?.erreur) setErreur(resultat.erreur);
    else dialogue?.close();
  };
  return { occupe, erreur, envoyer, setErreur };
}

const Champ = ({ libelle, aide, children }) => (
  <label className="tdb-champ">
    <span className="tdb-champ__libelle">{libelle}</span>
    {children}
    {aide && <span className="tdb-fenetre__aide">{aide}</span>}
  </label>
);

const Bascule = ({ titre, detail, actif, onChangement }) => (
  <div className="tdb-fenetre__bascule">
    <span className="tdb-ligne__textes">
      <span className="tdb-ligne__titre">{titre}</span>
      <span className="tdb-ligne__detail">{detail}</span>
    </span>
    <span className="tdb-fenetre__interrupteur">
      <InterrupteurGlissant actif={actif} onChangement={onChangement} libelle={titre} />
    </span>
  </div>
);

const ACTIONS_REPONSE = { fichiers: 'Envoyer des fichiers', choix: 'Choisir', lien: 'Donner le lien' };

/**
 * Nouvelle demande, ou modification d'une demande existante (même formulaire). En modification : le type ne
 * change plus une fois que le client a répondu, et « Annuler la demande » la retire de son espace.
 */
export const FenetreDemande = ({ projet, destinataire, demande = null, onEnvoyer, onAnnulerDemande, onFermer }) => {
  const [titre, setTitre] = useState(demande?.titre || '');
  const [explication, setExplication] = useState(demande?.explication || '');
  const [type, setType] = useState(demande?.type || 'texte_long');
  const [options, setOptions] = useState(demande?.options?.length ? demande.options.join('\n') : '');
  const [echeance, setEcheance] = useState(demande?.echeance ? demande.echeance.slice(0, 10) : '');
  const [obligatoire, setObligatoire] = useState(demande ? demande.obligatoire : true);
  const [prevenir, setPrevenir] = useState(true);
  const { occupe, erreur, envoyer, setErreur } = useEnvoi(onEnvoyer);
  // Le type ne change plus une fois que le client a fourni quelque chose (une réponse ou des fichiers).
  const typeFige = Boolean(demande?.valeur) || (demande?.fichiers?.length || 0) > 0;
  const listeOptions = options.split('\n').map((o) => o.trim()).filter(Boolean);
  const aujourdhui = new Date().toLocaleDateString('sv-SE');

  const soumettre = (e) => {
    if (titre.trim().length < 2) return setErreur('Donne un titre à la demande.') || e.preventDefault();
    if (type === 'choix' && listeOptions.length < 2) return setErreur('Un choix demande au moins deux options, une par ligne.') || e.preventDefault();
    const corps = { titre: titre.trim(), explication: explication.trim(), echeance, obligatoire, ...(typeFige ? {} : { type }), ...(type === 'choix' ? { options: listeOptions } : {}) };
    return envoyer(e, demande ? { action: 'modifier', ...corps } : { ...corps, type, prevenir });
  };

  return (
    <Fenetre
      titre={demande ? 'Modifier la demande' : 'Nouvelle demande'}
      sousTitre={`Pour ${projet.nom}. ${destinataire} la trouvera dans « À fournir ».`}
      onFermer={onFermer}
      large
    >
      <form className="tdb-fenetre__formulaire" onSubmit={soumettre} noValidate>
        <Champ libelle="Ce que tu demandes">
          <input className="tdb-champ__saisie" name="titre" value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={120} required autoFocus placeholder="Ex. : Vos trois produits phares" />
        </Champ>
        <Champ libelle={`Explication pour ${destinataire}`}>
          <textarea className="tdb-champ__saisie tdb-fenetre__zone" name="explication" value={explication} onChange={(e) => setExplication(e.target.value)} maxLength={2000} rows={3} placeholder="Ce que tu attends, et à quoi ça servira." />
        </Champ>
        <div className="tdb-champ">
          <span className="tdb-champ__libelle" id="type-reponse">Type de réponse{typeFige ? ` : ${libelleType(type)} (le client a déjà répondu)` : ''}</span>
          {!typeFige && <Onglets libelle="Type de réponse" elements={TYPES_DEMANDE} actif={type} onChoisir={setType} />}
        </div>
        {type === 'choix' && (
          <Champ libelle="Les options, une par ligne">
            <textarea className="tdb-champ__saisie tdb-fenetre__zone" name="options" value={options} onChange={(e) => setOptions(e.target.value)} rows={3} placeholder={'Vert sapin\nBleu nuit'} />
          </Champ>
        )}
        <Champ libelle="À fournir pour le (facultatif)">
          <input className="tdb-champ__saisie" type="date" name="echeance" value={echeance} min={demande ? undefined : aujourdhui} onChange={(e) => setEcheance(e.target.value)} />
        </Champ>
        <Bascule titre="Obligatoire" detail="Reste dans « À faire maintenant » tant qu’elle n’est pas remplie." actif={obligatoire} onChangement={setObligatoire} />
        {!demande && <Bascule titre={`Prévenir ${destinataire} par e-mail`} detail="Un court e-mail avec un lien. Le contenu reste dans l’espace." actif={prevenir} onChangement={setPrevenir} />}

        <div className="tdb-champ">
          <span className="tdb-champ__libelle">Ce que verra {destinataire}</span>
          <div className="tdb-fenetre__apercu" aria-label="Aperçu dans l’espace client">
            <div className="tdb-fenetre__apercu-tete">
              <strong>{titre.trim() || 'Titre de la demande'}</strong>
              {echeance && <span className="tdb-fenetre__apercu-date">Pour le {formaterJourMois(echeance)}</span>}
            </div>
            {explication.trim() && <p>{explication.trim()}</p>}
            <span className="tdb-fenetre__apercu-bouton">{ACTIONS_REPONSE[type] || 'Répondre'}</span>
          </div>
        </div>

        <Pied
          libelle={demande ? 'Enregistrer' : 'Envoyer la demande'}
          occupe={occupe}
          erreur={erreur}
          avant={demande && onAnnulerDemande ? (
            <button type="button" className="tdb-bouton tdb-bouton--fantome tdb-fenetre__danger" disabled={occupe} onClick={async (e) => {
              const dialogue = e.currentTarget.closest('dialog');
              const r = await onAnnulerDemande(demande);
              if (r?.erreur) setErreur(r.erreur);
              else dialogue?.close();
            }}>
              Annuler la demande
            </button>
          ) : null}
        />
      </form>
    </Fenetre>
  );
};

/** Demander un accès : ce que le client verra dans son onglet « Accès ». */
export const FenetreAcces = ({ projet, onEnvoyer, onFermer }) => {
  const [champs, setChamps] = useState({ service: '', detail: '', consigne_courte: '', description: '', action_libelle: '', action_url: '' });
  const { occupe, erreur, envoyer, setErreur } = useEnvoi(onEnvoyer);
  const changer = (cle) => (e) => setChamps((c) => ({ ...c, [cle]: e.target.value }));
  const soumettre = (e) => {
    if (champs.service.trim().length < 2) return setErreur('Indique le service (Google Search Console, OVH…).') || e.preventDefault();
    if (champs.action_url && !/^https:\/\//.test(champs.action_url.trim())) return setErreur('Le lien doit commencer par https://') || e.preventDefault();
    return envoyer(e, Object.fromEntries(Object.entries(champs).map(([k, v]) => [k, v.trim()])));
  };
  return (
    <Fenetre titre="Demander un accès" sousTitre={`Pour ${projet.nom}. Le client le verra dans son onglet « Accès », sans jamais donner de mot de passe.`} onFermer={onFermer}>
      <form className="tdb-fenetre__formulaire" onSubmit={soumettre} noValidate>
        <Champ libelle="Service"><input className="tdb-champ__saisie" value={champs.service} onChange={changer('service')} maxLength={80} required autoFocus placeholder="Ex. : Google Search Console" /></Champ>
        <Champ libelle="Précision (facultatif)"><input className="tdb-champ__saisie" value={champs.detail} onChange={changer('detail')} maxLength={120} placeholder="Ex. : boulangerie-martin.fr" /></Champ>
        <Champ libelle="Consigne courte, affichée dans « À faire maintenant »"><input className="tdb-champ__saisie" value={champs.consigne_courte} onChange={changer('consigne_courte')} maxLength={200} placeholder="Ex. : Ajouter Axel comme utilisateur, en deux clics" /></Champ>
        <Champ libelle="Marche à suivre (facultatif)"><textarea className="tdb-champ__saisie tdb-fenetre__zone" value={champs.description} onChange={changer('description')} maxLength={1000} rows={3} /></Champ>
        <Champ libelle="Libellé du bouton (facultatif)"><input className="tdb-champ__saisie" value={champs.action_libelle} onChange={changer('action_libelle')} maxLength={60} placeholder="Ex. : Ouvrir la Search Console" /></Champ>
        <Champ libelle="Lien du bouton (facultatif)"><input className="tdb-champ__saisie" type="url" inputMode="url" autoCapitalize="none" spellCheck={false} value={champs.action_url} onChange={changer('action_url')} maxLength={500} placeholder="https://" /></Champ>
        <Pied libelle="Demander l’accès" occupe={occupe} erreur={erreur} />
      </form>
    </Fenetre>
  );
};

/** Ajouter ou modifier une étape de la frise. */
export const FenetreEtape = ({ etape = null, onEnvoyer, onRetirer, onFermer }) => {
  const [titre, setTitre] = useState(etape?.titre || '');
  const [detail, setDetail] = useState(etape?.detail || '');
  const { occupe, erreur, envoyer, setErreur } = useEnvoi(onEnvoyer);
  const soumettre = (e) => (titre.trim() ? envoyer(e, { titre: titre.trim(), detail: detail.trim() }) : setErreur('Donne un titre à l’étape.') || e.preventDefault());
  return (
    <Fenetre titre={etape ? 'Modifier l’étape' : 'Ajouter une étape'} sousTitre="Le client voit la frise de son projet sur l’accueil de son espace." onFermer={onFermer}>
      <form className="tdb-fenetre__formulaire" onSubmit={soumettre} noValidate>
        <Champ libelle="Étape"><input className="tdb-champ__saisie" value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={80} required autoFocus placeholder="Ex. : Réalisation du site" /></Champ>
        <Champ libelle="Détail (facultatif)"><input className="tdb-champ__saisie" value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={120} placeholder="Ex. : Maquettes la semaine du 07/12" /></Champ>
        <Pied
          libelle={etape ? 'Enregistrer' : 'Ajouter l’étape'}
          occupe={occupe}
          erreur={erreur}
          avant={etape && onRetirer ? (
            <button type="button" className="tdb-bouton tdb-bouton--fantome tdb-fenetre__danger" disabled={occupe} onClick={async (e) => {
              const dialogue = e.currentTarget.closest('dialog');
              const r = await onRetirer();
              if (r?.erreur) setErreur(r.erreur);
              else dialogue?.close();
            }}>Retirer l’étape</button>
          ) : null}
        />
      </form>
    </Fenetre>
  );
};

/** Nouvelle publication : publiée tout de suite, ou prévue. */
export const FenetrePublication = ({ projet, onEnvoyer, onFermer }) => {
  const [type, setType] = useState('');
  const [contenu, setContenu] = useState('');
  const [etat, setEtat] = useState('valide');
  const { occupe, erreur, envoyer, setErreur } = useEnvoi(onEnvoyer);
  const soumettre = (e) => {
    if (type.trim().length < 2 || !contenu.trim()) return setErreur('Indique le type de publication et son texte.') || e.preventDefault();
    return envoyer(e, { type: type.trim(), contenu: contenu.trim(), etat });
  };
  return (
    <Fenetre titre="Nouvelle publication" sousTitre={`Pour ${projet.nom}. Le client la voit dans « Publications » et peut demander une modification ou un retrait.`} onFermer={onFermer}>
      <form className="tdb-fenetre__formulaire" onSubmit={soumettre} noValidate>
        <Champ libelle="Type"><input className="tdb-champ__saisie" value={type} onChange={(e) => setType(e.target.value)} maxLength={120} required autoFocus placeholder="Ex. : Publication Facebook · prévue le 15/12" /></Champ>
        <Champ libelle="Texte publié"><textarea className="tdb-champ__saisie tdb-fenetre__zone" value={contenu} onChange={(e) => setContenu(e.target.value)} maxLength={5000} rows={5} required /></Champ>
        <div className="tdb-champ">
          <span className="tdb-champ__libelle">État</span>
          <Onglets libelle="État de la publication" elements={[{ cle: 'valide', libelle: 'Publiée' }, { cle: 'a_valider', libelle: 'Prévue' }]} actif={etat} onChoisir={setEtat} />
        </div>
        <Pied libelle="Ajouter la publication" occupe={occupe} erreur={erreur} />
      </form>
    </Fenetre>
  );
};

/** Ajouter une personne : elle reçoit un lien d'activation valable 7 jours. */
export const FenetrePersonne = ({ projet, onEnvoyer, onFermer }) => {
  const [champs, setChamps] = useState({ prenom: '', nom: '', email: '' });
  const [peutValider, setPeutValider] = useState(false);
  const { occupe, erreur, envoyer, setErreur } = useEnvoi(onEnvoyer);
  const changer = (cle) => (e) => setChamps((c) => ({ ...c, [cle]: e.target.value }));
  const soumettre = (e) => {
    if (!champs.prenom.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(champs.email.trim())) return setErreur('Indique au moins le prénom et une adresse e-mail valide.') || e.preventDefault();
    return envoyer(e, { prenom: champs.prenom.trim(), nom: champs.nom.trim(), email: champs.email.trim(), peut_valider: peutValider });
  };
  return (
    <Fenetre titre="Ajouter une personne" sousTitre={`À l’espace de ${projet.nom}. Elle reçoit un lien d’activation, valable 7 jours.`} onFermer={onFermer}>
      <form className="tdb-fenetre__formulaire" onSubmit={soumettre} noValidate>
        <Champ libelle="Prénom"><input className="tdb-champ__saisie" value={champs.prenom} onChange={changer('prenom')} maxLength={60} required autoFocus autoComplete="off" /></Champ>
        <Champ libelle="Nom (facultatif)"><input className="tdb-champ__saisie" value={champs.nom} onChange={changer('nom')} maxLength={60} autoComplete="off" /></Champ>
        <Champ libelle="Adresse e-mail"><input className="tdb-champ__saisie" type="email" value={champs.email} onChange={changer('email')} maxLength={254} required autoComplete="off" autoCapitalize="none" spellCheck={false} /></Champ>
        <Bascule titre="Peut demander une modification" detail="Sur les publications, comme le signataire." actif={peutValider} onChangement={setPeutValider} />
        <Pied libelle="Envoyer le lien" occupe={occupe} erreur={erreur} />
      </form>
    </Fenetre>
  );
};

/**
 * Confirmation avant un nouveau lien d'activation. Pour une personne qui a déjà une clé, le lien lui permettrait
 * d'en créer une nouvelle : on rappelle d'appeler d'abord le numéro du contrat, jamais celui d'un e-mail.
 */
export const FenetreLien = ({ personne, onEnvoyer, onFermer }) => {
  const { occupe, erreur, envoyer } = useEnvoi(onEnvoyer);
  const activee = personne.etat === 'activee';
  return (
    <Fenetre titre={`Renvoyer un lien à ${personne.prenom} ?`} onFermer={onFermer}>
      <form className="tdb-fenetre__formulaire" onSubmit={(e) => envoyer(e, { confirme: activee })}>
        {activee ? (
          <>
            <p className="tdb-fenetre__texte">{personne.prenom} a déjà une clé d’accès. Ce lien lui permettra d’en créer une nouvelle, sur n’importe quel appareil.</p>
            <p className="tdb-fenetre__alerte">Avant d’envoyer : appelle {personne.prenom} au numéro du contrat, jamais à un numéro reçu par e-mail ou par message, pour vérifier que c’est bien sa demande.</p>
          </>
        ) : (
          <p className="tdb-fenetre__texte">Un nouveau lien, valable 7 jours, part à l’adresse de {personne.prenom}. Le précédent ne marchera plus.</p>
        )}
        <Pied libelle={activee ? 'J’ai appelé, envoyer le lien' : 'Envoyer le lien'} occupe={occupe} erreur={erreur} />
      </form>
    </Fenetre>
  );
};

const LIBELLES_DOCUMENT = { contrat: 'Contrat', facture: 'Facture', devis: 'Devis', autre: 'Document' };
/** « Facture · F-2026-003 · 14/12/2026 · 790 € » pour une ligne du coffre. */
const detailCoffre = (d) => [
  LIBELLES_DOCUMENT[d.type] || 'Document',
  d.reference,
  /^\d{4}-\d{2}-\d{2}/.test(String(d.date || '')) ? String(d.date).slice(0, 10).split('-').reverse().join('/') : '',
  d.montant ? `${Number(d.montant).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} €` : '',
].filter(Boolean).join(' · ');

/**
 * Mettre dans l'espace du client un document du coffre rangé dans ce projet (facture, devis…). Le client le voit dans
 * « Documents » et l'ouvre dans un onglet ; le fichier reste dans le coffre. Un choix parmi des boutons radio
 * (fieldset et légende), rien ne part avant « Mettre dans l'espace ».
 */
export const FenetreDocument = ({ projet, refsEspace, chargerCoffre, onEnvoyer, onFermer }) => {
  const [coffre, setCoffre] = useState(null); // null : lecture en cours
  const [choisi, setChoisi] = useState('');
  const { occupe, erreur, envoyer, setErreur } = useEnvoi(onEnvoyer);
  const deja = useRef(refsEspace);
  const nom = useId();
  useEffect(() => {
    let actif = true;
    chargerCoffre().then((r) => {
      if (!actif) return;
      if (r.erreur) {
        setErreur(r.erreur);
        setCoffre([]);
        return;
      }
      const libres = r.documents.filter((d) => !deja.current.includes(d.id));
      setCoffre(libres);
      if (libres.length === 1) setChoisi(libres[0].id);
    });
    return () => {
      actif = false;
    };
  }, [chargerCoffre, setErreur]);
  const soumettre = (e) => (choisi ? envoyer(e, { document: choisi }) : setErreur('Choisis un document.') || e.preventDefault());
  return (
    <Fenetre titre="Ajouter depuis le coffre" sousTitre={`Le client de ${projet.nom} le verra dans « Documents » et recevra un e-mail avec un lien direct. Le fichier reste dans ton coffre.`} onFermer={onFermer} large>
      <form className="tdb-fenetre__formulaire" onSubmit={soumettre} noValidate>
        {coffre === null && <p className="tdb-fenetre__texte" role="status">Lecture du coffre…</p>}
        {coffre?.length === 0 && !erreur && (
          <p className="tdb-fenetre__texte">Aucun document de ce projet à ajouter. Dépose-le d’abord dans « Documents », rangé dans « {projet.nom} ».</p>
        )}
        {coffre?.length > 0 && (
          <fieldset className="tdb-fenetre__choix">
            <legend className="tdb-champ__libelle">Document du coffre</legend>
            {coffre.map((d) => (
              <label key={d.id} className="tdb-fenetre__option">
                <input type="radio" name={nom} value={d.id} checked={choisi === d.id} onChange={() => setChoisi(d.id)} />
                <span className="tdb-ligne__textes">
                  <span className="tdb-ligne__titre">{d.titre}</span>
                  <span className="tdb-ligne__detail">{detailCoffre(d)}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <Pied libelle="Mettre dans l’espace" occupe={occupe || !coffre?.length} erreur={erreur} />
      </form>
    </Fenetre>
  );
};

/** Confirmation simple (désactiver une personne…). */
export const FenetreConfirmation = ({ titre, texte, libelle, onConfirmer, onFermer }) => {
  const { occupe, erreur, envoyer } = useEnvoi(onConfirmer);
  return (
    <Fenetre titre={titre} onFermer={onFermer}>
      <form className="tdb-fenetre__formulaire" onSubmit={(e) => envoyer(e)}>
        <p className="tdb-fenetre__texte">{texte}</p>
        <Pied libelle={libelle} occupe={occupe} erreur={erreur} />
      </form>
    </Fenetre>
  );
};
