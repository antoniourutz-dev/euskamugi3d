// Official public directory & schedules for the Red de Centros Cívicos and municipal sports centers of Vitoria-Gasteiz.
// Source: Ayuntamiento de Vitoria-Gasteiz (vitoria-gasteiz.org) · Red de Centros Cívicos, Red de Bibliotecas 2027 & Instalaciones Deportivas.
import {civicArt} from './civic-art.js';
import {icon} from './icons.js';

const VG_BASE = 'https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=';
const VG_BIB_URL = VG_BASE + '6179fc0c_1247a7bd387__7fdd';
const VG_OAC_URL = 'https://sedeelectronica.vitoria-gasteiz.org/portal/es/cita-previa-en-las-oficinas-de-atencion-ciudadana-oac';

const BIB_FULL = {
  summary: 'L–D 09:00–13:30 y 17:00–20:30',
  kids: 'Infantil: L–V 17:00–20:30 · S–D 10:30–13:30 y 17:00–20:30'
};
const BIB_BARRIO = {
  summary: 'L 17:00–20:30 · M–V 10:30–13:30 y 17:00–20:30 · S 10:30–13:30',
  kids: 'Domingos y festivos cerrada (julio L–V 10:30–14:00)'
};
const OAC_LJ = 'Cita previa: L–J 08:30–14:30 y 16:30–19:00 · V 08:30–14:30 · Ventanilla L–D 08:00–21:30';
const OAC_LV = 'Cita previa: L–V 08:30–14:30 · Ventanilla L–D 08:00–21:30';

// Rule format: wd/sat/sun = [openMinutes, closeMinutes] or null if closed.
const EVERY_22 = { text: 'Lunes a domingo · 08:00–22:00', wd: [480, 1320], sat: [480, 1320], sun: [480, 1320] };
const EVERY_2130 = { text: 'Lunes a domingo · 08:00–21:30', wd: [480, 1290], sat: [480, 1290], sun: [480, 1290] };
const BARRIO_STD = { text: 'L–V 08:00–21:30 · Sábados 10:00–14:00 · Domingos cerrado', wd: [480, 1290], sat: [600, 840], sun: null };
const CAMPILLO_STD = { text: 'L–V 08:00–21:30 · Sábados 08:00–15:00 · Domingos cerrado', wd: [480, 1290], sat: [480, 900], sun: null };
const SPORT_LS = { text: 'L–S 08:00–22:00 · Domingos y festivos 08:00–15:00', wd: [480, 1320], sat: [480, 1320], sun: [480, 900] };

export const CIVIC_CENTERS = [
  {
    id: 'civic-sanandres',
    name: 'Polideportivo San Andrés',
    eu: 'San Andres kiroldegia',
    kindLabel: 'Polideportivo municipal',
    district: 'Txagorritxu',
    x: -751, z: -558,
    address: 'C/ Argentina, 7 · 01009 Vitoria-Gasteiz',
    phone: '+34945161519',
    phoneDisplay: '945 16 15 19',
    url: VG_BASE + 'entuo_8_3_2',
    arch: 'aquatic',
    hours: EVERY_22,
    pool: 'L–D 08:00–21:30 (último acceso 30 min antes; vestuarios 15 min antes)',
    library: null,
    study: null,
    oac: null,
    facilities: ['Piscina cubierta (25 m)', 'Gimnasio', 'Cancha polideportiva', 'Pistas de pádel', 'DEA', 'Refugio climático'],
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic cierre por la tarde',
    alias: 'polideportivo san andres kiroldegia piscina cubierta argentina txagorritxu padel gimnasio deporte'
  },
  {
    id: 'civic-salburua',
    name: 'Centro Cívico Salburua',
    eu: 'Salburuko gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Salburua',
    x: 1938, z: 672,
    address: 'Avda. de Bratislava, 2 · 01003 Vitoria-Gasteiz',
    phone: '+34945161637',
    phoneDisplay: '945 16 16 37',
    url: VG_BASE + 'u_723d698f_14d333feed3__7ecc',
    arch: 'modern',
    hours: EVERY_2130,
    pool: 'Piscina cubierta (25 m + chapoteo) · L–D 08:00–21:00',
    library: BIB_FULL,
    study: 'L–D 08:00–21:00',
    oac: OAC_LJ,
    facilities: ['Piscina cubierta', 'Biblioteca', 'Sala de estudio', 'OAC', 'Rocódromo', 'Gimnasio', 'Ludoteca', 'Cafetería', 'WiFi', 'DEA'],
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde (biblioteca cerrada 6 ene)',
    alias: 'cc salburua gizarte etxea bratislava biblioteca piscina rocodromo oac sala estudio'
  },
  {
    id: 'civic-zabalgana',
    name: 'Centro Cívico Zabalgana',
    eu: 'Zabalganeko gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Zabalgana',
    x: -2445, z: 542,
    address: 'C/ Juan Gris, 2 · 01015 Vitoria-Gasteiz',
    phone: '+34945161630',
    phoneDisplay: '945 16 16 30',
    url: VG_BASE + 'u5e86ec82_15e83cf300f__7e7f',
    arch: 'modern',
    hours: EVERY_22,
    pool: 'Piscina cubierta (25 m + lúdica) · L–D 08:00–21:30',
    library: BIB_FULL,
    study: 'L–D 08:00–21:00',
    oac: OAC_LJ,
    facilities: ['Piscina cubierta', 'Biblioteca', 'Sala de estudio', 'OAC', 'Gimnasio', 'Cancha', 'Ludoteca', 'Cafetería', 'WiFi', 'DEA'],
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde (biblioteca cerrada 6 ene)',
    alias: 'cc zabalgana gizarte etxea juan gris biblioteca piscina oac sala estudio'
  },
  {
    id: 'civic-ibaiondo',
    name: 'Centro Cívico Ibaiondo',
    eu: 'Ibaiondoko gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Ibaiondo',
    x: -1694, z: -1997,
    address: 'C/ Landaberde, 31 · 01010 Vitoria-Gasteiz',
    phone: '+34945161813',
    phoneDisplay: '945 16 18 13',
    url: VG_BASE + 'u4878364b_12fc38fec62__7fc0',
    arch: 'modern',
    hours: EVERY_2130,
    pool: 'Piscina cubierta (25 m + lúdica) · L–D 08:00–21:00',
    library: { ...BIB_FULL, kids: BIB_FULL.kids + ' · Única abierta en agosto' },
    study: 'L–D 08:00–21:00',
    oac: OAC_LJ,
    facilities: ['Piscina cubierta', 'Biblioteca', 'Sala de estudio', 'Teatro Félix Petite', 'OAC', 'Gimnasio', 'Ludoteca', 'Cafetería', 'WiFi', 'DEA'],
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde',
    alias: 'cc ibaiondo gizarte etxea landaberde biblioteca teatro felix petite piscina oac'
  },
  {
    id: 'civic-hegoalde',
    name: 'Centro Cívico Hegoalde',
    eu: 'Hegoalde gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Adurtza · San Cristóbal',
    x: 662, z: 1493,
    address: 'C/ Alberto Schommer, 10 · 01006 Vitoria-Gasteiz',
    phone: '+34945161880',
    phoneDisplay: '945 16 18 80',
    url: VG_BASE + 'u1c5a886b_13204552479__7ffa',
    arch: 'theatre',
    hours: EVERY_22,
    pool: 'Piscina cubierta (25 m) · L–D 08:00–21:30',
    library: BIB_FULL,
    study: null,
    oac: OAC_LJ,
    facilities: ['Piscina cubierta', 'Biblioteca', 'Teatro Jesús Ibáñez de Matauco', 'OAC', 'Gimnasio', 'KZgunea', 'Ludoteca', 'Cafetería', 'WiFi', 'DEA'],
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde',
    alias: 'cc hegoalde gizarte etxea alberto schommer biblioteca teatro piscina oac adurtza'
  },
  {
    id: 'civic-aldabe',
    name: 'Centro Cívico Aldabe',
    eu: 'Aldabe gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Coronación · Casco Viejo',
    x: 105, z: -233,
    address: 'C/ Portal de Arriaga, 1A · 01012 Vitoria-Gasteiz',
    phone: '+34945161930',
    phoneDisplay: '945 16 19 30',
    url: VG_BASE + 'u4878364b_12fc38fec62__7fc9',
    arch: 'heritage',
    hours: EVERY_22,
    pool: 'Piscina cubierta (25 m + chapoteo) · L–D 08:00–21:30',
    library: { summary: 'Cerrada temporalmente por obras', kids: 'Cierre de bibliotecas desde 19/12/2026 hasta nuevo aviso' },
    study: null,
    oac: OAC_LV,
    facilities: ['Piscina cubierta', 'Teatro', 'OAC', 'Gimnasio', 'KZgunea', 'Cancha', 'Ludoteca', 'WiFi', 'DEA'],
    notice: 'Bibliotecas de Aldabe cerradas temporalmente por obras desde el 19/12/2026.',
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde',
    alias: 'cc aldabe gizarte etxea portal de arriaga piscina teatro oac biblioteca'
  },
  {
    id: 'civic-elpilar',
    name: 'Centro Cívico El Pilar',
    eu: 'Pilarreko gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'El Pilar',
    x: -266, z: -601,
    address: 'Plaza de la Constitución, 5 · 01012 Vitoria-Gasteiz',
    phone: '+34945161233',
    phoneDisplay: '945 16 12 33',
    url: VG_BASE + 'u1bff3d0d_131ff2e3f66__7fb5',
    arch: 'plaza',
    hours: EVERY_22,
    pool: null,
    library: BIB_FULL,
    study: 'L–D 08:00–21:00',
    oac: OAC_LJ,
    facilities: ['Biblioteca', 'Sala de estudio', 'OAC', 'Gimnasio', 'Cancha polideportiva', 'Ludoteca', 'Cafetería', 'WiFi', 'DEA'],
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde',
    alias: 'cc el pilar gizarte etxea plaza constitucion biblioteca sala estudio oac deporte'
  },
  {
    id: 'civic-iparralde',
    name: 'Centro Cívico Iparralde',
    eu: 'Iparralde gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Zaramaga · Aranbizkarra',
    x: 616, z: -558,
    address: 'Plaza de Zuberoa, 1 · 01002 Vitoria-Gasteiz',
    phone: '+34945161750',
    phoneDisplay: '945 16 17 50',
    url: VG_BASE + 'u4878364b_12fc38fec62__7fc1',
    arch: 'pavilion',
    hours: EVERY_22,
    pool: 'Piscina cubierta (25 m + chapoteo) · L–D 08:00–21:30',
    library: BIB_BARRIO,
    study: null,
    oac: OAC_LJ,
    facilities: ['Piscina cubierta', 'Biblioteca', 'OAC', 'Salón de actos', 'KZgunea', 'Gimnasio', 'Cancha', 'Ludoteca', 'WiFi', 'DEA', 'Refugio climático'],
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde',
    alias: 'cc iparralde gizarte etxea zuberoa biblioteca piscina oac zaramaga aranbizkarra'
  },
  {
    id: 'civic-judimendi',
    name: 'Centro Cívico Judimendi',
    eu: 'Judimendi gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Judimendi',
    x: 1053, z: 586,
    address: 'Avda. de Judimendi, 26 (Pza. Sefarad) · 01003 Vitoria-Gasteiz',
    phone: '+34945161139',
    phoneDisplay: '945 16 11 39',
    url: VG_BASE + 'u4878364b_12fc38fec62__7fb3',
    arch: 'plaza',
    hours: EVERY_22,
    pool: 'Piscina cubierta (25 m + chapoteo) · L–D 08:00–21:30',
    library: BIB_BARRIO,
    study: null,
    oac: 'OAC con cita previa cerrada temporalmente por obras · Ventanilla y centro abiertos',
    facilities: ['Piscina cubierta', 'Biblioteca', 'Gimnasio', 'Cancha', 'Ludoteca', 'WiFi', 'DEA', 'Refugio climático'],
    notice: 'Oficina OAC con cita previa cerrada temporalmente por obras (centro y ventanilla abiertos).',
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde',
    alias: 'cc judimendi judizmendi gizarte etxea sefarad biblioteca piscina oac'
  },
  {
    id: 'civic-lakua',
    name: 'Centro Cívico Lakua',
    eu: 'Lakuako gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Lakua · Sansomendi',
    x: -1771, z: -596,
    address: 'Senda de los Echanove, 2 · 01010 Vitoria-Gasteiz',
    phone: '+34945162630',
    phoneDisplay: '945 16 26 30',
    url: VG_BASE + 'u4878364b_12fc38fec62__7fd8',
    arch: 'pavilion',
    hours: EVERY_22,
    pool: 'Piscina cubierta (25 m + chapoteo) · L–D 08:00–21:30',
    library: BIB_BARRIO,
    study: null,
    oac: OAC_LV,
    facilities: ['Piscina cubierta', 'Biblioteca', 'OAC', 'KZgunea', 'Gimnasio', 'Cancha', 'Ludoteca', 'Cafetería', 'WiFi', 'DEA'],
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde',
    alias: 'cc lakua sansomendi gizarte etxea echanove donantes sangre biblioteca piscina oac'
  },
  {
    id: 'civic-arriaga',
    name: 'Centro Cívico Arriaga',
    eu: 'Arriagako gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Lakua-Arriaga',
    x: -246, z: -1648,
    address: 'C/ Francisco Javier de Landaburu, 9A · 01010 Vitoria-Gasteiz',
    phone: '+34945161770',
    phoneDisplay: '945 16 17 70',
    url: VG_BASE + 'u1bff3d0d_131ff2e3f66__7ff1',
    arch: 'theatre',
    hours: EVERY_22,
    pool: null,
    library: BIB_BARRIO,
    study: null,
    oac: OAC_LV,
    facilities: ['Biblioteca', 'Teatro', 'OAC', 'KZgunea', 'Gimnasio', 'Cancha', 'Ludoteca', 'Cafetería', 'WiFi', 'DEA'],
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde',
    alias: 'cc arriaga gizarte etxea landaburu biblioteca teatro oac kzgunea'
  },
  {
    id: 'civic-abetxuko',
    name: 'Centro Cívico Abetxuko',
    eu: 'Abetxukoko gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Abetxuko',
    x: -541, z: -2880,
    address: 'Plaza de la Cooperativa, 8 · 01013 Vitoria-Gasteiz',
    phone: '+34945162656',
    phoneDisplay: '945 16 26 56',
    url: VG_BASE + 'u_5bc3b646_131fa0c5dc0__7fc6',
    arch: 'neighborhood',
    hours: BARRIO_STD,
    pool: 'Piscina cubierta en Polideportivo Abetxuko (anexo)',
    library: BIB_BARRIO,
    study: null,
    oac: 'Información y ventanilla en horario del centro',
    facilities: ['Biblioteca', 'Piscina (anexo)', 'Cancha', 'Ludoteca', 'Salas y talleres', 'WiFi', 'DEA'],
    closures: 'Domingos y festivos cerrado',
    alias: 'cc abetxuko abechuco gizarte etxea cooperativa biblioteca piscina'
  },
  {
    id: 'civic-arana',
    name: 'Centro Cívico Arana',
    eu: 'Aranako gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Arana',
    x: 1386, z: -8,
    address: 'C/ Aragón, 7 · 01003 Vitoria-Gasteiz',
    phone: '+34945161734',
    phoneDisplay: '945 16 17 34',
    url: VG_BASE + 'u1bff3d0d_131ff2e3f66__7fae',
    arch: 'neighborhood',
    hours: BARRIO_STD,
    pool: null,
    library: BIB_BARRIO,
    study: null,
    oac: 'Información y servicio social de base en horario del centro',
    facilities: ['Biblioteca', 'Servicio social de base', 'Ludoteca', 'Sala de encuentro', 'Salas y talleres', 'WiFi', 'DEA'],
    closures: 'Domingos y festivos cerrado',
    alias: 'cc arana gizarte etxea aragon biblioteca ludoteca centro civico arana'
  },
  {
    id: 'civic-ariznabarra',
    name: 'Centro Cívico Ariznabarra',
    eu: 'Ariznabarrako gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Ariznabarra',
    x: -1345, z: 782,
    address: 'C/ Ariznabarra, 19C · 01007 Vitoria-Gasteiz',
    phone: '+34945162650',
    phoneDisplay: '945 16 26 50',
    url: VG_BASE + 'u52ed70f3_131f4e5337e__7fef',
    arch: 'neighborhood',
    hours: BARRIO_STD,
    pool: null,
    library: BIB_BARRIO,
    study: null,
    oac: 'Información y ventanilla en horario del centro',
    facilities: ['Biblioteca', 'Rocódromo', 'Gimnasio', 'Cancha polideportiva', 'Ludoteca', 'WiFi', 'DEA'],
    closures: 'Domingos y festivos cerrado',
    alias: 'cc ariznabarra gizarte etxea biblioteca rocodromo gimnasio cancha'
  },
  {
    id: 'civic-elcampillo',
    name: 'Centro Cívico El Campillo',
    eu: 'Landatxo gizarte etxea',
    kindLabel: 'Centro cívico',
    district: 'Casco Viejo',
    x: 221, z: 66,
    address: 'C/ Santa María, 4 · 01001 Vitoria-Gasteiz',
    phone: '+34945161680',
    phoneDisplay: '945 16 16 80',
    url: VG_BASE + 'u4878364b_12fc38fec62__7fbd',
    arch: 'heritage',
    hours: CAMPILLO_STD,
    pool: null,
    library: { summary: 'Biblioteca familiar e infantil (horario escolar)', kids: 'Consulta programación y salas en ficha municipal' },
    study: null,
    oac: 'Información y atención en horario del centro',
    facilities: ['Cancha Landatxo', 'Biblioteca familiar', 'Gimnasio', 'Ludoteca', 'Salas y talleres', 'WiFi', 'DEA'],
    closures: 'Domingos y festivos cerrado',
    alias: 'cc el campillo landatxo gizarte etxea santa maria casco viejo biblioteca cancha'
  },
  {
    id: 'civic-mendizorrotza',
    name: 'Complejo Deportivo Mendizorrotza',
    eu: 'Mendizorrotzeko kirolgunea',
    kindLabel: 'Complejo deportivo',
    district: 'Mendizorrotza',
    x: -1160, z: 1568,
    address: 'C/ José Luis Compañón, 1 · 01007 Vitoria-Gasteiz',
    phone: '+34945161068',
    phoneDisplay: '945 16 10 68',
    url: VG_BASE + 'entuo_8_1_1',
    arch: 'aquatic',
    hours: EVERY_22,
    pool: 'Piscinas cubiertas (todo el año) y exteriores (verano) · L–D 08:00–21:30',
    library: null,
    study: 'Sala de estudio disponible en el complejo',
    oac: null,
    facilities: ['Piscinas cubiertas', 'Piscinas de verano', 'Atletismo', 'Tenis y pádel', 'Kirolklub', 'Sala de estudio', 'DEA', 'Refugio climático'],
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde',
    alias: 'complejo deportivo mendizorrotza mendizorroza piscinas atletismo tenis padel kirolgunea'
  },
  {
    id: 'civic-aranalde',
    name: 'Polideportivo Aranalde',
    eu: 'Aranalde kiroldegia',
    kindLabel: 'Polideportivo municipal',
    district: 'Arana',
    x: 1312, z: -162,
    address: 'C/ Andalucía, 27 · 01003 Vitoria-Gasteiz',
    phone: '+34945161503',
    phoneDisplay: '945 16 15 03',
    url: VG_BASE + 'entuo_8_3_5',
    arch: 'sport',
    hours: SPORT_LS,
    pool: null,
    library: null,
    study: null,
    oac: null,
    facilities: ['Cancha polideportiva', 'Gimnasio', 'Sala de ejercicio', 'Sala de billar', 'DEA', 'Refugio climático'],
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde',
    alias: 'polideportivo aranalde kiroldegia andalucia arana gimnasio cancha deporte'
  },
  {
    id: 'civic-landazuri',
    name: 'Polideportivo Landázuri',
    eu: 'Landazuri kiroldegia',
    kindLabel: 'Polideportivo municipal',
    district: 'Lovaina · Coronación',
    x: -254, z: 293,
    address: 'C/ Landázuri, 15 · 01008 Vitoria-Gasteiz',
    phone: '+34945161507',
    phoneDisplay: '945 16 15 07',
    url: VG_BASE + 'entuo_8_3_7',
    arch: 'sport',
    hours: SPORT_LS,
    pool: null,
    library: null,
    study: null,
    oac: null,
    facilities: ['Cancha polideportiva', 'Gimnasio', 'Sala de ejercicio', 'DEA', 'Refugio climático'],
    closures: 'Cierra 1 ene y 25 dic · 24 y 31 dic tarde',
    alias: 'polideportivo landazuri kiroldegia gimnasio cancha deporte'
  }
];

export const CIVIC_BY_ID = new Map(CIVIC_CENTERS.map(c => [c.id, c]));

const esc = s => String(s ?? '').replace(/[<>"'&]/g, c => ({ '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '&': '&amp;' }[c]));
const fmtHm = mins => String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');

function madridParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    weekday: 'short', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(now);
  const get = t => parts.find(p => p.type === t)?.value || '';
  const wdMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    dow: wdMap[get('weekday')] ?? 1,
    month: Number(get('month')),
    day: Number(get('day')),
    mins: Number(get('hour')) * 60 + Number(get('minute'))
  };
}

export function civicOpenStatus(center, now = new Date()) {
  const { dow, month, day, mins } = madridParts(now);
  // Municipal full closures: Jan 1 and Dec 25.
  if ((month === 1 && day === 1) || (month === 12 && day === 25)) {
    return { state: 'closed', label: 'Cerrado hoy', detail: 'Festivo municipal · Reabre mañana a las 08:00' };
  }
  const h = center?.hours || EVERY_22;
  let slot = dow === 0 ? h.sun : dow === 6 ? h.sat : h.wd;
  // Dec 24 and Dec 31 afternoon closure (closes 14:00).
  const halfDay = month === 12 && (day === 24 || day === 31);
  if (slot && halfDay) slot = [slot[0], Math.min(slot[1], 840)];
  if (!slot) {
    return { state: 'closed', label: 'Cerrado hoy', detail: 'Reabre el lunes a las ' + fmtHm(h.wd[0]) };
  }
  const [openM, closeM] = slot;
  if (mins >= openM && mins < closeM) {
    const left = closeM - mins;
    if (left <= 45) {
      return { state: 'soon', label: 'Cierra pronto', detail: 'Cierra hoy a las ' + fmtHm(closeM) + (halfDay ? ' (víspera festivo)' : '') };
    }
    return { state: 'open', label: 'Abierto ahora', detail: 'Hoy hasta las ' + fmtHm(closeM) + (halfDay ? ' (horario especial)' : '') };
  }
  if (mins < openM) {
    return { state: 'closed', label: 'Cerrado ahora', detail: 'Abre hoy a las ' + fmtHm(openM) };
  }
  const nextDow = (dow + 1) % 7;
  const nextSlot = nextDow === 0 ? h.sun : nextDow === 6 ? h.sat : h.wd;
  return {
    state: 'closed',
    label: 'Cerrado ahora',
    detail: nextSlot ? 'Abre mañana a las ' + fmtHm(nextSlot[0]) : 'Reabre el lunes a las ' + fmtHm(h.wd[0])
  };
}

export function civicCardHTML(center, now = new Date()) {
  const st = civicOpenStatus(center, now);
  const rows = [
    ['Horario general', center.hours.text],
    center.library ? ['Biblioteca', center.library.summary + (center.library.kids ? ' · ' + center.library.kids : '')] : null,
    center.study ? ['Sala de estudio', center.study] : null,
    center.pool ? ['Piscina cubierta', center.pool] : null,
    center.oac ? ['Atención ciudadana (OAC)', center.oac] : null
  ].filter(Boolean);

  return civicArt(center, st) +
    '<div class="civicMeta">' +
      '<div class="civicNow" data-state="' + st.state + '"><b>' + esc(st.label) + '</b><span>' + esc(st.detail) + '</span></div>' +
      '<p class="civicAddr">' + icon('pin', 15) + '<span>' + esc(center.address) + '</span></p>' +
      (center.notice ? '<p class="warn civicNotice">' + esc(center.notice) + '</p>' : '') +
      '<div class="civicHours">' +
        rows.map(([k, v]) => '<div class="civicHourRow"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>').join('') +
      '</div>' +
      (center.closures ? '<small class="civicClosures">' + esc(center.closures) + '</small>' : '') +
      '<div class="civicChips" aria-label="Instalaciones y servicios">' +
        center.facilities.map(f => '<span class="civicChip">' + esc(f) + '</span>').join('') +
      '</div>' +
      '<div class="civicContact">' +
        '<a class="svcCall" href="tel:' + esc(center.phone) + '">' + icon('phone', 16) + ' Llamar · ' + esc(center.phoneDisplay) + '</a>' +
        '<a class="civicWeb" href="' + esc(center.url) + '" target="_blank" rel="noopener noreferrer">Ficha Ayuntamiento ↗</a>' +
      '</div>' +
      '<div class="civicOfficialLinks">' +
        (center.library ? '<a href="' + esc(VG_BIB_URL) + '" target="_blank" rel="noopener noreferrer">Horarios Red de Bibliotecas 2027 ↗</a>' : '') +
        (center.oac && center.oac.includes('Cita previa') ? '<a href="' + esc(VG_OAC_URL) + '" target="_blank" rel="noopener noreferrer">Cita previa OAC ↗</a>' : '') +
      '</div>' +
    '</div>';
}
