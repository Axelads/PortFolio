import React from 'react';
import Seo from '../components/Seo';
import HautDePage from '../components/HautDePage/HautDePage';
import Skills from '../components/Skills/Skills';
import Projects from '../components/Projects/Projects';
import VideoCv from '../components/video/VideoCv';
import DerniersArticles from '../components/Blog/DerniersArticles';
import ClientsConfiance from '../components/Clients/ClientsConfiance';
import SavoirFaire from '../components/SavoirFaire/SavoirFaire';
import OutilSeo, { DEPOT_SEO } from '../components/OutilSeo/OutilSeo';

// Données structurées de la vidéo de présentation (résultats vidéo Google)
const VIDEO_LD = {
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: 'Axel Grégoire — mon CV en 86 secondes',
  description: "Vidéo de présentation en motion design : parcours (quinze ans de commerce puis développeur depuis 2023), 36 compétences, projets dont l'application Lunello.",
  thumbnailUrl: ['https://axelgregoire.fr/video/axel-gregoire-cv-1600.webp'],
  uploadDate: '2026-10-08',
  duration: 'PT1M26S',
  contentUrl: 'https://axelgregoire.fr/video/axel-gregoire-cv-1080.mp4',
  inLanguage: 'fr',
  creator: { '@type': 'Person', name: 'Axel Grégoire', url: 'https://axelgregoire.fr' },
};

// Le dépôt public d'outils SEO et GEO (section « Mes outils SEO et GEO, en accès libre »).
const OUTIL_SEO_LD = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareSourceCode',
  name: 'SEO-Axelads',
  description: "Outils SEO et GEO mesurés, en français : accès des robots d'IA (robots.txt et pare-feu), citations dans Claude avec intervalle de confiance, mots-clés du secteur, Search Console, Matomo, IndexNow, présence locale. Plugin Claude Code et scripts Node.js.",
  codeRepository: DEPOT_SEO,
  programmingLanguage: 'JavaScript',
  runtimePlatform: 'Node.js',
  license: 'https://opensource.org/licenses/MIT',
  inLanguage: 'fr',
  isAccessibleForFree: true,
  author: { '@type': 'Person', name: 'Axel Grégoire', url: 'https://axelgregoire.fr' },
};

const Home = () => {
  return (
    <div>
      <Seo
        title="Axel Grégoire, développeur web & mobile : sites et apps sur-mesure"
        description="Sites et applications sur-mesure, du design au déploiement : Next.js, React, React Native et Node.js. Freelance à Rougiers (Var), ouvert à un CDI."
        path="/"
        jsonLd={[VIDEO_LD, OUTIL_SEO_LD]}
      />
      <HautDePage />
      <ClientsConfiance />
      <SavoirFaire />
      <OutilSeo />
      <div className="informations">
        <div className="CardVideo">
          <VideoCv />
        </div>
        <div className="CardSkill">
          <Skills />
        </div>
        <div id="projects">
          <Projects selection />
        </div>
        <div id="articles">
          <DerniersArticles />
        </div>
      </div>
    </div>
  );
};

export default Home;
