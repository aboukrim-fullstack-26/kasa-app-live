/**
 * @module app/a-propos/page
 * @description Page "À propos" de Kasa.
 * Server Component statique — présente la mission et les valeurs de Kasa.
 * Contenu entièrement pré-rendu au build (SSG).
 *
 * Les textes alternatifs (alt) des images sont générés dynamiquement depuis
 * un tableau de configuration `images[]` pour faciliter la maintenance et
 * permettre une future internationalisation (i18n).
 */
import Image from 'next/image';

/** @type {import('next').Metadata} */
export const metadata = {
  title: 'À propos',
  description: 'Découvrez la mission et les valeurs de Kasa, plateforme de location entre particuliers.',
};

/**
 * Configuration des images de la page À propos.
 * Les textes alternatifs sont dérivés dynamiquement (titre + contexte) plutôt
 * que figés inline, ce qui facilite la maintenance et l'évolution multilingue.
 *
 * @type {Array<{
 *   id: string,
 *   src: string,
 *   subject: string,
 *   context: string,
 *   width: number,
 *   height: number
 * }>}
 */
const images = [
  {
    id: 'hero',
    src: 'https://images.unsplash.com/photo-1449844908441-8829872d2607?auto=format&fit=crop&w=1600&q=70',
    subject: 'Cabane en bois nichée au cœur de la forêt',
    context: 'illustration de la diversité des hébergements proposés par Kasa',
    width: 1600,
    height: 900,
  },
  {
    id: 'mission',
    src: 'https://images.unsplash.com/photo-1518780664697-55e3ad937233?auto=format&fit=crop&w=900&q=70',
    subject: 'Chalet moderne illuminé en soirée',
    context: 'exemple de logement chaleureux à découvrir sur Kasa',
    width: 900,
    height: 1080,
  },
];

/**
 * Construit un texte alternatif descriptif et contextualisé.
 * Combine le sujet de l'image et le contexte d'usage pour produire un
 * `alt` riche, utile aux lecteurs d'écran et au référencement.
 *
 * @param {{ subject: string, context: string }} image
 * @returns {string} Texte alternatif complet
 */
function buildAlt({ subject, context }) {
  return `${subject} — ${context}.`;
}

/**
 * Page À propos.
 * Server Component sans state ni interactivité. Tout le contenu est rendu
 * au build (SSG) pour des performances et un SEO optimaux.
 *
 * @returns {JSX.Element}
 */
export default function AboutPage() {
  const heroImg = images.find((img) => img.id === 'hero');
  const missionImg = images.find((img) => img.id === 'mission');

  return (
    <article className="about-page">
      <header className="intro centered">
        <h1>À propos</h1>
        <p>Chez Kasa, nous croyons que chaque voyage mérite un lieu unique où se sentir bien.</p>
        <p>Depuis notre création, nous mettons en relation des voyageurs en quête d&apos;authenticité avec des hôtes passionnés qui aiment partager leur région et leurs bonnes adresses.</p>
      </header>

      <figure className="about-hero">
        <Image
          src={heroImg.src}
          alt={buildAlt(heroImg)}
          width={heroImg.width}
          height={heroImg.height}
          sizes="100vw"
          style={{ width: '100%', height: 'auto', objectFit: 'cover', borderRadius: 'var(--banner-radius)' }}
          priority
        />
      </figure>

      <section className="mission-block">
        <div>
          <h2>Notre mission est simple :</h2>
          <ol>
            <li>Offrir une plateforme fiable et simple d&apos;utilisation</li>
            <li>Proposer des hébergements variés et de qualité</li>
            <li>Favoriser des échanges humains et chaleureux entre hôtes et voyageurs</li>
          </ol>
          <p className="mission-conclusion">
            Que vous cherchiez un appartement cosy en centre-ville, une maison en bord de
            mer ou un chalet à la montagne, Kasa vous accompagne pour que chaque séjour
            devienne un souvenir inoubliable.
          </p>
        </div>
        <figure>
          <Image
            src={missionImg.src}
            alt={buildAlt(missionImg)}
            width={missionImg.width}
            height={missionImg.height}
            sizes="(max-width: 768px) 100vw, 40vw"
            style={{ width: '100%', height: 'auto', objectFit: 'cover', borderRadius: 'var(--banner-radius)' }}
            loading="lazy"
          />
        </figure>
      </section>
    </article>
  );
}
