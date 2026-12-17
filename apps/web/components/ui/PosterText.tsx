/** Декоративная типографика в духе постера — наш собственный текст. */
export function PosterText() {
  return (
    <div className="poster" aria-hidden>
      <div className="poster__pair poster__pair--l">
        Один столб —
        <br />
        четыре сервиса
      </div>
      <div className="poster__pair poster__pair--r">
        UP &amp;
        <br />
        DOWN
      </div>
      <div className="poster__small">
        СИСТЕМА ЗАМЕЧАЕТ
        <br />
        СБОЙ И ЧИНИТ
        <br />
        СЕБЯ САМА
      </div>
      <div className="poster__big poster__big--l">
        Ломай
        <br />
        смело
      </div>
      <div className="poster__big poster__big--r">
        Починится
      </div>
      <div className="poster__tag">
        API · БАЗА · ОЧЕРЕДЬ · КЭШ
        <br />
        ОДИН ПРОЦЕСС, ЧЕТЫРЕ ПОРТА
      </div>
    </div>
  );
}
