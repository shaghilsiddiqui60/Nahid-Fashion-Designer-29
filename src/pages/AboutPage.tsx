import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { BOUTIQUE_IMAGES } from '../data/starterCatalog';

export function AboutPage() {
  const { siteConfig } = useStore();

  const pillars = [
    {
      num: '01',
      title: 'Fashion Design Philosophy',
      body: 'Each silhouette balances timeless Indian textile heritage with measured modern lines—prioritizing natural drape, clean seams, and unhurried proportion.',
    },
    {
      num: '02',
      title: 'Quality Craftsmanship',
      body: 'From pure Katan Banarasi silks and raw tussar weaves to hand-worked silver and zari embroidery, every piece is inspected before leaving our worktable.',
    },
    {
      num: '03',
      title: 'Designer Tailoring',
      body: 'As a dedicated ladies tailoring and designer boutique in Kasba Kandhala, we draft individual patterns for bridal blouses, lehengas, and bespoke ensembles.',
    },
    {
      num: '04',
      title: 'Client Satisfaction',
      body: 'Transparent sizing guidance, attentive WhatsApp coordination, and careful finishing ensure clients feel confident from first measurement to celebration.',
    },
  ];

  return (
    <div className="bg-white">
      <section className="bg-[#F2F6FF] border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#2454D6] mb-3">
              ABOUT NAHID FASHION DESIGNER
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#14294F] leading-tight mb-5">
              Bespoke Tailoring &amp; Designer Silhouettes from Kasba Kandhala
            </h1>
            <p className="text-base text-slate-600 leading-relaxed mb-6">
              {siteConfig.aboutStory}
            </p>
            <Link
              to="/collections"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0]"
            >
              Explore Collections
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[4/4] overflow-hidden border border-slate-200 bg-white">
              <SmartImage
                src={BOUTIQUE_IMAGES.maroonVelvetBridal}
                alt="Nahid Fashion Designer Bridal Couture"
                fallbackTitle="NAHID FASHION DESIGNER ATELIER"
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-2">
            Boutique Identity
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#14294F] mb-3">
            Crafted for Traditional &amp; Contemporary Wardrobes
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {siteConfig.craftsmanshipNote}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {pillars.map((item) => (
            <div key={item.num} className="p-6 border border-slate-200 bg-white">
              <span className="block text-xs font-semibold text-[#2454D6] mb-2">
                {item.num}.
              </span>
              <h3 className="font-serif text-xl font-semibold text-[#14294F] mb-2">
                {item.title}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
