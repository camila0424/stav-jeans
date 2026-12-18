import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// Al cambiar de página (por ejemplo, al abrir un producto) se vuelve al inicio.
// Sin esto, React Router conserva la posición del scroll de la página anterior.
function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    // Si el enlace apunta a una sección (#algo), se respeta
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash]);

  return null;
}

export default ScrollToTop;
