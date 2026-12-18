import type { ReactNode } from "react";

/** Синяя полоса заголовка окна в духе Windows XP. Кнопки справа декоративные, если не передан onClose. */
export function WinTitle({ children, onClose, closeLabel }: { children: ReactNode; onClose?: () => void; closeLabel?: string }) {
  return (
    <div className="win__title">
      <span className="win__icon" aria-hidden />
      <span className="win__text">{children}</span>
      <span className="win__ctrls">
        <span className="win__ctrl win__ctrl--min" aria-hidden />
        <span className="win__ctrl win__ctrl--max" aria-hidden />
        {onClose ? (
          <button type="button" className="win__ctrl win__ctrl--close" onClick={onClose} aria-label={closeLabel ?? "Закрыть"} />
        ) : (
          <span className="win__ctrl win__ctrl--close" aria-hidden />
        )}
      </span>
    </div>
  );
}

/** Круглая лампочка-индикатор статуса. */
export function Bulb() {
  return <span className="bulb" aria-hidden />;
}
