/**
 * Screen 01 brand preloader (ref 1000807760.png) — same-to-same tokens with
 * the mobile splash: soft rose background #FDF9F8, gradient red drop logo
 * (#D20E1F -> #B00D18), রক্ত(red)/বন্ধু(navy #152830) wordmark, ECG divider,
 * 4-dot loader (first dot solid red, rest faded #FCC7C3) and Loading... text.
 */
export function BrandSplash() {
  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center"
      style={{ background: '#FDF9F8' }}
      role="status"
      aria-label="Loading"
    >
      <svg width="96" height="110" viewBox="0 0 96 110" aria-hidden="true">
        <defs>
          <linearGradient id="splashDrop" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#D20E1F" />
            <stop offset="1" stopColor="#B00D18" />
          </linearGradient>
        </defs>
        <path
          d="M48 0C58 16 88 38 88 64a40 40 0 1 1-80 0C8 38 38 16 48 0Z"
          fill="url(#splashDrop)"
        />
        <path
          d="M48 74c-9-7.4-14-13-14-18.6C34 50 38 46 43 46c2.6 0 4.6 1.2 5 3 .4-1.8 2.4-3 5-3 5 0 9 4 9 9.4 0 5.6-5 11.2-14 18.6Z"
          fill="#FFFFFF"
        />
        <path
          d="M22 88c8 8 24 10 34 4"
          stroke="#FFFFFF"
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
      <div className="mt-3 text-2xl font-extrabold">
        <span style={{ color: '#D20E1F' }}>রক্ত</span>
        <span style={{ color: '#152830' }}>বন্ধু</span>
      </div>
      <div
        className="mt-1 text-sm font-medium"
        style={{ color: '#3C4349' }}
      >
        জীবন বাঁচাতে, পাশে থাকুন
      </div>
      <svg
        width="180"
        height="24"
        viewBox="0 0 180 24"
        className="mt-4"
        aria-hidden="true"
      >
        <path
          d="M0 14h58q4-8 8 0h8l6-11 8 17 7-6h85"
          stroke="#D20E1F"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
      <div className="mt-10 flex items-center gap-2.5">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="inline-block h-3 w-3 rounded-full splash-dot"
            style={{
              background: i === 0 ? '#D20E1F' : '#FCC7C3',
              animationDelay: `${i * 0.3}s`,
            }}
          />
        ))}
      </div>
      <div
        className="mt-2.5 text-[13px] font-medium"
        style={{ color: '#65666A' }}
      >
        Loading...
      </div>
    </div>
  );
}
