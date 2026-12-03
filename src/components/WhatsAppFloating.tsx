import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildGeneralWhatsAppUrl } from '../utils/whatsapp';

export function WhatsAppFloating() {
  const { siteConfig } = useStore();

  return (
    <a
      href={buildGeneralWhatsAppUrl(siteConfig.whatsappNumber)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Nahid Fashion Designer on WhatsApp"
      className="fixed bottom-5 right-5 z-30 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#14294F] text-white text-xs font-semibold shadow-lg border border-white/15 hover:bg-[#2454D6]"
    >
      <MessageCircle className="w-4 h-4 shrink-0" />
      <span className="hidden sm:inline whitespace-nowrap">WhatsApp Boutique</span>
    </a>
  );
}
