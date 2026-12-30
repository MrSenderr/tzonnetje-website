// Draaien met: node --test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { VAST, maakTekst, vandaagHier, klopt } = require('./openingstijden.js');

const met = (uitzonderingen) => ({ week: VAST.week, uitzonderingen });
const dicht = (datum) => ({ datum, open: false, van: null, tot: null });

test('kondigt kerst en oud en nieuw aan', () => {
  const t = maakTekst(VAST, '2026-12-21');
  assert.equal(t.dichtNu, false);
  assert.deepEqual(t.melding, {
    kop: 'Aangepaste openingstijden',
    regels: [
      'Donderdag 24 december: open van 12:00 tot 19:00.',
      'Van vrijdag 25 t/m woensdag 30 december zijn we gesloten.',
      'Donderdag 31 december: open van 12:00 tot 19:00.',
      'Vrijdag 1 januari: open van 16:00 tot 19:00.',
    ],
    slot: 'Vanaf zaterdag 2 januari zijn we er weer op de gewone tijden.',
  });
});

test('een week van tevoren, niet eerder', () => {
  assert.equal(maakTekst(VAST, '2026-12-16').melding, null);
  assert.ok(maakTekst(VAST, '2026-12-17').melding);
});

test('is dicht tijdens de sluiting, ook op de maandag erin', () => {
  for (const d of ['2026-12-25', '2026-12-27', '2026-12-28', '2026-12-30']) {
    assert.equal(maakTekst(VAST, d).dichtNu, true, d);
    assert.equal(maakTekst(VAST, d).andersVandaag, true, d);
  }
  const t = maakTekst(VAST, '2026-12-26');
  assert.equal(t.melding.kop, 'Wij zijn gesloten');
  assert.equal(t.melding.regels[0], 'We zijn gesloten t/m woensdag 30 december.');
  assert.deepEqual(t.tijden, ['Gesloten t/m woensdag 30 december']);
  assert.deepEqual(t.klein, ['Vanaf donderdag 31 december weer open']);
});

test('is op de dagen met kortere tijden gewoon open', () => {
  const t = maakTekst(VAST, '2027-01-01');
  assert.equal(t.dichtNu, false);
  assert.equal(t.andersVandaag, true);
  assert.deepEqual(t.melding.regels, ['Vandaag, vrijdag 1 januari: open van 16:00 tot 19:00.']);
});

test('zegt daarna niets meer', () => {
  const t = maakTekst(VAST, '2027-01-02');
  assert.equal(t.melding, null);
  assert.deepEqual(t.tijden, ['Dinsdag t/m zondag\u00a0\u00a012:00 – 20:00']);
  assert.deepEqual(t.klein, ['Maandag gesloten']);
});

test('een gewone maandag is geen melding', () => {
  const t = maakTekst(met([]), '2026-11-02');
  assert.equal(t.melding, null);
  assert.equal(t.dichtNu, false);
});

test('een dag dicht, vandaag en straks', () => {
  assert.deepEqual(maakTekst(met([dicht('2027-02-10')]), '2027-02-10').melding.regels, ['Vandaag zijn we gesloten.']);
  assert.deepEqual(maakTekst(met([dicht('2027-02-10')]), '2027-02-08').melding.regels, ['Woensdag 10 februari zijn we gesloten.']);
});

test('een sluiting tot en met zondag loopt door over de dichte maandag', () => {
  const t = maakTekst(met([dicht('2027-02-13'), dicht('2027-02-14')]), '2027-02-12');
  assert.deepEqual(t.melding.regels, ['Van zaterdag 13 t/m maandag 15 februari zijn we gesloten.']);
  assert.equal(t.melding.slot, 'Vanaf dinsdag 16 februari zijn we er weer op de gewone tijden.');
});

test('noemt de maand erbij als die wisselt', () => {
  const t = maakTekst(met([dicht('2027-03-31'), dicht('2027-04-01')]), '2027-03-30');
  assert.deepEqual(t.melding.regels, ['Van woensdag 31 maart t/m donderdag 1 april zijn we gesloten.']);
});

test('een uitzondering die gelijk is aan de gewone tijd telt niet', () => {
  assert.equal(maakTekst(met([{ datum: '2027-02-10', open: true, van: '12:00', tot: '20:00' }]), '2027-02-09').melding, null);
});

test('rekent in Nederlandse tijd en weigert onzin', () => {
  assert.equal(vandaagHier(new Date('2026-12-24T23:30:00Z')), '2026-12-25');
  assert.equal(klopt({ message: 'fout' }), false);
  assert.equal(klopt(VAST), true);
});

test('dicht en vooruit bestellen kan: de knop blijft, met de dag erbij', () => {
  const t = maakTekst({ ...VAST, vooruit: '2026-12-31' }, '2026-12-30');
  assert.equal(t.knop, true);
  assert.equal(t.bestelVoor, 'donderdag 31 december');
  assert.equal(t.melding.kop, 'Wij zijn gesloten');
  const maandag = maakTekst({ ...met([]), vooruit: '2027-02-09' }, '2027-02-08');
  assert.equal(maandag.knop, true);
  assert.equal(maandag.bestelVoor, 'dinsdag 9 februari');
});

test('dicht en vooruit bestellen kan niet: geen knop', () => {
  assert.equal(maakTekst({ ...VAST, vooruit: null }, '2026-12-30').knop, false);
  assert.equal(maakTekst({ ...met([]), vooruit: null }, '2027-02-08').knop, false);
});

test('open: gewoon de knop, ook als vooruit uit staat', () => {
  for (const vooruit of ['2027-01-01', null]) {
    const t = maakTekst({ ...VAST, vooruit }, '2026-12-31');
    assert.equal(t.knop, true);
    assert.equal(t.bestelVoor, null);
  }
});

test('zonder antwoord van de app: alleen weg bij een sluiting', () => {
  assert.equal(maakTekst(VAST, '2026-12-30').knop, false);
  assert.equal(maakTekst(met([]), '2027-02-08').knop, true);
});
