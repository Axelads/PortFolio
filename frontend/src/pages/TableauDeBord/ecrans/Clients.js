import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Indicateur from '../composants/Indicateur';
import Icone from '../composants/Icone';
import { LigneActivite, Onglets, Panneau, TitreRevele } from '../composants/elements';
import { CarteClient, ETATS_CLIENT, OUVERTES, aRelancer, citer, etatClient, etiquetteRelance, joursDeRetard, lireVus, marquerVu, pucesClient } from '../composants/Clients';
import { CHEMINS } from '../constantes';
import { formaterIlYa } from '../outils';

// Écran « Clients » (maquette « Clients / bureau ») : un espace projet par client, ce qu'on attend d'eux, ce qu'ils
// ont envoyé cette semaine, et ce qu'il faut relancer. Lu en une fois dans l'espace client, par l'API.

const ICONES_EVENEMENT = { demande_remplie: 'valide', demande_commencee: 'telechargement', sans_objet: 'alerte', modification_demandee: 'alerte', espace_active: 'utilisateurs' };
function texteEvenement(e) {
  const qui = e.qui || 'Le client';
  if (e.genre === 'demande_remplie') return `${qui} a rempli ${citer(e.quoi)}`;
  if (e.genre === 'demande_commencee') return `${qui} a envoyé des fichiers pour ${citer(e.quoi)}`;
  if (e.genre === 'sans_objet') return `${qui} n’a pas ${citer(e.quoi)}`;
  if (e.genre === 'modification_demandee') return `${qui} demande une modification · ${e.quoi}`;
  return `${qui} a activé son espace`;
}

const Clients = ({ appeler, naviguer, onSessionExpiree }) => {
  const [donnees, setDonnees] = useState(null); // null : lecture ; 'erreur' ; réponse de l'API
  const [message, setMessage] = useState('');
  const [filtre, setFiltre] = useState('tous');
  const [occupe, setOccupe] = useState('');
  const [faites, setFaites] = useState({}); // relances tentées : libellé du bouton, en clair
  // Dernière visite de cet écran, lue avant d'être remplacée : « 1 nouvelle depuis ta dernière visite ».
  const [vus] = useState(() => lireVus());
  useEffect(() => () => marquerVu('ecran-clients'), []);

  const charger = useCallback(async () => {
    try {
      const { statut, json } = await appeler('/clients');
      if (statut === 401) return onSessionExpiree();
      return setDonnees(statut === 200 ? json : { erreur: json.erreur || 'Espace client momentanément illisible.' });
    } catch {
      return setDonnees({ erreur: 'API injoignable. Réessaie dans un instant.' });
    }
  }, [appeler, onSessionExpiree]);
  useEffect(() => {
    charger();
  }, [charger]);

  const projets = useMemo(
    () => (donnees?.projets || []).map((p) => ({ ...p, lien: CHEMINS.client(p.slug), etat: etatClient(p, vus), puces: pucesClient(p, vus) })),
    [donnees, vus],
  );
  const relances = useMemo(() => aRelancer(projets), [projets]);

  if (!donnees) return <div className="tdb-ecran"><p className="tdb-vide" role="status">Lecture des espaces clients…</p></div>;
  if (donnees.erreur) {
    return (
      <div className="tdb-ecran">
        <TitreRevele texte="Clients" className="tdb-titre__texte" />
        <p className="tdb-vide tdb-vide--erreur" role="alert">{donnees.erreur}</p>
      </div>
    );
  }

  const personnes = projets.flatMap((p) => p.personnes.filter((x) => x.etat !== 'desactivee'));
  const activees = personnes.filter((x) => x.etat === 'activee');
  const attendues = projets.flatMap((p) => p.demandes.filter((d) => OUVERTES.includes(d.etat)));
  const enRetard = attendues.filter((d) => joursDeRetard(d) > 0).length + projets.flatMap((p) => p.personnes.filter((x) => x.etat === 'lien_expire')).length;
  const modifs = projets.flatMap((p) => p.publications.filter((b) => b.etat === 'a_corriger').map(() => p));
  const derniereVisite = vus['ecran-clients'] || 0;
  const nouveaux = donnees.evenements.filter((e) => new Date(String(e.date).replace(' ', 'T')).getTime() > derniereVisite).length;
  const pasActive = personnes.find((x) => x.etat !== 'activee');
  const visibles = filtre === 'tous' ? projets : projets.filter((p) => p.etat === filtre);
  const fraicheur = 'En direct · espace client';

  const ouvrir = (projet, carte) => {
    document.querySelectorAll('.tdb-client').forEach((n) => { n.style.viewTransitionName = ''; });
    carte.style.viewTransitionName = 'tdb-client';
    naviguer(CHEMINS.client(projet.slug), { apres: () => window.scrollTo(0, 0) });
  };

  const relancer = async (element) => {
    setOccupe(element.cle);
    setMessage('');
    const { statut, json } = element.sorte === 'demande'
      ? await appeler(`/clients/${element.projet.slug}/demandes/${element.demande.id}/relancer`, { methode: 'POST', corps: {} })
      : await appeler(`/clients/${element.projet.slug}/personnes/${element.personne.id}/inviter`, { methode: 'POST', corps: {} });
    setOccupe('');
    if (statut === 401) return onSessionExpiree();
    if (statut !== 200) return setMessage(json.erreur || 'Envoi impossible pour le moment.');
    setFaites((f) => ({ ...f, [element.cle]: element.sorte === 'lien' ? `Lien renvoyé à ${element.personne.prenom}, valable 7 jours` : etiquetteRelance(json) }));
    return element.sorte === 'lien' ? charger() : undefined;
  };

  return (
    <div className="tdb-ecran tdb-clients">
      <div className="tdb-titre">
        <TitreRevele texte="Clients" className="tdb-titre__texte" />
        <p className="tdb-titre__sous">
          {projets.length} espace{projets.length > 1 ? 's' : ''} client{projets.length > 1 ? 's' : ''} · {personnes.length} personne{personnes.length > 1 ? 's' : ''} · {attendues.length} chose{attendues.length > 1 ? 's' : ''} attendue{attendues.length > 1 ? 's' : ''} de leur côté
        </p>
      </div>

      <div className="tdb-indicateurs tdb-indicateurs--quatre">
        <Indicateur i={0} icone="cloche" libelle="Attendu des clients" valeur={attendues.length} unite={attendues.length > 1 ? 'choses attendues' : 'chose attendue'} contexte={enRetard ? `dont ${enRetard} à relancer` : 'Rien en retard'} fraicheur={fraicheur} />
        <Indicateur i={1} icone="activite" libelle="Reçu des clients" valeur={donnees.evenements.length} unite="cette semaine" contexte={nouveaux ? `${nouveaux} nouvelle${nouveaux > 1 ? 's' : ''} depuis ta dernière visite` : 'Rien de neuf depuis ta dernière visite'} fraicheur={fraicheur} />
        <Indicateur i={2} icone="alerte" libelle="Publications" valeur={modifs.length} unite={modifs.length > 1 ? 'modifications demandées' : 'modification demandée'} contexte={modifs.length ? `${[...new Set(modifs.map((p) => p.nom))].join(', ')} · à toi d’agir` : 'Aucune modification demandée'} fraicheur={fraicheur} etatFraicheur="en-ligne" />
        <Indicateur i={3} icone="utilisateurs" libelle="Espaces activés" valeur={`${activees.length} / ${personnes.length}`} unite="personnes" contexte={pasActive ? `${pasActive.prenom} n’a pas encore activé son espace` : 'Tout le monde a sa clé d’accès'} fraicheur={fraicheur} />
      </div>

      {message && <p className="tdb-clients__message" role="status">{message}</p>}

      <div className="tdb-vue__corps">
        <section className="tdb-clients__liste" aria-label="Espaces clients">
          <Onglets
            libelle="Filtrer les clients"
            elements={[{ cle: 'tous', libelle: `Tous · ${projets.length}` }, ...Object.entries(ETATS_CLIENT).map(([cle, e]) => ({ cle, libelle: `${e.filtre} · ${projets.filter((p) => p.etat === cle).length}` }))]}
            actif={filtre}
            onChoisir={setFiltre}
          />
          {visibles.length ? (
            visibles.map((p, i) => <CarteClient key={p.slug} projet={p} etat={p.etat} puces={p.puces} onOuvrir={ouvrir} i={Math.min(i, 10)} />)
          ) : (
            <p className="tdb-vide">{projets.length ? 'Aucun client dans cet état.' : 'Aucun espace client pour l’instant : il naît à la signature du premier contrat rattaché à un projet.'}</p>
          )}
        </section>

        <aside className="tdb-colonne" aria-label="Reçu et à relancer">
          <Panneau titre="Reçu des clients" action={<span className="tdb-clients__periode">cette semaine</span>} id="tdb-recu" i={1}>
            {donnees.evenements.length ? (
              <ul className="tdb-liste">
                {donnees.evenements.map((e) => (
                  <LigneActivite key={`${e.genre}-${e.date}-${e.quoi}`} icone={ICONES_EVENEMENT[e.genre] || 'activite'} texte={`${texteEvenement(e)} · ${e.projet_nom}`} temps={formaterIlYa(e.date)} />
                ))}
              </ul>
            ) : (
              <p className="tdb-vide">Rien reçu cette semaine.</p>
            )}
          </Panneau>

          <Panneau titre="À relancer" compteur={relances.length || undefined} id="tdb-relancer" i={2}>
            {relances.length ? (
              <>
                <ul className="tdb-liste">
                  {relances.map((r) => (
                    <li key={r.cle} className="tdb-ligne tdb-ligne--alerte">
                      <span className="tdb-pastille tdb-pastille--alerte tdb-pastille--normale" aria-hidden="true" />
                      <span className="tdb-ligne__textes">
                        <span className="tdb-ligne__titre">{r.titre}</span>
                        <span className="tdb-ligne__detail">{r.detail}</span>
                      </span>
                      <span className="tdb-ligne__temps">{r.temps}</span>
                    </li>
                  ))}
                </ul>
                <div className="tdb-clients__relances">
                  {relances.map((r) => (
                    <button key={r.cle} type="button" className={`tdb-bouton tdb-bouton--fantome${faites[r.cle] ? ' tdb-bouton--fait' : ''}`} disabled={Boolean(occupe) || Boolean(faites[r.cle])} onClick={() => relancer(r)}>
                      {occupe === r.cle ? 'Envoi…' : faites[r.cle] || r.action}
                    </button>
                  ))}
                </div>
                <p className="tdb-vide">Un rappel au plus tous les 3 jours par personne, compté par l’espace client. Un nouveau lien annule le précédent.</p>
              </>
            ) : (
              <p className="tdb-vide">
                <Icone nom="valide" taille={14} /> Rien à relancer.
              </p>
            )}
          </Panneau>
        </aside>
      </div>
    </div>
  );
};

export default Clients;
