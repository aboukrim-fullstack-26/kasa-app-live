/**
 * @module components/Header
 * @description En-tête principal du site Kasa.
 * Présent sur toutes les pages, affiche la navigation, le logo, et les actions
 * utilisateur (favoris, messagerie, profil, connexion/déconnexion).
 *
 * Les textes alternatifs des logos sont contextualisés :
 *  - Logo desktop : décoratif (alt vide), car le `aria-label` du lien parent
 *    "Kasa – accueil" porte déjà l'information sémantique.
 *  - Logo mobile : même logique, l'élément parent expose le contexte.
 *
 * Cette double présentation (desktop + mobile) est volontaire — c'est un
 * pattern de responsive design où l'on bascule entre 2 layouts via CSS.
 * Les 2 images ne sont PAS lues ensemble par les lecteurs d'écran car
 * la version cachée a `display: none` (gérée par le CSS module).
 */
'use client';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/AuthContext';
import MobileMenu from './MobileMenu';
import s from './Header.module.css';

/**
 * Configuration des logos affichés dans le header.
 * Centralisée pour faciliter la maintenance (changement de logo, i18n future).
 * Les alts sont vides car les liens parents portent déjà l'info via aria-label.
 *
 * @type {{
 *   desktop: { src: string, width: number, height: number, alt: string },
 *   mobile: { src: string, width: number, height: number, alt: string }
 * }}
 */
const LOGOS = {
  desktop: { src: '/logo.svg', width: 110, height: 52, alt: '' },
  mobile: { src: '/logo-footer.svg', width: 42, height: 42, alt: '' },
};

/**
 * Composant Header — en-tête principal du site.
 *
 * @returns {JSX.Element}
 */
export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const { isAuthenticated, user, logout } = useAuth();
  const isActive = (h) => pathname === h;
  const role = user?.role;

  return (
    <header className={s.header} role="banner">
      <div className={s.pill}>
        <nav className={s.navLeft} aria-label="Navigation principale">
          <Link className={`${s.navLink}${isActive('') ? ` ${s.active}` : ''}`} href="/">Accueil</Link>
          <Link className={`${s.navLink}${isActive('/a-propos') ? ` ${s.active}` : ''}`} href="/a-propos">À propos</Link>
          {isAuthenticated && (role === 'owner' || role === 'admin') && (
            <Link className={`${s.navLink}${isActive('/mes-annonces') ? ` ${s.active}` : ''}`} href="/mes-annonces">Mes annonces</Link>
          )}
          {isAuthenticated && role === 'admin' && (
            <Link className={`${s.navLink}${isActive('/admin') ? ` ${s.active}` : ''}`} href="/admin">Admin</Link>
          )}
        </nav>
        <Link className={s.logoCenter} href="/" aria-label="Kasa – retour à l'accueil">
          <Image
            src={LOGOS.desktop.src}
            alt={LOGOS.desktop.alt}
            width={LOGOS.desktop.width}
            height={LOGOS.desktop.height}
            priority
          />
        </Link>
        <nav className={s.navRight} aria-label="Actions utilisateur">
          {isAuthenticated && (
            <>
              <Link className={s.iconLink} href="/favoris" aria-label="Favoris">♥</Link>
              <span className={s.separator} aria-hidden="true" />
              <Link className={s.iconLink} href="/messagerie" aria-label="Messages">💬</Link>
              <span className={s.separator} aria-hidden="true" />
              <Link className={s.navLink} href="/profil">{user?.name || 'Profil'}</Link>
              <span className={s.separator} aria-hidden="true" />
              <button className={s.navCta} onClick={logout}>Déconnexion</button>
            </>
          )}
          {!isAuthenticated && <Link className={s.navCta} href="/connexion">Connexion</Link>}
        </nav>
      </div>
      <div className={s.mobileBar}>
        <Link href="/" aria-label="Kasa – retour à l'accueil">
          <Image
            src={LOGOS.mobile.src}
            alt={LOGOS.mobile.alt}
            width={LOGOS.mobile.width}
            height={LOGOS.mobile.height}
          />
        </Link>
        <button className={s.burger} type="button" aria-label="Ouvrir le menu" onClick={() => setMenuOpen(true)}>☰</button>
      </div>
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </header>
  );
}
