import { useState, useEffect } from 'react';
import { getSiteContent, updateSiteContent, uploadImageToCloudinary } from '../../services/api';
import {
  DEFAULT_SITE_CONTENT,
  mergeContent,
  getYouTubeId,
} from '../../config/siteContent';
import type {
  SiteContentKey,
  SiteContentMap,
  NosotrasContent,
  CategoriasContent,
  AnuncioContent,
  ContactoContent,
} from '../../config/siteContent';

const INPUT_CLASS =
  'w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm font-body text-gray-800 focus:outline-none focus:ring-2 focus:ring-navy/30';
const LABEL_CLASS = 'block text-sm font-medium text-navy font-body mb-2';

// ── Campos reutilizables ────────────────────────────────────────────────────

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  multiline?: boolean;
  rows?: number;
}

function TextField({ label, value, onChange, hint, multiline, rows = 4 }: TextFieldProps) {
  return (
    <div>
      <label className={LABEL_CLASS}>{label}</label>
      {multiline ? (
        <textarea
          rows={rows}
          value={value}
          onChange={e => onChange(e.target.value)}
          className={`${INPUT_CLASS} resize-y`}
        />
      ) : (
        <input
          type="text"
          value={value}
          onChange={e => onChange(e.target.value)}
          className={INPUT_CLASS}
        />
      )}
      {hint && <p className="mt-1.5 text-xs text-gray-400 font-body">{hint}</p>}
    </div>
  );
}

interface ImageFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  hint?: string;
}

function ImageField({ label, value, onChange, hint }: ImageFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setUploading(true);
      setError(null);
      onChange(await uploadImageToCloudinary(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir la imagen');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <label className={LABEL_CLASS}>{label}</label>
      <div className="flex items-start gap-4">
        {value ? (
          <img src={value} alt="" className="w-24 h-24 object-cover rounded-lg border border-gray-200 shrink-0" />
        ) : (
          <div className="w-24 h-24 rounded-lg border border-dashed border-gray-300 flex items-center justify-center text-xs text-gray-400 font-body shrink-0 text-center px-2">
            Sin imagen
          </div>
        )}
        <div className="flex-1 min-w-0">
          <input
            type="file"
            accept="image/*"
            onChange={handleFile}
            disabled={uploading}
            className="block w-full text-sm text-gray-500 font-body
              file:mr-3 file:py-2 file:px-4 file:border-0 file:rounded
              file:text-sm file:font-medium file:bg-navy file:text-white
              file:cursor-pointer hover:file:bg-blue disabled:opacity-50"
          />
          {uploading && <p className="mt-1.5 text-xs text-blue font-body">Subiendo imagen...</p>}
          {error && <p className="mt-1.5 text-xs text-red-600 font-body">{error}</p>}
          {hint && <p className="mt-1.5 text-xs text-gray-400 font-body">{hint}</p>}
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="mt-2 text-xs text-red-600 underline cursor-pointer font-body"
            >
              Quitar imagen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-6 space-y-5">
      <h2 className="font-heading text-2xl text-navy">{title}</h2>
      {children}
    </div>
  );
}

// ── Guardado compartido por los tres editores ───────────────────────────────

type SaveStatus = { type: 'ok' | 'error'; message: string } | null;

function useEditor<K extends SiteContentKey>(key: K) {
  const [data, setData] = useState<SiteContentMap[K]>(DEFAULT_SITE_CONTENT[key]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<SaveStatus>(null);

  useEffect(() => {
    getSiteContent(key)
      .then(saved => setData(mergeContent(DEFAULT_SITE_CONTENT[key], saved)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [key]);

  async function save(toSave: SiteContentMap[K] = data) {
    try {
      setSaving(true);
      setStatus(null);
      await updateSiteContent(key, toSave);
      setData(toSave);
      setStatus({ type: 'ok', message: 'Cambios guardados. Ya se ven en la web.' });
    } catch {
      setStatus({
        type: 'error',
        message: 'No se pudieron guardar los cambios. Si el problema continúa, cierra sesión y vuelve a entrar.',
      });
    } finally {
      setSaving(false);
    }
  }

  return { data, setData, loading, saving, status, save };
}

interface SaveBarProps {
  saving: boolean;
  status: SaveStatus;
  onSave: () => void;
}

function SaveBar({ saving, status, onSave }: SaveBarProps) {
  return (
    <div className="flex items-center gap-4 flex-wrap">
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="bg-navy text-white font-body font-medium px-6 py-2.5 rounded-lg hover:bg-blue transition-colors cursor-pointer disabled:opacity-60"
      >
        {saving ? 'Guardando...' : 'Guardar cambios'}
      </button>
      {status && (
        <p className={`text-sm font-body ${status.type === 'ok' ? 'text-green-700' : 'text-red-600'}`}>
          {status.message}
        </p>
      )}
    </div>
  );
}

// ── Editor: página Nosotras ────────────────────────────────────────────────

function NosotrasEditor() {
  const { data, setData, loading, saving, status, save } = useEditor('nosotras');

  if (loading) return <p className="text-gray-400 font-body text-sm">Cargando...</p>;

  const images = [0, 1, 2, 3].map(i => data.telas.images[i] ?? '');
  const videoId = getYouTubeId(data.vision.video_url);

  function patch<S extends keyof NosotrasContent>(section: S, values: Partial<NosotrasContent[S]>) {
    setData(prev => ({ ...prev, [section]: { ...prev[section], ...values } }));
  }

  function handleSave() {
    // Se limpian las líneas vacías antes de guardar
    save({
      ...data,
      telas: { ...data.telas, images },
      mujer: { ...data.mujer, lines: data.mujer.lines.map(l => l.trim()).filter(Boolean) },
    });
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <Card title="Presentación (Dina)">
        <ImageField
          label="Foto"
          value={data.hero.image_url}
          onChange={url => patch('hero', { image_url: url })}
          hint="Mejor una foto vertical y de buena calidad."
        />
        <TextField label="Frase pequeña (encima del título)" value={data.hero.eyebrow} onChange={v => patch('hero', { eyebrow: v })} />
        <TextField label="Título" value={data.hero.title} onChange={v => patch('hero', { title: v })} />
        <TextField label="Texto" multiline rows={7} value={data.hero.text} onChange={v => patch('hero', { text: v })} />
      </Card>

      <Card title="Telas">
        <TextField label="Título" value={data.telas.title} onChange={v => patch('telas', { title: v })} />
        <TextField label="Texto" multiline rows={5} value={data.telas.text} onChange={v => patch('telas', { text: v })} />
        <TextField
          label="Frase destacada"
          multiline
          rows={2}
          value={data.telas.highlight}
          onChange={v => patch('telas', { highlight: v })}
          hint="Se muestra en mayúsculas."
        />
        {images.map((url, i) => (
          <ImageField
            key={i}
            label={`Foto ${i + 1}`}
            value={url}
            onChange={newUrl => patch('telas', { images: images.map((u, j) => (j === i ? newUrl : u)) })}
            hint={i === 0 ? 'Mejor fotos verticales. Si dejas alguna vacía, no se muestra.' : undefined}
          />
        ))}
      </Card>

      <Card title="Nuestra visión y vídeo">
        <TextField label="Título" value={data.vision.title} onChange={v => patch('vision', { title: v })} />
        <TextField label="Texto" multiline rows={6} value={data.vision.text} onChange={v => patch('vision', { text: v })} />
        <div>
          <TextField
            label="Enlace del vídeo de YouTube"
            value={data.vision.video_url}
            onChange={v => patch('vision', { video_url: v })}
            hint="Pega el enlace tal cual lo copias de YouTube. Déjalo vacío para no mostrar vídeo."
          />
          {data.vision.video_url && (
            <p className={`mt-1.5 text-xs font-body ${videoId ? 'text-green-700' : 'text-red-600'}`}>
              {videoId ? 'Enlace válido.' : 'No parece un enlace de YouTube válido: el vídeo no se mostrará.'}
            </p>
          )}
        </div>
        <TextField
          label="Texto del enlace a la tienda"
          value={data.vision.link_label}
          onChange={v => patch('vision', { link_label: v })}
          hint="Déjalo vacío para quitar el enlace."
        />
      </Card>

      <Card title="¿Qué tipo de mujer eres?">
        <TextField label="Título" value={data.mujer.title} onChange={v => patch('mujer', { title: v })} />
        <TextField
          label="Lista (una línea por frase)"
          multiline
          rows={5}
          value={data.mujer.lines.join('\n')}
          onChange={v => patch('mujer', { lines: v.split('\n') })}
        />
        <TextField
          label="Texto del enlace a la tienda"
          value={data.mujer.link_label}
          onChange={v => patch('mujer', { link_label: v })}
          hint="Déjalo vacío para quitar el enlace."
        />
        <ImageField label="Foto" value={data.mujer.image_url} onChange={url => patch('mujer', { image_url: url })} />
      </Card>

      <Card title="Mensaje final">
        <TextField label="Texto" multiline rows={6} value={data.cierre.text} onChange={v => patch('cierre', { text: v })} />
      </Card>

      <SaveBar saving={saving} status={status} onSave={handleSave} />
    </div>
  );
}

// ── Editor: categorías destacadas (inicio) ─────────────────────────────────

const CATEGORY_DESTINATIONS = ['Página de la oferta', 'Página de la colección', 'Tienda (catálogo)'];

function CategoriasEditor() {
  const { data, setData, loading, saving, status, save } = useEditor('categorias');

  if (loading) return <p className="text-gray-400 font-body text-sm">Cargando...</p>;

  function patchItem(index: number, values: Partial<CategoriasContent['items'][number]>) {
    setData(prev => ({
      items: prev.items.map((item, i) => (i === index ? { ...item, ...values } : item)),
    }));
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <p className="text-sm text-gray-500 font-body">
        Son las 3 tarjetas grandes de la página de inicio. Puedes cambiar la foto y el título; el enlace de cada una es fijo.
      </p>
      {data.items.map((item, i) => (
        <Card key={i} title={`Tarjeta ${i + 1}`}>
          <p className="text-xs text-gray-400 font-body -mt-3">Lleva a: {CATEGORY_DESTINATIONS[i]}</p>
          <ImageField
            label="Foto"
            value={item.image_url}
            onChange={url => patchItem(i, { image_url: url })}
            hint="Mejor una foto vertical, de al menos 800 píxeles de ancho."
          />
          <TextField label="Título" value={item.label} onChange={v => patchItem(i, { label: v })} />
        </Card>
      ))}
      <SaveBar saving={saving} status={status} onSave={() => save()} />
    </div>
  );
}

// ── Editor: barras de texto ────────────────────────────────────────────────

function AnuncioEditor() {
  const { data, setData, loading, saving, status, save } = useEditor('anuncio');

  if (loading) return <p className="text-gray-400 font-body text-sm">Cargando...</p>;

  function patch(values: Partial<AnuncioContent>) {
    setData(prev => ({ ...prev, ...values }));
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <Card title="Barra azul de arriba (en todas las páginas)">
        <TextField label="Texto" value={data.top_bar} onChange={v => patch({ top_bar: v })} />
      </Card>
      <Card title="Banner azul de la página de inicio">
        <TextField
          label="Texto"
          value={data.banner}
          onChange={v => patch({ banner: v })}
          hint="Solo cambia el texto que se ve: no cambia el envío gratis real. Déjalo vacío para ocultar el banner."
        />
      </Card>
      <SaveBar saving={saving} status={status} onSave={() => save()} />
    </div>
  );
}

// ── Editor: página de contacto ─────────────────────────────────────────────

function ContactoEditor() {
  const { data, setData, loading, saving, status, save } = useEditor('contacto');

  if (loading) return <p className="text-gray-400 font-body text-sm">Cargando...</p>;

  function patch(values: Partial<ContactoContent>) {
    setData(prev => ({ ...prev, ...values }));
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <Card title="Página de contacto">
        <TextField label="Título" value={data.title} onChange={v => patch({ title: v })} />
        <TextField label="Texto de introducción" multiline rows={3} value={data.intro} onChange={v => patch({ intro: v })} />
        <TextField
          label="WhatsApp"
          value={data.whatsapp}
          onChange={v => patch({ whatsapp: v })}
          hint="Con el prefijo del país, por ejemplo +34 663 577 485. Déjalo vacío para ocultarlo."
        />
        <TextField label="Email" value={data.email} onChange={v => patch({ email: v })} hint="Déjalo vacío para ocultarlo." />
        <TextField
          label="Dirección de la tienda"
          multiline
          rows={2}
          value={data.address}
          onChange={v => patch({ address: v })}
          hint="Se enlaza a Google Maps con el botón Cómo llegar. Déjalo vacío para ocultarlo."
        />
        <TextField
          label="Usuario de Instagram"
          value={data.instagram}
          onChange={v => patch({ instagram: v })}
          hint="Sin el @, por ejemplo stavjeans. Déjalo vacío para ocultarlo."
        />
        <TextField
          label="Horario de la tienda"
          multiline
          rows={3}
          value={data.hours}
          onChange={v => patch({ hours: v })}
          hint="Por ejemplo: Lunes a viernes, 10:00 a 20:00. Si lo dejas vacío, no se muestra."
        />
      </Card>
      <SaveBar saving={saving} status={status} onSave={() => save()} />
    </div>
  );
}

// ── Página ──────────────────────────────────────────────────────────────────

const TABS = [
  { id: 'nosotras', label: 'Página Nosotras' },
  { id: 'categorias', label: 'Inicio: tarjetas de categorías' },
  { id: 'contacto', label: 'Página Contacto' },
  { id: 'anuncio', label: 'Barras de texto' },
] as const;

type TabId = (typeof TABS)[number]['id'];

function AdminContenidoPage() {
  const [tab, setTab] = useState<TabId>('nosotras');

  return (
    <div className="p-8">
      <h1 className="text-2xl font-heading text-navy mb-2">Textos y fotos</h1>
      <p className="text-sm text-gray-500 font-body mb-6">
        Cambia aquí los textos y las imágenes de la web. Cada pestaña se guarda por separado.
      </p>

      <div className="flex flex-wrap gap-2 mb-8">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-lg text-sm font-body font-medium cursor-pointer transition-colors ${
              tab === id ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-gray-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'nosotras' && <NosotrasEditor />}
      {tab === 'categorias' && <CategoriasEditor />}
      {tab === 'contacto' && <ContactoEditor />}
      {tab === 'anuncio' && <AnuncioEditor />}
    </div>
  );
}

export default AdminContenidoPage;
