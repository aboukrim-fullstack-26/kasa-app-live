/**
 * @module app/mes-annonces/AnnoncesClient
 * @description Page de gestion des annonces du propriétaire/admin.
 * Composant client qui gère la liste, l'ajout, la modification et la
 * suppression des propriétés. Protégé par ProtectedRoute (rôles owner/admin).
 *
 * Fix accessibilité (WAVE) :
 *  - Ajout d'un <h2> sr-only "Liste de mes annonces" pour combler le saut
 *    h1 → h3 détecté par WAVE (WCAG 1.3.1 — Info and Relationships)
 *  - Alt enrichi sur l'image : titre + localisation au lieu du seul titre
 *  - aria-label descriptifs sur le lien card-media et les boutons
 *    Modifier/Supprimer pour les lecteurs d'écran (WCAG 2.4.4 — Link Purpose)
 */
'use client';
import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/AuthContext';
import { getProperties, createProperty, updateProperty, deleteProperty, generateSlug, uploadImage } from '@/lib/api';
import ProtectedRoute from '@/components/ProtectedRoute';
import Pagination from '@/components/Pagination';
import Link from 'next/link';
import Image from 'next/image';

const EQUIPMENTS_LIST = [
  'Micro-Ondes','Clic-clac','Douche italienne','Four','Frigo','Rangements','WIFI','Lit','Parking',
  'Bouilloire','Sèche Cheveux','SDB','Machine à laver','Toilettes sèches','Cuisine équipée',
  'Cintres','Télévision','Baie vitrée','Chambre Séparée','Hotte','Climatisation','Baignoire',
  'Frigo Américain','Vue Parc'
];
const TAGS_LIST = ['Parc','Night Life','Culture','Nature','Touristique','Vue sur mer','Pour les couples','Famille','Forêt'];

export default function AnnoncesClient() {
  return <ProtectedRoute roles={['owner','admin']}><AnnoncesContent /></ProtectedRoute>;
}

function AnnoncesContent() {
  const { user, token } = useAuth();
  const [properties, setProperties] = useState([]);
  const [editing, setEditing] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const perPage = 6;
  const searchParams = useSearchParams();
  const router = useRouter();

  const load = async () => {
    const all = await getProperties();
    const mine = user.role === 'admin' ? all : all.filter(p => (p.host?.id || p.host_id) === user.id);
    setProperties(mine); setLoading(false);
    // Si un ?edit=<id> est dans l'URL, ouvrir directement le formulaire d'édition
    const editId = searchParams.get('edit');
    if (editId) {
      const target = all.find(p => p.id === editId);
      if (target) setEditing(target);
      // Nettoyer l'URL pour éviter de rouvrir au refresh
      router.replace('/mes-annonces');
    }
  };
  useEffect(() => { load(); }, []);

  const handleDelete = async (id) => {
    if (!confirm('Supprimer cette annonce ?')) return;
    try { await deleteProperty(id, token); setFeedback({type:'success',message:'Annonce supprimée.'}); load(); }
    catch (err) { setFeedback({type:'error',message:err.message}); }
  };

  if (loading) return <div className="empty-state">Chargement...</div>;
  const paginated = properties.slice((page-1)*perPage, page*perPage);

  return (
    <div className="add-page">
      <Link href="/" className="back-link">← Retour</Link>
      {editing ? (
        <PropertyForm initial={editing==='new'?null:editing} token={token} userId={user.id}
          onDone={()=>{setEditing(null);load();}} onCancel={()=>setEditing(null)} setFeedback={setFeedback} />
      ) : (
        <>
          <div className="add-header">
            <h1>Mes annonces</h1>
            <button className="submit-top" onClick={()=>setEditing('new')}>+ Ajouter un logement</button>
          </div>
          {feedback && <p className={`form-feedback${feedback.type==='error'?' error':''}`}>{feedback.message}</p>}
          {properties.length===0 && <p className="empty-state">Vous n&apos;avez pas encore d&apos;annonces.</p>}
          {/* Fix WAVE : <section> + h2 sr-only pour combler la hiérarchie h1 → h2 → h3 */}
          <section className="property-grid" aria-labelledby="my-listings-heading">
            <h2 id="my-listings-heading" className="sr-only">Liste de mes annonces</h2>
            {paginated.map(p => (
              <article key={p.id} className="property-card">
                <Link
                  className="card-media"
                  href={`/propriete/${p.slug?p.slug+'-'+p.id:generateSlug(p.title,p.id)}`}
                  aria-label={`Voir ${p.title}${p.location ? ' — ' + p.location : ''}`}
                >
                  {p.cover && (
                    <Image
                      src={p.cover}
                      alt={`${p.title}${p.location ? ', logement à louer à ' + p.location : ''}`}
                      fill
                      style={{objectFit:'cover'}}
                    />
                  )}
                </Link>
                <div className="card-info">
                  <h3>{p.title}</h3>
                  <p className="muted">{p.location}</p>
                  <p className="price"><strong>{p.price_per_night||0}€</strong><span> / nuit</span></p>
                  <div style={{display:'flex',gap:8,marginTop:8}}>
                    <button
                      className="primary-btn"
                      onClick={()=>setEditing(p)}
                      style={{fontSize:12,padding:'8px 14px'}}
                      aria-label={`Modifier l'annonce ${p.title}`}
                    >
                      Modifier
                    </button>
                    <button
                      className="primary-btn"
                      onClick={()=>handleDelete(p.id)}
                      style={{fontSize:12,padding:'8px 14px',background:'var(--muted)'}}
                      aria-label={`Supprimer l'annonce ${p.title}`}
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>
          <Pagination total={properties.length} page={page} perPage={perPage} onChange={setPage} />
        </>
      )}
    </div>
  );
}

/** Champ input + bouton "+" pour upload fichier ou URL */
function ImageField({ label, value, onChange, token, purpose, linkText }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploading(true);
    try {
      const result = await uploadImage(file, token, { purpose });
      onChange(result.url);
    } catch (err) { alert(err.message); }
    setUploading(false);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="field">
      <label>{label}</label>
      <div className="img-input-row">
        <input type="text" placeholder={uploading ? 'Upload en cours...' : ''} value={value} onChange={e => onChange(e.target.value)} />
        <button type="button" className="img-plus-btn" onClick={() => inputRef.current?.click()} aria-label="Uploader une image">+</button>
      </div>
      <input ref={inputRef} type="file" accept="image/*" onChange={handleFile} style={{display:'none'}} />
      {linkText && (
        <button type="button" className="add-link" onClick={() => inputRef.current?.click()}>
          +{linkText}
        </button>
      )}
    </div>
  );
}

/** Champ image multiple : input + "+" + liste + "+Ajouter une image" */
function ImageListField({ label, images, onAdd, onRemove, token, purpose }) {
  const inputRef = useRef(null);
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploading(true);
    try {
      const result = await uploadImage(file, token, { purpose });
      onAdd(result.url);
    } catch (err) { alert(err.message); }
    setUploading(false);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleUrlAdd = () => {
    if (urlInput.trim()) { onAdd(urlInput.trim()); setUrlInput(''); }
  };

  return (
    <div className="field">
      <label>{label}</label>
      <div className="img-input-row">
        <input type="text" placeholder={uploading ? 'Upload en cours...' : ''}
          value={urlInput} onChange={e => setUrlInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleUrlAdd())} />
        <button type="button" className="img-plus-btn" onClick={() => inputRef.current?.click()} aria-label="Uploader">+</button>
      </div>
      <input ref={inputRef} type="file" accept="image/*" onChange={handleFile} style={{display:'none'}} />
      <button type="button" className="add-link" onClick={() => inputRef.current?.click()}>
        +Ajouter une image
      </button>
      {images.length > 0 && (
        <ul className="mini-list">
          {images.map((url, i) => (
            <li key={url+i}>
              <span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',flex:1}}>{url.split('/').pop()}</span>
              <button type="button" onClick={() => onRemove(url)} aria-label="Supprimer">×</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PropertyForm({ initial, token, userId, onDone, onCancel, setFeedback }) {
  const isEdit = !!initial;
  const [title, setTitle] = useState(initial?.title || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [postalCode, setPostalCode] = useState(initial?.postal_code || '');
  const [location, setLocation] = useState(initial?.location || '');
  const [price, setPrice] = useState(initial?.price_per_night || 80);
  const [cover, setCover] = useState(initial?.cover || '');
  const [hostName, setHostName] = useState(initial?.host?.name || '');
  const [hostPicture, setHostPicture] = useState(initial?.host?.picture || '');
  const [images, setImages] = useState(() => {
    if (!initial?.pictures) return [];
    return (Array.isArray(initial.pictures) ? initial.pictures : [])
      .map(p => typeof p === 'string' ? p : p.url).filter(u => u !== initial?.cover);
  });
  const [equipments, setEquipments] = useState(() =>
    (initial?.equipments || []).map(e => typeof e === 'string' ? e : e.name)
  );
  const [tags, setTags] = useState(() =>
    (initial?.tags || []).map(t => typeof t === 'string' ? t : t.name)
  );
  const [customTag, setCustomTag] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleEq = (eq) => setEquipments(p => p.includes(eq) ? p.filter(e=>e!==eq) : [...p, eq]);
  const toggleTag = (tag) => setTags(p => p.includes(tag) ? p.filter(t=>t!==tag) : [...p, tag]);
  const addImage = (url) => setImages(p => [...p, url]);
  const removeImage = (url) => setImages(p => p.filter(u => u !== url));
  const addCustomTag = () => {
    if (customTag.trim() && !tags.includes(customTag.trim())) {
      setTags(p => [...p, customTag.trim()]); setCustomTag('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const data = { title, description, location, postal_code: postalCode,
        price_per_night: Number(price), cover, host_id: userId,
        host_name: hostName, host_picture: hostPicture,
        equipments, tags, pictures: [cover, ...images].filter(Boolean) };
      if (isEdit) { await updateProperty(initial.id, data, token); setFeedback({type:'success',message:'Annonce mise à jour !'}); }
      else { await createProperty(data, token); setFeedback({type:'success',message:'Annonce créée !'}); }
      onDone();
    } catch (err) { setFeedback({type:'error',message:err.message}); }
    setSaving(false);
  };

  return (
    <>
      <div className="add-header">
        <h1>{isEdit ? "Modifier l'annonce" : 'Ajouter une propriété'}</h1>
        <button className="submit-top" type="submit" form="prop-form" disabled={saving}>
          {saving ? 'Enregistrement...' : isEdit ? 'Mettre à jour' : 'Ajouter'}
        </button>
      </div>

      <form id="prop-form" className="add-grid" onSubmit={handleSubmit}>
        {/* ── Colonne gauche : infos ── */}
        <section className="form-card">
          <div className="field">
            <label htmlFor="f-title">Titre de la propriété</label>
            <input id="f-title" required placeholder="Ex : Appartement cosy au coeur de paris" value={title} onChange={e=>setTitle(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="f-desc">Description</label>
            <textarea id="f-desc" required placeholder="Décrivez votre propriété en détail..." value={description} onChange={e=>setDescription(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="f-postal">Code postal</label>
            <input id="f-postal" value={postalCode} onChange={e=>setPostalCode(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="f-loc">Localisation</label>
            <input id="f-loc" required value={location} onChange={e=>setLocation(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="f-price">Prix par nuit (€)</label>
            <input id="f-price" type="number" min="1" value={price} onChange={e=>setPrice(e.target.value)} />
          </div>
        </section>

        {/* ── Colonne droite haut : images ── */}
        <div className="form-card-group">
          <section className="form-card">
            <ImageField label="Image de couverture" value={cover} onChange={setCover} token={token} purpose="property-cover" />
            <ImageListField label="Image du logement" images={images} onAdd={addImage} onRemove={removeImage} token={token} purpose="property-picture" />
          </section>

          {/* ── Colonne droite bas : hôte ── */}
          <section className="form-card">
            <div className="field">
              <label htmlFor="f-host">Nom de l&apos;hôte</label>
              <input id="f-host" value={hostName} onChange={e=>setHostName(e.target.value)} />
            </div>
            <ImageField label="Photo de profil" value={hostPicture} onChange={setHostPicture} token={token} purpose="user-picture" linkText="Ajouter une image" />
          </section>
        </div>

        {/* ── Équipements ── */}
        <section className="form-card">
          <h2>Équipements</h2>
          <div className="equipments-grid">
            {EQUIPMENTS_LIST.map(eq => (
              <label key={eq} className="check-row">
                <input type="checkbox" checked={equipments.includes(eq)} onChange={()=>toggleEq(eq)} /> {eq}
              </label>
            ))}
          </div>
        </section>

        {/* ── Catégories ── */}
        <section className="form-card">
          <h2>Catégories</h2>
          <div className="tags-wrap">
            {TAGS_LIST.map(tag => (
              <button key={tag} type="button" className={`tag-chip${tags.includes(tag)?' active':''}`} onClick={()=>toggleTag(tag)}>{tag}</button>
            ))}
            {tags.filter(t=>!TAGS_LIST.includes(t)).map(t => (
              <button key={t} type="button" className="tag-chip active" onClick={()=>toggleTag(t)}>{t} ×</button>
            ))}
          </div>
          <div className="field">
            <label htmlFor="f-newtag">Ajouter une catégorie personnalisée</label>
            <div className="img-input-row">
              <input id="f-newtag" placeholder="Nouveau tag" value={customTag}
                onChange={e=>setCustomTag(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addCustomTag())} />
              <button type="button" className="img-plus-btn" onClick={addCustomTag}>+</button>
            </div>
            <button type="button" className="add-link" onClick={addCustomTag}>+Ajouter un tag</button>
          </div>
        </section>

        <div style={{gridColumn:'1/-1',textAlign:'center',paddingBottom:20}}>
          <button type="button" className="submit-btn" onClick={onCancel} style={{background:'var(--muted)'}}>Annuler</button>
        </div>
      </form>
    </>
  );
}
