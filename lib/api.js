/**
 * @module lib/api
 * @description Service Layer — couche d'abstraction entre les composants React
 * et la source de données. Bascule transparente mock JSON ↔ API Express via
 * la variable d'environnement {@link USE_MOCK}.
 *
 * Implémente le Repository Pattern : aucun composant ne sait d'où viennent
 * les données. Une migration BDD ne touche que ce fichier.
 *
 * Catégories de fonctions :
 *  - PROPERTIES : CRUD logements
 *  - SLUGS : génération d'URLs SEO-friendly
 *  - PRIX : table de correspondance ID → prix
 *  - AUTH : login / register (JWT)
 *  - USERS : CRUD utilisateurs
 *  - FAVORITES : ajout / retrait / liste côté serveur
 *  - MESSAGES : conversations entre hôte et voyageur
 *  - RATINGS : notation des propriétés
 *  - UPLOAD : envoi / suppression d'images
 */

import propertiesData from './properties.json';

/**
 * URL de base de l'API Express. Configurable via `NEXT_PUBLIC_API_URL`.
 * @type {string}
 */
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/**
 * Flag de bascule mock ↔ API.
 * - `true` (défaut) : lecture du fichier JSON local — autonome, idéal pour démo.
 * - `false` : appels à l'API Express — nécessite un backend lancé.
 *
 * Contrôlé par `NEXT_PUBLIC_USE_MOCK` ; tout sauf `'false'` active le mock.
 * @type {boolean}
 */
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK !== 'false';

/**
 * Wrapper interne autour de `fetch` qui transforme les erreurs réseau
 * (`TypeError: Failed to fetch`) en messages clairs pour l'utilisateur.
 *
 * @private
 * @param {string} url - URL complète de la requête
 * @param {RequestInit} [opts={}] - Options fetch standard
 * @returns {Promise<Response>}
 * @throws {Error} Si le serveur est injoignable
 */
async function apiFetch(url, opts = {}) {
  try { return await fetch(url, opts); }
  catch (err) {
    if (err.message === 'Failed to fetch' || err.name === 'TypeError')
      throw new Error(`Impossible de contacter le serveur (${API_BASE}). Vérifiez que le backend est lancé.`);
    throw err;
  }
}

/**
 * Construit l'en-tête `Authorization: Bearer <token>` pour les requêtes authentifiées.
 *
 * @private
 * @param {string} token - JWT d'authentification
 * @returns {{ Authorization: string }}
 */
function authHeader(token) { return { Authorization: `Bearer ${token}` }; }

/* ═══════════════════════════════════════════════════════════
 * PROPERTIES — CRUD logements
 * ═══════════════════════════════════════════════════════════ */

/**
 * Récupère la liste complète des propriétés.
 * En mode mock, retourne les données du JSON local.
 * En mode API, appelle `GET /api/properties` avec revalidation ISR (60s).
 *
 * @returns {Promise<Array<object>>} Liste des propriétés
 * @throws {Error} Si la récupération API échoue
 */
export async function getProperties() {
  if (USE_MOCK) return propertiesData;
  const r = await apiFetch(`${API_BASE}/api/properties`, { next: { revalidate: 60 } });
  if (!r.ok) throw new Error('Erreur récupération propriétés');
  return r.json();
}

/**
 * Récupère une propriété par son identifiant.
 *
 * @param {string} id - Identifiant unique de la propriété
 * @returns {Promise<object|null>} La propriété, ou `null` si introuvable
 */
export async function getPropertyById(id) {
  if (USE_MOCK) return propertiesData.find(p => p.id === id) || null;
  const r = await apiFetch(`${API_BASE}/api/properties/${id}`, { next: { revalidate: 60 } });
  if (!r.ok) return null;
  return r.json();
}

/**
 * Crée une nouvelle propriété. Nécessite une authentification.
 *
 * @param {object} data - Champs de la propriété (title, description, location, price, etc.)
 * @param {string} token - JWT Bearer token de l'utilisateur connecté
 * @returns {Promise<object>} La propriété créée (avec son id généré)
 * @throws {Error} Si la création échoue (validation, auth)
 */
export async function createProperty(data, token) {
  const r = await apiFetch(`${API_BASE}/api/properties`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeader(token) },
    body: JSON.stringify(data),
  });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Erreur création'); return d;
}

/**
 * Met à jour une propriété existante (PATCH partiel).
 *
 * @param {string} id - Identifiant de la propriété
 * @param {object} data - Champs à mettre à jour
 * @param {string} token - JWT Bearer token
 * @returns {Promise<object>} La propriété mise à jour
 * @throws {Error} Si la mise à jour échoue
 */
export async function updateProperty(id, data, token) {
  const r = await apiFetch(`${API_BASE}/api/properties/${id}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', ...authHeader(token) },
    body: JSON.stringify(data),
  });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Erreur mise à jour'); return d;
}

/**
 * Supprime une propriété.
 *
 * @param {string} id - Identifiant de la propriété
 * @param {string} token - JWT Bearer token
 * @returns {Promise<void>}
 * @throws {Error} Si la suppression échoue
 */
export async function deleteProperty(id, token) {
  const r = await apiFetch(`${API_BASE}/api/properties/${id}`, {
    method: 'DELETE', headers: authHeader(token),
  });
  if (!r.ok && r.status !== 204) { const d = await r.json(); throw new Error(d.error || 'Erreur suppression'); }
}

/* ═══════════════════════════════════════════════════════════
 * SLUGS — URLs SEO-friendly
 * ═══════════════════════════════════════════════════════════ */

/**
 * Génère un slug SEO-friendly à partir d'un titre et d'un id.
 * Normalise les accents, met en minuscules, remplace les caractères
 * non alphanumériques par des tirets, puis concatène l'id en suffixe.
 *
 * @example
 * generateSlug('Loft cosy au Marais', 'abc123') // → 'loft-cosy-au-marais-abc123'
 *
 * @param {string} t - Titre brut de la propriété
 * @param {string} id - Identifiant unique
 * @returns {string} Slug normalisé pour URL
 */
export function generateSlug(t, id) {
  return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + id;
}

/**
 * Extrait l'identifiant à partir d'un slug généré par {@link generateSlug}.
 * L'id est toujours le dernier segment après le dernier tiret.
 *
 * @example
 * extractIdFromSlug('loft-cosy-au-marais-abc123') // → 'abc123'
 *
 * @param {string} s - Slug à parser
 * @returns {string} L'identifiant extrait
 */
export function extractIdFromSlug(s) { return s.split('-').pop(); }

/* ═══════════════════════════════════════════════════════════
 * PRIX — Table de correspondance ID → prix par nuit (mode mock)
 * ═══════════════════════════════════════════════════════════ */

/**
 * Table de correspondance interne : identifiant de propriété → prix en euros par nuit.
 * Utilisée uniquement en mode mock (les vrais prix viennent de l'API en mode prod).
 * @private
 * @type {Object.<string, number>}
 */
const MP = { c67ab8a7:150,b9123946:240,'46d188c5':100,'7af00cd6':120,'0979876d':170,f72a452f:140,b4c67936:80,bc6f7112:280,cb2f9222:160,d60ca600:130,'2cf259e1':110,'5323c29b':200,af6d2d48:180,'7cbb378e':150,ba55a0cc:110,'1e181317':100,'1e180563':100,'2139a317':220,'6ff132c6':170,cb02d69b:200 };

/**
 * Retourne le prix par nuit d'une propriété donnée.
 * Fallback à 120 € si l'id n'est pas dans la table.
 *
 * @param {string} id - Identifiant de la propriété
 * @returns {number} Prix en euros par nuit
 */
export function getPropertyPrice(id) { return MP[id] || 120; }

/* ═══════════════════════════════════════════════════════════
 * AUTH — Connexion et inscription (JWT)
 * ═══════════════════════════════════════════════════════════ */

/**
 * Authentifie un utilisateur via email + mot de passe.
 * Retourne un objet contenant le JWT à stocker côté client (localStorage / cookie).
 *
 * @param {string} email - Email de l'utilisateur
 * @param {string} password - Mot de passe en clair (transmis en HTTPS)
 * @returns {Promise<{ token: string, user: object }>} Token JWT + données utilisateur
 * @throws {Error} Si les identifiants sont invalides
 */
export async function loginUser(email, password) {
  const r = await apiFetch(`${API_BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Identifiants incorrects'); return d;
}

/**
 * Crée un nouveau compte utilisateur.
 *
 * @param {{ email: string, password: string, name: string, [key: string]: any }} data - Données d'inscription
 * @returns {Promise<{ token: string, user: object }>} Token JWT + utilisateur créé
 * @throws {Error} Si l'inscription échoue (email déjà utilisé, validation, etc.)
 */
export async function registerUser(data) {
  const r = await apiFetch(`${API_BASE}/auth/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || "Erreur inscription"); return d;
}

/* ═══════════════════════════════════════════════════════════
 * USERS — Gestion des utilisateurs
 * ═══════════════════════════════════════════════════════════ */

/**
 * Récupère les informations d'un utilisateur par son id.
 *
 * @param {string} id - Identifiant de l'utilisateur
 * @param {string} token - JWT Bearer token
 * @returns {Promise<object|null>} L'utilisateur, ou `null` si introuvable
 */
export async function getUser(id, token) {
  const r = await apiFetch(`${API_BASE}/api/users/${id}`, { headers: authHeader(token) });
  if (!r.ok) return null; return r.json();
}

/**
 * Met à jour le profil d'un utilisateur (PATCH partiel).
 *
 * @param {string} id - Identifiant de l'utilisateur
 * @param {object} data - Champs à mettre à jour
 * @param {string} token - JWT Bearer token
 * @returns {Promise<object>} L'utilisateur mis à jour
 * @throws {Error} Si la mise à jour échoue
 */
export async function updateUser(id, data, token) {
  const r = await apiFetch(`${API_BASE}/api/users/${id}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', ...authHeader(token) },
    body: JSON.stringify(data),
  });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Erreur mise à jour profil'); return d;
}

/**
 * Liste tous les utilisateurs. Réservé aux administrateurs.
 *
 * @param {string} token - JWT Bearer token (rôle admin requis)
 * @returns {Promise<Array<object>>} Liste des utilisateurs
 * @throws {Error} Si l'accès est refusé
 */
export async function listUsers(token) {
  const r = await apiFetch(`${API_BASE}/api/users`, { headers: authHeader(token) });
  if (!r.ok) throw new Error('Accès refusé'); return r.json();
}

/**
 * Crée un nouvel utilisateur. Réservé aux administrateurs.
 *
 * @param {object} data - Champs de l'utilisateur à créer
 * @param {string} token - JWT Bearer token (rôle admin requis)
 * @returns {Promise<object>} L'utilisateur créé
 * @throws {Error} Si la création échoue
 */
export async function createUser(data, token) {
  const r = await apiFetch(`${API_BASE}/api/users`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeader(token) },
    body: JSON.stringify(data),
  });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Erreur création'); return d;
}

/* ═══════════════════════════════════════════════════════════
 * FAVORITES — Côté serveur (utilisateur connecté)
 * Côté client, voir contexts/FavoritesContext.js (localStorage).
 * ═══════════════════════════════════════════════════════════ */

/**
 * Ajoute une propriété aux favoris de l'utilisateur authentifié.
 *
 * @param {string} pid - Identifiant de la propriété à ajouter
 * @param {string} token - JWT Bearer token
 * @returns {Promise<object>} Réponse du serveur
 * @throws {Error} Si l'ajout échoue
 */
export async function addFavoriteApi(pid, token) {
  const r = await apiFetch(`${API_BASE}/api/properties/${pid}/favorite`, { method: 'POST', headers: authHeader(token) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
}

/**
 * Retire une propriété des favoris de l'utilisateur authentifié.
 *
 * @param {string} pid - Identifiant de la propriété à retirer
 * @param {string} token - JWT Bearer token
 * @returns {Promise<object>} Réponse du serveur
 * @throws {Error} Si le retrait échoue
 */
export async function removeFavoriteApi(pid, token) {
  const r = await apiFetch(`${API_BASE}/api/properties/${pid}/favorite`, { method: 'DELETE', headers: authHeader(token) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
}

/**
 * Récupère la liste des favoris d'un utilisateur (côté serveur).
 *
 * @param {string} uid - Identifiant de l'utilisateur
 * @param {string} token - JWT Bearer token
 * @returns {Promise<Array<object>>} Liste des propriétés favorites (vide si erreur)
 */
export async function getUserFavorites(uid, token) {
  const r = await apiFetch(`${API_BASE}/api/users/${uid}/favorites`, { headers: authHeader(token) });
  if (!r.ok) return []; return r.json();
}

/* ═══════════════════════════════════════════════════════════
 * MESSAGES — Messagerie entre hôte et voyageur (US12)
 * ═══════════════════════════════════════════════════════════ */

/**
 * Récupère la liste des conversations de l'utilisateur connecté.
 * Chaque conversation contient l'interlocuteur et le dernier message.
 *
 * @param {string} token - JWT Bearer token
 * @returns {Promise<Array<object>>} Liste des conversations (vide si erreur)
 */
export async function getConversations(token) {
  const r = await apiFetch(`${API_BASE}/api/messages/conversations`, { headers: authHeader(token) });
  if (!r.ok) return []; return r.json();
}

/**
 * Récupère l'historique complet des messages échangés avec un utilisateur.
 *
 * @param {string} userId - Identifiant de l'interlocuteur
 * @param {string} token - JWT Bearer token
 * @returns {Promise<Array<{ id: string, sender_id: string, content: string, created_at: string }>>}
 */
export async function getMessagesWith(userId, token) {
  const r = await apiFetch(`${API_BASE}/api/messages/${userId}`, { headers: authHeader(token) });
  if (!r.ok) return []; return r.json();
}

/**
 * Envoie un message à un autre utilisateur, éventuellement lié à une propriété.
 *
 * @param {string} receiverId - Identifiant du destinataire
 * @param {string} content - Contenu textuel du message
 * @param {string|null} propertyId - Identifiant de la propriété concernée (optionnel)
 * @param {string} token - JWT Bearer token
 * @returns {Promise<object>} Message créé (avec id et timestamp)
 * @throws {Error} Si l'envoi échoue
 */
export async function sendMessage(receiverId, content, propertyId, token) {
  const r = await apiFetch(`${API_BASE}/api/messages`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeader(token) },
    body: JSON.stringify({ receiver_id: receiverId, content, property_id: propertyId }),
  });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Erreur envoi'); return d;
}

/* ═══════════════════════════════════════════════════════════
 * RATINGS — Notation des propriétés
 * ═══════════════════════════════════════════════════════════ */

/**
 * Ajoute une note (et un commentaire optionnel) à une propriété.
 *
 * @param {string} pid - Identifiant de la propriété
 * @param {number} score - Note de 1 à 5
 * @param {string} token - JWT Bearer token
 * @param {string|null} [comment=null] - Commentaire optionnel
 * @returns {Promise<object>} Notation créée (avec id et timestamp)
 * @throws {Error} Si la notation échoue
 */
export async function addRating(pid, score, token, comment = null) {
  const r = await apiFetch(`${API_BASE}/api/properties/${pid}/ratings`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeader(token) },
    body: JSON.stringify({ score: Number(score), comment }),
  });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Erreur notation'); return d;
}

/* ═══════════════════════════════════════════════════════════
 * UPLOAD D'IMAGES
 * ═══════════════════════════════════════════════════════════ */

/**
 * Upload une image vers le serveur via POST /api/uploads/image (multipart/form-data).
 *
 * @param {File} file - Objet File du navigateur
 * @param {string} token - JWT Bearer token
 * @param {{ purpose?: string, property_id?: string }} [meta={}] - Métadonnées optionnelles
 *  (par exemple `purpose: 'cover'` ou `property_id: 'abc123'`)
 * @returns {Promise<{ url: string, filename: string, size: number, mimetype: string }>}
 *  Le champ `url` est absolu (préfixé par {@link API_BASE}).
 * @throws {Error} Si l'upload échoue (type non supporté, taille, etc.)
 */
export async function uploadImage(file, token, meta = {}) {
  const formData = new FormData();
  formData.append('file', file);
  if (meta.purpose) formData.append('purpose', meta.purpose);
  if (meta.property_id) formData.append('property_id', meta.property_id);

  const r = await apiFetch(`${API_BASE}/api/uploads/image`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "Erreur lors de l'upload");
  // Retourner l'URL complète (avec le domaine du backend)
  return { ...d, url: `${API_BASE}${d.url}` };
}

/**
 * Supprime une ou plusieurs images du serveur.
 *
 * @param {string[]} urls - URLs ou noms de fichiers à supprimer
 * @param {string} token - JWT Bearer token
 * @returns {Promise<object>} Réponse du serveur (résumé des suppressions)
 */
export async function deleteImages(urls, token) {
  const r = await apiFetch(`${API_BASE}/api/uploads/images`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', ...authHeader(token) },
    body: JSON.stringify({ urls }),
  });
  return r.json();
}
