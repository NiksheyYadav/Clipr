// Run by `npm run build:prod` (the Cloudflare Pages build command). Stops a production build that still has placeholders.
const problems = [];
if (!process.env.PUBLIC_SITE_URL || /example\.com/.test(process.env.PUBLIC_SITE_URL)) problems.push('PUBLIC_SITE_URL is not set to the real https:// address');
if (!process.env.PUBLIC_CONTACT_EMAIL || /example\.com/.test(process.env.PUBLIC_CONTACT_EMAIL)) problems.push('PUBLIC_CONTACT_EMAIL is not set (privacy/terms/contact pages show it)');
if (process.env.PUBLIC_FFMPEG_BASE && !/^https:\/\//.test(process.env.PUBLIC_FFMPEG_BASE)) problems.push('PUBLIC_FFMPEG_BASE must be an https:// CDN URL in production (files over 25 MiB cannot be hosted on Cloudflare Pages)');
if (problems.length) { console.error('\nLaunch check failed:\n - ' + problems.join('\n - ') + '\n'); process.exit(1); }
console.log('Launch check passed.');
