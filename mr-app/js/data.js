// Підрозділи, ролі та каталог KPI
const units = ['Керівництво', 'Секретаріат', 'Організаційний департамент', 'Пресцентр', 'Волонтери'];

const LEADERSHIP_ROLES = [
  'Голова МР',
  'Заступник голови МР',
  'Голова орг. департаменту',
  'Голова пресцентру',
  'Голова секретаріату'
];

const DEPT_HEAD_ROLES = [
  'Голова орг. департаменту',
  'Голова пресцентру',
  'Голова секретаріату'
];

const defaultCatalog = {
  general: [
    {id:'g1', title:'Участь у засіданні МР', points:5},
    {id:'g2', title:'Участь у засіданні підрозділу', points:5},
    {id:'g3', title:'Відвідування заходу МР', points:5},
    {id:'g4', title:'Допомога в організації заходу', points:7},
    {id:'g5', title:'Організація заходу', points:20},
    {id:'g6', title:'Виконання доручення керівництва', points:15},
    {id:'g7', title:'Участь у робочій групі', points:10},
    {id:'g8', title:'Представлення МР на зовнішньому заході', points:15},
    {id:'g9', title:'Залучення партнерів', points:15},
    {id:'g10', title:'Розроблення ініціативи', points:15},
    {id:'g11', title:'Сертифіковане навчання', points:15},
    {id:'g12', title:'Неформальна освіта', points:7}
  ],
  extra: {
    'Секретаріат': [
      {id:'s1', title:'Підготовка порядку денного', points:15},
      {id:'s2', title:'Протокол засідання', points:15},
      {id:'s3', title:'Оновлення таблиці діяльності', points:12},
      {id:'s4', title:'Телефонне оповіщення', points:1},
      {id:'s5', title:'Підготовка листа', points:2},
      {id:'s6', title:'Заповнення форми', points:3}
    ],
    'Організаційний департамент': [
      {id:'o1', title:'Концепція заходу', points:15},
      {id:'o2', title:'Сценарій заходу', points:10},
      {id:'o3', title:'Координація команди', points:15},
      {id:'o4', title:'Підготовка локації', points:7},
      {id:'o5', title:'Проведення заходу', points:20},
      {id:'o6', title:'Виїзна діяльність', points:15}
    ],
    'Пресцентр': [
      {id:'p1', title:'Публікація допису', points:15},
      {id:'p2', title:'Instagram Stories', points:5},
      {id:'p3', title:'Відео Reels', points:20},
      {id:'p4', title:'TikTok', points:15},
      {id:'p5', title:'Висвітлення заходу', points:15},
      {id:'p6', title:'Запуск нової рубрики', points:25},
      {id:'p7', title:'Медіапроєкт', points:30},
      {id:'p8', title:'Фото-/відеозйомка', points:15},
      {id:'p9', title:'Монтаж', points:15},
      {id:'p10', title:'Графічний дизайн', points:10}
    ],
    'Волонтери': [
      {id:'v1', title:'Допомога на заході', points:7},
      {id:'v2', title:'Волонтерський супровід', points:15},
      {id:'v3', title:'Реєстрація учасників', points:5},
      {id:'v4', title:'Логістична допомога', points:7},
      {id:'v5', title:'Підготовка матеріалів', points:5},
      {id:'v6', title:'Самостійна волонтерська активність', points:20}
    ],
    'Керівництво': [
      {id:'k1', title:'Координація роботи підрозділу', points:15},
      {id:'k2', title:'Управлінське доручення', points:15}
    ]
  }
};

function createEmptyDb() {
  return {
    members: [], requests: [], tasks: [], events: [], correspondence: [], protocols: [], mediaplan: [], allowed: [],
    catalog: JSON.parse(JSON.stringify(defaultCatalog)),
    cardSeq: 1,
    outSeq: 1
  };
}
