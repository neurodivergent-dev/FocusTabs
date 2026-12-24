/* eslint-disable @typescript-eslint/no-var-requires */
/**
 * Draws the app icon (one orange split-flap leaf with a white tick) and writes every size of it:
 * assets/images for Expo, android/app/src/main/res for the native build.
 * Run: node scripts/make-icons.js
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const IMAGES = path.join(__dirname, '../assets/images');
const RES = path.join(__dirname, '../android/app/src/main/res');
const UPPER = '#FF5C1A';
const LOWER = '#EA4B0C';
const HINGE = '#B93505';
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

// Drawn on a 1024 grid; everything that touches an edge runs past it, for the adaptive layers.
const leaf = `<rect x="-512" y="-512" width="2048" height="1024" fill="${UPPER}"/><rect x="-512" y="512" width="2048" height="1024" fill="${LOWER}"/>`;
const tick =
  '<path d="M284 524 L446 686 L746 350" fill="none" stroke="#fff" stroke-width="118" stroke-linecap="square"/>';
const hinge = `<g fill="${HINGE}"><rect x="-512" y="500" width="2048" height="24"/><rect x="-512" y="432" width="574" height="160"/><rect x="962" y="432" width="574" height="160"/></g>`;
// One colour: the hinge is a gap in the tick
const cutTick = `<mask id="m" maskUnits="userSpaceOnUse" x="-512" y="-512" width="2048" height="2048"><rect x="-512" y="-512" width="2048" height="2048" fill="#fff"/><rect x="-512" y="490" width="2048" height="44" fill="#000"/></mask><g mask="url(#m)">${tick}</g>`;

const FULL = '0 0 1024 1024';
const ADAPTIVE = '-256 -256 1536 1536'; // a launcher shows the middle 72 of 108
const TIGHT = '171 171 688 688';
const SPLASH = '-1024 -1024 3072 3072'; // the system crops a circle of two thirds

const svg = (body, box = FULL, clip = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${clip && `<clipPath id="c">${clip}</clipPath>`}<g${clip && ' clip-path="url(#c)"'}>${body}</g></svg>`;
const rounded = '<rect width="1024" height="1024" rx="230"/>';
const icon = leaf + tick + hinge;

const write = async (source, size, file) => {
  // Drawn large, then reduced
  const big = await sharp(Buffer.from(source.replace('<svg ', '<svg width="2048" height="2048" '))).png().toBuffer();
  const image = sharp(big).resize(size, size);
  await (file.endsWith('.webp') ? image.webp({ lossless: true }) : image.png()).toFile(file);
};

const image = (name) => path.join(IMAGES, name);

const writeImages = async () => {
  const jobs = [
    [svg(icon), 1024, image('icon.png')],
    [svg(icon, FULL, rounded), 128, image('favicon.png')],
    [svg(leaf, ADAPTIVE), 1024, image('adaptive-background.png')],
    [svg(tick + hinge, ADAPTIVE), 1024, image('adaptive-icon.png')],
    [svg(cutTick, ADAPTIVE), 1024, image('monochrome-icon.png')],
    [svg(cutTick, TIGHT), 96, image('notification-icon.png')],
    [svg(icon, SPLASH, rounded), 1024, image('splash-icon.png')],
  ];
  await Promise.all(jobs.map((job) => write(...job)));
  for (const name of ['logo.svg', 'favicon.svg']) fs.writeFileSync(image(name), svg(icon, FULL, rounded) + '\n');
};

/** Also run by plugins/with-android-tweaks.js, because Expo's own splash logo gets an opaque background. */
const writeAndroid = async () => {
  const jobs = [];
  for (const [density, scale] of Object.entries(DENSITIES)) {
    const mipmap = (name) => path.join(RES, `mipmap-${density}`, `${name}.webp`);
    const drawable = (name) => path.join(RES, `drawable-${density}`, `${name}.png`);
    jobs.push(
      [svg(icon, FULL, rounded), 48 * scale, mipmap('ic_launcher')],
      [svg(icon, FULL, '<circle cx="512" cy="512" r="512"/>'), 48 * scale, mipmap('ic_launcher_round')],
      [svg(leaf, ADAPTIVE), 108 * scale, mipmap('ic_launcher_background')],
      [svg(tick + hinge, ADAPTIVE), 108 * scale, mipmap('ic_launcher_foreground')],
      [svg(cutTick, ADAPTIVE), 108 * scale, mipmap('ic_launcher_monochrome')],
      [svg(cutTick, TIGHT), 24 * scale, drawable('notification_icon')],
      [svg(icon, SPLASH, rounded), 288 * scale, drawable('splashscreen_logo')],
    );
  }
  await Promise.all(jobs.map((job) => write(...job)));
};

module.exports = { writeAndroid };

if (require.main === module) Promise.all([writeImages(), writeAndroid()]).then(() => console.log('Icons written'));
