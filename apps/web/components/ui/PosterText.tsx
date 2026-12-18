/**
 * Оформление вокруг светофора в духе сайтов 2000-х: заголовок как WordArt позади светофора
 * (холст 3D-сцены прозрачный и лежит поверх него), подпись и кнопки-значки 88×31.
 */
export function PosterText() {
  return (
    <div className="poster">
      <div className="poster__headline" aria-hidden>
        Светофор
      </div>
      <p className="poster__caption">
        Свет не гаснет —
        <br />
        даже когда всё падает
      </p>
      <p className="poster__desc">
        Каждая лампа — живой сервис. Сломай любой и посмотри, как система заметит сбой и починит себя сама.
      </p>
      <p className="poster__foot" aria-hidden>
        <span className="badge88 badge88--a">
          <b>SRE</b>демо
        </span>
        <span className="badge88 badge88--b">
          <b>4</b>сервиса
        </span>
        <span className="badge88 badge88--c">
          <b>24/7</b>онлайн
        </span>
      </p>
    </div>
  );
}
