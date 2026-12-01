import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  BellRing,
  Check,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { UI_TEXT } from '../i18n/translations';
import type { Language } from '../types/timetable';

interface PWAInstallButtonProps {
  lang: Language;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ lang, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, isMobile, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [platformTab, setPlatformTab] = useState<'android' | 'ios'>('android');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const t = UI_TEXT[lang].pwa;

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : '';
  const isPreviewHost =
    typeof window !== 'undefined' &&
    /^ais-(dev|pre)-/.test(window.location.hostname);

  useEffect(() => {
    setPlatformTab(isIOS ? 'ios' : 'android');
  }, [isIOS]);

  useEffect(() => {
    if (!showGuide || !appUrl) return;
    let cancelled = false;
    QRCode.toDataURL(appUrl, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F1B33',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [showGuide, appUrl]);

  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyLink = async () => {
    if (!appUrl) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(appUrl);
      } else {
        const input = document.createElement('textarea');
        input.value = appUrl;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const input = document.createElement('textarea');
      input.value = appUrl;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || !navigator.share || !appUrl) return;
    try {
      await navigator.share({
        title: 'Takt — 4-Month Study Timetable',
        text: t.modalDesc,
        url: appUrl,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const modal =
    showGuide && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0A1326]/65 backdrop-blur-xs p-0 sm:p-4"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl surface-panel p-5 sm:p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-[#CFD9EA] dark:bg-white/20 rounded-full mx-auto mb-4 sm:hidden" />

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#1E88FF] to-[#0B6EFD] text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF] leading-tight">
                      {t.modalTitle}
                    </h3>
                    <p className="text-xs text-[#52627E] dark:text-[#96A5C2] mt-0.5">
                      {t.modalDesc}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label={t.gotIt}
                  className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#52627E] hover:text-[#0F1B33] hover:bg-[#EFF5FF] dark:text-[#96A5C2] dark:hover:text-white dark:hover:bg-white/[0.07] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Direct One-Tap Native Install CTA when browser prompt is ready */}
              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await install();
                    if (ok) setShowGuide(false);
                  }}
                  className="mt-4 w-full min-h-[46px] rounded-2xl bg-[#0B6EFD] hover:bg-[#095AD4] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.installNowBtn}</span>
                </button>
              )}

              {/* Direct One-Tap Break-Out Link when inside embedded preview */}
              {!isInstallable && isInIframe && appUrl && (
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 w-full min-h-[46px] rounded-2xl bg-[#0B6EFD] hover:bg-[#095AD4] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>{t.openInBrowser}</span>
                </a>
              )}

              {/* Desktop / Cross-Device QR Code + Copy Link */}
              {!isMobile && (
                <div className="mt-4 rounded-2xl bg-[#F4F8FF] dark:bg-[#121D32] border border-[#0B6EFD]/15 dark:border-white/10 p-4">
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="w-[124px] h-[124px] rounded-2xl bg-white p-2 border border-[#0F2656]/10 shadow-xs shrink-0 flex items-center justify-center">
                      {qrDataUrl ? (
                        <img
                          src={qrDataUrl}
                          alt="QR code to open Takt on your phone"
                          className="w-full h-full object-contain rounded-lg"
                        />
                      ) : (
                        <QrCode className="w-10 h-10 text-[#0B6EFD]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 text-center sm:text-left">
                      <p className="text-sm font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
                        {t.scanQrTitle}
                      </p>
                      <p className="text-xs leading-relaxed text-[#52627E] dark:text-[#96A5C2] mt-1">
                        {t.scanQrDesc}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                        <button
                          type="button"
                          onClick={handleCopyLink}
                          className="min-h-[36px] px-3 rounded-xl bg-[#0B6EFD] hover:bg-[#095AD4] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {copied ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copied ? t.linkCopied : t.copyLink}</span>
                        </button>
                        {canShare && (
                          <button
                            type="button"
                            onClick={handleNativeShare}
                            className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#192640] border border-[#0F2656]/12 dark:border-white/12 text-[#0F1B33] dark:text-[#F1F5FF] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>{t.shareLink}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Mobile Copy / Share Row */}
              {isMobile && (
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#EFF5FF] hover:bg-[#DFECFF] dark:bg-[#13203A] border border-[#0B6EFD]/15 dark:border-white/10 text-[#0B6EFD] dark:text-[#7CC4FF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? t.linkCopied : t.copyLink}</span>
                  </button>
                  {canShare && (
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#EFF5FF] hover:bg-[#DFECFF] dark:bg-[#13203A] border border-[#0B6EFD]/15 dark:border-white/10 text-[#0B6EFD] dark:text-[#7CC4FF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{t.shareLink}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Preview host or embedded iframe notice */}
              {(isPreviewHost || isInIframe) && (
                <div className="mt-3 rounded-xl bg-[#FFF6E6] dark:bg-[#2B2214] border border-[#F59E0B]/30 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#8A5200] dark:text-[#FCD38D]">
                  {isPreviewHost ? t.previewHostNote : t.iframeNote}
                </div>
              )}

              {/* Android / iOS Platform Tabs */}
              <div className="mt-4">
                <div
                  role="tablist"
                  className="grid grid-cols-2 p-1 rounded-xl bg-[#EFF4FC] dark:bg-[#0A101D] border border-[#0F2656]/8 dark:border-white/10"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={platformTab === 'android'}
                    onClick={() => setPlatformTab('android')}
                    className={`min-h-[34px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      platformTab === 'android'
                        ? 'bg-white dark:bg-[#182540] text-[#0B6EFD] dark:text-[#7CC4FF] shadow-xs'
                        : 'text-[#52627E] dark:text-[#96A5C2]'
                    }`}
                  >
                    {t.androidTab}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={platformTab === 'ios'}
                    onClick={() => setPlatformTab('ios')}
                    className={`min-h-[34px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      platformTab === 'ios'
                        ? 'bg-white dark:bg-[#182540] text-[#0B6EFD] dark:text-[#7CC4FF] shadow-xs'
                        : 'text-[#52627E] dark:text-[#96A5C2]'
                    }`}
                  >
                    {t.iosTab}
                  </button>
                </div>

                <ol className="mt-3.5 space-y-2.5">
                  {(platformTab === 'android'
                    ? [t.androidStep1, t.androidStep2, t.androidStep3]
                    : [t.iosStep1, t.iosStep2, t.iosStep3]
                  ).map((step, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-2.5 text-xs leading-relaxed text-[#2C3B57] dark:text-[#C5D3EA]"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#DCEEFF] dark:bg-[#13294D] text-[#0B6EFD] dark:text-[#7CC4FF] font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Lock-screen alarm tip */}
              <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#F4F8FF] dark:bg-[#121D32] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#52627E] dark:text-[#96A5C2]">
                <BellRing className="w-4 h-4 text-[#0B6EFD] dark:text-[#7CC4FF] shrink-0 mt-0.5" />
                <span>{t.alarmTip}</span>
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#0F1B33] hover:bg-[#1E2E4A] dark:bg-[#0B6EFD] dark:hover:bg-[#095AD4] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {t.gotIt}
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        title={isInstallable ? t.installApp : t.installOnPhone}
        className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl font-semibold transition-colors cursor-pointer ${
          compact
            ? 'min-h-[36px] px-2.5 sm:px-3 py-1 text-xs bg-[#0B6EFD] hover:bg-[#095AD4] text-white shadow-xs'
            : 'w-full min-h-[42px] px-4 py-2.5 text-xs bg-[#0F1B33] text-white hover:bg-[#1E2E4A] dark:bg-white dark:text-[#0F1B33] dark:hover:bg-[#E2EAF6]'
        }`}
      >
        {compact ? (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Download className="w-4 h-4 shrink-0" />
        )}
        <span>
          {compact
            ? t.installShort
            : isInstallable
              ? t.installApp
              : t.installOnPhone}
        </span>
      </button>

      {modal}
    </>
  );
};
