/* De openingstijden op de website volgen de beheerapp (21 december 2026).
 *
 * Aanpassen doe je in de app: Bestelsite → Overzicht, of Cijfers → Bijzondere
 * dagen voor een sluiting. De app geeft de gewone week en de dagen die
 * afwijken (databasefunctie openingstijden_website); hier worden het zinnen.
 *
 * Lukt het ophalen niet, dan gelden VAST en de tekst in de HTML. In VAST staat
 * daarom ook de kerst van 2026: juist dan mag er niet staan dat we open zijn.
 * Voorbije dagen in VAST doen niets en mogen er later uit. */

const VAST = {
  week: [1, 2, 3, 4, 5, 6, 7].map((dag) => (
    dag === 1 ? { dag, open: false, van: null, tot: null } : { dag, open: true, van: '12:00', tot: '20:00' }
  )),
  uitzonderingen: [
    { datum: '2026-12-24', open: true, van: '12:00', tot: '19:00' },
    ...[25, 26, 27, 28, 29, 30].map((d) => ({ datum: `2026-12-${d}`, open: false, van: null, tot: null })),
    { datum: '2026-12-31', open: true, van: '12:00', tot: '19:00' },
    { datum: '2027-01-01', open: true, van: '16:00', tot: '19:00' },
  ],
};

/** Zoveel dagen van tevoren verschijnt de melding. */
const VOORAF = 7;
/** Uitzonderingen met hoogstens zoveel gewone dagen ertussen horen bij elkaar. */
const TUSSENRUIMTE = 3;
const VOORUIT = 60;

const plus = (datum, n) => {
  const d = new Date(`${datum}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const isoDag = (datum) => new Date(`${datum}T12:00:00Z`).getUTCDay() || 7;
const tekst = (datum, opties) => new Date(`${datum}T12:00:00Z`).toLocaleDateString('nl-NL', { timeZone: 'UTC', ...opties });
const hoofdletter = (s) => s[0].toUpperCase() + s.slice(1);
const lang = (datum) => tekst(datum, { weekday: 'long', day: 'numeric', month: 'long' });

/** "vrijdag 25 t/m woensdag 30 december", met de maand erbij als die wisselt. */
function reeks(van, tot) {
  if (van === tot) return lang(van);
  const begin = van.slice(0, 7) === tot.slice(0, 7) ? tekst(van, { weekday: 'long', day: 'numeric' }) : lang(van);
  return `${begin} t/m ${lang(tot)}`;
}

function vandaagHier(nu = new Date()) {
  return nu.toLocaleDateString('en-CA', { timeZone: 'Europe/Amsterdam' });
}

/** De komende dagen, met of ze afwijken van de gewone week. */
function dagenVan(data, vandaag) {
  const uit = [];
  for (let i = 0; i <= VOORUIT; i++) {
    const datum = plus(vandaag, i);
    const gewoon = data.week.find((w) => w.dag === isoDag(datum));
    const u = data.uitzonderingen.find((x) => x.datum === datum);
    const d = u || gewoon;
    const anders = Boolean(u) && (u.open !== gewoon.open || (u.open && (u.van !== gewoon.van || u.tot !== gewoon.tot)));
    uit.push({ datum, open: d.open, van: d.van, tot: d.tot, anders });
  }
  return uit;
}

/** Aaneengesloten dagen met dezelfde tijden als één blok. Een gewone dichte
 *  maandag midden in een sluiting hoort bij die sluiting. */
function blokken(dagen) {
  const uit = [];
  for (const d of dagen) {
    const v = uit[uit.length - 1];
    if (v && v.open === d.open && (!d.open || (v.van === d.van && v.tot === d.tot))) {
      v.eind = d.datum;
      v.anders = v.anders || d.anders;
    } else {
      uit.push({ begin: d.datum, eind: d.datum, open: d.open, van: d.van, tot: d.tot, anders: d.anders });
    }
  }
  return uit.filter((b) => b.anders);
}

/** "Dinsdag t/m zondag" + tijden, en welke dagen dicht zijn. */
function gewoneWeek(week) {
  const naam = (dag) => tekst(plus('2026-12-20', dag), { weekday: 'long' }); // 20 december 2026 is een zondag
  const groepen = [];
  for (const w of [...week].sort((a, b) => a.dag - b.dag)) {
    const v = groepen[groepen.length - 1];
    if (v && v.open === w.open && (!w.open || (v.van === w.van && v.tot === w.tot))) v.eind = w.dag;
    else groepen.push({ ...w, begin: w.dag, eind: w.dag });
  }
  const dagen = (g) => (g.begin === g.eind ? naam(g.begin) : `${naam(g.begin)} t/m ${naam(g.eind)}`);
  return {
    open: groepen.filter((g) => g.open).map((g) => `${hoofdletter(dagen(g))}\u00a0\u00a0${g.van} – ${g.tot}`),
    dicht: groepen.filter((g) => !g.open).map((g) => `${hoofdletter(dagen(g))} gesloten`),
  };
}

/** Alles wat de pagina moet weten, als tekst.
 *  melding: null of { kop, regels, slot }. dichtNu: dicht buiten de gewone week om.
 *  knop: staat de bestelknop er. bestelVoor: de dag waarvoor je nu bestelt, als
 *  de zaak vandaag dicht is (30 december 2026). De app geeft die dag in `vooruit`;
 *  null betekent dat vooruit bestellen nu niet kan, en dan is de knop weg. Zonder
 *  dat veld (VAST) weten we het niet: dan alleen weg bij een sluiting. */
function maakTekst(data, vandaag) {
  const dagen = dagenVan(data, vandaag);
  const anders = dagen.map((d, i) => (d.anders ? i : -1)).filter((i) => i >= 0);
  const week = gewoneWeek(data.week);
  const uit = { melding: null, dichtNu: false, andersVandaag: dagen[0].anders, tijden: week.open, klein: week.dicht, knop: true, bestelVoor: null };
  if (!dagen[0].open && data.vooruit !== undefined) {
    uit.knop = Boolean(data.vooruit);
    uit.bestelVoor = data.vooruit ? lang(data.vooruit) : null;
  }

  if (anders.length === 0 || anders[0] > VOORAF) return uit;
  let laatste = anders[0];
  for (const i of anders) if (i - laatste <= TUSSENRUIMTE + 1) laatste = i;

  // Na de laatste afwijkende dag nog doorlopen over dagen die toch al dicht zijn.
  let weer = laatste + 1;
  while (weer < dagen.length && !dagen[weer].open) weer++;
  const lijst = blokken(dagen.slice(0, weer));
  const nu = lijst.find((b) => !b.open && b.begin === vandaag);
  uit.dichtNu = Boolean(nu);
  if (uit.dichtNu && data.vooruit === undefined) uit.knop = false;
  uit.andersVandaag = uit.andersVandaag || uit.dichtNu;

  const regels = lijst.map((b) => {
    const vanafNu = b.begin === vandaag;
    if (b.open) {
      return vanafNu && b.eind === vandaag
        ? `Vandaag, ${lang(b.begin)}: open van ${b.van} tot ${b.tot}.`
        : `${hoofdletter(reeks(b.begin, b.eind))}: open van ${b.van} tot ${b.tot}.`;
    }
    if (vanafNu) return b.eind === vandaag ? 'Vandaag zijn we gesloten.' : `We zijn gesloten t/m ${lang(b.eind)}.`;
    return b.begin === b.eind
      ? `${hoofdletter(lang(b.begin))} zijn we gesloten.`
      : `Van ${reeks(b.begin, b.eind)} zijn we gesloten.`;
  });
  uit.melding = {
    kop: uit.dichtNu ? 'Wij zijn gesloten' : 'Aangepaste openingstijden',
    regels,
    slot: weer < dagen.length ? `Vanaf ${lang(dagen[weer].datum)} zijn we er weer op de gewone tijden.` : null,
  };
  if (nu) {
    const open = dagen.find((d) => d.open);
    uit.tijden = [nu.eind === vandaag ? 'Vandaag gesloten' : `Gesloten t/m ${lang(nu.eind)}`];
    uit.klein = open ? [`Vanaf ${lang(open.datum)} weer open`] : [];
  }
  return uit;
}

function klopt(d) {
  return Boolean(d) && Array.isArray(d.week) && d.week.length === 7 && Array.isArray(d.uitzonderingen);
}

if (typeof module !== 'undefined') module.exports = { VAST, maakTekst, vandaagHier, klopt };
