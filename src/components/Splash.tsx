/** Layar pembuka aplikasi: logo muncul, kilau emas lewat di atasnya */
export function Splash() {
  return (
    <main className="grid min-h-dvh place-items-center bg-espresso">
      <div className="flex flex-col items-center">
        <div className="splash-logo" role="img" aria-label="Badak Haircut" />
        <p className="splash-sub">Gentlemen&apos;s Grooming</p>
      </div>
    </main>
  );
}
