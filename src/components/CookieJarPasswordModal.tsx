import React, { useEffect, useRef, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { isValidCookieJarPassword } from '../game/rules';

interface CookieJarPasswordModalProps {
  onSuccess: () => void;
  onError?: () => void;
  onClose: () => void;
}

export const CookieJarPasswordModal: React.FC<CookieJarPasswordModalProps> = ({
  onSuccess,
  onError,
  onClose,
}) => {
  const [value, setValue] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shakeSeq, setShakeSeq] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isValidCookieJarPassword(value)) {
      setErrorMessage(null);
      onSuccess();
      return;
    }
    setErrorMessage("That's not the secret word.");
    setShakeSeq((prev) => prev + 1);
    onError?.();
    inputRef.current?.focus();
    inputRef.current?.select();
  };

  return (
    <div
      data-testid="cookie-jar-password-modal"
      className="absolute inset-0 hud-safe-frame z-50 flex items-center justify-center bg-[#0d0b09]/72 backdrop-blur-[3px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-jar-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[348px] max-h-full touch-scroll-y rounded-sm bg-[#F6F1E7] text-[#241E1A] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.78)] border border-[#D8CEBC] p-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border border-[#DFD6C5] px-5 py-4 sm:px-6 sm:py-5 space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-[#E4DCCA] pb-3">
            <div className="min-w-0">
              <p className="text-[11px] text-[#7D6E5D] tracking-[0.04em]">
                Bottom of the jar
              </p>
              <h2
                id="cookie-jar-modal-title"
                className="mt-0.5 text-lg sm:text-[20px] font-serif font-semibold tracking-tight text-[#1E1815] leading-snug"
              >
                The Cookie Jar
              </h2>
            </div>

            <button
              type="button"
              data-testid="btn-close-cookie-jar-modal"
              onClick={onClose}
              aria-label="Close cookie jar prompt"
              className="w-8 h-8 -mr-1.5 -mt-1 rounded-md flex items-center justify-center text-[#786A5B] hover:text-[#1E1815] hover:bg-[#EAE1D0] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={1.9} />
            </button>
          </div>

          <p className="text-[13px] leading-[1.55] text-[#453A32]">
            All seven cookies are gone. Enter the secret word tucked under the lid to open the jar.
          </p>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div
              key={shakeSeq}
              className={shakeSeq > 0 && errorMessage ? 'animate-[cookieShake_0.34s_ease-in-out]' : ''}
            >
              <label
                htmlFor="cookie-jar-password-input"
                className="sr-only"
              >
                Secret password
              </label>
              <div className="relative flex items-center">
                <Lock
                  className="w-3.5 h-3.5 text-[#857666] absolute left-3 pointer-events-none"
                  strokeWidth={2}
                />
                <input
                  ref={inputRef}
                  id="cookie-jar-password-input"
                  data-testid="cookie-jar-password-input"
                  type="text"
                  value={value}
                  onChange={(e) => {
                    setValue(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="ENTER SECRET WORD"
                  className={`w-full pl-9 pr-3 py-2.5 rounded-md bg-[#FDFBF7] border text-[13px] font-mono font-semibold uppercase tracking-[0.2em] text-[#1E1815] placeholder:text-[#A89A8A] placeholder:tracking-[0.12em] focus:outline-none transition-colors ${
                    errorMessage
                      ? 'border-[#C84B31] focus:border-[#C84B31]'
                      : 'border-[#D2C5B0] focus:border-[#231C17]'
                  }`}
                />
              </div>

              {errorMessage && (
                <p
                  data-testid="cookie-jar-password-error"
                  role="alert"
                  className="mt-1.5 text-[11.5px] font-medium text-[#B83B24]"
                >
                  {errorMessage}
                </p>
              )}
            </div>

            <div className="pt-1 flex items-center justify-end gap-2">
              <button
                type="button"
                data-testid="btn-cancel-cookie-jar-modal"
                onClick={onClose}
                className="px-3.5 py-2 rounded-md text-xs font-medium text-[#6B5D4F] hover:text-[#1E1815] hover:bg-[#EAE1D0] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="btn-submit-cookie-jar-password"
                className="px-4 py-2 rounded-md bg-[#231C17] hover:bg-[#362B23] active:bg-[#19130F] text-[#F6F1E7] text-xs font-medium tracking-[0.02em] transition-colors cursor-pointer"
              >
                Unlock
              </button>
            </div>
          </form>
        </div>
      </div>

      <style>{`
        @keyframes cookieShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-6px); }
          40% { transform: translateX(6px); }
          60% { transform: translateX(-4px); }
          80% { transform: translateX(4px); }
        }
      `}</style>
    </div>
  );
};
