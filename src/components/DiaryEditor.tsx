import type { ReactNode } from 'react';
import { X, type LucideIcon } from 'lucide-react';

interface Props {
  title: string;
  subtitle: ReactNode;
  icon: LucideIcon;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}

export function DiaryEditor({ title, subtitle, icon: Icon, closeLabel, onClose, children }: Props) {
  return (
    <div className="fixed inset-0 z-50 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="diary-editor fit-food-panel bg-white w-full max-w-md overflow-y-auto">
        <div className="editor-header">
          <span className="editor-badge">
            <Icon size={22} strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
          <button type="button" aria-label={closeLabel} onClick={onClose}>
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
