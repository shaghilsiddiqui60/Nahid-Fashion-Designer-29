import { MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { BRAND_MEDIA } from '../data/starterCatalog';
import { sanitizeUrl } from '../utils/format';
import { buildGeneralWhatsAppUrl } from '../utils/whatsapp';

export function Footer() {
  const { siteConfig, categories } = useStore();
  const topCategories = categories.filter((c) => c.isActive).slice(0, 6);

  return (
    <footer className="bg-[#14294F] text-white border-t border-slate-800">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Column 1: Brand */}
        <div>
          <div className="flex items-center gap-3 mb-4">
            <span className="h-10 w-10 rounded-full overflow-hidden border border-white/30 bg-black shrink-0">
              <img
                src={BRAND_MEDIA.logoDp}
                alt="Nahid Fashion Designer Logo"
                className="h-full w-full object-cover scale-[1.12]"
              />
            </span>
            <span className="font-serif text-lg font-semibold tracking-wide">
              {siteConfig.brandName}
            </span>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed mb-5">
            {siteConfig.footerAbout}
          </p>
          <a
            href={buildGeneralWhatsAppUrl(siteConfig.whatsappNumber)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#2454D6] text-white hover:bg-[#1B42B0] transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp {siteConfig.whatsappNumber}
          </a>
        </div>

        {/* Column 2: Quick Links */}
        <div>
          <h3 className="font-serif text-base font-semibold mb-4 text-white">Boutique</h3>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li>
              <Link to="/" className="hover:text-white transition-colors">
                Home
              </Link>
            </li>
            <li>
              <Link to="/collections" className="hover:text-white transition-colors">
                All Collections
              </Link>
            </li>
            <li>
              <Link to="/offers" className="hover:text-white transition-colors">
                Exclusive Offers
              </Link>
            </li>
            <li>
              <Link to="/track-order" className="hover:text-white transition-colors">
                Track Order
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-white transition-colors">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-white transition-colors">
                Contact Atelier
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 3: Collections */}
        <div>
          <h3 className="font-serif text-base font-semibold mb-4 text-white">Collections</h3>
          <ul className="space-y-2.5 text-sm text-slate-300">
            {topCategories.map((cat) => (
              <li key={cat.id}>
                <Link
                  to={`/collections/${cat.slug}`}
                  className="hover:text-white transition-colors"
                >
                  {cat.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 4: Customer Support & Policies */}
        <div>
          <h3 className="font-serif text-base font-semibold mb-4 text-white">
            Customer Care &amp; Policies
          </h3>
          <p className="text-sm text-slate-300 mb-3 leading-relaxed">{siteConfig.address}</p>
          <p className="text-xs text-slate-400 mb-4">{siteConfig.businessHours}</p>
          <ul className="space-y-2 text-sm text-slate-300 mb-5">
            <li>
              <Link to="/privacy-policy" className="hover:text-white transition-colors">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-white transition-colors">
                Terms &amp; Conditions
              </Link>
            </li>
            <li>
              <Link to="/shipping-policy" className="hover:text-white transition-colors">
                Shipping Policy
              </Link>
            </li>
            <li>
              <Link to="/return-policy" className="hover:text-white transition-colors">
                Return &amp; Refund Policy
              </Link>
            </li>
            <li>
              <Link to="/admin" className="hover:text-white transition-colors">
                Boutique Admin Portal
              </Link>
            </li>
          </ul>
          <div className="flex flex-wrap gap-4 text-xs text-slate-300">
            {sanitizeUrl(siteConfig.socialLinks?.instagram) && (
              <a
                href={sanitizeUrl(siteConfig.socialLinks.instagram)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white underline underline-offset-4"
              >
                Instagram
              </a>
            )}
            {sanitizeUrl(siteConfig.socialLinks?.facebook) && (
              <a
                href={sanitizeUrl(siteConfig.socialLinks.facebook)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white underline underline-offset-4"
              >
                Facebook
              </a>
            )}
            {sanitizeUrl(siteConfig.socialLinks?.youtube) && (
              <a
                href={sanitizeUrl(siteConfig.socialLinks.youtube)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white underline underline-offset-4"
              >
                YouTube
              </a>
            )}
            {sanitizeUrl(siteConfig.socialLinks?.pinterest) && (
              <a
                href={sanitizeUrl(siteConfig.socialLinks.pinterest)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white underline underline-offset-4"
              >
                Pinterest
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} {siteConfig.brandName}. All rights reserved.
          </p>
          <p className="tracking-wide text-slate-300 font-medium">
            Powered by DIAMONDZ TECHNOLOGIEZ
          </p>
        </div>
      </div>
    </footer>
  );
}
