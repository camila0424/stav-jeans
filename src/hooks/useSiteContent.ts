import { useState, useEffect } from 'react';
import { getSiteContent } from '../services/api';
import { DEFAULT_SITE_CONTENT, mergeContent } from '../config/siteContent';
import type { SiteContentKey, SiteContentMap } from '../config/siteContent';

// Lee un bloque de contenido editable. Mientras carga (o si falla) devuelve los valores por defecto.
function useSiteContent<K extends SiteContentKey>(key: K): SiteContentMap[K] {
  const [content, setContent] = useState<SiteContentMap[K]>(DEFAULT_SITE_CONTENT[key]);

  useEffect(() => {
    let cancelled = false;
    getSiteContent(key)
      .then(saved => {
        if (!cancelled) setContent(mergeContent(DEFAULT_SITE_CONTENT[key], saved));
      })
      .catch(() => {
        // Sin conexión con el servidor: se mantienen los valores por defecto
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return content;
}

export default useSiteContent;
