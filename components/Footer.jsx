/**
 * @module components/Footer
 * @description Pied de page du site Kasa.
 * Affiche le logo et le copyright avec l'année courante générée dynamiquement.
 *
 * Le logo est décoratif (alt vide) car le pied de page est annoncé comme
 * <footer role="contentinfo"> par les lecteurs d'écran, et le copyright
 * juste à côté porte déjà le nom "Kasa".
 */
import Image from 'next/image';
import s from './Footer.module.css';

/**
 * Configuration du logo du footer.
 * Centralisée pour faciliter la maintenance.
 *
 * @type {{ src: string, width: number, height: number, alt: string }}
 */
const LOGO = {
  src: '/logo-footer.svg',
  width: 40,
  height: 40,
  alt: '',
};

/**
 * Composant Footer — pied de page du site.
 * L'année du copyright est calculée dynamiquement à chaque rendu.
 *
 * @returns {JSX.Element}
 */
export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className={s.footer} role="contentinfo">
      <Image
        src={LOGO.src}
        alt={LOGO.alt}
        width={LOGO.width}
        height={LOGO.height}
      />
      <p>© {year} Kasa. All rights reserved</p>
    </footer>
  );
}
