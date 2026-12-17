import useSiteContent from '../../hooks/useSiteContent';

function BannerSection() {
  const { banner } = useSiteContent('anuncio');

  if (!banner) return null;

  return (
    <section className="bg-navy py-6 px-4">
      <p className="text-center text-yellow font-heading text-xl md:text-2xl tracking-wide">
        {banner}
      </p>
    </section>
  );
}

export default BannerSection;
