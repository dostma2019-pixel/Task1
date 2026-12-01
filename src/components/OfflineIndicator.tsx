import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { UI_TEXT } from '../i18n/translations';
import type { Language } from '../types/timetable';

interface OfflineIndicatorProps {
  lang: Language;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ lang }) => {
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 lg:bottom-4 left-4 z-40 px-3.5 py-2 rounded-xl bg-[#0F1B33] text-white text-xs font-medium shadow-lg inline-flex items-center gap-2 border border-white/12"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#7CC4FF] shrink-0" />
      <span>{UI_TEXT[lang].offline.banner}</span>
    </div>
  );
};
