import Link from "next/link";

export default function Home() {
  return (
    <div className="landing-page">
      <header className="landing-header">
        <Link href="/" className="brand">Wayfarer</Link>
        <nav className="landing-nav">
          <Link href="/login" className="ghost-btn">登入</Link>
          <Link href="/register" className="cta-btn">免費開始</Link>
        </nav>
      </header>

      <section className="hero">
        <p className="eyebrow">The Way to Travel</p>
        <h1>Life begins where the map ends.</h1>
        <p className="hero-copy">
          從旅程規劃、航班同步、每日行程安排、行李清單到多人分帳，<br />
          Wayfarer 陪你走過旅途中的每一步。
        </p>
        <div className="hero-actions">
          <Link href="/register" className="cta-btn">
            開始你的旅程
          </Link>
          <Link href="/login" className="ghost-btn">
            已有帳號，前往登入
          </Link>
        </div>
      </section>

      <section className="feature-section">
        <div className="feature-grid">
          <article>
            <h2>旅程手帳</h2>
            <p>紀錄每趟旅行，從出發倒數到每日行程安排，讓回憶有跡可循。</p>
          </article>
          <article>
            <h2>Google 行事曆整合</h2>
            <p>從 Google Calendar 匯入航班事件，智慧填入旅程資訊。</p>
          </article>
          <article>
            <h2>記帳與分帳</h2>
            <p>自動計算大人公費分攤，支援歐元與台幣即時轉換。</p>
          </article>
          <article>
            <h2>行李清單</h2>
            <p>一鍵勾選打包進度，依重要性分類，出門不再遺漏。</p>
          </article>
        </div>
      </section>
    </div>
  );
}
