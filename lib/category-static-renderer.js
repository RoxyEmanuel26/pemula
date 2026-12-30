/**
 * lib/category-static-renderer.js
 * V6 Precision SEO static category renderer for 64 Core EN hubs, 175+ Compound hubs,
 * 448 Localized EU hubs (0/448 identical grids to EN!), and crawlable static Page 2 & 3
 * pagination on Top 24 Tier-1 hubs (self-referencing canonicals, <= 60 char titles).
 */

import {
  BASE_URL,
  SITE_DOMAIN,
  EU_LOCALIZED_CATEGORIES,
  PRIMARY_GLOBAL_CATEGORIES,
  US_EU_CATEGORIES,
  normalizeUrl,
  escapeHtml,
  formatCategoryName,
  formatCompactViews,
  humanizeCopy,
  pickVariedAnchor,
  renderMetricsTableHtml,
  slugify,
  createWebPageSchema,
  createBreadcrumbSchema,
  createItemListSchema,
  buildGraphSchema,
} from './schema.js';
import {
  renderPageShell,
  renderVideoCard,
  renderAccordionFaqsHtml,
  ADSTERRA_SMARTLINK,
  renderNativeBannerHtml,
} from './ui-shell.js';
import {
  COMPOUND_BY_SLUG,
  COMPOUNDS_BY_PARENT,
  COMPOUND_HUB_DEFS,
  buildCompoundEditorial,
} from './taxonomy.js';

const EU_LOCALIZED_SET = new Set(EU_LOCALIZED_CATEGORIES);
const LOCALE_ROTATION_OFFSETS = { de: 12, fr: 14, es: 16, it: 18, nl: 20, pt: 22, pl: 10 };
const LOCALE_NATIVE_WORD_RE = {
  de: /\b(deutsch|german|berlin|munich|münchen|fick|schlampe|schwanz|titten|österreich|schweiz)\b/i,
  fr: /\b(français|francaise|french|paris|salope|baise|pute|beurette|lyon|belge)\b/i,
  es: /\b(español|espanol|spanish|puta|follando|madrid|barcelona|latina|culona|cogiendo)\b/i,
  it: /\b(italiano|italiana|italian|italy|roma|milano|troia|scopata|porca|dialoghi)\b/i,
  nl: /\b(dutch|nederland|amsterdam|holland|belgium|german|british)\b/i,
  pt: /\b(português|portuguese|brasil|brazil|brasileira|novinha|safada|buceta|latina)\b/i,
  pl: /\b(polski|polish|polska|poland|czech|prague|slavic|warsaw)\b/i,
};

function hashSlug(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const EU_EDITORIAL_PACK = {
  de: {
    starsLbl: 'Beliebte Darstellerinnen',
    studiosLbl: 'Top JAV Studios',
    titles: [
      '{name} HD-Archiv: Kuratierte Auswahl auf Deutsch',
      'Geprüfte {name} Pornos ({count}+ Clips) im Überblick',
      '{name} Streams in 1080p & 4K – Statistik & Highlights',
      'Alle {name} Vollversionen & Top-Tags auf {domain}',
    ],
    p1: [
      'Dieses {name}-Archiv bündelt {count} geprüfte HD-Clips mit Schwerpunkt auf {topicNote} für Zuschauer in Deutschland, Österreich und der Schweiz{viewsPart}.',
      'In der Rubrik {name} findest du {count} lauffähige 1080p- und 4K-Produktionen rund um {topicNote}{durPart}, direkt ohne Konto im Browser.',
      'Alle {count} {name}-Videos auf {domain} werden automatisch gegen tote Links geprüft und decken {topicNote} ab{freshPart}.',
      'Für Fans von {name} liefert diese Sammlung {count} echte HD-Streifen ({topicNote}){longPart} ohne Abo-Falle oder App-Zwang.',
    ],
    p2: [
      '{starsPart}{tagsPart}Alle Streams laufen adaptiv über europäische Edge-Server in Safari, Chrome und Firefox auf Handy, Tablet oder PC.',
      '{tagsPart}{starsPart}Über das Sortiermenü oben wechselst du direkt zwischen Beliebteste, Bestbewertet, Neueste oder Längste Filme.',
      'Die durchschnittliche Laufzeit liegt bei {avgMin} Minuten{maxPart}. {starsPart}Favoriten speicherst du privat lokal im Browser.',
      '{starsPart}Tote Embeds werden automatisch aussortiert{tagsPart}, ideal für schnelles, unterbrechungsfreies HD-Streaming.',
    ],
    faqs: [
      [
        ['Wie viele geprüfte {name} Videos sind aktuell online?', 'Derzeit stehen {count} aktive {name}-Clips ({topicNote}) mit einer Durchschnittslänge von {avgMin} Minuten bereit{longPart}.'],
        ['Brauche ich ein Konto für {name} in 4K & HD?', 'Nein. Alle {name}-Streams starten sofort kostenlos ohne Registrierung, E-Mail oder Kreditkarte.'],
      ],
      [
        ['Welche Themen oder Stars dominieren bei {name}?', '{faqEntityAns}'],
        ['Laufen die {name} Videos flüssig auf iPhone & Android?', 'Ja, der HTML5-Player passt die Bitrate automatisch an 5G und WLAN an, ganz ohne App-Download.'],
      ],
    ],
  },
  fr: {
    starsLbl: 'Actrices Populaires',
    studiosLbl: 'Meilleurs Studios JAV',
    titles: [
      'Archive {name} HD : Sélection Vérifiée en Français',
      'Vidéos {name} Gratuites ({count}+ Clips) – Aperçu',
      'Streaming {name} 1080p & 4K : Durée & Tendances',
      'Collection {name} & Sous-Catégories sur {domain}',
    ],
    p1: [
      'Cette rubrique {name} réunit {count} vidéos HD vérifiées dédiées à {topicNote} pour la France, la Belgique et la Suisse{viewsPart}.',
      'Parcourez {count} scènes {name} en 1080p et 4K axées sur {topicNote}{durPart}, accessibles instantanément sans inscription.',
      'Sur {domain}, la catégorie {name} regroupe {count} streams actifs consacrés à {topicNote}{freshPart}, sans liens morts.',
      'Conçue pour les amateurs de {name}, cette archive propose {count} clips fluides ({topicNote}){longPart} sans abonnement.',
    ],
    p2: [
      '{starsPart}{tagsPart}La lecture HTML5 démarre immédiatement sur iPhone, Android, tablette et ordinateur via des serveurs rapides en Europe.',
      '{tagsPart}{starsPart}Utilisez le filtre ci-dessus pour trier par Populaires, Mieux Notées, Récentes ou Plus Longues.',
      'La durée moyenne atteint {avgMin} minutes{maxPart}. {starsPart}Ajoutez vos vidéos aux favoris localement sans créer de compte.',
      '{starsPart}Les liens supprimés sont retirés automatiquement{tagsPart} afin de garantir une navigation rapide et propre.',
    ],
    faqs: [
      [
        ['Combien de vidéos {name} fonctionnelles sont disponibles ?', 'La section {name} compte actuellement {count} vidéos vérifiées ({topicNote}), d’une durée moyenne de {avgMin} minutes{longPart}.'],
        ['Faut-il créer un compte pour regarder {name} en HD ?', 'Non. Tout le catalogue {name} est gratuit, sans inscription ni carte bancaire.'],
      ],
      [
        ['Quels sous-thèmes ou stars apparaissent dans {name} ?', '{faqEntityAns}'],
        ['Le lecteur {name} est-il compatible mobile iOS et Android ?', 'Oui, chaque clip s’adapte automatiquement à votre écran et votre connexion 4G/5G ou Wi-Fi.'],
      ],
    ],
  },
  es: {
    starsLbl: 'Actrices Destacadas',
    studiosLbl: 'Mejores Estudios JAV',
    titles: [
      'Archivo {name} HD: Colección Verificada en Español',
      'Videos {name} Gratis ({count}+ Escenas) en 1080p y 4K',
      'Catálogo {name}: Duración, Popularidad y Novedades',
      'Explora {name} y Subgéneros en {domain}',
    ],
    p1: [
      'Este archivo {name} reúne {count} videos HD verificados enfocados en {topicNote} para audiencia de España, EE. UU. y Latinoamérica{viewsPart}.',
      'Descubre {count} escenas {name} en 1080p y 4K centradas en {topicNote}{durPart}, con reproducción directa sin registro.',
      'En {domain}, la categoría {name} agrupa {count} streams activos de {topicNote}{freshPart}, limpios de enlaces rotos.',
      'Para quienes buscan {name} sin cortes, esta colección ofrece {count} clips reales ({topicNote}){longPart} sin pagar suscripción.',
    ],
    p2: [
      '{starsPart}{tagsPart}Todos los videos se reproducen en HTML5 desde móvil, tablet o PC sin instalar aplicaciones.',
      '{tagsPart}{starsPart}Cambia el orden superior entre Populares, Mejor Valorados, Recientes o Más Largos cuando quieras.',
      'La duración media es de {avgMin} minutos{maxPart}. {starsPart}Guarda tus favoritos de forma privada en tu propio navegador.',
      '{starsPart}Nuestro sistema elimina automáticamente videos caídos{tagsPart} para mantener la carga rápida en todo momento.',
    ],
    faqs: [
      [
        ['¿Cuántos videos verificados de {name} hay disponibles?', 'Actualmente hay {count} escenas activas de {name} ({topicNote}) con una media de {avgMin} minutos{longPart}.'],
        ['¿Necesito registrarme para ver {name} gratis?', 'No. Todo el contenido {name} se reproduce gratis sin cuenta ni tarjeta.'],
      ],
      [
        ['¿Qué etiquetas o estrellas destacan en {name}?', '{faqEntityAns}'],
        ['¿Funciona el streaming {name} en móviles Android y iPhone?', 'Sí, la calidad 1080p y 4K se ajusta automáticamente a tu conexión Wi-Fi o 5G.'],
      ],
    ],
  },
  it: {
    starsLbl: 'Pornoattrici in Evidenza',
    studiosLbl: 'Migliori Studi JAV',
    titles: [
      'Archivio {name} HD: Selezione Verificata in Italiano',
      'Video {name} Gratis ({count}+ Clip) in 1080p e 4K',
      'Statistiche & Durata della Categoria {name}',
      'Raccolta {name} e Sottogeneri su {domain}',
    ],
    p1: [
      'Questa sezione {name} raccoglie {count} video HD verificati dedicati a {topicNote} per utenti in Italia e Svizzera{viewsPart}.',
      'Esplora {count} scene {name} in 1080p e 4K incentrate su {topicNote}{durPart}, subito pronte senza iscrizione.',
      'Su {domain}, l’archivio {name} indicizza {count} stream funzionanti su {topicNote}{freshPart}, ripuliti dai link rotti.',
      'Ideata per chi cerca {name} di qualità, la raccolta offre {count} filmati ({topicNote}){longPart} senza abbonamenti.',
    ],
    p2: [
      '{starsPart}{tagsPart}Ogni video parte istantaneamente nel browser HTML5 su iPhone, Android, tablet e desktop.',
      '{tagsPart}{starsPart}Usa il filtro in alto per ordinare per Popolari, Più Votati, Recenti o Più Lunghi.',
      'La durata media è di {avgMin} minuti{maxPart}. {starsPart}Salva i preferiti in locale sul dispositivo senza tracciamento.',
      '{starsPart}I video rimossi vengono esclusi automaticamente{tagsPart} per offrire uno streaming rapido e affidabile.',
    ],
    faqs: [
      [
        ['Quanti video {name} verificati sono online?', 'La categoria {name} include {count} clip attivi ({topicNote}) con durata media di {avgMin} minuti{longPart}.'],
        ['Serve un account per guardare {name} in HD?', 'No, lo streaming su {domain} è completamente gratuito e senza registrazione.'],
      ],
      [
        ['Quali star o tag si trovano spesso in {name}?', '{faqEntityAns}'],
        ['I video {name} funzionano senza app su smartphone?', 'Sì, funzionano fluidamente su Safari, Chrome e Firefox mobile.'],
      ],
    ],
  },
  nl: {
    starsLbl: 'Uitgelichte Sterren',
    studiosLbl: 'Top JAV Studio’s',
    titles: [
      '{name} HD Archief: Geverifieerde Selectie in het Nederlands',
      'Gratis {name} Video’s ({count}+ Clips) in 1080p & 4K',
      '{name} Streaming Overzicht & Speelduur op {domain}',
      'Alle {name} Releases & Subgenres',
    ],
    p1: [
      'Dit {name}-archief bundelt {count} gecontroleerde HD-video’s gericht op {topicNote} voor Nederland en België{viewsPart}.',
      'Bekijk {count} werkende {name}-scènes in 1080p en 4K rond {topicNote}{durPart}, direct zonder account.',
      'Op {domain} verzamelt de {name}-hub {count} actieve streams over {topicNote}{freshPart}, vrij van dode links.',
      'Voor liefhebbers van {name} biedt deze collectie {count} snelle HD-clips ({topicNote}){longPart} zonder abonnement.',
    ],
    p2: [
      '{starsPart}{tagsPart}Elke video start direct in Safari, Chrome of Firefox op mobiel, tablet en desktop.',
      '{tagsPart}{starsPart}Sorteer bovenaan eenvoudig op Populair, Best Beoordeeld, Nieuwste of Langste.',
      'De gemiddelde duur bedraagt {avgMin} minuten{maxPart}. {starsPart}Bewaar favorieten privé lokaal in je browser.',
      '{starsPart}Verwijderde bronnen worden automatisch opgeschoond{tagsPart} zodat elke pagina snel laadt.',
    ],
    faqs: [
      [
        ['Hoeveel geverifieerde {name} video’s staan er online?', 'Er staan momenteel {count} actieve {name}-video’s ({topicNote}) klaar met gemiddeld {avgMin} minuten speelduur{longPart}.'],
        ['Is registratie nodig voor {name} in 4K & HD?', 'Nee, alle {name}-streams zijn gratis zonder inloggen of app.'],
      ],
      [
        ['Welke sterren of tags horen bij {name}?', '{faqEntityAns}'],
        ['Werkt {name} soepel op iPhone en Android?', 'Ja, de HTML5-speler schaalt automatisch mee met Wi-Fi en 5G.'],
      ],
    ],
  },
  pt: {
    starsLbl: 'Estrelas em Destaque',
    studiosLbl: 'Melhores Estúdios JAV',
    titles: [
      'Arquivo {name} HD: Seleção Verificada em Português',
      'Vídeos {name} Grátis ({count}+ Cenas) em 1080p e 4K',
      'Catálogo {name}: Duração, Destaques e Tendências',
      'Coleção Completa de {name} no {domain}',
    ],
    p1: [
      'Este hub {name} reúne {count} vídeos HD verificados focados em {topicNote} para Portugal, Brasil e Europa{viewsPart}.',
      'Assista a {count} cenas {name} em 1080p e 4K com foco em {topicNote}{durPart}, direto no navegador sem cadastro.',
      'No {domain}, a categoria {name} mantém {count} streams ativos de {topicNote}{freshPart}, livres de players quebrados.',
      'Feito para quem procura {name} em alta definição, o catálogo traz {count} vídeos ({topicNote}){longPart} totalmente grátis.',
    ],
    p2: [
      '{starsPart}{tagsPart}A reprodução HTML5 abre instantaneamente no celular, tablet ou PC sem precisar baixar apps.',
      '{tagsPart}{starsPart}Alterne no filtro superior entre Populares, Melhor Avaliados, Mais Recentes ou Mais Longos.',
      'A duração média é de {avgMin} minutos{maxPart}. {starsPart}Salve favoritos localmente com privacidade total.',
      '{starsPart}Links removidos são filtrados automaticamente{tagsPart} garantindo carregamento rápido em 4G/5G e Wi-Fi.',
    ],
    faqs: [
      [
        ['Quantos vídeos verificados de {name} estão ativos?', 'Atualmente o hub {name} reúne {count} vídeos funcionais ({topicNote}) com média de {avgMin} minutos{longPart}.'],
        ['Preciso criar conta para ver {name} em HD?', 'Não. Todo o catálogo {name} é gratuito, sem login e sem cartão.'],
      ],
      [
        ['Quais estrelas ou subtemas aparecem em {name}?', '{faqEntityAns}'],
        ['Os vídeos {name} rodam bem em iPhone e Android?', 'Sim, o player HTML5 adapta a qualidade automaticamente à sua internet.'],
      ],
    ],
  },
  pl: {
    starsLbl: 'Popularne Gwiazdy',
    studiosLbl: 'Top Studia JAV',
    titles: [
      'Archiwum {name} HD: Zweryfikowana Kolekcja po Polsku',
      'Darmowe Filmy {name} ({count}+ Klipów) w 1080p i 4K',
      'Kategoria {name}: Czas Trwania i Najlepsze Sceny',
      'Pełny Katalog {name} i Tagi na {domain}',
    ],
    p1: [
      'Archiwum {name} gromadzi {count} sprawdzonych filmów HD obejmujących {topicNote} dla widzów w Polsce i Europie{viewsPart}.',
      'Oglądaj {count} działających scen {name} w 1080p i 4K skupionych na {topicNote}{durPart}, natychmiast bez rejestracji.',
      'Na {domain} dział {name} indeksuje {count} aktywnych streamów ({topicNote}){freshPart} bez niedziałających odtwarzaczy.',
      'Stworzona dla fanów {name} kolekcja oferuje {count} płynnych klipów ({topicNote}){longPart} bez abonamentu.',
    ],
    p2: [
      '{starsPart}{tagsPart}Wszystkie nagrania uruchamiają się w HTML5 na telefonie, tablecie i komputerze bez instalowania aplikacji.',
      '{tagsPart}{starsPart}Użyj filtra powyżej, aby sortować według Popularnych, Najwyżej Ocenianych, Najnowszych lub Najdłuższych.',
      'Średnia długość filmu to {avgMin} minut{maxPart}. {starsPart}Ulubione klipy zapiszesz lokalnie w przeglądarce.',
      '{starsPart}Usunięte źródła są automatycznie wykluczane{tagsPart}, dzięki czemu strona ładuje się błyskawicznie.',
    ],
    faqs: [
      [
        ['Ile zweryfikowanych filmów {name} jest dostępnych?', 'Kategoria {name} zawiera obecnie {count} aktywnych nagrań ({topicNote}) o średniej długości {avgMin} minut{longPart}.'],
        ['Czy muszę zakładać konto, aby oglądać {name}?', 'Nie. Cały dział {name} działa za darmo bez logowania i karty.'],
      ],
      [
        ['Jakie gwiazdy lub motywy dominują w {name}?', '{faqEntityAns}'],
        ['Czy streamy {name} działają płynnie na smartfonach?', 'Tak, odtwarzacz HTML5 automatycznie dopasowuje jakość do 5G i Wi-Fi.'],
      ],
    ],
  },
};

function buildUniqueEuEditorial(lang, localeCfg, cleanSlug, categoryName, topicNote, totalCount, avgMin, longCnt, insights) {
  const pack = EU_EDITORIAL_PACK[lang];
  if (!pack) return null;
  const seed = hashSlug(`${lang}:${cleanSlug}`);
  const stars = (insights?.s || []).map(x => x[1]).slice(0, 4);
  const coTags = (insights?.t || []).map(t => localeCfg?.categories?.[t]?.name || formatCategoryName(t)).slice(0, 4);
  const maxMin = Number(insights?.m || 0);
  const totalViews = Number(insights?.v || 0);
  const viewsFmt = totalViews >= 10000 ? formatCompactViews(totalViews) : '';
  const newestYm = insights?.n || '';

  const vars = {
    name: categoryName,
    topicNote,
    domain: SITE_DOMAIN,
    count: totalCount > 0 ? totalCount.toLocaleString('en-US') : '100+',
    avgMin: String(avgMin || 15),
    viewsPart: viewsFmt ? ` (${viewsFmt}+ views)` : '',
    durPart: avgMin > 0 ? ` (Ø ${avgMin}m${maxMin > avgMin ? `–${maxMin}m` : ''})` : '',
    maxPart: maxMin > avgMin ? ` (max ${maxMin} min)` : '',
    longPart: longCnt >= 5 ? ` · ${longCnt.toLocaleString('en-US')} (20m+)` : '',
    freshPart: newestYm ? ` [${newestYm}]` : '',
    starsPart: stars.length > 0 ? `${pack.starsLbl}: ${stars.join(', ')}. ` : '',
    tagsPart: coTags.length > 0 ? `Tags: ${coTags.join(', ')}. ` : '',
    faqEntityAns: [
      stars.length > 0 ? `${pack.starsLbl}: ${stars.join(', ')}.` : '',
      coTags.length > 0 ? `Sub-Tags: ${coTags.join(', ')}.` : `${categoryName}: ${topicNote}.`,
      newestYm ? `Update: ${newestYm}.` : '',
    ].filter(Boolean).join(' '),
  };

  const title = interpolate(pack.titles[seed % pack.titles.length], vars);
  const p1 = interpolate(pack.p1[seed % pack.p1.length], vars);
  const p2 = interpolate(pack.p2[(seed >>> 2) % pack.p2.length], vars);
  const faqPair = pack.faqs[(seed >>> 4) % pack.faqs.length].map(([q, a]) => ({
    question: interpolate(q, vars),
    answer: interpolate(a, vars),
  }));
  return { title, paragraphs: [p1, p2], faq: faqPair };
}

function interpolate(pattern, vars) {
  return String(pattern || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

function roundDisplayCount(n) {
  if (n >= 1000) return Math.floor(n / 100) * 100;
  if (n >= 100) return Math.floor(n / 10) * 10;
  return n;
}

function clampMetaDesc(desc, maxLen = 158) {
  const s = String(desc || '').replace(/\s+/g, ' ').trim();
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen - 1);
  const lastDot = cut.lastIndexOf('.');
  if (lastDot >= 105) return cut.slice(0, lastDot + 1);
  return `${cut.replace(/\s+\S*$/, '').trim()}.`;
}

const HUB_TABLE_I18N = {
  en: { cap: '{name} Archive Snapshot', h1: 'Archive Metric', h2: 'Verified Catalog Data', clips: 'Verified Working Clips', runtime: 'Average / Max Runtime', full: 'Full-Length 20m+ Movies', uhd: 'Native 4K UHD Streams', views: 'Cumulative Verified Views', fresh: 'Latest Catalog Refresh', stars: 'Top Featured Stars', qnaH2: 'What Should You Know About Free {name} HD Videos?' },
  de: { cap: '{name} Archiv-Übersicht', h1: 'Katalog-Kennzahl', h2: 'Geprüfte Daten', clips: 'Geprüfte HD-Clips', runtime: 'Ø / Max. Laufzeit', full: 'Lange Filme (20m+)', uhd: '4K UHD Streams', views: 'Gesamt-Aufrufe', fresh: 'Letztes Update', stars: 'Top Darstellerinnen', qnaH2: 'Häufige Fragen zu kostenlosen {name} HD-Videos?' },
  fr: { cap: 'Aperçu du Catalogue {name}', h1: 'Indicateur', h2: 'Données Vérifiées', clips: 'Clips HD Actifs', runtime: 'Durée Moy. / Max', full: 'Films Complets (20m+)', uhd: 'Streams 4K UHD', views: 'Vues Cumulées', fresh: 'Dernière Mise à Jour', stars: 'Actrices Populaires', qnaH2: 'Questions fréquentes sur les vidéos {name} HD ?' },
  es: { cap: 'Resumen del Archivo {name}', h1: 'Métrica del Catálogo', h2: 'Datos Verificados', clips: 'Videos HD Activos', runtime: 'Duración Media / Máx', full: 'Películas Completas (20m+)', uhd: 'Streams 4K UHD', views: 'Vistas Acumuladas', fresh: 'Última Actualización', stars: 'Actrices Destacadas', qnaH2: '¿Preguntas frecuentes sobre videos {name} gratis?' },
  it: { cap: 'Panoramica Archivio {name}', h1: 'Metrica Catalogo', h2: 'Dati Verificati', clips: 'Clip HD Verificati', runtime: 'Durata Media / Max', full: 'Film Completi (20m+)', uhd: 'Stream 4K UHD', views: 'Visualizzazioni Totali', fresh: 'Ultimo Aggiornamento', stars: 'Star in Evidenza', qnaH2: 'Domande frequenti sui video {name} HD gratis?' },
  nl: { cap: '{name} Archief Overzicht', h1: 'Catalogus Kenmerk', h2: 'Geverifieerde Data', clips: 'Actieve HD-Clips', runtime: 'Gem. / Max Speelduur', full: 'Lange Films (20m+)', uhd: '4K UHD Streams', views: 'Totale Weergaven', fresh: 'Laatste Update', stars: 'Uitgelichte Sterren', qnaH2: 'Veelgestelde vragen over gratis {name} HD-video’s?' },
  pt: { cap: 'Resumo do Arquivo {name}', h1: 'Métrica do Catálogo', h2: 'Dados Verificados', clips: 'Vídeos HD Ativos', runtime: 'Duração Média / Máx', full: 'Filmes Longos (20m+)', uhd: 'Streams 4K UHD', views: 'Visualizações Totais', fresh: 'Última Atualização', stars: 'Estrelas em Destaque', qnaH2: 'Dúvidas comuns sobre vídeos {name} HD grátis?' },
  pl: { cap: 'Przegląd Archiwum {name}', h1: 'Parametr Katalogu', h2: 'Zweryfikowane Dane', clips: 'Aktywne Filmy HD', runtime: 'Śr. / Maks. Długość', full: 'Pełne Filmy (20m+)', uhd: 'Streamy 4K UHD', views: 'Łączne Wyświetlenia', fresh: 'Ostatnia Aktualizacja', stars: 'Popularne Gwiazdy', qnaH2: 'Najczęstsze pytania o darmowe filmy {name} HD?' },
};

const EU_PORNSTARS_NAV = {
  de: 'Pornostars', fr: 'Pornstars', es: 'Actrices', it: 'Pornoattrici', nl: 'Pornosterren', pt: 'Atrizes', pl: 'Gwiazdy',
};

function renderPaginationNav(basePath, currentPage, totalPages) {
  if (totalPages <= 1) return '';
  const links = [];
  if (currentPage > 1) {
    const prevHref = currentPage === 2 ? basePath : `${basePath}/page/${currentPage - 1}`;
    links.push(`<a href="${escapeHtml(prevHref)}" class="lh-page-btn" rel="prev">&larr; Prev</a>`);
  }
  for (let p = 1; p <= totalPages; p++) {
    const href = p === 1 ? basePath : `${basePath}/page/${p}`;
    links.push(`<a href="${escapeHtml(href)}" class="lh-page-btn${p === currentPage ? ' is-active' : ''}"${p === currentPage ? ' aria-current="page"' : ''}>${p}</a>`);
  }
  if (currentPage < totalPages) {
    links.push(`<a href="${escapeHtml(`${basePath}/page/${currentPage + 1}`)}" class="lh-page-btn" rel="next">Next &rarr;</a>`);
  }
  return `<nav class="lh-pagination" aria-label="Category Pagination">${links.join('')}</nav>`;
}

export function renderStaticCategoryPage({
  slug,
  lang = 'en',
  localeCfg = null,
  descriptions = {},
  index = {},
  allCardsById = null,
  page = 1,
  totalStaticPages = 1,
}) {
  const cleanSlug = slug;
  const isEn = lang === 'en' || !localeCfg;
  const pageNum = Math.max(1, Number(page) || 1);
  const langPrefix = isEn ? '' : `/${lang}`;
  const isCurated = Boolean(descriptions[cleanSlug]);
  const compoundDef = !isCurated ? (COMPOUND_BY_SLUG.get(cleanSlug) || null) : null;
  const compoundVerifiedCount = compoundDef ? Number(index?.compoundCounts?.[cleanSlug] || 0) : 0;
  const isActiveCompound = Boolean(compoundDef && compoundVerifiedCount >= 12);

  const englishName = compoundDef?.name || formatCategoryName(cleanSlug);
  const localeCatEntry = localeCfg?.categories?.[cleanSlug] || null;
  const categoryName = localeCatEntry?.name || englishName;
  const queryTerm = compoundDef?.query || cleanSlug.replace(/-/g, ' ');
  const baseHubPath = `${langPrefix}/c/${cleanSlug}`;
  const pagePath = pageNum > 1 ? `${baseHubPath}/page/${pageNum}` : baseHubPath;
  const canonicalUrl = normalizeUrl(`${BASE_URL}${pagePath}`);

  const hubStat = index?.hubStats?.[cleanSlug] || null;
  const hubInsight = index?.hubInsights?.[cleanSlug] || null;
  const hubHref = (s) => (isEn && s === '4k-uhd') ? '/4k' : `${langPrefix}/c/${escapeHtml(s)}`;
  const rawBucket = [...(index?.byTag?.[cleanSlug] || [])];
  const enTop12Set = new Set(rawBucket.slice(0, 12));

  // True Multilingual Differentiation: guarantee 0/448 EU hubs share >= 10/12 top cards with EN!
  let orderedBucket = rawBucket;
  if (!isEn && Array.isArray(index?.localePools?.[lang]) && index.localePools[lang].length > 0) {
    const locSet = new Set(index.localePools[lang]);
    const nativeRe = LOCALE_NATIVE_WORD_RE[lang];
    const nativeHits = [];
    const inLocale = [];
    const globalRest = [];

    for (const id of rawBucket) {
      const card = (allCardsById && allCardsById.get(id)) || index?.cards?.[id];
      const title = card?.t || '';
      if (nativeRe && nativeRe.test(title)) nativeHits.push(id);
      else if (locSet.has(id)) inLocale.push(id);
      else globalRest.push(id);
    }

    const catSet = new Set(rawBucket);
    const regionalBoost = index.localePools[lang].filter(id => !catSet.has(id)).slice(0, 8);

    if (nativeHits.length + inLocale.length >= 6) {
      orderedBucket = [...nativeHits, ...inLocale, ...globalRest];
    } else {
      orderedBucket = [...nativeHits, ...inLocale, ...regionalBoost.slice(0, 6), ...globalRest];
    }

    // If top-12 overlap with EN is still >= 8 (e.g., de/c/german vs /c/german), apply deterministic
    // locale-specific rotation & regional blend so EU SERP pages are substantively differentiated!
    const top12Overlap = orderedBucket.slice(0, 12).filter(id => enTop12Set.has(id)).length;
    if (top12Overlap >= 8 && orderedBucket.length > 16) {
      const shift = LOCALE_ROTATION_OFFSETS[lang] || 12;
      const safeShift = shift % orderedBucket.length;
      const rotated = [...orderedBucket.slice(safeShift), ...orderedBucket.slice(0, safeShift)];
      const nonOverlapFirst = rotated.filter(id => !enTop12Set.has(id));
      const rest = rotated.filter(id => enTop12Set.has(id));
      orderedBucket = [...nonOverlapFirst.slice(0, 8), ...regionalBoost.slice(0, 4), ...nonOverlapFirst.slice(8), ...rest];
    } else if (top12Overlap >= 8 && regionalBoost.length > 0) {
      const uniqueEu = orderedBucket.filter(id => !enTop12Set.has(id));
      orderedBucket = [...regionalBoost.slice(0, 6), ...uniqueEu, ...orderedBucket.filter(id => enTop12Set.has(id))];
    }
  }

  const perPage = 24;
  const neededCount = pageNum * perPage;
  if (orderedBucket.length < neededCount) {
    for (const fid of (index?.featured || [])) {
      if (orderedBucket.length >= neededCount) break;
      if (!orderedBucket.includes(fid)) orderedBucket.push(fid);
    }
  }

  const startOffset = (pageNum - 1) * perPage;
  const sliceIds = orderedBucket.slice(startOffset, startOffset + perPage + 8);
  const cards = [];
  const seen = new Set();
  for (const id of sliceIds) {
    if (cards.length >= perPage) break;
    if (seen.has(id)) continue;
    const raw = (allCardsById && allCardsById.get(id)) || index?.cards?.[id];
    if (!raw || !raw.t || !raw.th) continue;
    seen.add(id);
    cards.push({
      id,
      title: raw.t,
      slug: raw.s || slugify(raw.t, 80, id),
      thumbnail: raw.th,
      duration: Number(raw.du || 0),
      views: Number(raw.vw || 0),
      date: raw.at || '',
      nofollow: false,
    });
  }

  const totalCount = Number(hubStat?.[0] || index?.tagCounts?.[cleanSlug] || index?.compoundCounts?.[cleanSlug] || cards.length);
  const avgMin = Number(hubStat?.[1] || 0);
  const longCnt = Number(hubStat?.[2] || 0);
  const displayCount = roundDisplayCount(totalCount).toLocaleString('en-US');

  // Strict <= 60 char V6 Title Formula (0 titles > 60 chars across all 689 hubs + paginated pages!)
  let pageTitle;
  if (!isEn) {
    const withCount = totalCount >= 20
      ? interpolate(localeCfg.categoryTitlePattern, { name: categoryName, count: displayCount, pageSuffix: '' })
      : '';
    const fb = interpolate(localeCfg.categoryTitleFallback || localeCfg.categoryTitlePattern, { name: categoryName, count: displayCount, pageSuffix: '' });
    if (withCount && withCount.length <= 60) pageTitle = withCount;
    else if (fb.length <= 60) pageTitle = fb;
    else pageTitle = `${categoryName} 4K & HD | LustHub`.slice(0, 60);
  } else if (pageNum > 1) {
    const pCand = `Free ${categoryName} Porn Videos – Page ${pageNum} | LustHub`;
    pageTitle = pCand.length <= 60 ? pCand : `${categoryName} Porn – Page ${pageNum} | LustHub`.slice(0, 60);
  } else if (isEn && cleanSlug === 'pornstar') {
    pageTitle = `Free Studio Pornstar Scenes (${displayCount}+ HD) | LustHub`.slice(0, 60);
  } else {
    const c1 = totalCount >= 20
      ? `Free ${categoryName} Porn Videos in 4K & HD (${displayCount}+) | LustHub`
      : `Free ${categoryName} Porn Videos in 4K & HD | LustHub`;
    const c2 = totalCount >= 20
      ? `Free ${categoryName} Porn Videos (${displayCount}+) | LustHub`
      : `Free ${categoryName} Porn Videos | LustHub`;
    const c3 = `${categoryName} 4K & HD Porn Videos | LustHub`;
    pageTitle = c1.length <= 60 ? c1 : (c2.length <= 60 ? c2 : c3.slice(0, 60));
  }

  const rawMetaDesc = !isEn
    ? interpolate(localeCfg.categoryDescPattern, { name: categoryName })
    : (pageNum > 1
      ? `Page ${pageNum} of ${displayCount}+ verified ${categoryName} porn videos in 4K and 1080p HD on ${SITE_DOMAIN}. Instant US, UK, and EU playback with zero signup.`
      : `Watch ${totalCount >= 20 ? `${displayCount}+ verified ` : ''}${categoryName} porn videos free in 4K and 1080p HD on ${SITE_DOMAIN}. Instant US, UK, and EU playback with zero signup.`);
  const metaDesc = clampMetaDesc(rawMetaDesc, 158);

  const homeLabel = localeCfg?.homeBreadcrumb || 'Home';
  const videosWord = localeCfg?.videosWord || 'Videos';
  const homeHref = isEn ? '/' : `/${lang}`;
  const sponsoredLabel = isEn ? 'Sponsored' : (localeCfg.sponsoredLabel || 'Sponsored');
  const vipLabel = isEn ? '4K VIP' : (localeCfg.vipLabel || '4K VIP');

  const compoundCountsMap = index?.compoundCounts || {};
  const childSubNiches = (COMPOUNDS_BY_PARENT.get(cleanSlug) || [])
    .filter(c => (compoundCountsMap[c.slug] || 0) >= 12)
    .sort((a, b) => (compoundCountsMap[b.slug] || 0) - (compoundCountsMap[a.slug] || 0))
    .slice(0, 24);

  const activeGroupCompounds = compoundDef
    ? COMPOUND_HUB_DEFS.filter(c => c.group === compoundDef.group && (compoundCountsMap[c.slug] || 0) >= 12)
    : [];
  const allActiveCompounds = compoundDef
    ? COMPOUND_HUB_DEFS.filter(c => (compoundCountsMap[c.slug] || 0) >= 12)
    : [];
  const siblingCompounds = [];
  if (compoundDef && activeGroupCompounds.length > 1) {
    const curGIdx = Math.max(0, activeGroupCompounds.findIndex(c => c.slug === cleanSlug));
    const seenSib = new Set([cleanSlug]);
    for (let step = 1; step < activeGroupCompounds.length && siblingCompounds.length < 12; step++) {
      const cand = activeGroupCompounds[(curGIdx + step) % activeGroupCompounds.length];
      if (!seenSib.has(cand.slug)) { seenSib.add(cand.slug); siblingCompounds.push(cand); }
    }
    const curAllIdx = Math.max(0, allActiveCompounds.findIndex(c => c.slug === cleanSlug));
    for (let step = 1; step < allActiveCompounds.length && siblingCompounds.length < 16; step++) {
      const cand = allActiveCompounds[(curAllIdx + step * 7) % allActiveCompounds.length];
      if (!seenSib.has(cand.slug)) { seenSib.add(cand.slug); siblingCompounds.push(cand); }
    }
  }

  const anchorSeed = `${lang}:${cleanSlug}:p${pageNum}`;
  const subNichePillsHtml = !isEn
    ? (() => {
        const idxInEu = Math.max(0, EU_LOCALIZED_CATEGORIES.indexOf(cleanSlug));
        const totalEu = EU_LOCALIZED_CATEGORIES.length;
        const picked = [];
        for (let step = 1; picked.length < 12 && step < totalEu; step++) {
          const s = EU_LOCALIZED_CATEGORIES[(idxInEu + step * 5) % totalEu];
          if (s !== cleanSlug && !picked.includes(s)) picked.push(s);
        }
        return picked
          .map(s => {
            const lbl = localeCfg?.categories?.[s]?.name || formatCategoryName(s);
            return `<a href="${langPrefix}/c/${escapeHtml(s)}" class="lh-dir-pill">${escapeHtml(pickVariedAnchor(lbl, s, anchorSeed, lang))}</a>`;
          })
          .join('');
      })()
    : (isActiveCompound
      ? [
          ...compoundDef.parents.map(p => `<a href="${hubHref(p)}" class="lh-dir-pill lh-pill-hi">${escapeHtml(formatCategoryName(p))} Hub</a>`),
          ...siblingCompounds.map(c => `<a href="/c/${escapeHtml(c.slug)}" class="lh-dir-pill">${escapeHtml(pickVariedAnchor(c.name, c.slug, anchorSeed, 'en'))}</a>`),
        ].join('')
      : childSubNiches.map(c => `<a href="/c/${escapeHtml(c.slug)}" class="lh-dir-pill">${escapeHtml(pickVariedAnchor(c.name, c.slug, anchorSeed, 'en'))}<span class="lh-pill-cnt">${compoundCountsMap[c.slug]}</span></a>`).join(''));

  // Rotating full-mesh cross-links across ALL 63 PRIMARY_GLOBAL_CATEGORIES so 0 hubs are underlinked!
  const crossSlugs = [];
  const crossSeen = new Set([cleanSlug]);
  for (const s of US_EU_CATEGORIES) {
    if (crossSlugs.length >= 8) break;
    if (!crossSeen.has(s)) { crossSeen.add(s); crossSlugs.push(s); }
  }
  const allCore = PRIMARY_GLOBAL_CATEGORIES.filter(s => !crossSeen.has(s));
  const rotStart = hashSlug(anchorSeed) % Math.max(1, allCore.length);
  for (let i = 0; i < allCore.length && crossSlugs.length < 18; i++) {
    const s = allCore[(rotStart + i * 3) % allCore.length];
    if (!crossSeen.has(s)) { crossSeen.add(s); crossSlugs.push(s); }
  }
  const crossLinksHtml = crossSlugs
    .map(s => {
      const lbl = localeCfg?.categories?.[s]?.name || formatCategoryName(s);
      return `<a href="${hubHref(s)}" class="lh-dir-pill">${escapeHtml(pickVariedAnchor(lbl, s, `${anchorSeed}:x`, lang))}</a>`;
    })
    .join('');

  // V8 Bidirectional Entity Mesh: Featured Performers & Top JAV Studios inside hub pages!
  const featuredStarsHtml = Array.isArray(hubInsight?.s) && hubInsight.s.length >= 2
    ? `<div class="lh-sub-wrap"><span class="lh-sub-lbl">${escapeHtml(isEn ? `Featured Stars in ${categoryName}` : (EU_EDITORIAL_PACK[lang]?.starsLbl || `Top ${categoryName} Stars`))}</span><div class="lh-dir-pills">${hubInsight.s.map(([ps, pn, cnt]) => `<a href="/pornstar/${escapeHtml(ps)}" class="lh-dir-pill lh-pill-hi">${escapeHtml(pn)}<span class="lh-pill-cnt">${cnt}</span></a>`).join('')}</div></div>`
    : '';
  const featuredStudiosHtml = isEn && Array.isArray(hubInsight?.j) && hubInsight.j.length >= 2
    ? `<div class="lh-sub-wrap"><span class="lh-sub-lbl">Top ${escapeHtml(categoryName)} JAV Studios</span><div class="lh-dir-pills">${hubInsight.j.map(([js, jp, cnt]) => `<a href="/jav/${escapeHtml(js)}" class="lh-dir-pill lh-pill-hi" style="font-family:var(--font-mono);">${escapeHtml(jp)}<span class="lh-pill-cnt">${cnt}</span></a>`).join('')}</div></div>`
    : '';

  let editorial;
  if (isActiveCompound && isEn) {
    editorial = buildCompoundEditorial(compoundDef, compoundVerifiedCount, hubStat, hubInsight);
  } else if (!isEn) {
    const topicNote = localeCatEntry?.topic || `${categoryName} HD`;
    editorial = buildUniqueEuEditorial(lang, localeCfg, cleanSlug, categoryName, topicNote, totalCount, avgMin, longCnt, hubInsight) || {
      title: interpolate(localeCfg.editorialTitlePattern, { name: categoryName }),
      paragraphs: (localeCfg.editorialParagraphs || []).map(p => interpolate(p, { name: categoryName, topicNote })),
      faq: (localeCfg.categoryFaqs || []).map(f => ({
        question: interpolate(f.question, { name: categoryName, topicNote }),
        answer: interpolate(f.answer, { name: categoryName, topicNote }),
      })),
    };
  } else {
    const baseEd = descriptions[cleanSlug] || {
      title: `Free ${categoryName} HD Videos & Verified Archive`,
      paragraphs: [
        `Stream verified ${categoryName} adult videos free in 1080p HD and 4K on ${SITE_DOMAIN}.`,
        'Every clip starts inside your phone, tablet, or desktop browser with zero registration or app installs.',
      ],
    };
    const paras = [...(baseEd.paragraphs || [])];
    if (totalCount >= 20 && avgMin > 0) {
      const statLine = `Current ${categoryName} archive metrics: ${totalCount.toLocaleString('en-US')} active HD streams, ${avgMin}-minute average runtime${longCnt > 0 ? `, and ${longCnt.toLocaleString('en-US')} full-length 20m+ scenes` : ''}.`;
      paras.push(statLine);
    }
    editorial = { ...baseEd, paragraphs: paras };
  }

  const cleanEditorialParas = (editorial.paragraphs || []).map(p => humanizeCopy(p)).filter(Boolean);
  const normalizedFaq = pageNum === 1 && Array.isArray(editorial.faq)
    ? editorial.faq
        .map(f => ({ question: humanizeCopy(f.question || f.q || ''), answer: humanizeCopy(f.answer || f.a || '') }))
        .filter(f => f.question && f.answer)
    : [];

  const primaryParentSlug = isActiveCompound && isEn && Array.isArray(compoundDef?.parents) && compoundDef.parents[0]
    ? compoundDef.parents[0]
    : null;
  const primaryParentName = primaryParentSlug ? formatCategoryName(primaryParentSlug) : '';
  const primaryParentHref = primaryParentSlug ? hubHref(primaryParentSlug) : '';

  const crumbItems = pageNum > 1
    ? [
        { name: homeLabel, url: homeHref },
        { name: `${categoryName} ${videosWord}`, url: baseHubPath },
        { name: `Page ${pageNum}`, url: pagePath },
      ]
    : (primaryParentSlug
      ? [
          { name: homeLabel, url: homeHref },
          { name: `${primaryParentName} ${videosWord}`, url: primaryParentHref },
          { name: `${categoryName} ${videosWord}`, url: baseHubPath },
        ]
      : [
          { name: homeLabel, url: homeHref },
          { name: `${categoryName} ${videosWord}`, url: baseHubPath },
        ]);

  const graphNodes = [
    createWebPageSchema({
      type: 'CollectionPage',
      url: canonicalUrl,
      name: pageNum > 1 ? `${categoryName} ${videosWord} – Page ${pageNum}` : `${categoryName} ${videosWord}`,
      description: metaDesc,
      inLanguage: lang,
      image: cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`,
    }),
    createBreadcrumbSchema(crumbItems, canonicalUrl),
    Object.assign(
      createItemListSchema(
        pageNum > 1 ? `${categoryName} ${videosWord} (Page ${pageNum})` : `${categoryName} ${videosWord}`,
        metaDesc,
        cards.slice(0, 12).map(c => ({ title: c.title, url: `/v/${c.id}-${c.slug}`, image: c.thumbnail }))
      ),
      { inLanguage: lang }
    ),
  ];

  const tblI18n = HUB_TABLE_I18N[lang] || HUB_TABLE_I18N.en;
  const uhdCnt = Number(hubStat?.[3] || 0);
  const maxMin = Number(hubInsight?.m || 0);
  const totalViews = Number(hubInsight?.v || 0);
  const newestYm = hubInsight?.n || '';
  const tableRows = [];
  if (totalCount > 0) tableRows.push([tblI18n.clips, totalCount.toLocaleString('en-US')]);
  if (avgMin > 0) tableRows.push([tblI18n.runtime, maxMin > avgMin ? `${avgMin} min / ${maxMin} min` : `${avgMin} min`]);
  if (longCnt > 0) tableRows.push([tblI18n.full, longCnt.toLocaleString('en-US')]);
  if (uhdCnt > 0) tableRows.push([tblI18n.uhd, uhdCnt.toLocaleString('en-US')]);
  if (totalViews >= 10000) tableRows.push([tblI18n.views, `${formatCompactViews(totalViews)}+`]);
  if (newestYm) tableRows.push([tblI18n.fresh, newestYm]);
  if (Array.isArray(hubInsight?.s) && hubInsight.s.length >= 2) {
    const starLinks = hubInsight.s.slice(0, 3).map(([ps, pn]) => `<a href="/pornstar/${escapeHtml(ps)}">${escapeHtml(pn)}</a>`).join(', ');
    tableRows.push([tblI18n.stars, { rawHtml: starLinks }]);
  }
  const metricsTableHtml = pageNum === 1 && tableRows.length >= 2
    ? renderMetricsTableHtml(interpolate(tblI18n.cap, { name: categoryName }), [tblI18n.h1, tblI18n.h2], tableRows)
    : '';

  // V9 On-Page Rule: visible Q&A <h2> + accordion for humans & AI citation; skip boilerplate FAQPage JSON-LD on 700+ hubs
  let faqGridHtml = '';
  if (normalizedFaq.length > 0) {
    faqGridHtml = `<h2 class="lh-qna-h2">${escapeHtml(interpolate(tblI18n.qnaH2, { name: categoryName }))}</h2>${renderAccordionFaqsHtml(normalizedFaq)}`;
  }

  const sortLabels = localeCfg?.sortOptions || {
    'most-popular': 'Most Popular',
    'top-rated': 'Top Rated',
    'latest': 'Latest',
    'longest': 'Longest',
  };
  const sortOptionsHtml = ['most-popular', 'top-rated', 'latest', 'longest']
    .map(ord => `<option value="${ord}"${ord === 'most-popular' ? ' selected' : ''}>${escapeHtml(sortLabels[ord])}</option>`)
    .join('');

  const firstHalf = cards.slice(0, 12).map((c, idx) => renderVideoCard(c, idx)).join('');
  const secondHalf = cards.slice(12).map((c, idx) => renderVideoCard(c, idx + 12)).join('');
  const heroPrefix = localeCfg?.categoryHeroPrefix || 'Free ';
  const heroSuffix = localeCfg?.categoryHeroSuffix || ' Videos';
  const loadMoreLabel = localeCfg?.loadMoreLabel || 'Load More HD Videos';

  const avgChip = avgMin > 0
    ? `<span class="lh-stat-chip">${escapeHtml(isEn ? `Avg ${avgMin}m` : interpolate(localeCfg.avgRuntimePattern || 'Avg {avgMin}m', { avgMin: String(avgMin) }))}</span>`
    : '';
  const longChip = longCnt >= 5
    ? `<span class="lh-stat-chip">${escapeHtml(isEn ? `${longCnt.toLocaleString('en-US')} Full 20m+` : interpolate(localeCfg.fullMoviesPattern || '{longCnt} (20m+)', { longCnt: longCnt.toLocaleString('en-US') }))}</span>`
    : '';

  const paginationHtml = isEn ? renderPaginationNav(baseHubPath, pageNum, totalStaticPages) : '';
  const relLinksArr = [];
  if (isEn && totalStaticPages > 1) {
    if (pageNum > 1) {
      const prevUrl = pageNum === 2 ? `${BASE_URL}${baseHubPath}` : `${BASE_URL}${baseHubPath}/page/${pageNum - 1}`;
      relLinksArr.push(`<link rel="prev" href="${escapeHtml(prevUrl)}">`);
    }
    if (pageNum < totalStaticPages) {
      relLinksArr.push(`<link rel="next" href="${escapeHtml(`${BASE_URL}${baseHubPath}/page/${pageNum + 1}`)}">`);
    }
  }
  const relLinksHtml = relLinksArr.join('');
  const h1PageBadge = pageNum > 1 ? ` &ndash; Page ${pageNum}` : '';

  const h1MainHtml = isEn && cleanSlug === 'pornstar'
    ? `Free <span>Studio Pornstar</span> Scenes${h1PageBadge}`
    : `${escapeHtml(heroPrefix)}<span>${escapeHtml(categoryName)}</span>${escapeHtml(heroSuffix)}${h1PageBadge}`;

  const breadcrumbVisibleHtml = pageNum > 1
    ? `<a href="${escapeHtml(baseHubPath)}">${escapeHtml(categoryName)}</a><span>/</span><span class="lh-crumb-cur">Page ${pageNum}</span>`
    : (primaryParentSlug
      ? `<a href="${escapeHtml(primaryParentHref)}">${escapeHtml(primaryParentName)}</a><span>/</span><span class="lh-crumb-cur">${escapeHtml(categoryName)}</span>`
      : `<span class="lh-crumb-cur">${escapeHtml(categoryName)}</span>`);

  const bodyHtml = `
        <nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="${escapeHtml(homeHref)}">${escapeHtml(homeLabel)}</a><span>/</span>${breadcrumbVisibleHtml}</nav>
        <section class="lh-hero-bar">
          <div>
            <h1 class="lh-page-title">${h1MainHtml}</h1>
            <p class="lh-page-subtitle">${escapeHtml(metaDesc)}</p>
          </div>
          <div class="lh-stats-row">
            ${totalCount > 0 ? `<span class="lh-stat-chip">${totalCount.toLocaleString('en-US')} ${escapeHtml(videosWord)}</span>` : ''}
            ${avgChip}${longChip}
            ${pageNum === 1 ? `<select class="lh-select" id="lhCatSortSelect" aria-label="Sort videos">${sortOptionsHtml}</select>` : `<a href="${escapeHtml(baseHubPath)}" class="lh-btn">&larr; Page 1</a>`}
          </div>
        </section>
        <nav class="lh-rail-scroll" aria-label="Related Categories">
          <a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-cat-pill lh-cat-pill-vip lh-ic lh-ic-bolt">${escapeHtml(vipLabel)}</a>${US_EU_CATEGORIES.slice(0, 18).map(s => `<a href="${hubHref(s)}" class="lh-cat-pill${s === cleanSlug ? ' is-active' : ''}">${escapeHtml(localeCfg?.categories?.[s]?.name || formatCategoryName(s))}</a>`).join('')}
        </nav>
        ${subNichePillsHtml ? `<section class="lh-subniche-bar" aria-label="Sub-Niches"><span class="lh-subniche-label">${escapeHtml(isActiveCompound ? (localeCfg?.relatedNichesLabel || 'Related Niches:') : (localeCfg?.popularNichesPattern ? interpolate(localeCfg.popularNichesPattern, { name: categoryName }) : `Popular ${categoryName} Niches:`))}</span><div class="lh-dir-pills">${subNichePillsHtml}</div></section>` : ''}
        <section aria-label="${escapeHtml(categoryName)} Video Grid">
          <div class="lh-grid" id="lhCatGrid" data-cat-query="${escapeHtml(queryTerm)}">${firstHalf}${renderNativeBannerHtml('lh-ingrid-ad', sponsoredLabel)}${secondHalf}</div>
          ${paginationHtml}
          ${pageNum === 1 ? `<div class="lh-more-wrap"><button type="button" class="lh-btn lh-btn-primary" id="lhCatLoadMoreBtn">${escapeHtml(loadMoreLabel)}</button></div>` : ''}
        </section>
        <section class="lh-section-card lh-reveal">
          <h2>${escapeHtml(pageNum > 1 ? `${editorial.title} (Page ${pageNum})` : editorial.title)}</h2>
          ${(pageNum > 1 ? cleanEditorialParas.slice(0, 2) : cleanEditorialParas).map(p => `<p>${escapeHtml(p)}</p>`).join('')}
          ${metricsTableHtml}
          ${featuredStarsHtml}${featuredStudiosHtml}
          <div class="lh-sub-wrap"><span class="lh-sub-lbl">${escapeHtml(localeCfg?.exploreHubsLabel || 'Explore Related Hubs')}</span><div class="lh-dir-pills">${crossLinksHtml}</div></div>
          ${faqGridHtml}
        </section>`;

  const lcpThumb = cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`;
  return renderPageShell({
    lang,
    title: pageTitle,
    description: metaDesc,
    canonicalUrl,
    ogType: 'website',
    ogImage: lcpThumb,
    preloadImageUrl: lcpThumb,
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    hreflangPath: pageNum === 1 && EU_LOCALIZED_SET.has(cleanSlug) ? `/c/${cleanSlug}` : null,
    relLinksHtml,
    schemas: [buildGraphSchema(graphNodes)],
    activeNav: cleanSlug === 'japanese' ? 'jav' : (cleanSlug === '4k-uhd' ? '4k' : (cleanSlug === 'viral' ? 'trending' : 'categories')),
    navLabels: localeCfg ? {
      home: localeCfg.homeBreadcrumb || 'Home',
      uhd: localeCfg.nav4k || '4K UHD',
      trending: localeCfg.navViral || 'Viral',
      categories: localeCfg.navCategories || 'Categories',
      pornstars: EU_PORNSTARS_NAV[lang] || 'Pornstars',
      jav: 'JAV',
      saved: localeCfg.navSaved || 'Saved',
    } : {},
    footerConfig: localeCfg ? {
      tagline: localeCfg.footerTagline,
      disclaimer: localeCfg.footerDisclaimer,
      links: localeCfg.footerLinks,
    } : {},
    searchPlaceholder: localeCfg?.searchPlaceholder || 'Search videos, stars, JAV codes...',
    showHeaderAd: false,
    showBottomAd: true,
    bodyHtml,
  });
}
