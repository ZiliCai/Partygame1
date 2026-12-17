import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export function Sheet({
  title,
  children,
  onClose,
  wide = false,
  notice,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  notice?: string | null;
}) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const active = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = overflow;
      if (active instanceof HTMLElement) active.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <dialog
      aria-labelledby={id}
      className={'club-dialog' + (wide ? ' club-wide' : '')}
      ref={ref}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="club-surface">
        <header>
          <h2 id={id}>{title}</h2>
          <button className="club-icon" aria-label="关闭" type="button" onClick={onClose}>
            <X size={19} />
          </button>
        </header>
        {notice && (
          <div role="status" className="club-warn sticky top-16 z-10">
            {notice}
          </div>
        )}
        {children}
      </div>
    </dialog>,
    document.body,
  );
}

export function Brand() {
  return (
    <span className="club-brand">
      <img src="/brand.svg" width="43" height="43" alt="" />
      <span>
        凑一桌<small>PARTYGAME</small>
      </span>
    </span>
  );
}
