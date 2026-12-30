// Compresse build/index.html à la place de html-minifier-terser, dont toutes les versions publiées ont des failles
// connues (30/12/2026). html-webpack-plugin l'appelle par son ancien nom, grâce à « overrides » dans package.json.
// Il ne traite que public/index.html, un fichier du dépôt : commentaires et espaces entre balises retirés, scripts
// passés à terser, JSON-LD resserré. Les attributs restent tels quels.

const { minify_sync: minifierJs } = require('terser');

const BLOCS = /<!--[\s\S]*?-->|<(script|style|pre|textarea)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;

function compacterScript(attributs, contenu) {
  if (!contenu.trim()) return '';
  const type = attributs.match(/\btype=["']?([^"'\s>]+)/i)?.[1].toLowerCase();
  if (type?.endsWith('json')) return JSON.stringify(JSON.parse(contenu)).replace(/</g, '\\u003c');
  if (type && type !== 'module' && type !== 'text/javascript') return contenu;
  return minifierJs(contenu, { module: type === 'module' }).code.replace(/;$/, '');
}

const compacterStyle = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/ ?([{};,]) ?/g, '$1').replace(/;}/g, '}').trim();

const compacterBalises = (html) => html.replace(/\s+/g, ' ').replace(/> </g, '><').replace(/ (\/?>)/g, '$1');

function minify(html) {
  let sortie = '';
  let position = 0;
  // Les blocs sont mis de côté : seul le HTML qui les entoure perd ses espaces.
  const gardes = [];
  for (const bloc of html.matchAll(BLOCS)) {
    sortie += html.slice(position, bloc.index);
    position = bloc.index + bloc[0].length;
    const [entier, balise, attributs, contenu] = bloc;
    if (!balise) continue;
    const nom = balise.toLowerCase();
    let rendu = entier;
    if (nom === 'script') rendu = `<script${attributs}>${compacterScript(attributs, contenu)}</script>`;
    if (nom === 'style') rendu = `<style${attributs}>${compacterStyle(contenu)}</style>`;
    sortie += `<bloc-${gardes.push(rendu) - 1}>`;
  }
  sortie = compacterBalises(sortie + html.slice(position)).trim();
  return sortie.replace(/<bloc-(\d+)>/g, (_, rang) => gardes[rang]);
}

module.exports = { minify };
