import React, { useEffect, useRef, useState } from 'react';
import Contact from '../contact/Contact';

// « Mes outils SEO et GEO, en accès libre » : le dépôt public SEO-Axelads (plugin Claude Code + scripts Node.js),
// publié le 20/12/2026. Bloc bleu nuit tramé sur l'accueil, sous « Un site pensé pour chaque client ».

export const DEPOT_SEO = 'https://github.com/Axelads/SEO-Axelads';

const TITRE = 'Mes outils SEO et GEO, en accès libre';

const MESURES = [
  { fort: '26 robots testés', reste: "jusqu'au pare-feu de l'hébergeur : Google, Bing, ChatGPT, Claude, Perplexity, Mistral…" },
  { fort: 'Le taux de citation dans Claude', reste: 'sur les vraies questions de vos clients, avec un intervalle de confiance à 95 %' },
  { fort: 'Ce que votre secteur recherche', reste: 'en ce moment : Bing, suggestions de Google, Search Console' },
  { fort: 'Des titres mesurés en pixels', reste: 'avant d’être posés, et les aperçus de partage vérifiés' },
  { fort: 'Les visites venues des IA', reste: 'avec Matomo réglé pour la CNIL, sans bandeau de cookies' },
];

const INSTALLATION = ['/plugin marketplace add Axelads/SEO-Axelads', '/plugin install seo-axelads@seo-axelads'];

const SORTIE = ['robots et pare-feu', 'citations dans Claude', 'mots-clés du secteur', 'titres et aperçus'];

// Bouton copier (guide Modern Web Guidance « copy-button ») : l'API Clipboard asynchrone, une bulle role="status"
// hors du bouton qui sert à la fois de retour visible et de région annoncée, jamais de bouton désactivé.
const BoutonCopier = ({ texte }) => {
  const [etat, setEtat] = useState(null);
  const minuterie = useRef(null);
  const dernier = useRef('');

  useEffect(() => () => clearTimeout(minuterie.current), []);

  const copier = async () => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(texte);
    } catch {
      ok = false;
    }
    clearTimeout(minuterie.current);
    setEtat(null);
    // VoiceOver n'annonce pas deux fois le même message de suite : une espace insécable le rend différent.
    let message = ok ? 'Copié' : 'Copie impossible';
    if (message === dernier.current) message += '\u00A0';
    dernier.current = message;
    requestAnimationFrame(() => setEtat({ ok, message }));
    minuterie.current = setTimeout(() => setEtat(null), 2000);
  };

  return (
    <span className="outil-seo__copier">
      <button
        type="button"
        className="outil-seo__bouton-copier"
        aria-label="Copier les deux commandes d'installation"
        data-copie={etat ? (etat.ok ? 'ok' : 'echec') : undefined}
        onClick={copier}
      >
        <svg className="outil-seo__icone outil-seo__icone--copier" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="8" y="8" width="12" height="12" rx="2.5" />
          <path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" />
        </svg>
        <svg className="outil-seo__icone outil-seo__icone--fait" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </button>
      <span className="outil-seo__bulle" role="status">{etat?.message ?? ''}</span>
    </span>
  );
};

const OutilSeo = () => {
  const [devisOuvert, setDevisOuvert] = useState(false);

  return (
    <section className="outil-seo" id="outils-seo" aria-labelledby="outil-seo-titre">
      <div className="outil-seo__carte">
        <div className="outil-seo__texte">
          <h2 id="outil-seo-titre" className="outil-seo__titre">
            {TITRE.split(' ').map((mot, i) => (
              <React.Fragment key={`${mot}-${i}`}>
                {i > 0 && ' '}
                <span className="outil-seo__mot" style={{ '--i': i }}>
                  <span>{mot}</span>
                </span>
              </React.Fragment>
            ))}
          </h2>
          <p className="outil-seo__chapo">
            ChatGPT, Claude ou Perplexity peuvent-ils lire votre site&nbsp;? Le citent-ils&nbsp;? Plutôt qu'une note
            sur 100, je mesure. Et j'ai publié mes outils&nbsp;: gratuits, en français, sous licence MIT.
          </p>
          <ul className="outil-seo__mesures">
            {MESURES.map((m) => (
              <li key={m.fort}>
                <strong>{m.fort}</strong> {m.reste}
              </li>
            ))}
          </ul>
          <div className="outil-seo__actions">
            <a className="outil-seo__depot" href={DEPOT_SEO} target="_blank" rel="noopener noreferrer">
              Voir le dépôt sur GitHub
              <span aria-hidden="true">→</span>
            </a>
            <button type="button" className="outil-seo__audit" onClick={() => setDevisOuvert(true)}>
              Faire mesurer mon site
            </button>
          </div>
        </div>

        <figure className="outil-seo__terminal" aria-labelledby="outil-seo-terminal-legende">
          <div className="outil-seo__barre" aria-hidden="true">
            <span />
            <span />
            <span />
            <p>Claude Code</p>
          </div>
          <div className="outil-seo__ecran">
            <div className="outil-seo__installation">
              <p className="outil-seo__etiquette">
                Installer
                <BoutonCopier texte={INSTALLATION.join('\n')} />
              </p>
              <code className="outil-seo__commandes">
                {INSTALLATION.map((ligne) => (
                  <span className="outil-seo__ligne" key={ligne}>
                    <span className="outil-seo__invite" aria-hidden="true">❯ </span>
                    {ligne}
                  </span>
                ))}
              </code>
            </div>
            <code className="outil-seo__commandes outil-seo__commandes--lancer">
              <span className="outil-seo__ligne">
                <span className="outil-seo__invite" aria-hidden="true">❯ </span>
                /seo-axelads:seo-trafic https://votre-site.fr
              </span>
            </code>
            <ul className="outil-seo__sortie" aria-label="Ce que mesure l'audit">
              {SORTIE.map((s) => (
                <li className="outil-seo__ligne" key={s}>
                  <span className="outil-seo__coche" aria-hidden="true">✓</span> {s}
                </li>
              ))}
              <li className="outil-seo__ligne outil-seo__ligne--rapport">
                <span aria-hidden="true">→</span> RAPPORT.md&nbsp;: le plan, par ordre d'effet
              </li>
            </ul>
          </div>
          <figcaption id="outil-seo-terminal-legende" className="outil-seo__legende">
            Deux commandes dans Claude Code, puis l'audit de votre site. Les scripts marchent aussi seuls, avec Node.js.
          </figcaption>
        </figure>
      </div>
      <Contact isOpen={devisOuvert} onClose={() => setDevisOuvert(false)} devis />
    </section>
  );
};

export default OutilSeo;
