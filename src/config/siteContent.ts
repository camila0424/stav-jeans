// Textos e imágenes editables desde el panel de administración ("Textos y fotos").
// Estos valores se usan hasta que se guarda algo en la base de datos, y como
// respaldo si el servidor no responde. Solo contienen apariencia, nunca estructura.

export interface NosotrasContent {
  hero: { eyebrow: string; title: string; text: string; image_url: string };
  telas: { title: string; text: string; highlight: string; images: string[] };
  vision: { title: string; text: string; video_url: string; link_label: string };
  mujer: { title: string; lines: string[]; link_label: string; image_url: string };
  cierre: { text: string };
}

export interface CategoriasContent {
  // Siempre 3 tarjetas, en este orden: Oferta, Colección, Catálogo
  items: { label: string; image_url: string }[];
}

export interface AnuncioContent {
  top_bar: string;
  banner: string;
}

export interface ContactoContent {
  title: string;
  intro: string;
  address: string;
  whatsapp: string;
  email: string;
  instagram: string;
  hours: string;
}

export interface SiteContentMap {
  nosotras: NosotrasContent;
  categorias: CategoriasContent;
  anuncio: AnuncioContent;
  contacto: ContactoContent;
}

export type SiteContentKey = keyof SiteContentMap;

export const DEFAULT_SITE_CONTENT: SiteContentMap = {
  nosotras: {
    hero: {
      eyebrow: 'Hola',
      title: 'Soy Dina García',
      text:
        'Siempre he tenido la complejidad de conseguir ropa que se adapte 100% a mi cuerpo. ' +
        'Como era algo que me pasaba a mí pude notar cuánto de esto le pasaba a mujeres alrededor. ' +
        'La realidad es que la mayoría de las tallas estándar no están preparadas para cuerpos reales. ' +
        'Muchas mujeres todas con cuerpos diferentes, pero algo en común: ningún pantalón se adecuaba a la perfección. ' +
        'Mi experiencia como auditora de calidad me hizo buscar la perfección y creé STAV JEANS.',
      image_url: '/nosotras/dina.png',
    },
    telas: {
      title: 'Telas 100% Colombianas',
      text:
        'Confeccionamos y probamos durante muchos años patrones, moldes (diseños), telas ' +
        '(elección de tejidos) y técnicas de innovación, hasta lograr encontrar la fórmula: ' +
        'Un JEAN que queda como un guante. Un jean para mujeres reales, sin estándares, ' +
        'que quieren sentirse a gusto.',
      highlight:
        'Certificados de calidad de industria textil. Confección manual con mimo / acabados a detalle',
      images: ['', '', '', ''],
    },
    vision: {
      title: 'Nuestra visión',
      text:
        'Nuestra visión es ser una de las mejores tiendas de pantalones exclusivos que conjuga ' +
        'moldeado perfecto, elegancia, confort, llegando a ser reconocidos en el país al cautivar ' +
        'a nuestras clientas con pantalones que calzan a la perfección, la calidad de nuestros ' +
        'productos y buena atención, siendo una empresa sólida, solvente y líder en nuestra línea, ' +
        'superando las expectativas no solo nuestras, también de nuestros clientes.',
      video_url: 'https://www.youtube.com/watch?v=AExPBkSeD5U',
      link_label: 'Visita nuestra tienda',
    },
    mujer: {
      title: '¿Qué tipo de mujer eres?',
      lines: [
        'Mucha cadera es = a un pantalón grande en cintura',
        'Mucha pierna es = a un pantalón muy grande en el talle',
        'Piernas muy delgadas = tienen un pantalón muy justo',
        'Tallas pequeñas = No se encuentra normalmente en el mercado',
      ],
      link_label: 'Conoce nuestros pantalones',
      image_url: '',
    },
    cierre: {
      text:
        'Mejoramos continuamente proporcionando productos de valor a clientas a nivel nacional, ' +
        'marcando la diferencia a través de nuestra marca garantizando a nuestras clientas una ' +
        'experiencia de compra agradable, creando relaciones duraderas, además de proporcionar ' +
        'estilos únicos que se adapten a su personalidad, valorando su autoestima. En tallas grandes ' +
        'o pequeñas sin estandarizar el cuerpo de cada mujer, haciéndolas sentir cómodas para comprar ' +
        'pantalones en línea que se ajustan como un guante a precios justos.',
    },
  },
  categorias: {
    items: [
      {
        label: 'Oferta del mes',
        image_url: 'https://images.unsplash.com/photo-1520006403909-838d6b92c22e?w=800&q=80',
      },
      {
        label: 'Colección de temporada',
        image_url: 'https://images.unsplash.com/photo-1611312449408-fcece27cdbb7?w=800&q=80',
      },
      {
        label: 'Catálogo',
        image_url: 'https://images.unsplash.com/photo-1509551388413-e18d0ac5d495?w=800&q=80',
      },
    ],
  },
  contacto: {
    title: 'Contacto',
    intro: '¿Tienes dudas sobre tallas, tu pedido o un producto? Escríbenos o visítanos y te ayudamos.',
    address: 'Galerías Ítaca, C/ General Álava 7, Vitoria-Gasteiz',
    whatsapp: '+34 663 577 485',
    email: 'stavjeans2021@gmail.com',
    instagram: 'stavjeans',
    hours: '',
  },
  anuncio: {
    top_bar: '🚚 Envíos a toda España · Pedir por WhatsApp · Jeans colombianos premium',
    banner: 'Envío gratis a partir de 80€',
  },
};

// Combina lo guardado con los valores por defecto: si falta un campo se usa el de por defecto.
// Listas de textos: lo guardado las sustituye por completo (pueden tener cualquier longitud).
// Listas de objetos (tarjetas): se combinan elemento a elemento, con la longitud por defecto.
export function mergeContent<T>(defaults: T, saved: unknown): T {
  if (Array.isArray(defaults)) {
    if (!Array.isArray(saved)) return defaults;
    if (defaults.length > 0 && typeof defaults[0] === 'object') {
      return defaults.map((def, i) =>
        saved[i] === undefined || saved[i] === null ? def : mergeContent(def, saved[i])
      ) as unknown as T;
    }
    return saved.filter(item => typeof item === 'string') as unknown as T;
  }
  if (defaults && typeof defaults === 'object') {
    const source = saved && typeof saved === 'object' ? (saved as Record<string, unknown>) : {};
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(defaults as Record<string, unknown>)) {
      result[key] = mergeContent((defaults as Record<string, unknown>)[key], source[key]);
    }
    return result as T;
  }
  return (typeof saved === typeof defaults ? saved : defaults) as T;
}

/** Extrae el ID de un enlace de YouTube (watch?v=, youtu.be/, embed/, shorts/). */
export function getYouTubeId(url: string): string | null {
  const match = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}
