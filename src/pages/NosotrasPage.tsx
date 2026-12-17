import { Link } from 'react-router-dom';
import useSiteContent from '../hooks/useSiteContent';
import { getYouTubeId } from '../config/siteContent';

function NosotrasPage() {
  const { hero, telas, vision, mujer, cierre } = useSiteContent('nosotras');

  const videoId = getYouTubeId(vision.video_url);
  const telasImages = telas.images.filter(Boolean);

  return (
    <div>
      {/* Presentación de Dina */}
      <section className="bg-navy text-white">
        <div className="max-w-7xl mx-auto px-4 py-16 grid grid-cols-1 md:grid-cols-5 gap-10 items-center">
          {hero.image_url && (
            <img
              src={hero.image_url}
              alt={hero.title}
              className="md:col-span-2 w-full max-w-sm mx-auto md:max-w-none h-105 object-cover rounded-xl"
            />
          )}
          <div className={hero.image_url ? 'md:col-span-3' : 'md:col-span-5'}>
            {hero.eyebrow && (
              <p className="text-yellow text-xs font-medium tracking-[0.3em] uppercase mb-3">
                {hero.eyebrow}
              </p>
            )}
            <h1 className="font-heading text-5xl md:text-6xl mb-6">{hero.title}</h1>
            <p className="text-white/85 leading-relaxed whitespace-pre-line">{hero.text}</p>
          </div>
        </div>
      </section>

      {/* Telas */}
      <section className="max-w-7xl mx-auto px-4 py-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div>
          <h2 className="font-heading text-4xl md:text-5xl text-navy mb-6">{telas.title}</h2>
          <p className="text-gray-600 leading-loose mb-8 whitespace-pre-line">{telas.text}</p>
          {telas.highlight && (
            <p className="text-navy font-medium uppercase tracking-wide leading-relaxed">
              {telas.highlight}
            </p>
          )}
        </div>
        {telasImages.length > 0 && (
          <div
            className={`grid gap-3 ${
              telasImages.length === 1
                ? 'grid-cols-1'
                : telasImages.length === 2
                ? 'grid-cols-2'
                : telasImages.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            {telasImages.map((src, i) => (
              <img
                key={`${src}-${i}`}
                src={src}
                alt={`${telas.title} ${i + 1}`}
                loading="lazy"
                className="w-full aspect-3/5 object-cover"
              />
            ))}
          </div>
        )}
      </section>

      {/* Visión + vídeo */}
      <section className="bg-gray-light">
        <div className="max-w-7xl mx-auto px-4 py-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {videoId && (
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${videoId}`}
                title={vision.title}
                loading="lazy"
                allow="accelerometer; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
          )}
          <div className={videoId ? '' : 'lg:col-span-2 max-w-3xl mx-auto'}>
            <h2 className="font-heading text-4xl md:text-5xl text-navy mb-6">{vision.title}</h2>
            <p className="text-gray-600 leading-loose mb-8 whitespace-pre-line">{vision.text}</p>
            {vision.link_label && (
              <Link
                to="/tienda"
                className="text-navy font-medium underline underline-offset-4 hover:text-blue transition-colors"
              >
                {vision.link_label}
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ¿Qué tipo de mujer eres? */}
      <section className="max-w-7xl mx-auto px-4 py-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div>
          <h2 className="font-heading text-4xl md:text-5xl text-navy mb-6">{mujer.title}</h2>
          <ul className="flex flex-col gap-2 text-gray-600 mb-8">
            {mujer.lines.map((line, i) => (
              <li key={`${line}-${i}`}>{line}</li>
            ))}
          </ul>
          {mujer.link_label && (
            <Link
              to="/tienda"
              className="text-navy font-medium underline underline-offset-4 hover:text-blue transition-colors"
            >
              {mujer.link_label}
            </Link>
          )}
        </div>
        {mujer.image_url && (
          <img
            src={mujer.image_url}
            alt={mujer.title}
            loading="lazy"
            className="w-full max-h-125 object-cover"
          />
        )}
      </section>

      {/* Mensaje final */}
      {cierre.text && (
        <section className="bg-navy text-white">
          <p className="max-w-4xl mx-auto px-4 py-16 text-center font-heading text-2xl md:text-3xl leading-relaxed whitespace-pre-line">
            {cierre.text}
          </p>
        </section>
      )}
    </div>
  );
}

export default NosotrasPage;
