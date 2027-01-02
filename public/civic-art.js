// Bespoke architectural SVG cards for Vitoria-Gasteiz civic centers & sports facilities.
// Pure inline SVG (strict CSP, zero external image requests), matched to EuskaMugi 3D's warm diorama palette.
let artSeq = 0;

const ARCH_THEMES = {
  aquatic: {
    skyTop: '#d7f3f7', skyBot: '#f8fbf9', hill: '#7fc7b1', hill2: '#5cb09b',
    wall: '#fbf6ea', shade: '#e4dac5', roof: '#1d7588', accent: '#36c2b4',
    glass: '#5bc3d8', glassHi: '#b4eef8', badgeBg: '#0c5c66', badgeFg: '#e8fffb',
    label: 'Instalación acuática'
  },
  modern: {
    skyTop: '#dff4ef', skyBot: '#fff8e8', hill: '#8bc89a', hill2: '#64ae82',
    wall: '#faf6ec', shade: '#e3dbc8', roof: '#1c5368', accent: '#0f9b85',
    glass: '#57b8c9', glassHi: '#c8f4f5', badgeBg: '#0b5d52', badgeFg: '#e9fff9',
    label: 'Centro cívico moderno'
  },
  theatre: {
    skyTop: '#f9ebdb', skyBot: '#fff9ed', hill: '#86bc91', hill2: '#5fa078',
    wall: '#fdf5e6', shade: '#e3d0b5', roof: '#7c3f49', accent: '#d97b3e',
    glass: '#5ea4bc', glassHi: '#cdeaf2', badgeBg: '#6d313d', badgeFg: '#fff4ee',
    label: 'Cultura y teatro'
  },
  heritage: {
    skyTop: '#f7ebd4', skyBot: '#fffaf0', hill: '#8db98a', hill2: '#67996c',
    wall: '#f6e7c9', shade: '#dbc39b', roof: '#b5563d', accent: '#c9813c',
    glass: '#4c8ca6', glassHi: '#bde0ed', badgeBg: '#7a3d28', badgeFg: '#fff5e9',
    label: 'Casco histórico'
  },
  plaza: {
    skyTop: '#e3f3f4', skyBot: '#fff8e7', hill: '#83bf96', hill2: '#5ca37a',
    wall: '#fbf5e6', shade: '#dfd4bc', roof: '#2c6178', accent: '#e09134',
    glass: '#5aaec4', glassHi: '#c4edf5', badgeBg: '#1b4f64', badgeFg: '#eefbff',
    label: 'Centro cívico de plaza'
  },
  pavilion: {
    skyTop: '#dff2f6', skyBot: '#f9fbf4', hill: '#82c299', hill2: '#5ca87e',
    wall: '#faf6eb', shade: '#dfe0d5', roof: '#2a6d7c', accent: '#28a993',
    glass: '#5db9cd', glassHi: '#c8f2f7', badgeBg: '#145562', badgeFg: '#ebfffd',
    label: 'Centro cívico y piscinas'
  },
  neighborhood: {
    skyTop: '#e6f4ea', skyBot: '#fff9eb', hill: '#8ec593', hill2: '#64a674',
    wall: '#fcf5e5', shade: '#e2d2b5', roof: '#b96446', accent: '#219b7e',
    glass: '#58a4ba', glassHi: '#c4e9f2', badgeBg: '#13594a', badgeFg: '#ecfff9',
    label: 'Centro cívico de barrio'
  },
  sport: {
    skyTop: '#e1f2f7', skyBot: '#fff8ea', hill: '#84c295', hill2: '#5ca477',
    wall: '#f8f5ec', shade: '#dad7cd', roof: '#245873', accent: '#e07a3d',
    glass: '#5bb4cb', glassHi: '#c9eff7', badgeBg: '#184963', badgeFg: '#eef9ff',
    label: 'Polideportivo municipal'
  }
};

function esc(s) {
  return String(s ?? '').replace(/[<>"'&]/g, c => ({ '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '&': '&amp;' }[c]));
}

function tree(x, y, s, c1 = '#3b9b6d', c2 = '#5ec187') {
  return `<g transform="translate(${x},${y}) scale(${s})">` +
    `<rect x="-2.2" y="10" width="4.4" height="12" rx="1.6" fill="#7c5c43"/>` +
    `<circle cx="0" cy="4" r="11.5" fill="${c1}"/>` +
    `<circle cx="-4" cy="1" r="7.5" fill="${c2}" opacity=".72"/>` +
    `</g>`;
}

function buildingMarkup(arch, t, id) {
  if (arch === 'aquatic') {
    // Vaulted aquatic hall + clear-span sports hall + shimmering pool terrace (San Andrés / Mendizorrotza)
    return `
      <g>
        <path d="M52 118 L52 72 Q108 42 164 72 L164 118 Z" fill="${t.wall}" stroke="#163f52" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M50 73 Q108 40 166 73 L166 79 Q108 47 50 79 Z" fill="${t.roof}"/>
        <path d="M62 73 Q108 48 154 73" fill="none" stroke="${t.accent}" stroke-width="2.4" stroke-linecap="round"/>
        <rect x="64" y="80" width="88" height="27" rx="3" fill="url(#${id}-gl)" stroke="#1a5064" stroke-width="1.1"/>
        <g stroke="#e9fbff" stroke-width="1.2" opacity=".75">
          <line x1="86" y1="80" x2="86" y2="107"/><line x1="108" y1="80" x2="108" y2="107"/><line x1="130" y1="80" x2="130" y2="107"/>
        </g>
        <rect x="164" y="64" width="134" height="54" rx="2" fill="${t.shade}" stroke="#163f52" stroke-width="1.4"/>
        <rect x="164" y="64" width="134" height="10" fill="${t.roof}"/>
        <rect x="174" y="81" width="114" height="12" rx="2" fill="url(#${id}-gl)" stroke="#1a5064" stroke-width="1"/>
        <rect x="198" y="99" width="52" height="19" rx="2" fill="#174759"/>
        <path d="M192 98 L256 98 L260 103 L188 103 Z" fill="${t.accent}"/>
        <path d="M66 123 Q108 117 154 123 Q196 128 242 122" fill="none" stroke="#45d2c5" stroke-width="3.2" stroke-linecap="round" opacity=".82"/>
        <path d="M84 128 Q126 124 166 128" fill="none" stroke="#8ff0e8" stroke-width="2" stroke-linecap="round" opacity=".85"/>
      </g>`;
  }
  if (arch === 'modern') {
    // Cantilevered contemporary glass-and-timber civic center (Salburua, Zabalgana, Ibaiondo)
    return `
      <g>
        <rect x="64" y="76" width="218" height="42" rx="2" fill="${t.shade}" stroke="#163f52" stroke-width="1.4"/>
        <rect x="52" y="54" width="176" height="30" rx="2" fill="${t.wall}" stroke="#163f52" stroke-width="1.4"/>
        <rect x="50" y="50" width="180" height="7" rx="1.5" fill="${t.roof}"/>
        <rect x="64" y="60" width="150" height="18" rx="2" fill="url(#${id}-gl)" stroke="#1a4e61" stroke-width="1.1"/>
        <g stroke="#d5f9fa" stroke-width="1.2" opacity=".75">
          <line x1="94" y1="60" x2="94" y2="78"/><line x1="124" y1="60" x2="124" y2="78"/><line x1="154" y1="60" x2="154" y2="78"/><line x1="184" y1="60" x2="184" y2="78"/>
        </g>
        <rect x="228" y="62" width="54" height="56" rx="2" fill="${t.wall}" stroke="#163f52" stroke-width="1.4"/>
        <g fill="${t.accent}" opacity=".85">
          <rect x="236" y="70" width="38" height="4" rx="1.5"/><rect x="236" y="79" width="38" height="4" rx="1.5"/>
          <rect x="236" y="88" width="38" height="4" rx="1.5"/><rect x="236" y="97" width="38" height="4" rx="1.5"/>
        </g>
        <rect x="92" y="92" width="84" height="26" rx="2" fill="url(#${id}-gl)" stroke="#163f52" stroke-width="1.1"/>
        <rect x="122" y="99" width="24" height="19" fill="#154456"/>
        <rect x="86" y="89" width="96" height="4.5" rx="1.5" fill="${t.accent}"/>
      </g>`;
  }
  if (arch === 'theatre') {
    // Cultural civic center with stage flytower & curved glass foyer (Hegoalde, Arriaga)
    return `
      <g>
        <rect x="196" y="42" width="72" height="76" rx="2" fill="${t.shade}" stroke="#163f52" stroke-width="1.4"/>
        <rect x="194" y="40" width="76" height="8" rx="1.5" fill="${t.roof}"/>
        <rect x="64" y="66" width="142" height="52" rx="2" fill="${t.wall}" stroke="#163f52" stroke-width="1.4"/>
        <path d="M60 66 L210 66 L204 58 L66 58 Z" fill="${t.roof}"/>
        <rect x="78" y="75" width="114" height="22" rx="3" fill="url(#${id}-gl)" stroke="#1a4e61" stroke-width="1.1"/>
        <g stroke="#fff8e8" stroke-width="1.2" opacity=".7">
          <line x1="106" y1="75" x2="106" y2="97"/><line x1="135" y1="75" x2="135" y2="97"/><line x1="164" y1="75" x2="164" y2="97"/>
        </g>
        <path d="M104 118 L104 103 Q135 93 166 103 L166 118 Z" fill="#174557"/>
        <path d="M98 103 Q135 91 172 103" fill="none" stroke="${t.accent}" stroke-width="3.2" stroke-linecap="round"/>
        <rect x="210" y="56" width="44" height="14" rx="2" fill="url(#${id}-gl)" stroke="#1a4e61" stroke-width="1"/>
        <circle cx="232" cy="92" r="10" fill="${t.accent}" opacity=".85"/>
        <circle cx="232" cy="92" r="5" fill="${t.wall}"/>
      </g>`;
  }
  if (arch === 'heritage') {
    // Historic stone & terracotta gable civic center (Aldabe, El Campillo)
    return `
      <g>
        <rect x="72" y="66" width="198" height="52" rx="2" fill="${t.wall}" stroke="#163f52" stroke-width="1.4"/>
        <path d="M64 67 L171 38 L278 67 Z" fill="${t.roof}" stroke="#163f52" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M132 67 L171 48 L210 67 Z" fill="${t.wall}" stroke="#163f52" stroke-width="1.2"/>
        <circle cx="171" cy="60" r="5.5" fill="url(#${id}-gl)" stroke="#163f52" stroke-width="1"/>
        <g fill="url(#${id}-gl)" stroke="#163f52" stroke-width="1.1">
          <path d="M88 94 L88 79 Q96 72 104 79 L104 94 Z"/>
          <path d="M116 94 L116 79 Q124 72 132 79 L132 94 Z"/>
          <path d="M210 94 L210 79 Q218 72 226 79 L226 94 Z"/>
          <path d="M238 94 L238 79 Q246 72 254 79 L254 94 Z"/>
        </g>
        <path d="M150 118 L150 86 Q171 74 192 86 L192 118 Z" fill="#184658"/>
        <path d="M156 118 L156 91 Q171 82 186 91 L186 118 Z" fill="url(#${id}-gl)" opacity=".75"/>
        <rect x="72" y="102" width="198" height="4" fill="${t.accent}" opacity=".7"/>
      </g>`;
  }
  if (arch === 'sport') {
    // Clear-span municipal sports pavilion (Aranalde, Landázuri)
    return `
      <g>
        <path d="M62 118 L62 66 Q174 44 286 66 L286 118 Z" fill="${t.wall}" stroke="#163f52" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M58 67 Q174 42 290 67 L290 74 Q174 50 58 74 Z" fill="${t.roof}"/>
        <rect x="78" y="79" width="192" height="14" rx="2" fill="url(#${id}-gl)" stroke="#1a4e61" stroke-width="1.1"/>
        <g stroke="#e6fbff" stroke-width="1.2" opacity=".75">
          <line x1="116" y1="79" x2="116" y2="93"/><line x1="154" y1="79" x2="154" y2="93"/>
          <line x1="192" y1="79" x2="192" y2="93"/><line x1="230" y1="79" x2="230" y2="93"/>
        </g>
        <rect x="138" y="99" width="72" height="19" rx="2" fill="#164557"/>
        <rect x="130" y="96" width="88" height="5" rx="2" fill="${t.accent}"/>
        <rect x="78" y="103" width="44" height="5" rx="2" fill="${t.accent}" opacity=".65"/>
        <rect x="226" y="103" width="44" height="5" rx="2" fill="${t.accent}" opacity=".65"/>
      </g>`;
  }
  // plaza / pavilion / neighborhood: luminous civic pavilion with atrium skylight & entrance portico
  return `
    <g>
      <rect x="64" y="64" width="222" height="54" rx="2" fill="${t.wall}" stroke="#163f52" stroke-width="1.4"/>
      <rect x="122" y="48" width="106" height="18" rx="2" fill="url(#${id}-gl)" stroke="#163f52" stroke-width="1.2"/>
      <rect x="118" y="45" width="114" height="5.5" rx="1.5" fill="${t.roof}"/>
      <rect x="60" y="61" width="230" height="7" rx="1.5" fill="${t.roof}"/>
      <g fill="url(#${id}-gl)" stroke="#184b5e" stroke-width="1.1">
        <rect x="78" y="76" width="38" height="20" rx="2"/>
        <rect x="128" y="76" width="94" height="20" rx="2"/>
        <rect x="234" y="76" width="38" height="20" rx="2"/>
      </g>
      <rect x="148" y="99" width="54" height="19" rx="2" fill="#164557"/>
      <rect x="140" y="95" width="70" height="4.8" rx="1.5" fill="${t.accent}"/>
      <g stroke="#fff8e8" stroke-width="1.1" opacity=".72">
        <line x1="158" y1="76" x2="158" y2="96"/><line x1="190" y1="76" x2="190" y2="96"/>
      </g>
    </g>`;
}

export function civicArt(center, status) {
  const id = 'cv' + (++artSeq);
  const t = ARCH_THEMES[center?.arch] || ARCH_THEMES.plaza;
  const st = status || { state: 'open', label: 'Centro municipal' };
  const pillBg = st.state === 'open' ? '#0a7a63' : st.state === 'soon' ? '#c96f11' : '#586977';
  const dotCol = st.state === 'open' ? '#6bf5c9' : st.state === 'soon' ? '#ffe08a' : '#cfdbe4';
  const district = esc(center?.district || 'Vitoria-Gasteiz');
  const tag = esc(center?.kindLabel || t.label);
  return `<div class="civicHero">
    <svg viewBox="0 0 360 148" role="img" aria-label="${esc(center?.name || 'Centro cívico')}" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${t.skyTop}"/>
          <stop offset="100%" stop-color="${t.skyBot}"/>
        </linearGradient>
        <linearGradient id="${id}-gl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${t.glassHi}"/>
          <stop offset="55%" stop-color="${t.glass}"/>
          <stop offset="100%" stop-color="#2a6f86"/>
        </linearGradient>
        <linearGradient id="${id}-plaza" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#efe8d6"/>
          <stop offset="100%" stop-color="#dcd4c0"/>
        </linearGradient>
      </defs>
      <rect width="360" height="148" fill="url(#${id}-sky)"/>
      <circle cx="308" cy="30" r="16" fill="#ffe69c" opacity=".82"/>
      <circle cx="308" cy="30" r="24" fill="#ffe69c" opacity=".25"/>
      <g fill="#ffffff" opacity=".68">
        <ellipse cx="78" cy="32" rx="28" ry="8.5"/><ellipse cx="98" cy="34" rx="18" ry="7"/>
        <ellipse cx="222" cy="26" rx="24" ry="7.5"/>
      </g>
      <path d="M0 112 Q85 96 180 108 T360 104 L360 148 L0 148 Z" fill="${t.hill}" opacity=".55"/>
      <path d="M0 116 Q130 106 240 115 T360 112 L360 148 L0 148 Z" fill="${t.hill2}" opacity=".45"/>
      <rect x="0" y="116" width="360" height="32" fill="url(#${id}-plaza)"/>
      <line x1="0" y1="116" x2="360" y2="116" stroke="#c7bfa8" stroke-width="1.2"/>
      ${tree(34, 96, 1.05)}
      ${tree(326, 98, 1.0)}
      ${buildingMarkup(center?.arch, t, id)}
      ${tree(18, 108, .78, '#2f8a61', '#58bc84')}
      ${tree(342, 109, .74, '#2f8a61', '#58bc84')}
    </svg>
    <div class="civicHeroBadges">
      <span class="civicStatus" style="--sb:${pillBg};--sd:${dotCol}"><i></i>${esc(st.label)}</span>
      <span class="civicDistrict" style="--db:${t.badgeBg};--df:${t.badgeFg}">${district} · ${tag}</span>
    </div>
  </div>`;
}
