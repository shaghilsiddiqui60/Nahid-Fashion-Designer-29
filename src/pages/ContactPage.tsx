import { Clock, MapPin, MessageCircle, Send } from 'lucide-react';
import { useState } from 'react';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { BRAND_MEDIA } from '../data/starterCatalog';
import { sanitizeUrl } from '../utils/format';
import { buildGeneralWhatsAppUrl } from '../utils/whatsapp';

export function ContactPage() {
  const { siteConfig, showToast } = useStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Custom Tailoring & Bridal Consultation');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    inquiryId: string;
    whatsappFallback: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, email, subject, message }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        inquiryId?: string;
        whatsappFallback?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showToast(data.error || 'Unable to submit inquiry.', 'error');
        return;
      }
      setSubmittedResult({
        inquiryId: data.inquiryId || '',
        whatsappFallback: data.whatsappFallback || '',
      });
      setName('');
      setPhone('');
      setEmail('');
      setMessage('');
      showToast('Inquiry submitted to Nahid Fashion Designer.', 'success');
    } catch {
      showToast('Network error submitting inquiry.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const safeMapUrl = sanitizeUrl(siteConfig.mapEmbedUrl);

  return (
    <div className="bg-white">
      <div className="bg-[#F2F6FF] border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#2454D6] mb-2">
            CONTACT THE BOUTIQUE
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14294F] mb-3">
            Visit or Message {siteConfig.brandName}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
            For bridal consultations, bespoke tailoring appointments, or order assistance, reach our boutique in Kasba Kandhala or message us on WhatsApp.
          </p>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Boutique Details & Map */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 overflow-hidden bg-[#111318]">
            <SmartImage
              src={BRAND_MEDIA.shopPhoto}
              alt="Nahid Fashion Designer Boutique Storefront"
              fallbackTitle="NAHID FASHION DESIGNER BOUTIQUE"
              className="w-full aspect-[16/10.2] object-cover object-[50%_40.5%]"
            />
          </div>

          <div className="border border-slate-200 p-6 space-y-5">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#14294F] mb-4">
                {siteConfig.brandName}
              </h2>
              <div className="space-y-4 text-sm text-slate-600">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#2454D6] mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#14294F]">Boutique Address</p>
                    <p>{siteConfig.address}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MessageCircle className="w-4 h-4 text-[#2454D6] mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#14294F]">Official WhatsApp</p>
                    <a
                      href={buildGeneralWhatsAppUrl(siteConfig.whatsappNumber)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#2454D6] font-semibold hover:underline"
                    >
                      {siteConfig.whatsappNumber}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#2454D6] mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#14294F]">Business Hours</p>
                    <p>{siteConfig.businessHours}</p>
                  </div>
                </div>
              </div>
            </div>

            <a
              href={buildGeneralWhatsAppUrl(siteConfig.whatsappNumber)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Chat Directly on WhatsApp
            </a>
          </div>

          {/* Location Map (Admin Configurable, Never Invented) */}
          <div className="border border-slate-200 bg-[#F2F6FF] p-6">
            <h3 className="font-serif text-lg font-semibold text-[#14294F] mb-2">
              Boutique Location Map
            </h3>
            <p className="text-xs text-slate-600 mb-4">{siteConfig.mapLocationLabel}</p>
            {safeMapUrl && safeMapUrl.includes('google.com/maps/embed') ? (
              <iframe
                title="Nahid Fashion Designer Location"
                src={safeMapUrl}
                className="w-full h-56 border border-slate-200 bg-white"
                loading="lazy"
              />
            ) : (
              <div className="bg-white border border-slate-200 p-5 text-sm text-slate-600">
                <p className="mb-3">
                  Boutique located at <strong>{siteConfig.address}</strong>.
                </p>
                {safeMapUrl ? (
                  <a
                    href={safeMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-xs font-semibold text-[#2454D6] underline"
                  >
                    Open Configured Location Map →
                  </a>
                ) : (
                  <p className="text-xs text-slate-500">
                    Exact pin link can be configured by the boutique administrator in Admin Dashboard → Website CMS.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Contact Form */}
        <div className="lg:col-span-7">
          <div className="border border-slate-200 p-6 sm:p-8 bg-white">
            <h2 className="font-serif text-2xl font-semibold text-[#14294F] mb-2">
              Send an Inquiry
            </h2>
            <p className="text-sm text-slate-600 mb-6">
              Share your garment inquiry, custom measurement request, or appointment preference.
            </p>

            {submittedResult && (
              <div className="mb-6 p-4 bg-[#F2F6FF] border border-[#2454D6]/30 text-sm text-[#14294F]">
                <p className="font-semibold mb-1">
                  Inquiry Recorded ({submittedResult.inquiryId})
                </p>
                <p className="text-slate-600 mb-3">
                  Thank you for contacting Nahid Fashion Designer. For immediate response, you may also send this inquiry directly to our WhatsApp desk.
                </p>
                {submittedResult.whatsappFallback && (
                  <a
                    href={submittedResult.whatsappFallback}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#2454D6] text-white text-xs font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Forward Inquiry via WhatsApp
                  </a>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                    Mobile / WhatsApp Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                  Message *
                </label>
                <textarea
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe the garment, preferred fabric/color, event date, or tailoring inquiry..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0] disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Sending...' : 'Send Inquiry'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
