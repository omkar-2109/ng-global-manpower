const sharp = require('sharp');
const path = require('path');

async function generateOgPreview() {
  const width = 1200;
  const height = 630;

  const fullLogoPath = path.resolve(__dirname, '../public/brand/5_Full_Corporate_Master/ng-corporate-full-transparent-1200px.png');
  const outputPath = path.resolve(__dirname, '../public/images/og-preview.png');

  // Resize Full Lockup Logo cleanly for white corporate pill
  const logoBuffer = await sharp(fullLogoPath)
    .resize(390, 210, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  const logoMeta = await sharp(logoBuffer).metadata();

  const svgOverlay = `
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0B192C" />
        <stop offset="50%" stop-color="#102A43" />
        <stop offset="100%" stop-color="#1E3A8A" />
      </linearGradient>
      <linearGradient id="borderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FACC15" stop-opacity="0.85" />
        <stop offset="50%" stop-color="#38BDF8" stop-opacity="0.35" />
        <stop offset="100%" stop-color="#FACC15" stop-opacity="0.85" />
      </linearGradient>
    </defs>

    <!-- Base Canvas Background -->
    <rect width="${width}" height="${height}" fill="url(#bgGrad)" />

    <!-- Outer Corporate Border -->
    <rect x="34" y="34" width="1132" height="562" rx="22" fill="none" stroke="url(#borderGrad)" stroke-width="1.8" />

    <!-- Top Badge Pill -->
    <g transform="translate(380, 56)">
      <rect width="440" height="32" rx="16" fill="rgba(255,255,255,0.08)" stroke="rgba(250,204,21,0.5)" stroke-width="1"/>
      <circle cx="20" cy="16" r="5" fill="#10B981" />
      <text x="36" y="21" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-size="12" font-weight="700" fill="#FEF08A" letter-spacing="1.4">GOVERNMENT REGISTERED • VERIFIED QUOTAS</text>
    </g>

    <!-- Crisp White Card Backing for Full Lockup Logo -->
    <rect x="370" y="106" width="460" height="240" rx="22" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2" />

    <!-- Headline Tagline -->
    <text x="600" y="395" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="29" font-weight="800" fill="#FFFFFF">Direct Overseas Employment Quotas &amp; Embassy Processing</text>
    <text x="600" y="432" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="500" fill="#CBD5E1">Transparent Process • Gulf, Europe, Singapore, USA &amp; New Zealand</text>

    <!-- Country Badges -->
    <g transform="translate(180, 466)">
      <rect x="0" y="0" width="130" height="38" rx="10" fill="rgba(255,255,255,0.08)" stroke="rgba(56,189,248,0.45)" stroke-width="1"/>
      <text x="65" y="24" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="bold" fill="#FDE047">Netherlands</text>

      <rect x="145" y="0" width="125" height="38" rx="10" fill="rgba(255,255,255,0.08)" stroke="rgba(56,189,248,0.45)" stroke-width="1"/>
      <text x="207" y="24" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="bold" fill="#FDE047">Germany</text>

      <rect x="285" y="0" width="115" height="38" rx="10" fill="rgba(255,255,255,0.08)" stroke="rgba(56,189,248,0.45)" stroke-width="1"/>
      <text x="342" y="24" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="bold" fill="#FDE047">Qatar</text>

      <rect x="415" y="0" width="125" height="38" rx="10" fill="rgba(255,255,255,0.08)" stroke="rgba(56,189,248,0.45)" stroke-width="1"/>
      <text x="477" y="24" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="bold" fill="#FDE047">UAE Dubai</text>

      <rect x="555" y="0" width="150" height="38" rx="10" fill="rgba(255,255,255,0.08)" stroke="rgba(56,189,248,0.45)" stroke-width="1"/>
      <text x="630" y="24" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="bold" fill="#FDE047">Luxembourg</text>

      <rect x="720" y="0" width="115" height="38" rx="10" fill="rgba(255,255,255,0.08)" stroke="rgba(56,189,248,0.45)" stroke-width="1"/>
      <text x="777" y="24" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="bold" fill="#FDE047">Singapore</text>
    </g>

    <!-- Bottom Footer Domain Bar -->
    <text x="600" y="555" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="bold" fill="#7DD3FC" letter-spacing="1">www.ngglobalmp.in  |  +91 89289 39343  |  Direct Candidate &amp; Partner Portal</text>
  </svg>
  `;

  await sharp(Buffer.from(svgOverlay))
    .composite([
      {
        input: logoBuffer,
        top: Math.round(106 + ((240 - (logoMeta.height || 210)) / 2)),
        left: Math.round((width - (logoMeta.width || 390)) / 2)
      }
    ])
    .png({ compressionLevel: 9 })
    .toFile(outputPath);

  console.log(`[OG Preview] Successfully generated ${outputPath} (1200x630)`);
}

generateOgPreview().catch(err => {
  console.error('[OG Preview] Error generating image:', err);
  process.exit(1);
});
