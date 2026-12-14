import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Badge, Bouton, Onglets, Panneau } from '../composants/elements';
import { Demande, ETAPE_SUIVANTE, ETATS_CLIENT, etiquetteRelance, EntreeJournal, EtapeClient, LigneAcces, LignePublication, Personne, Tuile, etapeCourante, etatClient, joindre, lireVus, marquerVu, texteReponse } from '../composants/Clients';
import { FenetreAcces, FenetreConfirmation, FenetreDemande, FenetreDocument, FenetreEtape, FenetreLien, FenetrePersonne, FenetrePublication } from '../composants/FenetresClients';
import Icone from '../composants/Icone';
import { CHEMINS } from '../constantes';
import { formaterJourMois, mouvementReduit } from '../outils';

/**
 * Journal : une ligne publiée apparaît en tête (8 px, fondu, 240 ms) et les suivantes glissent dessous par FLIP
 * (transform seulement, même durée, courbe/sortie). Sous mouvement réduit, rien ne glisse.
 */
function useGlissement(ref, cles) {
  const positions = useRef(null);
  useLayoutEffect(() => {
    const liste = ref.current;
    if (!liste) return;
    const apres = new Map([...liste.children].map((el) => [el.dataset.cle, el.offsetTop]));
    const avant = positions.current;
    positions.current = apres;
    if (!avant || mouvementReduit()) return;
    for (const el of liste.children) {
      const ancien = avant.get(el.dataset.cle);
      if (ancien === undefined) {
        el.classList.add('tdb-journal-client__entree--nouvelle');
        continue;
      }
      const ecart = ancien - apres.get(el.dataset.cle);
      if (ecart) el.animate([{ transform: `translateY(${ecart}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    }
  }, [ref, cles]);
}

// Fiche d'un client (maquette « Fiche client / bureau ») : demandes et réponses, journal du projet (fait et prévu),
// frise, accès, publications et documents. Chaque action passe par l'API, qui la relaie signée à l'espace client.

const FicheClient = ({ slug, appeler, naviguer, onSessionExpiree, onRetour }) => {
  const [fiche, setFiche] = useState(null);
  const [fenetre, setFenetre] = useState(null); // { sorte, ... }
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState('');
  const [genre, setGenre] = useState('fait');
  const [texte, setTexte] = useState('');
  const [quand, setQuand] = useState('');
  // État de la carte tel qu'Axel l'a trouvé en arrivant (avant que la visite ne marque les réponses comme lues).
  const [vus] = useState(() => lireVus());
  const [relances, setRelances] = useState({}); // demande → libellé du bouton une fois la relance tentée
  const listeJournal = useRef(null);
  useGlissement(listeJournal, fiche?.journal?.map((j) => `${j.id}:${j.genre}`).join('|') || '');

  const charger = useCallback(async () => {
    try {
      const { statut, json } = await appeler(`/clients/${slug}`);
      if (statut === 401) return onSessionExpiree();
      return setFiche(statut === 200 ? json : { erreur: statut === 404 ? 'Cet espace client n’existe pas.' : json.erreur || 'Espace client momentanément illisible.' });
    } catch {
      return setFiche({ erreur: 'API injoignable. Réessaie dans un instant.' });
    }
  }, [appeler, onSessionExpiree, slug]);
  useEffect(() => {
    charger();
    return () => marquerVu(slug);
  }, [charger, slug]);

  /** Écriture : renvoie { erreur } pour les fenêtres, relit la fiche si elle a réussi. */
  const ecrire = useCallback(async (chemin, corps = {}) => {
    try {
      const { statut, json } = await appeler(`/clients/${slug}${chemin}`, { methode: 'POST', corps });
      if (statut === 401) {
        onSessionExpiree();
        return { erreur: 'Session expirée.' };
      }
      if (statut !== 200) return { erreur: json.erreur || 'Action impossible pour le moment.', ...json };
      await charger();
      return json;
    } catch {
      return { erreur: 'API injoignable. Réessaie dans un instant.' };
    }
  }, [appeler, charger, onSessionExpiree, slug]);

  /** Documents du coffre rangés dans ce projet (fenêtre « Ajouter depuis le coffre »). */
  const chargerCoffre = useCallback(async () => {
    try {
      const { statut, json } = await appeler('/documents');
      if (statut === 401) {
        onSessionExpiree();
        return { erreur: 'Session expirée.' };
      }
      if (statut !== 200) return { erreur: json.erreur || 'Coffre momentanément illisible.' };
      return { documents: (json.documents || []).filter((d) => d.source === 'depot' && d.projet === slug) };
    } catch {
      return { erreur: 'API injoignable. Réessaie dans un instant.' };
    }
  }, [appeler, onSessionExpiree, slug]);

  /** Action directe (hors fenêtre) : message en cas d'échec. */
  const agir = async (chemin, corps, succes) => {
    setOccupe(true);
    setMessage('');
    const r = await ecrire(chemin, corps);
    setOccupe(false);
    if (r.erreur) setMessage(r.erreur);
    else if (succes) setMessage(typeof succes === 'function' ? succes(r) : succes);
    return r;
  };

  if (!fiche) return <div className="tdb-ecran"><p className="tdb-vide" role="status">Lecture de l’espace client…</p></div>;
  if (fiche.erreur) {
    return (
      <div className="tdb-ecran">
        <a className="tdb-fiche__retour" href={CHEMINS.clients} onClick={onRetour}><Icone nom="retour" taille={16} /> Clients</a>
        <p className="tdb-vide tdb-vide--erreur" role="alert">{fiche.erreur}</p>
      </div>
    );
  }

  const { projet, personnes, demandes, journal, acces, publications, documents } = fiche;
  const actives = personnes.filter((p) => p.etat !== 'desactivee');
  const destinataire = joindre(actives.map((p) => p.prenom)) || 'Le client';
  const etat = etatClient({ slug: projet.slug, acces, publications, personnes, demandes }, vus);
  const { rang, total } = etapeCourante(projet.etapes);
  const fournies = demandes.filter((d) => d.etat === 'remplie').length;
  const comptees = demandes.filter((d) => d.etat !== 'annulee').length;
  const signeLe = documents.find((d) => d.type === 'signature')?.detail?.match(/\d{2}\/\d{2}/)?.[0];
  const activeLe = personnes.map((p) => p.active_le).filter(Boolean).sort()[0];
  const prevus = journal.filter((j) => j.genre === 'prevu');
  const faits = journal.filter((j) => j.genre === 'fait');
  const connectes = acces.filter((a) => a.etat === 'connecte').length;
  const modifs = publications.filter((p) => p.etat === 'a_corriger').length;
  const fermer = () => setFenetre(null);

  const actionDemande = async (cle, d) => {
    if (cle === 'copier') {
      try {
        await navigator.clipboard.writeText(texteReponse(d));
        setMessage(`Réponse « ${d.titre} » copiée.`);
      } catch {
        setMessage('Copie refusée par le navigateur : sélectionne le texte à la main.');
      }
      return;
    }
    if (cle === 'relancer') {
      const r = await agir(`/demandes/${d.id}/relancer`, {});
      if (!r.erreur) setRelances((x) => ({ ...x, [d.id]: etiquetteRelance(r) }));
      return;
    }
    await agir(`/demandes/${d.id}`, { action: cle });
  };

  const telecharger = async (f) => {
    setMessage('');
    try {
      const { statut, json } = await appeler(`/clients/${slug}/fichiers/${f.id}/lien`);
      if (statut === 401) return onSessionExpiree();
      if (statut !== 200 || !json.url) return setMessage(json.erreur || 'Téléchargement impossible pour le moment.');
      // Lien signé de 5 minutes vers l'espace : servi en pièce jointe, la page reste ouverte.
      window.location.assign(json.url);
    } catch {
      setMessage('API injoignable. Réessaie dans un instant.');
    }
    return undefined;
  };

  const etapesModifiees = (modifier) => ecrire('/etapes', { etapes: modifier(projet.etapes.map((e) => ({ titre: e.titre, detail: e.detail || '', etat: e.etat }))) });

  const publierJournal = async (e) => {
    e.preventDefault();
    if (texte.trim().length < 2) return setMessage('Écris ce que tu as fait ou ce que tu vas faire.');
    const r = await agir('/journal', { genre, texte: texte.trim(), ...(genre === 'prevu' ? { quand: quand.trim() } : {}) });
    if (!r.erreur) {
      setTexte('');
      setQuand('');
    }
    return undefined;
  };

  return (
    <div className="tdb-ecran tdb-fiche tdb-fiche-client">
      <a className="tdb-fiche__retour" href={CHEMINS.clients} onClick={onRetour}>
        <Icone nom="retour" taille={16} /> Clients
      </a>

      <header className="tdb-fiche__heros" style={{ viewTransitionName: 'tdb-client' }}>
        <Tuile projet={projet} taille={72} />
        <div className="tdb-fiche__identite">
          <h1 className="tdb-fiche__nom">{projet.nom}</h1>
          <p className="tdb-fiche__description">
            {[projet.type, signeLe && `contrat signé le ${signeLe}`, activeLe && `espace activé le ${formaterJourMois(activeLe)}`].filter(Boolean).join(' · ')}
          </p>
          <p className="tdb-fiche__badges">
            {projet.type && <Badge>{projet.type}</Badge>}
            <Badge ton={ETATS_CLIENT[etat].ton}>{ETATS_CLIENT[etat].libelle}</Badge>
            {total > 0 && <Badge ton="en-ligne">Étape {rang} sur {total}</Badge>}
          </p>
        </div>
        <div className="tdb-fiche-client__personnes">
          <ul className="tdb-liste">
            {personnes.map((p) => (
              <Personne
                key={p.id}
                personne={p}
                occupe={occupe}
                onLien={(x) => setFenetre({ sorte: 'lien', personne: x })}
                onActif={(x, actif) => (actif ? agir(`/personnes/${x.id}`, { actif: true }, `${x.prenom} a de nouveau accès.`) : setFenetre({ sorte: 'desactiver', personne: x }))}
              />
            ))}
          </ul>
          <button type="button" className="tdb-bouton tdb-bouton--fantome" onClick={() => setFenetre({ sorte: 'personne' })}>
            <Icone nom="plus" taille={16} /> Ajouter une personne
          </button>
        </div>
      </header>

      {message && <p className="tdb-clients__message" role="status">{message}</p>}

      <div className="tdb-fiche-client__corps">
        <div className="tdb-fiche-client__principal">
          <Panneau
            titre="Demandes"
            action={<Bouton icone="plus" onClick={() => setFenetre({ sorte: 'demande' })}>Nouvelle demande</Bouton>}
            id="tdb-demandes"
            i={0}
          >
            <p className="tdb-panneau__aide">{comptees ? `${fournies} sur ${comptees} fournie${fournies > 1 ? 's' : ''}` : 'Aucune demande pour l’instant.'}</p>
            {demandes.length > 0 && (
              <ul className="tdb-liste">
                {demandes.map((d) => (
                  <Demande key={d.id} demande={d} occupe={occupe} relance={relances[d.id]} onAction={actionDemande} onModifier={(x) => setFenetre({ sorte: 'demande', demande: x })} onTelecharger={telecharger} />
                ))}
              </ul>
            )}
          </Panneau>

          <Panneau titre="Journal du projet" action={<span className="tdb-clients__periode">{destinataire} le voit dans son espace</span>} id="tdb-journal-client" i={1}>
            <form className="tdb-journal-client__formulaire" onSubmit={publierJournal} aria-label="Ajouter au journal">
              <Onglets libelle="Fait ou prévu" elements={[{ cle: 'fait', libelle: 'Fait' }, { cle: 'prevu', libelle: 'Prévu' }]} actif={genre} onChoisir={setGenre} />
              <div className="tdb-journal-client__champs">
                <label className="tdb-champ tdb-journal-client__texte-champ">
                  <span className="tdb-champ__libelle">Ce que tu fais ou vas faire</span>
                  <input className="tdb-champ__saisie" name="texte" value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={300} placeholder={genre === 'prevu' ? 'Ex. : page « Nos pains », avec vos photos' : 'Ex. : validé votre site dans Google Search Console'} />
                </label>
                {genre === 'prevu' && (
                  <label className="tdb-champ">
                    <span className="tdb-champ__libelle">Quand</span>
                    <input className="tdb-champ__saisie" name="quand" value={quand} onChange={(e) => setQuand(e.target.value)} maxLength={80} placeholder="Ex. : semaine du 14/12" />
                  </label>
                )}
                <button type="submit" className="tdb-bouton tdb-bouton--principal" disabled={occupe}>Publier</button>
              </div>
            </form>
            <ul className="tdb-liste tdb-journal-client" ref={listeJournal}>
              {[...prevus, ...faits].map((j) => (
                <EntreeJournal
                  key={j.id}
                  entree={j}
                  occupe={occupe}
                  onFait={(x) => agir(`/journal/${x.id}`, { action: 'fait' })}
                  onRetirer={(x) => agir(`/journal/${x.id}`, { action: 'retirer' }, 'Entrée retirée du journal.')}
                />
              ))}
            </ul>
            {!journal.length && <p className="tdb-vide">Rien encore : ce que tu publies ici apparaît dans « Ce qu’Axel a fait » et « Ce qu’Axel prépare ».</p>}
          </Panneau>
        </div>

        <aside className="tdb-colonne" aria-label="Étapes, accès, publications et documents">
          <Panneau titre="Étapes" action={<span className="tdb-clients__periode">Un clic change l’état</span>} id="tdb-etapes" i={2}>
            <ul className="tdb-liste">
              {projet.etapes.map((e, i) => (
                <EtapeClient
                  key={`${e.titre}-${i}`}
                  etape={e}
                  occupe={occupe}
                  onCycle={() => agir('/etapes', { etapes: projet.etapes.map((x, k) => ({ titre: x.titre, detail: x.detail || '', etat: k === i ? ETAPE_SUIVANTE[x.etat] || 'a_venir' : x.etat })) })}
                  onModifier={() => setFenetre({ sorte: 'etape', rang: i })}
                />
              ))}
            </ul>
            {projet.etapes.length < 8 && (
              <button type="button" className="tdb-bouton tdb-bouton--fantome tdb-panneau__pied" onClick={() => setFenetre({ sorte: 'etape', rang: -1 })}>Ajouter une étape</button>
            )}
          </Panneau>

          <Panneau titre="Accès" action={<span className="tdb-clients__periode">{acces.length ? `${connectes} sur ${acces.length} connecté${connectes > 1 ? 's' : ''}` : 'aucun'}</span>} id="tdb-acces-client" i={3}>
            {acces.length > 0 && (
              <ul className="tdb-liste">
                {acces.map((a) => <LigneAcces key={a.id} acces={a} occupe={occupe} onEtat={(x, nouvel) => agir(`/acces/${x.id}`, { etat: nouvel })} />)}
              </ul>
            )}
            <button type="button" className="tdb-bouton tdb-bouton--fantome tdb-panneau__pied" onClick={() => setFenetre({ sorte: 'acces' })}>Demander un accès</button>
          </Panneau>

          <Panneau titre="Publications" action={<span className="tdb-clients__periode">{modifs ? `${modifs} modification${modifs > 1 ? 's' : ''} demandée${modifs > 1 ? 's' : ''}` : `${publications.length} publication${publications.length > 1 ? 's' : ''}`}</span>} id="tdb-publications-client" i={4}>
            {publications.length > 0 && (
              <ul className="tdb-liste">
                {publications.map((p) => <LignePublication key={p.id} publication={p} occupe={occupe} onEtat={(x, nouvel) => agir(`/publications/${x.id}`, { etat: nouvel })} />)}
              </ul>
            )}
            <button type="button" className="tdb-bouton tdb-bouton--fantome tdb-panneau__pied" onClick={() => setFenetre({ sorte: 'publication' })}>Nouvelle publication</button>
          </Panneau>

          <Panneau titre="Documents" id="tdb-documents-client" i={5}>
            {documents.length ? (
              <ul className="tdb-liste">
                {documents.map((d) => (
                  <li key={d.id} className="tdb-ligne">
                    <span className="tdb-ligne__textes">
                      <span className="tdb-ligne__titre">{d.titre}</span>
                      <span className="tdb-ligne__detail">{d.detail}</span>
                    </span>
                    {d.type === 'document' && (
                      <button type="button" className="tdb-bouton tdb-bouton--fantome" disabled={occupe} onClick={() => setFenetre({ sorte: 'retirer-document', document: d })}>Retirer</button>
                    )}
                    <a className="tdb-bouton tdb-bouton--fantome" href={CHEMINS.documents} onClick={(e) => { e.preventDefault(); naviguer(CHEMINS.documents); }}>Ouvrir</a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tdb-vide">Aucun document dans l’espace.</p>
            )}
            <button type="button" className="tdb-bouton tdb-bouton--fantome tdb-panneau__pied" onClick={() => setFenetre({ sorte: 'document' })}>Ajouter depuis le coffre</button>
          </Panneau>
        </aside>
      </div>

      {fenetre?.sorte === 'demande' && (
        <FenetreDemande
          projet={projet}
          destinataire={destinataire}
          demande={fenetre.demande || null}
          onFermer={fermer}
          onEnvoyer={async (corps) => {
            const r = await ecrire(fenetre.demande ? `/demandes/${fenetre.demande.id}` : '/demandes', corps);
            if (!r.erreur && !fenetre.demande) {
              setMessage(r.prevenus?.length ? `Demande envoyée. E-mail envoyé à ${joindre(r.prevenus)}.` : corps.prevenir && r.non_prevenus?.length ? `Demande envoyée, sans e-mail : un rappel est déjà parti ces 3 derniers jours pour ${joindre(r.non_prevenus.map((n) => n.prenom))}.` : 'Demande envoyée.');
            }
            return r;
          }}
          onAnnulerDemande={(d) => ecrire(`/demandes/${d.id}`, { action: 'annuler' })}
        />
      )}
      {fenetre?.sorte === 'etape' && (
        <FenetreEtape
          etape={fenetre.rang >= 0 ? projet.etapes[fenetre.rang] : null}
          onFermer={fermer}
          onEnvoyer={(e) => etapesModifiees((liste) => (fenetre.rang >= 0 ? liste.map((x, k) => (k === fenetre.rang ? { ...x, ...e } : x)) : [...liste, { ...e, etat: 'a_venir' }]))}
          onRetirer={projet.etapes.length > 1 ? () => etapesModifiees((liste) => liste.filter((_, k) => k !== fenetre.rang)) : null}
        />
      )}
      {fenetre?.sorte === 'acces' && <FenetreAcces projet={projet} onFermer={fermer} onEnvoyer={(corps) => ecrire('/acces', corps)} />}
      {fenetre?.sorte === 'publication' && <FenetrePublication projet={projet} onFermer={fermer} onEnvoyer={(corps) => ecrire('/publications', corps)} />}
      {fenetre?.sorte === 'personne' && (
        <FenetrePersonne projet={projet} onFermer={fermer} onEnvoyer={async (corps) => {
          const r = await ecrire('/personnes', corps);
          if (!r.erreur) setMessage(r.lien_envoye === false ? `${corps.prenom} est ajouté à l’espace, mais l’e-mail n’est pas parti : renvoie le lien depuis sa ligne dans un moment.` : `${corps.prenom} a reçu son lien d’activation.`);
          return r;
        }} />
      )}
      {fenetre?.sorte === 'lien' && (
        <FenetreLien personne={fenetre.personne} onFermer={fermer} onEnvoyer={async (corps) => {
          const r = await ecrire(`/personnes/${fenetre.personne.id}/inviter`, corps);
          if (!r.erreur) setMessage(`Nouveau lien envoyé à ${fenetre.personne.prenom}, valable jusqu’au ${formaterJourMois(r.expire_le)}.`);
          return r;
        }} />
      )}
      {fenetre?.sorte === 'document' && (
        <FenetreDocument
          projet={projet}
          refsEspace={documents.filter((d) => d.type === 'document').map((d) => d.ref)}
          chargerCoffre={chargerCoffre}
          onFermer={fermer}
          onEnvoyer={async (corps) => {
            const r = await ecrire('/documents', corps);
            if (!r.erreur) {
              const sansEmail = (r.non_prevenus || []).map((n) => n.prenom);
              setMessage(r.deja
                ? 'Ce document était déjà dans l’espace : titre et détail mis à jour, sans nouvel e-mail.'
                : `Document ajouté à l’espace.${r.prevenus?.length ? ` E-mail envoyé à ${joindre(r.prevenus)}.` : ''}${sansEmail.length ? ` Pas d’e-mail pour ${joindre(sansEmail)} (plafond atteint ou envoi en échec).` : ''}`);
            }
            return r;
          }}
        />
      )}
      {fenetre?.sorte === 'retirer-document' && (
        <FenetreConfirmation
          titre="Retirer ce document de l’espace ?"
          texte={`« ${fenetre.document.titre} » disparaîtra de l’espace de ${projet.nom}. Il reste dans ton coffre, et tu pourras le remettre.`}
          libelle="Retirer"
          onFermer={fermer}
          onConfirmer={() => ecrire(`/documents/${fenetre.document.id}`, { action: 'retirer' })}
        />
      )}
      {fenetre?.sorte === 'desactiver' && (
        <FenetreConfirmation
          titre={`Désactiver ${fenetre.personne.prenom} ?`}
          texte={`${fenetre.personne.prenom} ne pourra plus entrer dans l’espace, et ses sessions ouvertes se fermeront. Tu pourras rétablir son accès à tout moment.`}
          libelle="Désactiver"
          onFermer={fermer}
          onConfirmer={() => ecrire(`/personnes/${fenetre.personne.id}`, { actif: false })}
        />
      )}
    </div>
  );
};

export default FicheClient;
