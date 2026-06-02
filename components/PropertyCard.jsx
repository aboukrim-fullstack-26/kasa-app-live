/**
 * @module components/PropertyCard
 * @description Carte d'une propriété affichée dans la grille de l'accueil.
 *
 * Refactor accessibilité (WAVE) :
 *  - Avant : 2 <Link> vers la même URL (image + bloc texte) → "Redundant link" WAVE
 *  - Après : 1 seul <Link> englobant image + texte + bouton favori extrait
 *    en dehors du lien pour rester cliquable indépendamment
 *
 * Le texte alternatif (alt) de l'image est dynamique : il inclut le titre
 * ET la localisation pour les lecteurs d'écran et le SEO.
 */
import Link from 'next/link';
import Image from 'next/image';
import FavoriteButton from './FavoriteButton';
import { generateSlug, getPropertyPrice } from '@/lib/api';
import s from './PropertyCard.module.css';

/**
 * Construit un texte alternatif descriptif pour l'image d'une propriété.
 * Combine titre + localisation pour produire un alt riche et contextualisé.
 *
 * @example
 * buildAlt({ title: 'Loft cosy', location: 'Paris 4e' })
 * // → 'Loft cosy, logement à louer à Paris 4e'
 *
 * @param {{ title: string, location?: string }} property
 * @returns {string} Texte alternatif descriptif
 */
function buildAlt({ title, location }) {
  return location
    ? `${title}, logement à louer à ${location}`
    : `${title}, logement à louer sur Kasa`;
}

/**
 * Carte de propriété.
 * Toute la carte (image + texte) est un seul lien cliquable, conformément
 * à la recommandation WCAG/WAVE pour éviter les liens redondants.
 * Le bouton favori reste en dehors du lien pour ne pas déclencher la
 * navigation au clic sur le cœur.
 *
 * @param {{ property: object }} props
 * @returns {JSX.Element}
 */
export default function PropertyCard({ property }) {
  const slug = property.slug ? `${property.slug}-${property.id}` : generateSlug(property.title, property.id);
  const price = property.price_per_night || getPropertyPrice(property.id);
  const href = `/propriete/${slug}`;

  return (
    <article className={s.card} data-property-card={property.id}>
      {/* UN SEUL lien englobe image + infos pour éviter "Redundant link" WAVE */}
      <Link
        className={s.cardLink}
        href={href}
        aria-label={`${property.title} — ${property.location || 'Voir le logement'} — ${price}€ par nuit`}
      >
        <div className={s.media}>
          <Image
            src={property.cover}
            alt={buildAlt(property)}
            fill
            sizes="(max-width:768px) 100vw,(max-width:1023px) 50vw,33vw"
            style={{ objectFit: 'cover' }}
            loading="lazy"
          />
        </div>
        <div className={s.info}>
          <h3>{property.title}</h3>
          <p className="muted">{property.location}</p>
          <p className="price"><strong>{price}€</strong><span> par nuit</span></p>
        </div>
      </Link>
      {/* Le bouton favori est HORS du lien pour rester actionnable indépendamment */}
      <FavoriteButton id={property.id} variant="small" />
    </article>
  );
}
