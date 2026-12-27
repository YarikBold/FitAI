import React, { useState, useEffect } from 'react';
import { Bell, X, Share, PlusSquare, Sparkles, Check } from 'lucide-react';
import {
  isNotificationSupported,
  getNotificationPermission,
  isIosDevice,
  isIosStandalone,
  requestNotificationPermission,
} from '../lib/notifications';

interface NotificationBannerProps {
  onPermissionChange?: (permission: NotificationPermission) => void;
}

export const NotificationBanner: React.FC<NotificationBannerProps> = ({ onPermissionChange }) => {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [isDismissed, setIsDismissed] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isGrantedFeedback, setIsGrantedFeedback] = useState<boolean>(false);

  const isIos = isIosDevice();
  const isStandalone = isIosStandalone();
  const isIosSafariNonPwa = isIos && !isStandalone;

  useEffect(() => {
    if (!isNotificationSupported()) {
      setPermission('unsupported');
      setIsDismissed(true);
      return;
    }

    const currentPermission = getNotificationPermission();
    setPermission(currentPermission);

    // Check if dismissed previously in localStorage
    const dismissedUntil = localStorage.getItem('pwa_notif_banner_dismissed_until');
    const now = Date.now();

    if (currentPermission === 'default') {
      if (!dismissedUntil || now > parseInt(dismissedUntil, 10)) {
        setIsDismissed(false);
      }
    } else {
      setIsDismissed(true);
    }
  }, []);

  const handleDismiss = () => {
    setIsDismissed(true);
    // Dismiss for 3 days
    const snoozeTime = Date.now() + 3 * 24 * 60 * 60 * 1000;
    localStorage.setItem('pwa_notif_banner_dismissed_until', snoozeTime.toString());
  };

  const handleEnableNotifications = async () => {
    setIsSubmitting(true);
    try {
      const res = await requestNotificationPermission();
      setPermission(res);
      if (onPermissionChange) {
        onPermissionChange(res);
      }
      if (res === 'granted') {
        setIsGrantedFeedback(true);
        setTimeout(() => {
          setIsDismissed(true);
        }, 1800);
      } else {
        setIsDismissed(true);
      }
    } catch {
      setIsDismissed(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isDismissed || (permission !== 'default' && !isGrantedFeedback)) {
    return null;
  }

  return (
    <div
      id="notification-permission-banner"
      className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white shadow-lg border-b border-white/10 px-4 py-3 relative z-30 transition-all animate-in fade-in slide-in-from-top-2 duration-300"
    >
      <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        {/* Left Side: Icon & Contextual Text */}
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 shadow-inner">
            {isGrantedFeedback ? (
              <Check className="w-5 h-5 text-white stroke-[3]" />
            ) : isIosSafariNonPwa ? (
              <Share className="w-4.5 h-4.5 text-white" />
            ) : (
              <Bell className="w-4.5 h-4.5 text-white animate-bounce" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            {isGrantedFeedback ? (
              <p className="text-xs sm:text-sm font-black leading-tight">
                Локальные уведомления включены. Оставьте приложение открытым.
              </p>
            ) : isIosSafariNonPwa ? (
              <div className="space-y-0.5">
                <p className="text-xs sm:text-sm font-black leading-tight flex items-center gap-1">
                  <span>Уведомления на iPhone</span>
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300/30 shrink-0" />
                </p>
                <p className="text-[11px] sm:text-xs text-emerald-50 leading-snug">
                  Для уведомлений в открытом приложении нажмите{' '}
                  <span className="font-extrabold underline inline-flex items-center gap-0.5 bg-white/15 px-1 rounded">
                    «Поделиться» <Share className="w-3 h-3 inline" />
                  </span>{' '}
                  и выберите{' '}
                  <span className="font-extrabold underline inline-flex items-center gap-0.5 bg-white/15 px-1 rounded">
                    «На экран Домой» <PlusSquare className="w-3 h-3 inline" />
                  </span>
                </p>
              </div>
            ) : (
              <div className="space-y-0.5">
                <p className="text-xs sm:text-sm font-black leading-tight">Включите уведомления трекера</p>
                <p className="text-[11px] sm:text-xs text-emerald-50 leading-snug">
                  Пока приложение открыто, оно напомнит о воде, таймере отдыха и завершении голодания.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Action Buttons */}
        <div className="flex items-center gap-2 self-end sm:self-center shrink-0 w-full sm:w-auto justify-end">
          {!isIosSafariNonPwa && !isGrantedFeedback && (
            <button
              id="enable-notifications-btn"
              onClick={handleEnableNotifications}
              disabled={isSubmitting}
              className="px-3.5 py-1.5 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 text-xs font-black shadow-md active:scale-95 transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600" />
              <span>{isSubmitting ? 'Включение...' : 'Включить'}</span>
            </button>
          )}

          <button
            id="dismiss-notifications-banner-btn"
            onClick={handleDismiss}
            className="p-1.5 rounded-xl bg-black/10 hover:bg-black/20 text-white/90 hover:text-white transition-all cursor-pointer"
            title="Скрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
