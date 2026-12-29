// Loads AdSense only when configured. Mode "google" (default): Google's own certified consent message handles EEA/UK/CH
// (enable "Privacy & messaging" in your AdSense account). Mode "banner": nothing loads until the visitor accepts.
const client = document.body.dataset.adsenseClient;
const mode = document.body.dataset.consentMode || 'google';
const KEY = 'ads-consent';

function loadAds() {
  if (!client || document.getElementById('adsbygoogle-js')) return;
  const s = document.createElement('script');
  s.id = 'adsbygoogle-js'; s.async = true; s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
  document.head.appendChild(s);
  document.querySelectorAll('ins.adsbygoogle').forEach(() => {
    try { ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({}); } catch { /* ad blocked */ }
  });
}

if (client) {
  const banner = document.getElementById('consent');
  const choice = localStorage.getItem(KEY);
  if (mode !== 'banner') loadAds();
  else {
    if (choice === 'yes') loadAds();
    if (!choice) banner?.classList.remove('hidden');
    document.getElementById('consent-yes')?.addEventListener('click', () => { localStorage.setItem(KEY, 'yes'); banner?.classList.add('hidden'); loadAds(); });
    document.getElementById('consent-no')?.addEventListener('click', () => { localStorage.setItem(KEY, 'no'); banner?.classList.add('hidden'); });
    document.getElementById('ad-choices')?.addEventListener('click', (e) => { e.preventDefault(); localStorage.removeItem(KEY); banner?.classList.remove('hidden'); });
  }
}
