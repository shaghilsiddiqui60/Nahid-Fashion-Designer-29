import { useStore } from '../context/StoreContext';

type PolicyType = 'privacy' | 'terms' | 'shipping' | 'returns';

const POLICY_CONTENT: Record<
  PolicyType,
  { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> }
> = {
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How NAHID FASHION DESIGNER collects, protects, and uses client information.',
    sections: [
      {
        heading: 'Information We Collect',
        body: 'When you register an account or place an order, we collect your name, mobile and WhatsApp number, email address (optional), and delivery address strictly to fulfill orders, coordinate tailoring fittings, and provide status updates.',
      },
      {
        heading: 'Data Protection & Isolation',
        body: 'Customer accounts and order details are protected by strict authenticated access controls. Only you and authorized boutique administrators can view your private contact details and order history.',
      },
      {
        heading: 'Payment Privacy',
        body: 'Online payments, when enabled, are processed through verified payment gateway channels. NAHID FASHION DESIGNER does not store card numbers or banking credentials on our servers.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    subtitle: 'Guidelines governing purchases, bespoke tailoring, and boutique services.',
    sections: [
      {
        heading: 'Orders & Availability',
        body: 'All orders are subject to fabric and stock availability. WhatsApp inquiries serve as consultation requests until confirmed by the boutique.',
      },
      {
        heading: 'Custom & Made-to-Measure Tailoring',
        body: 'For custom-fitted bridal lehengas, blouses, and sherwanis, accurate measurements confirmed at order placement guide our pattern drafting and tailoring.',
      },
      {
        heading: 'Pricing & Promotional Coupons',
        body: 'All listed prices are in Indian Rupees (INR). Active coupon codes apply automatically when minimum order thresholds and validity windows are met.',
      },
    ],
  },
  shipping: {
    title: 'Shipping Policy',
    subtitle: 'Dispatch timelines, courier coverage, and delivery charges.',
    sections: [
      {
        heading: 'Dispatch & Tailoring Lead Times',
        body: 'Ready-to-ship garments typically dispatch within 2–4 business days from Kasba Kandhala, District Shamli, Uttar Pradesh. Custom tailored bridal and sherwani orders require tailoring lead time communicated upon confirmation.',
      },
      {
        heading: 'Delivery Charges',
        body: 'Standard delivery charges apply below the complimentary shipping threshold shown in your shopping bag and checkout summary.',
      },
      {
        heading: 'Order Tracking',
        body: 'Every confirmed order receives a unique Order Number. Use our Order Tracking page with your Order Number and registered mobile number for live status updates.',
      },
    ],
  },
  returns: {
    title: 'Return & Refund Policy',
    subtitle: 'Boutique alteration support, returns, and exchange guidelines.',
    sections: [
      {
        heading: 'Ready-to-Wear Exchanges',
        body: 'Unused, unworn garments with original tags may be requested for size exchange or inspection within 7 days of delivery by contacting our WhatsApp support.',
      },
      {
        heading: 'Bespoke & Custom Tailored Pieces',
        body: 'Custom-stitched bridal lehengas, tailored blouses, and made-to-measure garments are crafted to individual specifications and qualify for complimentary boutique fitting adjustments rather than general return.',
      },
      {
        heading: 'Refund Processing',
        body: 'Approved refunds for cancelled or returned prepaid orders are issued back to the original payment method within 5–7 business days after inspection.',
      },
    ],
  },
};

export function PolicyPage({ type }: { type: PolicyType }) {
  const { siteConfig } = useStore();
  const content = POLICY_CONTENT[type];

  return (
    <div className="bg-white min-h-screen">
      <div className="bg-[#F2F6FF] border-b border-slate-200">
        <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-12">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-2">
            {siteConfig.brandName}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14294F] mb-2">
            {content.title}
          </h1>
          <p className="text-sm text-slate-600">{content.subtitle}</p>
        </div>
      </div>

      <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-12 space-y-8">
        {content.sections.map((sec) => (
          <section key={sec.heading} className="border-b border-slate-200 pb-6">
            <h2 className="font-serif text-xl font-semibold text-[#14294F] mb-2">
              {sec.heading}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{sec.body}</p>
          </section>
        ))}
        <p className="text-xs text-slate-500">
          For policy questions, contact {siteConfig.brandName}, {siteConfig.address} · WhatsApp:{' '}
          {siteConfig.whatsappNumber}.
        </p>
      </div>
    </div>
  );
}
