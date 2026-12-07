const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const UPLOAD_DIR = 'C:/Users/ADMIN/.gemini/antigravity/brain/7551fb73-e48e-4679-8647-2276d6ec1ac0/.user_uploaded';
const SRC_FULL = path.join(UPLOAD_DIR, 'media_1796652683277_3f7babbe.png');
const SRC_EMBLEM = path.join(UPLOAD_DIR, 'media_1796653472252_9e4d824c.png');
const SRC_WORDMARK = path.join(UPLOAD_DIR, 'media_1796653472239_88e18a94.png');

const BRAND_DIR = path.resolve(__dirname, '../public/brand');
const PUBLIC_DIR = path.resolve(__dirname, '../public');

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

// Build a valid standard multi-size PNG-compressed Windows/Browser .ico file
function buildIcoBuffer(pngEntries) {
  const count = pngEntries.length;
  const headerSize = 6 + count * 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(count, 4);

  let offset = headerSize;
  const chunks = [header];

  pngEntries.forEach((entry, idx) => {
    const pos = 6 + idx * 16;
    const w = entry.size >= 256 ? 0 : entry.size;
    const h = entry.size >= 256 ? 0 : entry.size;
    header.writeUInt8(w, pos);
    header.writeUInt8(h, pos + 1);
    header.writeUInt8(0, pos + 2); // Palette count
    header.writeUInt8(0, pos + 3); // Reserved
    header.writeUInt16LE(1, pos + 4); // Color planes
    header.writeUInt16LE(32, pos + 6); // Bits per pixel
    header.writeUInt32LE(entry.buffer.length, pos + 8);
    header.writeUInt32LE(offset, pos + 12);
    offset += entry.buffer.length;
    chunks.push(entry.buffer);
  });

  return Buffer.concat(chunks);
}

async function makeSquareIcon(srcBuf, size, padRatio, bgColor) {
  const inner = Math.max(8, Math.round(size * padRatio));
  const resized = await sharp(srcBuf)
    .resize(inner, inner, { fit: 'contain', kernel: 'lanczos3', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toBuffer();

  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: bgColor
    }
  })
    .composite([{ input: resized, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function main() {
  for (const p of [SRC_FULL, SRC_EMBLEM, SRC_WORDMARK]) {
    if (!fs.existsSync(p)) {
      throw new Error(`Missing source upload asset: ${p}`);
    }
  }

  const dirs = [
    '1_Favicons',
    '1_Complete_Color_Logo',
    '2_Web_Navbar_Logos',
    '3_Social_Media_Profile_Icons',
    '4_Brand_Emblem_Only',
    '5_Full_Corporate_Master',
    '6_Transparent_PNGs'
  ];
  dirs.forEach(d => ensureDir(path.join(BRAND_DIR, d)));

  // Trim invisible alpha padding cleanly from all 3 masters
  const trimFull = await sharp(SRC_FULL).trim({ threshold: 8 }).png({ compressionLevel: 9 }).toBuffer();
  const trimEmblem = await sharp(SRC_EMBLEM).trim({ threshold: 8 }).png({ compressionLevel: 9 }).toBuffer();
  const trimWordmark = await sharp(SRC_WORDMARK).trim({ threshold: 8 }).png({ compressionLevel: 9 }).toBuffer();

  // 1. FAVICONS & APP ICONS (Emblem Only)
  const whiteBg = { r: 255, g: 255, b: 255, alpha: 1 };
  const clearBg = { r: 0, g: 0, b: 0, alpha: 0 };

  // Transparent tab favicons (no white square box in browser dark/light tabs)
  const ico16 = await makeSquareIcon(trimEmblem, 16, 0.94, clearBg);
  const ico32 = await makeSquareIcon(trimEmblem, 32, 0.94, clearBg);
  const ico48 = await makeSquareIcon(trimEmblem, 48, 0.94, clearBg);
  const fav48White = await makeSquareIcon(trimEmblem, 48, 0.86, whiteBg);
  const apple180 = await makeSquareIcon(trimEmblem, 180, 0.82, whiteBg);
  const android192 = await makeSquareIcon(trimEmblem, 192, 0.84, whiteBg);
  const android512 = await makeSquareIcon(trimEmblem, 512, 0.84, whiteBg);
  const faviconIco = buildIcoBuffer([
    { size: 16, buffer: ico16 },
    { size: 32, buffer: ico32 },
    { size: 48, buffer: ico48 }
  ]);

  fs.writeFileSync(path.join(BRAND_DIR, '1_Favicons/favicon-16x16.png'), ico16);
  fs.writeFileSync(path.join(BRAND_DIR, '1_Favicons/favicon-32x32-transparent.png'), ico32);
  fs.writeFileSync(path.join(BRAND_DIR, '1_Favicons/favicon-32x32.png'), ico32);
  fs.writeFileSync(path.join(BRAND_DIR, '1_Favicons/favicon-48x48.png'), ico48);
  fs.writeFileSync(path.join(BRAND_DIR, '1_Favicons/favicon-48x48-white.png'), fav48White);
  fs.writeFileSync(path.join(BRAND_DIR, '1_Favicons/apple-touch-icon-180x180.png'), apple180);
  fs.writeFileSync(path.join(BRAND_DIR, '1_Favicons/android-chrome-192x192.png'), android192);
  fs.writeFileSync(path.join(BRAND_DIR, '1_Favicons/android-chrome-512x512.png'), android512);
  fs.writeFileSync(path.join(BRAND_DIR, '1_Favicons/favicon.ico'), faviconIco);
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.ico'), faviconIco);
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.png'), ico32);

  // 2. EMBLEM ONLY DERIVATIVES (4_Brand_Emblem_Only + 6_Transparent_PNGs)
  const emblem1024Trans = await sharp(trimEmblem)
    .resize(1024, 1024, { fit: 'inside', withoutEnlargement: false, kernel: 'lanczos3' })
    .png({ compressionLevel: 9 }).toBuffer();
  const emblem1024White = await makeSquareIcon(trimEmblem, 1024, 0.86, whiteBg);
  const emblem512White = await makeSquareIcon(trimEmblem, 512, 0.86, whiteBg);
  const emblem160Trans = await sharp(trimEmblem)
    .resize({ height: 112, kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: true, quality: 92 }).toBuffer();
  const emblem64Trans = await sharp(trimEmblem)
    .resize({ height: 64, kernel: 'lanczos3' })
    .png({ compressionLevel: 9 }).toBuffer();

  fs.writeFileSync(path.join(BRAND_DIR, '4_Brand_Emblem_Only/ng-emblem-transparent-1024px.png'), emblem1024Trans);
  fs.writeFileSync(path.join(BRAND_DIR, '4_Brand_Emblem_Only/ng-emblem-1024px.png'), emblem1024White);
  fs.writeFileSync(path.join(BRAND_DIR, '4_Brand_Emblem_Only/ng-emblem-512px.png'), emblem512White);
  fs.writeFileSync(path.join(BRAND_DIR, '4_Brand_Emblem_Only/ng-emblem-160px.png'), emblem160Trans);
  fs.writeFileSync(path.join(BRAND_DIR, '4_Brand_Emblem_Only/ng-emblem-64px.png'), emblem64Trans);
  fs.writeFileSync(path.join(BRAND_DIR, '6_Transparent_PNGs/ng-global-emblem-transparent.png'), emblem1024Trans);

  // 3. WORDMARK / TEXT ONLY & HORIZONTAL NAVBAR COMBO (2_Web_Navbar_Logos)
  const wordmark2x = await sharp(trimWordmark)
    .resize({ height: 88, kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: true, quality: 95 }).toBuffer();
  const wordmark1x = await sharp(trimWordmark)
    .resize({ height: 44, kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: true, quality: 95 }).toBuffer();
  const wordmarkMaster = await sharp(trimWordmark)
    .resize(1200, null, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9 }).toBuffer();

  // Extract header-only 2-line Wordmark (NG GLOBAL + MANPOWER SERVICES) cleanly above the bottom tagline ribbon
  const { data: wData, info: wInfo } = await sharp(trimWordmark)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const startY = Math.floor(wInfo.height * 0.45);
  const endY = Math.floor(wInfo.height * 0.85);
  let bestGapCenter = Math.floor(wInfo.height * 0.64);
  let currentRunStart = -1;
  let longestRun = 0;

  for (let y = startY; y <= endY; y++) {
    let rowHasInk = false;
    const rowOffset = y * wInfo.width * 4;
    for (let x = 0; x < wInfo.width; x++) {
      if (wData[rowOffset + x * 4 + 3] > 20) {
        rowHasInk = true;
        break;
      }
    }
    if (!rowHasInk) {
      if (currentRunStart === -1) currentRunStart = y;
      const runLen = y - currentRunStart + 1;
      if (runLen > longestRun) {
        longestRun = runLen;
        bestGapCenter = currentRunStart + Math.floor(runLen / 2);
      }
    } else {
      currentRunStart = -1;
    }
  }

  const trimHeaderWordmark = await sharp(trimWordmark)
    .extract({ left: 0, top: 0, width: wInfo.width, height: bestGapCenter })
    .trim({ threshold: 8 })
    .png({ compressionLevel: 9 })
    .toBuffer();

  const headerWordmark2x = await sharp(trimHeaderWordmark)
    .resize({ height: 120, kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: true, quality: 95 }).toBuffer();
  const headerWordmark1x = await sharp(trimHeaderWordmark)
    .resize({ height: 64, kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: true, quality: 95 }).toBuffer();

  const hwMeta = await sharp(headerWordmark2x).metadata();
  console.log(`Header wordmark split at y=${bestGapCenter}/${wInfo.height} (gap=${longestRun}px) -> ${hwMeta.width}x${hwMeta.height}px`);

  fs.writeFileSync(path.join(BRAND_DIR, '2_Web_Navbar_Logos/logo-wordmark-header@2x.png'), headerWordmark2x);
  fs.writeFileSync(path.join(BRAND_DIR, '2_Web_Navbar_Logos/logo-wordmark-header.png'), headerWordmark1x);
  fs.writeFileSync(path.join(BRAND_DIR, '2_Web_Navbar_Logos/logo-wordmark-transparent@2x.png'), wordmark2x);
  fs.writeFileSync(path.join(BRAND_DIR, '2_Web_Navbar_Logos/logo-wordmark-transparent.png'), wordmark1x);
  fs.writeFileSync(path.join(BRAND_DIR, '6_Transparent_PNGs/ng-global-wordmark-transparent.png'), wordmarkMaster);

  // Build Horizontal Navbar Composite (Emblem + Wordmark side-by-side) cleanly via sharp
  const navHeight2x = 96;
  const navEmblem2x = await sharp(trimEmblem).resize({ height: 82, kernel: 'lanczos3' }).png().toBuffer();
  const navWord2x = await sharp(trimWordmark).resize({ height: 74, kernel: 'lanczos3' }).png().toBuffer();
  const navEmMeta = await sharp(navEmblem2x).metadata();
  const navWoMeta = await sharp(navWord2x).metadata();
  const navGap = 18;
  const navTotalW = (navEmMeta.width || 130) + navGap + (navWoMeta.width || 240);

  const navCombo2x = await sharp({
    create: { width: navTotalW, height: navHeight2x, channels: 4, background: clearBg }
  })
    .composite([
      { input: navEmblem2x, left: 0, top: Math.round((navHeight2x - navEmMeta.height) / 2) },
      { input: navWord2x, left: (navEmMeta.width || 130) + navGap, top: Math.round((navHeight2x - navWoMeta.height) / 2) }
    ])
    .png({ compressionLevel: 9 }).toBuffer();

  const navCombo1x = await sharp(navCombo2x)
    .resize({ height: 48, kernel: 'lanczos3' })
    .png({ compressionLevel: 9 }).toBuffer();

  const navWhiteBg = await sharp({
    create: { width: Math.round(navTotalW / 2) + 28, height: 64, channels: 4, background: whiteBg }
  })
    .composite([{ input: navCombo1x, gravity: 'center' }])
    .png({ compressionLevel: 9 }).toBuffer();

  fs.writeFileSync(path.join(BRAND_DIR, '2_Web_Navbar_Logos/logo-nav-standard@2x.png'), navCombo2x);
  fs.writeFileSync(path.join(BRAND_DIR, '2_Web_Navbar_Logos/logo-nav-standard.png'), navCombo1x);
  fs.writeFileSync(path.join(BRAND_DIR, '2_Web_Navbar_Logos/logo-nav-white-bg.png'), navWhiteBg);

  // 4. FULL LOCKUP MASTERS & DEFAULT JOB FALLBACK BANNER (5_Full_Corporate_Master + 1_Complete_Color_Logo)
  const full1200Trans = await sharp(trimFull)
    .resize(1200, null, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9 }).toBuffer();
  const full1200White = await makeSquareIcon(trimFull, 1200, 0.88, whiteBg);
  const full800Trans = await sharp(trimFull)
    .resize(800, null, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: true, quality: 95 }).toBuffer();

  fs.writeFileSync(path.join(BRAND_DIR, '5_Full_Corporate_Master/ng-corporate-full-transparent-1200px.png'), full1200Trans);
  fs.writeFileSync(path.join(BRAND_DIR, '5_Full_Corporate_Master/ng-corporate-full-1200px.png'), full1200White);
  fs.writeFileSync(path.join(BRAND_DIR, '5_Full_Corporate_Master/ng-standard-logo-1200px.png'), full1200White);
  fs.writeFileSync(path.join(BRAND_DIR, '6_Transparent_PNGs/ng-global-full-badges-transparent.png'), full800Trans);
  fs.writeFileSync(path.join(BRAND_DIR, '6_Transparent_PNGs/ng-global-standard-transparent.png'), full800Trans);

  // Build crisp 1200x675 Corporate Job Fallback Graphic (fixing /brand/1_Complete_Color_Logo/ng-logo-complete-color-1024px.png)
  const jobCardBgSvg = `
    <svg width="1200" height="675" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#F7F9FC"/>
          <stop offset="100%" stop-color="#E2E8F0"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="675" fill="url(#bg)"/>
      <rect x="24" y="24" width="1152" height="627" rx="28" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
      <rect x="24" y="24" width="1152" height="68" rx="28" fill="#102A43"/>
      <rect x="24" y="64" width="1152" height="28" fill="#102A43"/>
      <text x="600" y="68" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="800" fill="#FDE047" letter-spacing="3">VERIFIED OVERSEAS EMPLOYMENT QUOTA</text>
    </svg>`;
  const jobLogoInner = await sharp(trimFull).resize(760, 440, { fit: 'inside', kernel: 'lanczos3' }).png().toBuffer();
  const jobLogoMeta = await sharp(jobLogoInner).metadata();
  const jobFallbackPng = await sharp(Buffer.from(jobCardBgSvg))
    .composite([{
      input: jobLogoInner,
      left: Math.round((1200 - (jobLogoMeta.width || 760)) / 2),
      top: Math.round(92 + ((559 - (jobLogoMeta.height || 440)) / 2))
    }])
    .png({ compressionLevel: 9 }).toBuffer();

  fs.writeFileSync(path.join(BRAND_DIR, '1_Complete_Color_Logo/ng-logo-complete-color-1024px.png'), jobFallbackPng);

  // 5. SOCIAL MEDIA PROFILE SQUARE ICONS (3_Social_Media_Profile_Icons)
  for (const sSize of [400, 800, 1080]) {
    const socialWhite = await makeSquareIcon(trimFull, sSize, 0.84, whiteBg);
    fs.writeFileSync(path.join(BRAND_DIR, `3_Social_Media_Profile_Icons/social-profile-${sSize}x${sSize}.png`), socialWhite);
  }
  const darkNavy = { r: 16, g: 42, b: 67, alpha: 1 };
  for (const dSize of [500, 1080]) {
    // Crisp white circle backing inside dark navy social icon so navy letters & gold pop
    const circleRadius = Math.round(dSize * 0.44);
    const circleSvg = `<svg width="${dSize}" height="${dSize}" xmlns="http://www.w3.org/2000/svg"><circle cx="${dSize / 2}" cy="${dSize / 2}" r="${circleRadius}" fill="#FFFFFF"/></svg>`;
    const innerFull = await sharp(trimFull).resize(Math.round(dSize * 0.7), Math.round(dSize * 0.7), { fit: 'inside', kernel: 'lanczos3' }).png().toBuffer();
    const darkSocial = await sharp({
      create: { width: dSize, height: dSize, channels: 4, background: darkNavy }
    })
      .composite([
        { input: Buffer.from(circleSvg), gravity: 'center' },
        { input: innerFull, gravity: 'center' }
      ])
      .png({ compressionLevel: 9 }).toBuffer();
    fs.writeFileSync(path.join(BRAND_DIR, `3_Social_Media_Profile_Icons/social-profile-dark-${dSize}x${dSize}.png`), darkSocial);
  }

  console.log('Brand kit successfully generated from all 3 uploaded master logos.');
}

main().catch((err) => {
  console.error('Brand build failed:', err);
  process.exit(1);
});
