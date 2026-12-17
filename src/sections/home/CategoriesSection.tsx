import { Link } from 'react-router-dom';
import useSiteContent from '../../hooks/useSiteContent';

// Destinos fijos (el orden coincide con las 3 tarjetas editables en el panel)
const CATEGORY_LINKS = ['/oferta', '/coleccion', '/tienda'] as const;

function CategoriesSection() {
  const { items } = useSiteContent('categorias');

  return (
    <section className="py-16 px-4 max-w-7xl mx-auto">
      <h2 className="font-heading text-4xl text-center text-navy mb-10">
        Categorías destacadas
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {items.map(({ label, image_url: image }, i) => (
          <Link
            key={CATEGORY_LINKS[i]}
            to={CATEGORY_LINKS[i]}
            className="card group relative h-125 overflow-hidden flex items-end"
          >
            <img
              src={image}
              alt={label}
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-navy/25 group-hover:bg-navy/45 transition-colors duration-300" />
            <div className="relative z-10 w-full p-6 bg-linear-to-t from-black/70 to-transparent">
              <h3 className="font-heading text-3xl text-white">{label}</h3>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default CategoriesSection;
