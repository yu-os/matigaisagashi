import { canvasToBlob } from '../engine/imageUtils';
import { DiffSpot, StageRecord } from '../types';

const SAMPLE_ID = 'sample-mori-picnic-v1';

function svgToBlob(svgString: string, width = 1200, height = 900): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = async () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvasが利用できません');
        ctx.drawImage(img, 0, 0, width, height);
        const outBlob = await canvasToBlob(canvas, 'image/webp', 0.92);
        URL.revokeObjectURL(url);
        resolve(outBlob);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('サンプルSVGの描画に失敗しました'));
    };
    img.src = url;
  });
}

function buildOriginalDrawingSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">
    <!-- Sketchbook cream paper -->
    <rect width="1200" height="900" fill="#FFFDF7"/>
    <rect x="24" y="24" width="1152" height="852" rx="18" fill="none" stroke="#E5DEC9" stroke-width="6" stroke-dasharray="18 10"/>
    <!-- Crayon hill -->
    <path d="M 0 640 Q 280 510 590 610 T 1200 570 L 1200 900 L 0 900 Z" fill="#C9E8B5" stroke="#5E9E47" stroke-width="8" stroke-linecap="round"/>
    <!-- Wobbly sun -->
    <circle cx="205" cy="185" r="78" fill="#FFE066" stroke="#F08C00" stroke-width="8"/>
    <path d="M 205 68 L 208 92 M 205 278 L 202 302 M 88 185 L 114 188 M 296 185 L 322 182 M 122 104 L 142 124 M 272 252 L 292 272 M 288 104 L 266 126 M 138 250 L 118 272" stroke="#F08C00" stroke-width="8" stroke-linecap="round"/>
    <circle cx="182" cy="175" r="7" fill="#3A2E28"/>
    <circle cx="228" cy="175" r="7" fill="#3A2E28"/>
    <path d="M 184 205 Q 205 224 226 205" fill="none" stroke="#3A2E28" stroke-width="6" stroke-linecap="round"/>
    <!-- Crayon house -->
    <rect x="755" y="295" width="44" height="90" fill="#D98A6C" stroke="#5A3A2E" stroke-width="7"/>
    <path d="M 776 268 Q 760 232 792 204 Q 825 182 802 152" fill="none" stroke="#9EA7B3" stroke-width="8" stroke-linecap="round" stroke-dasharray="14 10"/>
    <polygon points="620,425 795,280 970,425" fill="#FF7B6B" stroke="#5A3A2E" stroke-width="8" stroke-linejoin="round"/>
    <rect x="655" y="425" width="280" height="215" fill="#FFF3D1" stroke="#5A3A2E" stroke-width="8" stroke-linejoin="round"/>
    <rect x="765" y="515" width="66" height="125" rx="8" fill="#B5754A" stroke="#5A3A2E" stroke-width="7"/>
    <rect x="688" y="468" width="54" height="54" fill="#A5D8FF" stroke="#5A3A2E" stroke-width="7"/>
    <!-- Crayon cat -->
    <ellipse cx="565" cy="705" rx="68" ry="82" fill="#FFD8A8" stroke="#5A3A2E" stroke-width="8"/>
    <circle cx="565" cy="595" r="56" fill="#FFD8A8" stroke="#5A3A28" stroke-width="8"/>
    <polygon points="520,562 508,505 552,542" fill="#FFD8A8" stroke="#5A3A28" stroke-width="7"/>
    <polygon points="610,562 622,505 578,542" fill="#FFD8A8" stroke="#5A3A28" stroke-width="7"/>
    <circle cx="545" cy="590" r="7" fill="#3A2E28"/>
    <circle cx="585" cy="590" r="7" fill="#3A2E28"/>
    <path d="M 552 612 Q 565 624 578 612" fill="none" stroke="#3A2E28" stroke-width="5" stroke-linecap="round"/>
    <path d="M 544 652 L 586 640 L 586 664 L 544 652 Z" fill="#FF6B57" stroke="#5A3A28" stroke-width="5"/>
    <!-- Crayon balloon -->
    <path d="M 285 605 Q 275 680 296 745" fill="none" stroke="#5A3A28" stroke-width="6" stroke-linecap="round"/>
    <ellipse cx="285" cy="542" rx="46" ry="56" fill="#FF7B7B" stroke="#5A3A28" stroke-width="8"/>
    <!-- Crayon flower -->
    <path d="M 960 670 L 960 760" stroke="#4CA64C" stroke-width="8" stroke-linecap="round"/>
    <circle cx="960" cy="650" r="28" fill="#FFD43B" stroke="#5A3A28" stroke-width="7"/>
  </svg>`;
}

function buildStorybookSvg(isDiff: boolean): string {
  const sunExtras = isDiff
    ? `
      <!-- Diff 1: Cool sunglasses on the sun -->
      <rect x="148" y="160" width="48" height="32" rx="10" fill="#2A2438" stroke="#3A2E28" stroke-width="5"/>
      <rect x="212" y="160" width="48" height="32" rx="10" fill="#2A2438" stroke="#3A2E28" stroke-width="5"/>
      <line x1="196" y1="174" x2="212" y2="174" stroke="#3A2E28" stroke-width="6"/>
      <line x1="160" y1="168" x2="172" y2="168" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
      <line x1="224" y1="168" x2="236" y2="168" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
    `
    : `
      <circle cx="176" cy="176" r="8" fill="#3A2E28"/>
      <circle cx="232" cy="176" r="8" fill="#3A2E28"/>
      <circle cx="179" cy="173" r="2.5" fill="#FFFFFF"/>
      <circle cx="235" cy="173" r="2.5" fill="#FFFFFF"/>
    `;

  const smokeOrHearts = isDiff
    ? `
      <!-- Diff 2: Pink hearts floating from chimney -->
      <path d="M 780 236 C 780 220, 754 220, 754 238 C 754 254, 780 268, 780 268 C 780 268, 806 254, 806 238 C 806 220, 780 220, 780 236 Z" fill="#FF5C8D" stroke="#3A2E28" stroke-width="4"/>
      <path d="M 812 178 C 812 164, 788 164, 788 180 C 788 194, 812 206, 812 206 C 812 206, 836 194, 836 180 C 836 164, 812 164, 812 178 Z" fill="#FF85A9" stroke="#3A2E28" stroke-width="4"/>
      <path d="M 776 124 C 776 112, 756 112, 756 125 C 756 137, 776 147, 776 147 C 776 147, 796 137, 796 125 C 796 112, 776 112, 776 124 Z" fill="#FF5C8D" stroke="#3A2E28" stroke-width="4"/>
    `
    : `
      <!-- Clean: Fluffy white chimney smoke -->
      <circle cx="776" cy="242" r="20" fill="#FFFFFF" stroke="#B7C9D9" stroke-width="4"/>
      <circle cx="804" cy="204" r="26" fill="#FFFFFF" stroke="#B7C9D9" stroke-width="4"/>
      <circle cx="778" cy="156" r="30" fill="#FFFFFF" stroke="#B7C9D9" stroke-width="4"/>
    `;

  const catBow = isDiff
    ? `
      <!-- Diff 3: Blue ribbon + golden bell -->
      <polygon points="570,652 536,634 536,670" fill="#3B9EFF" stroke="#3A2E28" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon points="570,652 604,634 604,670" fill="#3B9EFF" stroke="#3A2E28" stroke-width="4.5" stroke-linejoin="round"/>
      <circle cx="570" cy="656" r="13" fill="#FFD43B" stroke="#3A2E28" stroke-width="4.5"/>
    `
    : `
      <!-- Clean: Red coral ribbon -->
      <polygon points="570,652 536,634 536,670" fill="#FF6B57" stroke="#3A2E28" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon points="570,652 604,634 604,670" fill="#FF6B57" stroke="#3A2E28" stroke-width="4.5" stroke-linejoin="round"/>
      <circle cx="570" cy="652" r="10" fill="#FF4B36" stroke="#3A2E28" stroke-width="4.5"/>
    `;

  const flowerOrButterfly = isDiff
    ? `
      <!-- Diff 4: Vivid purple butterfly -->
      <g transform="translate(960, 650)">
        <ellipse cx="-26" cy="-16" rx="26" ry="22" fill="#A855F7" stroke="#3A2E28" stroke-width="4.5"/>
        <ellipse cx="26" cy="-16" rx="26" ry="22" fill="#A855F7" stroke="#3A2E28" stroke-width="4.5"/>
        <ellipse cx="-20" cy="18" rx="18" ry="15" fill="#C084FC" stroke="#3A2E28" stroke-width="4.5"/>
        <ellipse cx="20" cy="18" rx="18" ry="15" fill="#C084FC" stroke="#3A2E28" stroke-width="4.5"/>
        <circle cx="-26" cy="-16" r="7" fill="#FFE066"/>
        <circle cx="26" cy="-16" r="7" fill="#FFE066"/>
        <rect x="-6" y="-26" width="12" height="54" rx="6" fill="#3A2E28"/>
        <path d="M -3 -26 Q -14 -44 -22 -42" fill="none" stroke="#3A2E28" stroke-width="4" stroke-linecap="round"/>
        <path d="M 3 -26 Q 14 -44 22 -42" fill="none" stroke="#3A2E28" stroke-width="4" stroke-linecap="round"/>
      </g>
    `
    : `
      <!-- Clean: Sunny yellow tulip flower -->
      <g transform="translate(960, 655)">
        <path d="M 0 18 L 0 92" stroke="#3D9956" stroke-width="8" stroke-linecap="round"/>
        <path d="M 0 64 Q -28 42 -36 58 Q -24 78 0 74" fill="#63C776" stroke="#3A2E28" stroke-width="4"/>
        <path d="M 0 60 Q 28 38 36 54 Q 24 74 0 70" fill="#63C776" stroke="#3A2E28" stroke-width="4"/>
        <path d="M -30 -8 C -30 22, 30 22, 30 -8 L 22 -34 L 8 -18 L 0 -38 L -8 -18 L -22 -34 Z" fill="#FFC947" stroke="#3A2E28" stroke-width="4.5" stroke-linejoin="round"/>
      </g>
    `;

  const balloonShape = isDiff
    ? `
      <!-- Diff 5: Bright golden star balloon -->
      <path d="M 288 592 Q 274 670 294 746" fill="none" stroke="#3A2E28" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M 288 474 L 306 516 L 352 522 L 318 552 L 326 598 L 288 576 L 250 598 L 258 552 L 224 522 L 270 516 Z" fill="#FFD43B" stroke="#3A2E28" stroke-width="5" stroke-linejoin="round"/>
      <circle cx="274" cy="528" r="7" fill="#FFFDF5"/>
    `
    : `
      <!-- Clean: Coral red round balloon -->
      <path d="M 288 598 Q 274 670 294 746" fill="none" stroke="#3A2E28" stroke-width="4.5" stroke-linecap="round"/>
      <ellipse cx="288" cy="536" rx="48" ry="58" fill="#FF6B57" stroke="#3A2E28" stroke-width="5"/>
      <polygon points="288,592 278,606 298,606" fill="#FF6B57" stroke="#3A2E28" stroke-width="4" stroke-linejoin="round"/>
      <ellipse cx="270" cy="512" rx="10" ry="18" transform="rotate(-22 270 512)" fill="#FFA89A" opacity="0.85"/>
    `;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">
    <defs>
      <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#BEE6FF"/>
        <stop offset="100%" stop-color="#EAF7FF"/>
      </linearGradient>
      <linearGradient id="hillBack" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#9BE29D"/>
        <stop offset="100%" stop-color="#6ECB78"/>
      </linearGradient>
      <linearGradient id="hillFront" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#B5ED9E"/>
        <stop offset="100%" stop-color="#7CD478"/>
      </linearGradient>
    </defs>

    <!-- Sky -->
    <rect width="1200" height="900" fill="url(#skyGrad)"/>

    <!-- Fluffy static clouds -->
    <g fill="#FFFFFF" stroke="#C5E2F6" stroke-width="4">
      <path d="M 420 148 Q 420 112 456 112 Q 478 88 514 102 Q 548 86 572 116 Q 604 120 602 152 Q 602 178 570 178 L 444 178 Q 420 178 420 148 Z"/>
      <path d="M 920 138 Q 920 108 950 108 Q 974 88 1006 102 Q 1038 98 1054 126 Q 1080 130 1076 158 Q 1074 178 1046 178 L 944 178 Q 920 178 920 138 Z"/>
    </g>

    <!-- Sun -->
    <g>
      <g stroke="#FFB703" stroke-width="10" stroke-linecap="round">
        <line x1="204" y1="74" x2="204" y2="100"/>
        <line x1="204" y1="274" x2="204" y2="300"/>
        <line x1="92" y1="187" x2="118" y2="187"/>
        <line x1="290" y1="187" x2="316" y2="187"/>
        <line x1="125" y1="108" x2="144" y2="127"/>
        <line x1="264" y1="247" x2="283" y2="266"/>
        <line x1="283" y1="108" x2="264" y2="127"/>
        <line x1="144" y1="247" x2="125" y2="266"/>
      </g>
      <circle cx="204" cy="187" r="76" fill="#FFD43B" stroke="#3A2E28" stroke-width="5"/>
      <circle cx="158" cy="202" r="11" fill="#FF9E80" opacity="0.65"/>
      <circle cx="250" cy="202" r="11" fill="#FF9E80" opacity="0.65"/>
      <path d="M 184 214 Q 204 232 224 214" fill="none" stroke="#3A2E28" stroke-width="5" stroke-linecap="round"/>
      ${sunExtras}
    </g>

    <!-- Rolling Hills -->
    <path d="M 0 580 Q 320 460 660 560 T 1200 520 L 1200 900 L 0 900 Z" fill="url(#hillBack)" stroke="#4EA858" stroke-width="5"/>
    <path d="M 0 650 Q 280 570 600 650 T 1200 620 L 1200 900 L 0 900 Z" fill="url(#hillFront)" stroke="#55B258" stroke-width="5"/>

    <!-- Chimney & Smoke/Hearts -->
    <rect x="756" y="274" width="46" height="96" rx="6" fill="#D97B59" stroke="#3A2E28" stroke-width="5"/>
    <rect x="748" y="264" width="62" height="18" rx="6" fill="#C46545" stroke="#3A2E28" stroke-width="5"/>
    ${smokeOrHearts}

    <!-- Storybook House -->
    <rect x="652" y="418" width="286" height="222" rx="14" fill="#FFF4D9" stroke="#3A2E28" stroke-width="5"/>
    <polygon points="614,432 795,274 976,432" fill="#FF6B57" stroke="#3A2E28" stroke-width="6" stroke-linejoin="round"/>
    <!-- Door & Window -->
    <rect x="762" y="514" width="68" height="126" rx="34" fill="#B87748" stroke="#3A2E28" stroke-width="5"/>
    <circle cx="814" cy="582" r="6" fill="#FFD43B" stroke="#3A2E28" stroke-width="3"/>
    <rect x="682" y="468" width="56" height="56" rx="10" fill="#9ED8FF" stroke="#3A2E28" stroke-width="5"/>
    <line x1="710" y1="468" x2="710" y2="524" stroke="#3A2E28" stroke-width="4"/>
    <line x1="682" y1="496" x2="738" y2="496" stroke="#3A2E28" stroke-width="4"/>
    <rect x="854" y="468" width="56" height="56" rx="10" fill="#9ED8FF" stroke="#3A2E28" stroke-width="5"/>
    <line x1="882" y1="468" x2="882" y2="524" stroke="#3A2E28" stroke-width="4"/>
    <line x1="854" y1="496" x2="910" y2="496" stroke="#3A2E28" stroke-width="4"/>

    <!-- Picnic Blanket -->
    <polygon points="410,775 730,775 680,852 360,852" fill="#FFFDF5" stroke="#3A2E28" stroke-width="5" stroke-linejoin="round"/>
    <polygon points="462,775 546,775 516,852 432,852" fill="#FF9E8A" opacity="0.65"/>
    <polygon points="622,775 702,775 668,852 590,852" fill="#FF9E8A" opacity="0.65"/>

    <!-- Cute Storybook Cat -->
    <g>
      <!-- Tail -->
      <path d="M 622 738 Q 686 720 676 666" fill="none" stroke="#F8C27A" stroke-width="22" stroke-linecap="round"/>
      <path d="M 622 738 Q 686 720 676 666" fill="none" stroke="#3A2E28" stroke-width="5" stroke-linecap="round"/>
      <!-- Body -->
      <ellipse cx="570" cy="706" rx="68" ry="80" fill="#FFD39B" stroke="#3A2E28" stroke-width="5"/>
      <ellipse cx="570" cy="720" rx="40" ry="50" fill="#FFF3DC"/>
      <!-- Ears -->
      <polygon points="518,568 504,504 556,544" fill="#FFD39B" stroke="#3A2E28" stroke-width="5" stroke-linejoin="round"/>
      <polygon points="522,556 514,520 544,544" fill="#FF9EAA"/>
      <polygon points="622,568 636,504 584,544" fill="#FFD39B" stroke="#3A2E28" stroke-width="5" stroke-linejoin="round"/>
      <polygon points="618,556 626,520 596,544" fill="#FF9EAA"/>
      <!-- Head -->
      <circle cx="570" cy="596" r="58" fill="#FFD39B" stroke="#3A2E28" stroke-width="5"/>
      <circle cx="546" cy="592" r="8" fill="#3A2E28"/>
      <circle cx="594" cy="592" r="8" fill="#3A2E28"/>
      <circle cx="549" cy="589" r="2.5" fill="#FFFFFF"/>
      <circle cx="597" cy="589" r="2.5" fill="#FFFFFF"/>
      <ellipse cx="570" cy="608" rx="7" ry="5" fill="#FF7B89"/>
      <path d="M 556 618 Q 570 628 570 614 Q 570 628 584 618" fill="none" stroke="#3A2E28" stroke-width="4" stroke-linecap="round"/>
      <!-- Whiskers -->
      <line x1="504" y1="598" x2="528" y2="602" stroke="#3A2E28" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="502" y1="612" x2="528" y2="612" stroke="#3A2E28" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="636" y1="598" x2="612" y2="602" stroke="#3A2E28" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="638" y1="612" x2="612" y2="612" stroke="#3A2E28" stroke-width="3.5" stroke-linecap="round"/>
      ${catBow}
    </g>

    <!-- Left Balloon (Spot 5) -->
    ${balloonShape}

    <!-- Right Flower or Butterfly (Spot 4) -->
    ${flowerOrButterfly}

    <!-- Small decorative clover tufts -->
    <g fill="#4BB556">
      <circle cx="148" cy="760" r="10"/>
      <circle cx="164" cy="754" r="10"/>
      <circle cx="158" cy="768" r="10"/>
      <circle cx="1070" cy="790" r="10"/>
      <circle cx="1086" cy="784" r="10"/>
      <circle cx="1080" cy="798" r="10"/>
    </g>
  </svg>`;
}

export const SAMPLE_STAGE_ID = SAMPLE_ID;

export const SAMPLE_SPOTS: DiffSpot[] = [
  { id: 'sample-sun', x: 0.17, y: 0.2, radius: 0.068, label: 'おひさま の サングラス' },
  { id: 'sample-smoke', x: 0.655, y: 0.21, radius: 0.072, label: 'えんとつ の ハート' },
  { id: 'sample-ribbon', x: 0.475, y: 0.725, radius: 0.062, label: 'ねこ の リボン' },
  { id: 'sample-flower', x: 0.8, y: 0.72, radius: 0.072, label: 'おはな と ちょうちょ' },
  { id: 'sample-balloon', x: 0.24, y: 0.595, radius: 0.075, label: 'ふうせん の かたち' },
];

export async function createSampleStageRecord(): Promise<StageRecord> {
  const [originalDrawingBlob, cleanImageBlob, rawDiffImageBlob] = await Promise.all([
    svgToBlob(buildOriginalDrawingSvg()),
    svgToBlob(buildStorybookSvg(false)),
    svgToBlob(buildStorybookSvg(true)),
  ]);

  return {
    id: SAMPLE_ID,
    title: 'もり の ピクニック',
    artistName: 'おためしサンプル',
    createdAt: 1700000000000,
    originalDrawingBlob,
    cleanImageBlob,
    rawDiffImageBlob,
    diffImageBlob: rawDiffImageBlob,
    driftCleanupEnabled: false,
    alignOffset: { dx: 0, dy: 0 },
    spots: SAMPLE_SPOTS,
    isSample: true,
    clearedCount: 0,
  };
}
