/**
 * @module app/HomeClient
 * @description Client Component de la page d'accueil.
 * Gère le filtrage, la pagination et l'affichage de la grille de logements.
 *
 * Fix accessibilité (WAVE) :
 *  - Ajout d'un <h2> "Nos logements disponibles" pour combler le saut h1 → h3
 *    détecté par WAVE ("Skipped heading level")
 *  - Le titre est masqué visuellement (sr-only) mais lu par les lecteurs d'écran
 */
'use client';
import { useState } from 'react';
import PropertyCard from '@/components/PropertyCard';
import SearchFilter from '@/components/SearchFilter';
import Pagination from '@/components/Pagination';
import { getPropertyPrice } from '@/lib/api';

const PER_PAGE = 9;

/**
 * Composant client de la page d'accueil.
 *
 * @param {{ properties: Array<object> }} props
 * @returns {JSX.Element}
 */
export default function HomeClient({ properties }) {
  const [filtered, setFiltered] = useState(properties);
  const [page, setPage] = useState(1);

  /** @param {object} p */
  const getPrice = (p) => p.price_per_night || getPropertyPrice(p.id);
  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <>
      <SearchFilter
        properties={properties}
        onFilter={(f) => { setFiltered(f); setPage(1); }}
        getPrice={getPrice}
      />
      <section className="property-grid" aria-labelledby="properties-heading">
        {/* h2 visible OU sr-only selon la maquette — ici masqué visuellement,
            mais lu par NVDA/VoiceOver et indexé par Google. Comble la
            hiérarchie de titres h1 → h2 → h3 (WCAG 1.3.1, WAVE "Skipped heading level"). */}
        <h2 id="properties-heading" className="sr-only">Nos logements disponibles</h2>
        {paginated.map((p) => <PropertyCard key={p.id} property={p} />)}
      </section>
      {filtered.length === 0 && <p className="empty-state">Aucun logement ne correspond à votre recherche.</p>}
      <Pagination total={filtered.length} page={page} perPage={PER_PAGE} onChange={setPage} />
    </>
  );
}
