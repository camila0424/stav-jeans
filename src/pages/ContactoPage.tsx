import useSiteContent from '../hooks/useSiteContent';

interface ContactCardProps {
  title: string;
  children: React.ReactNode;
}

function ContactCard({ title, children }: ContactCardProps) {
  return (
    <div className="border border-gray-200 p-6 flex flex-col gap-2">
      <h2 className="font-heading text-2xl text-navy">{title}</h2>
      {children}
    </div>
  );
}

const LINK_CLASS = 'text-navy font-medium underline underline-offset-4 hover:text-blue transition-colors break-words';

function ContactoPage() {
  const { title, intro, address, whatsapp, email, instagram, hours } = useSiteContent('contacto');

  // El enlace de WhatsApp necesita solo los dígitos del número
  const whatsappDigits = whatsapp.replace(/\D/g, '');
  const instagramHandle = instagram.replace(/^@/, '').trim();

  return (
    <div className="max-w-4xl mx-auto px-4 py-16">
      <h1 className="font-heading text-5xl text-navy mb-4">{title}</h1>
      {intro && <p className="text-gray-600 leading-relaxed mb-10 max-w-2xl whitespace-pre-line">{intro}</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {whatsappDigits && (
          <ContactCard title="WhatsApp">
            <p className="text-gray-600 text-sm">La forma más rápida de contactarnos.</p>
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className={LINK_CLASS}
            >
              {whatsapp}
            </a>
          </ContactCard>
        )}

        {email && (
          <ContactCard title="Email">
            <p className="text-gray-600 text-sm">Te respondemos lo antes posible.</p>
            <a href={`mailto:${email}`} className={LINK_CLASS}>
              {email}
            </a>
          </ContactCard>
        )}

        {address && (
          <ContactCard title="Tienda">
            <p className="text-gray-600 text-sm whitespace-pre-line">{address}</p>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={LINK_CLASS}
            >
              Cómo llegar
            </a>
          </ContactCard>
        )}

        {instagramHandle && (
          <ContactCard title="Instagram">
            <p className="text-gray-600 text-sm">Novedades y looks de la tienda.</p>
            <a
              href={`https://www.instagram.com/${instagramHandle}`}
              target="_blank"
              rel="noopener noreferrer"
              className={LINK_CLASS}
            >
              @{instagramHandle}
            </a>
          </ContactCard>
        )}

        {hours && (
          <ContactCard title="Horario">
            <p className="text-gray-600 text-sm whitespace-pre-line">{hours}</p>
          </ContactCard>
        )}
      </div>
    </div>
  );
}

export default ContactoPage;
