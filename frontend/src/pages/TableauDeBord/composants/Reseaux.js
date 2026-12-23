import React, { useState } from 'react';
import { Bouton } from './elements';
import { formaterHeure, formaterJourMois, formaterNombre } from '../outils';

const PAR_PAGE = 10;
const MESURES = [
  ['vues', 'Vues'],
  ['commentaires', 'Commentaires'],
  ['partages', 'Partages'],
];

const compter = (n, un, plusieurs = `${un}s`) => `${formaterNombre(n)} ${n > 1 ? plusieurs : un}`;
const enumerer = (noms) => new Intl.ListFormat('fr-FR', { type: 'conjunction' }).format(noms);
/** Une mesure que le réseau ne donne pas (ou pas encore) est un tiret, jamais un zéro. */
const chiffre = (v) => (v == null ? '—' : formaterNombre(v));

const EnTetes = ({ premier }) => (
  <thead>
    <tr>
      <th scope="col">{premier}</th>
      {MESURES.map(([cle, libelle]) => (
        <th key={cle} scope="col" className="tdb-freq__nombre">
          {libelle}
        </th>
      ))}
    </tr>
  </thead>
);

const Mesures = ({ valeurs }) =>
  MESURES.map(([cle, libelle]) => (
    <td key={cle} className="tdb-freq__nombre" data-libelle={libelle}>
      {chiffre(valeurs[cle])}
    </td>
  ));

/** Un réseau : ses totaux, ou pourquoi il n'en a pas. */
const LigneReseau = ({ compte }) => {
  let absence = null;
  if (!compte.relie) absence = 'Pas encore relié';
  else if (compte.erreur) absence = `Illisible : ${compte.erreur}`;
  return (
    <tr>
      <th scope="row">
        <a className="tdb-reseaux__lien" href={compte.url} target="_blank" rel="noopener noreferrer">
          {compte.nom}
        </a>
        {!absence && (
          <span className="tdb-reseaux__meta">{[compter(compte.publications.length, 'publication'), compte.abonnes != null && compter(compte.abonnes, 'abonné')].filter(Boolean).join(' · ')}</span>
        )}
      </th>
      {absence ? (
        <td colSpan={MESURES.length} className={`tdb-reseaux__absence${compte.relie ? ' tdb-reseaux__absence--erreur' : ''}`}>
          {absence}
        </td>
      ) : (
        <Mesures valeurs={compte.total} />
      )}
    </tr>
  );
};

/**
 * Réseaux sociaux d'un projet (GET /reseaux/:slug) : vues, commentaires et partages de toutes les publications, par
 * réseau, puis publication par publication. Les totaux n'additionnent que les réseaux reliés, et disent lesquels.
 */
export default function Reseaux({ comptes, verifieLe }) {
  const [nombre, setNombre] = useState(PAR_PAGE);
  const lus = comptes.filter((c) => c.relie && !c.erreur);
  const publications = lus.flatMap((c) => c.publications.map((p) => ({ ...p, reseau: c.nom, cle: `${c.cle}-${p.id}` }))).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const reste = publications.length - nombre;

  return (
    <div className="tdb-reseaux">
      {publications.length > 0 && (
        <div className="tdb-chiffres">
          {MESURES.map(([cle, libelle]) => {
            const comptent = lus.filter((c) => c.total[cle] != null);
            return (
              <div key={cle} className="tdb-chiffres__bloc">
                <p className="tdb-chiffres__libelle">{libelle}</p>
                <p className="tdb-chiffres__valeur">{chiffre(comptent.length ? comptent.reduce((s, c) => s + c.total[cle], 0) : null)}</p>
                <p className="tdb-chiffres__contexte">{comptent.length ? `sur ${enumerer(comptent.map((c) => c.nom))}` : 'pas encore compté'}</p>
              </div>
            );
          })}
        </div>
      )}

      <section className="tdb-freq__bloc">
        <h3 className="tdb-repartition__titre">Par réseau</h3>
        <table className="tdb-freq__table tdb-reseaux__table">
          <EnTetes premier="Réseau" />
          <tbody>
            {comptes.map((c) => (
              <LigneReseau key={c.cle} compte={c} />
            ))}
          </tbody>
        </table>
      </section>

      {publications.length > 0 && (
        <section className="tdb-freq__bloc">
          <h3 className="tdb-repartition__titre">Par publication</h3>
          <table className="tdb-freq__table tdb-reseaux__table">
            <EnTetes premier="Publication" />
            <tbody>
              {publications.slice(0, nombre).map((p) => {
                const titre = p.titre || 'Sans légende';
                return (
                  <tr key={p.cle}>
                    <th scope="row">
                      {p.lien ? (
                        <a className="tdb-reseaux__lien" href={p.lien} target="_blank" rel="noopener noreferrer">
                          {titre}
                        </a>
                      ) : (
                        titre
                      )}
                      <span className="tdb-reseaux__meta">{[p.reseau, p.estVideo ? 'vidéo' : 'image', p.date && formaterJourMois(p.date)].filter(Boolean).join(' · ')}</span>
                    </th>
                    <Mesures valeurs={p} />
                  </tr>
                );
              })}
            </tbody>
          </table>
          {reste > 0 && (
            <Bouton variante="secondaire" onClick={() => setNombre((n) => n + PAR_PAGE)}>
              Afficher {Math.min(PAR_PAGE, reste)} de plus
            </Bouton>
          )}
        </section>
      )}

      <p className="tdb-avis__meta">
        Chiffres comptés depuis la mise en ligne de chaque publication. Un tiret : le réseau ne donne pas ce chiffre, ou pas encore (jusqu’à 48 h de retard chez Instagram) · lu à {formaterHeure(verifieLe)}
      </p>
    </div>
  );
}
