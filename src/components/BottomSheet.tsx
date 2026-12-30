import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[88dvh] sm:max-h-[84dvh] flex flex-col bg-[#FFFFFF] dark:bg-[#141414] border-t sm:border border-[#E5E5E5] dark:border-[#262626] rounded-t-2xl sm:rounded-xl overflow-hidden animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-9 h-1 rounded-full bg-[#D4D4D4] dark:bg-[#333333]" />
        </div>

        <div className="flex items-start justify-between gap-3 px-4 sm:px-5 pt-2 sm:pt-4 pb-3 border-b border-[#E5E5E5] dark:border-[#262626] shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-[#111111] dark:text-[#F5F5F5] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#666666] dark:text-[#999999] mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#666666] dark:text-[#999999] hover:text-[#111111] dark:hover:text-[#F5F5F5] hover:bg-[#F5F5F5] dark:hover:bg-[#1F1F1F] transition-colors focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#F5F5F5]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-5 py-4">
          {children}
        </div>

        {footer && (
          <div className="shrink-0 px-4 sm:px-5 py-3 pb-safe border-t border-[#E5E5E5] dark:border-[#262626] bg-[#FAFAFA] dark:bg-[#0F0F0F]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
