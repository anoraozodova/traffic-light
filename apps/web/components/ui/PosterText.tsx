import { Sparkle } from "./Sparkle";

/**
 * Постерная типографика: огромное слово позади светофора (холст 3D-сцены прозрачный
 * и лежит поверх него), мелкие подписи и звёздочки-блики.
 */
export function PosterText() {
  return (
    <div className="poster">
      <div className="poster__headline" aria-hidden>
        Светофор
      </div>
      <Sparkle className="poster__star poster__star--a" size={34} />
      <Sparkle className="poster__star poster__star--b" size={22} />
      <p className="poster__caption">
        Свет не гаснет —
        <br />
        даже когда всё падает
      </p>
      <p className="poster__desc">
        Каждая лампа — живой сервис. Сломай любой и посмотри, как система заметит сбой и починит себя сама.
      </p>
      <p className="poster__foot" aria-hidden>
        API · база · очередь · кэш
        <span>
          <Sparkle size={10} /> найди свой сбой
        </span>
      </p>
    </div>
  );
}
