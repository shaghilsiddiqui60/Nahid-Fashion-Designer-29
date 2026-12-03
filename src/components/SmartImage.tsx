import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { sanitizeUrl } from '../utils/format';

interface SmartImageProps {
  src: string | undefined;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function SmartImage({ src, alt, className = '', fallbackTitle }: SmartImageProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeUrl(src);

  if (!safeSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F2F6FF] border border-slate-200 text-[#14294F] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Sparkles className="w-6 h-6 text-[#2454D6] mb-2" strokeWidth={1.5} />
        <span className="font-serif text-sm font-medium text-[#14294F] line-clamp-2">
          {fallbackTitle || alt || 'NAHID FASHION DESIGNER'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
