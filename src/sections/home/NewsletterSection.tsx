import { useState } from 'react';
import Button from '../../components/common/Button';
import { subscribeEmail } from '../../services/api';

function NewsletterSection() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await subscribeEmail(email);
      setSubmitted(true);
    } catch {
      setError('No se pudo completar la suscripción. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="bg-gray-light py-16 px-4">
      <div className="max-w-xl mx-auto text-center">
        <h2 className="font-heading text-4xl text-navy mb-3">Suscríbete</h2>
        <p className="text-gray-600 mb-8">
          Recibe novedades y descuentos exclusivos en tu correo
        </p>
        {submitted ? (
          <p className="text-blue font-medium">¡Gracias por suscribirte!</p>
        ) : (
          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="tu@email.com"
              className="flex-1 border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-navy"
            />
            <Button type="submit" variant="primary" loading={loading}>
              Suscribirse
            </Button>
          </form>
        )}
        {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
      </div>
    </section>
  );
}

export default NewsletterSection;
