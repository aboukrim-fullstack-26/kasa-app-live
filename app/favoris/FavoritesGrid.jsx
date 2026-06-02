/**
 * @module app/favoris/FavoritesGrid
 * @description Grille de favoris filtrée via le FavoritesContext.
 * Utilise le Context (et non localStorage directement) pour lire
 * les IDs favoris, conformément au backlog Sprint 1.
 *
 * Fix accessibilité (WAVE) :
 *  - Ajout d'un <h2> "Logements favoris" sr-only pour combler le saut h1 → h3
 *    (PropertyCard utilise <h3> en interne pour le titre du logement).
 */
'use client';

import PropertyCard from '@/components/PropertyCard';
import { useFavorites } from '@/lib/FavoritesContext';

/**
 * Grille affichant uniquement les propriétés favorites.
 * @param {{ properties: Array }} props
 * @returns {JSX.Element}
 */
export default function FavoritesGrid({ properties }) {
  const { favoriteIds } = useFavorites();

  const filtered = properties.filter((p) => favoriteIds.includes(p.id));

  if (filtered.length === 0) {
    return (
      <p className="empty-state">
        Vous n&apos;avez pas encore ajouté de favoris. Parcourez l&apos;accueil et
        cliquez sur le cœur d&apos;un logement pour l&apos;enregistrer ici.
      </p>
    );
  }

  return (
    <section className="property-grid" aria-labelledby="favorites-heading">
      {/* h2 sr-only pour combler la hiérarchie h1 → h2 → h3 (WCAG 1.3.1) */}
      <h2 id="favorites-heading" className="sr-only">Logements favoris</h2>
      {filtered.map((property) => (
        <PropertyCard key={property.id} property={property} />
      ))}
    </section>
  );
}
