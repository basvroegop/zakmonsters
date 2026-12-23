// De pokedex-pagina. Staat als los bestand zodat elke Pokémon,
// aanval en voorwerp een eigen adres kan krijgen zonder dit script te herhalen.

import { esc, markdown, laadSite } from './content.js';
import { kopbalk, merknaam } from './kop.js';
import { bronnenVan, spriteHtml, kleinSprite, typenHtml, nummer, dexRegelHtml, laadDex,
  seActief, zetSe, dexUrl, aanvalUrl, voorwerpUrl, gevraagd, laadLijst, versieKeuze, zetVersie,
  actieveVersie } from './dex.js';

kopbalk();

const $ = (id) => document.getElementById(id);
const zoekparam = () => new URLSearchParams(location.search);

// De dex is één bestand met alle soorten. Dat haalt de browser één keer op; daarna klikt alles
// zonder verder verkeer — vandaar dat sorteren en zoeken hier gebeurt en niet op een server.
let dex = null;
let seAan = false;
// Welke spelversie je op de detailpagina ziet: Rood/Blauw, Geel, Kristal, Goud of Zilver. Die
// keuze geldt voor de hele site en blijft bewaard (assets/dex.js), net als het thema.
let spriteBron = versieKeuze();

const naamVan = (s) => (seAan && s.naamSe ? s.naamSe : s.naam);

// De adressen van aanvallen en voorwerpen staan in hún lijsten, niet in de dexdata. Die halen we
// er los bij; lukt dat niet, dan blijft het een vraagteken-URL en werkt de link nog steeds.
// Rood/Blauw en Geel hebben elk een eigen lijst (TM01 is daar een andere TM dan in Kristal), dus
// zoeken we in de lijst van de versie die je bekijkt.
let aanvaldata = null;
let voorwerpdata = null;
const aanvalVan = (constante, naam, sleutel) =>
  (aanvaldata && actieveVersie(aanvaldata, 'aanvallen', sleutel).lijst.find((a) => a.const === constante))
  || { const: constante, naam };
const voorwerpVan = (constante, naam, sleutel) =>
  (voorwerpdata && actieveVersie(voorwerpdata, 'voorwerpen', sleutel).lijst.find((v) => v.const === constante))
  || { const: constante, naam };

// De sprites, de typetags en de regels van de lijst deelt deze pagina met de aanvallenpagina;
// ze staan in assets/dex.js. Hier alleen nog wat deze pagina er zelf omheen doet.
const bronnen = () => bronnenVan(dex);

// De versie die rechtsboven staat, of de eerste als er nog niets gekozen is. Een Gen 1-keuze
// geldt alleen voor de eerste 151: bij Chikorita valt hij terug op Kristal, zonder dat de keuze
// zelf vergeten wordt — de volgende Gen 1-soort staat weer op Geel.
const heeftVersie = (s, b) => (b.generatie === 1
  ? !!(s && s.gen1 && s.gen1[b.sleutel])
  : true);
function gekozenBron(s) {
  const lijst = bronnen();
  return lijst.find((b) => b.sleutel === spriteBron && heeftVersie(s, b)) || lijst[0] || null;
}

// Wat er van een soort getoond wordt in de gekozen versie: basiswaarden, typen, aanvallen en
// wat hij met een TM of VM leert. Voor Kristal, Goud en Zilver staat dat kant-en-klaar in de
// soort; voor Rood/Blauw en Geel staat per soort alleen het rijtje constanten, en de namen en
// de kracht in één tabel per versie (cms/pokedex.js). Hier komen die twee weer samen, in
// dezelfde vorm als bij Kristal — de rest van de pagina hoeft het verschil niet te kennen.
function versieVan(s, bron) {
  const g = bron && bron.generatie === 1 && s.gen1 && s.gen1[bron.sleutel];
  if (!g) {
    // Goud en Zilver: waar ze van Kristal afwijken, staat dat in `perVersie` — de levelaanvallen
    // helemaal, de TM's en VM's als rijtje aanvallen uit de lijst van Kristal.
    const eigen = ((s.perVersie || {})[bron ? bron.sleutel : '']) || {};
    const tmhm = eigen.tmhm
      ? eigen.tmhm.map((c) => (s.tmhm || []).find((t) => t.aanval === c)
          || { aanval: c, naam: String(c).replace(/_/g, ' '), bron: '' })
        .sort((a, b) => a.bron.localeCompare(b.bron, 'nl'))
      : s.tmhm || [];
    return { gen1: false, sleutel: bron ? bron.sleutel : '', stats: s.stats, typen: s.typen,
      aanvallen: eigen.aanvallen || s.aanvallen || [], tmhm, statLabels: dex.statLabels || {} };
  }
  const tabel = (dex.gen1 || {})[bron.sleutel] || {};
  const aanval = (c) => (tabel.aanvallen || {})[c] || { naam: String(c).replace(/_/g, ' ') };
  const metKracht = (c) => (aanval(c).kracht ? { kracht: aanval(c).kracht } : {});
  return {
    gen1: true,
    sleutel: bron.sleutel,
    stats: g.stats,
    typen: g.typen,
    statLabels: tabel.statLabels || {},
    aanvallen: g.aanvallen.map(([level, c]) => ({ level, aanval: c, naam: aanval(c).naam, ...metKracht(c) })),
    tmhm: g.tmhm.map((c) => {
      const machine = (tabel.machines || {})[c];
      return {
        aanval: c, naam: aanval(c).naam, bron: machine ? machine.naam : '',
        ...(machine ? { voorwerp: machine.voorwerp } : {}), ...metKracht(c),
      };
    }).sort((a, b) => a.bron.localeCompare(b.bron, 'nl')),
  };
}

// De evoluties van een soort in de gekozen versie. In Gen 1 bestaan er minder: geen Crobat,
// geen Espeon, en Onix evolueert nergens heen.
const evolutiesVan = (s, versie) => (versie.gen1
  ? ((s.gen1 || {})[versie.sleutel] || {}).evoluties || []
  : s.evoluties || []);

// Alleen nog voor de pagina die niets te tonen heeft: daar hoort een uitweg in beeld te staan.
const TERUG = '<a class="terug" href="index.html">← Terug naar de projecten</a>';

function knoppenbalk(zoek) {
  return `<div class="dexbalk">
      <input id="zoek" type="search" placeholder="Zoek op naam of nummer" value="${esc(zoek || '')}"
             aria-label="Zoek een Pokémon">
      ${dex.seNamen ? `<div class="wissel">
        <button class="wisselknop${seAan ? '' : ' is-actief'}" data-se="0">${esc(dex.spel)}</button>
        <button class="wisselknop${seAan ? ' is-actief' : ''}" data-se="1">Speciale Editie</button>
      </div>` : ''}
    </div>`;
}

function lijstHtml(zoek) {
  const term = String(zoek || '').trim().toLowerCase();
  const treffers = dex.soorten.filter((s) => !term
    || naamVan(s).toLowerCase().includes(term)
    || s.naam.toLowerCase().includes(term)
    || String(s.nr) === term.replace(/^0+/, ''));
  if (!treffers.length) return '<p class="leeg">Geen Pokémon gevonden.</p>';
  return `<div class="dexlijst">${treffers.map((s) => dexRegelHtml(dex, s, {
    naam: naamVan(s),
    href: dexUrl(s, seAan),
  })).join('')}</div>`;
}

// De namen van de basiswaarden komen mee uit de vertaling zelf (AANVAL, AFWEER, …), zodat de
// dex dezelfde termen gebruikt als het spel in plaats van een eigen lijstje. Gen 1 heeft er één
// minder: SPECIAAL in plaats van een aparte aanval en afweer.
const statNaam = (versie, sleutel) => (versie.statLabels || {})[sleutel] || sleutel;

// Lengte en gewicht staan in de dexdata als meters en kilo's (cms/pokedex.js rekent de bron om;
// de -nl-repo's tellen zelf al metrisch, het Engelse origineel in voet en pond). Hier alleen nog
// de schrijfwijze: een komma zoals het hoort in het Nederlands, en geen ",0" achter een rond
// getal — het spel toont altijd één decimaal, maar op een webpagina leest "210 kg" beter.
const getal = (n) => Number(n).toFixed(1).replace(/[.,]0$/, '').replace('.', ',');
const maatDelen = (d) => [
  Number.isFinite(d && d.lengte) ? ['Lengte', `${getal(d.lengte)} m`] : null,
  Number.isFinite(d && d.gewicht) ? ['Gewicht', `${getal(d.gewicht)} kg`] : null,
].filter(Boolean);
const maatTekst = (d) => maatDelen(d).map(([, waarde]) => waarde).join(' · ');

// ---- Evolutielijn ----
// Niet alleen de volgende stap, maar de hele reeks: waar dit beestje vandaan komt en waar het
// heen gaat. De dexdata kent alleen de stap vooruit (`evoluties`), dus de stap terug leiden we
// af door te zoeken wie er naar deze soort evolueert.
//
// Het resultaat is een rijtje stadia; een stadium kan meerdere soorten bevatten, want een lijn
// splitst soms (Eevee, Poliwhirl). Elke soort draagt de voorwaarde waarmee je hém bereikt.
function evolutielijn(soort, versie) {
  // In Gen 1 tellen alleen de soorten die daar bestaan; anders zou Pichu als voorganger van
  // Pikachu in de lijn van Rood/Blauw opduiken.
  const soorten = versie.gen1 ? dex.soorten.filter((s) => (s.gen1 || {})[versie.sleutel]) : dex.soorten;
  const perNr = new Map(soorten.map((s) => [s.nr, s]));
  const ouderVan = (nr) => soorten.find((s) => evolutiesVan(s, versie).some((e) => e.naar === nr));

  // Naar de basisvorm klimmen. De teller is een noodrem: raakt er ooit een kringetje in de
  // tabel, dan hoort deze pagina niet te blijven hangen maar gewoon iets te tonen.
  let wortel = soort;
  for (let stap = 0; stap < 5; stap++) {
    const ouder = ouderVan(wortel.nr);
    if (!ouder || ouder.nr === wortel.nr) break;
    wortel = ouder;
  }

  const stadia = [[{ soort: wortel, hoe: '' }]];
  const gezien = new Set([wortel.nr]);
  for (let stap = 0; stap < 4; stap++) {
    const volgend = [];
    for (const { soort: s } of stadia[stadia.length - 1]) {
      for (const e of evolutiesVan(s, versie)) {
        if (!e.naar || !perNr.has(e.naar) || gezien.has(e.naar)) continue;
        gezien.add(e.naar);
        volgend.push({ soort: perNr.get(e.naar), hoe: e.hoe });
      }
    }
    if (!volgend.length) break;
    stadia.push(volgend);
  }
  return stadia;
}

function evolutieHtml(soort, versie, bron) {
  const stadia = evolutielijn(soort, versie);
  // Eén stadium betekent: geen voorganger en geen opvolger. Dan is een lijn met één vakje
  // alleen maar omslachtig.
  if (stadia.length < 2) return '<p class="uitleg">Evolueert niet.</p>';

  const kaart = ({ soort: m, hoe }) => {
    const huidig = m.nr === soort.nr;
    const inhoud = `${kleinSprite(dex, m, versie.gen1 ? bron : null)}<span class="evotekst">
        <span class="evonaam">${esc(naamVan(m))}</span>
        ${hoe ? `<span class="evohoe">${esc(hoe)}</span>` : ''}
      </span>`;
    // De soort waar je al naar kijkt is geen link maar een markering: die brengt je nergens.
    return huidig
      ? `<span class="evomon is-huidig" aria-current="true">${inhoud}</span>`
      : `<a class="evomon" href="${dexUrl(m, seAan)}">${inhoud}</a>`;
  };

  // De pijl hoort bij het stadium dat erop volgt, niet los ertussen: valt de lijn over twee
  // regels, dan gaat hij mee naar beneden in plaats van als losse punt achter te blijven.
  return `<div class="evolijn">${stadia.map((stadium, i) => `
      <div class="evostap">
        ${i ? '<span class="evopijl" aria-hidden="true">→</span>' : ''}
        <div class="evostadium">${stadium.map(kaart).join('')}</div>
      </div>`).join('')}</div>`;
}

// ---- Waar te vinden ----
// Zes manieren om aan een beestje te komen, en dat verschil is het halve antwoord: in het gras
// lopen is iets anders dan een boom uitkloppen of iemand omruilen. De plekken komen per manier
// bij elkaar te staan, want "waar vind ik hem in het gras" is de vraag die je stelt.
const MANIEREN = [
  ['gras', 'In het gras'],
  ['water', 'In het water'],
  ['hengel', 'Met een hengel'],
  ['boom', 'Uit een boom (hoofdstoot)'],
  ['zwerm', 'Bij een zwerm'],
  ['zwerft', 'Zwerft rond'],
  ['eenmalig', 'Eén keer te vangen'],
  ['cadeau', 'Krijg je van iemand'],
  ['ruil', 'In ruil voor'],
];

// De naam van een spelversie zoals hij ook boven de dexbeschrijving staat, zodat "goud" hier
// niet ineens anders heet dan daar.
const versieLabel = (sleutel) => ((bronnen().find((b) => b.sleutel === sleutel) || {}).label
  || sleutel.charAt(0).toUpperCase() + sleutel.slice(1));

const opsomming = (lijst) => (lijst.length < 2 ? (lijst[0] || '')
  : `${lijst.slice(0, -1).join(', ')} en ${lijst[lijst.length - 1]}`);

// Per spel: alleen de plekken uit het spel dat je gekozen hebt. Rood en Blauw delen een knop;
// daar staat bij een plek die maar in één van de twee zit "alleen Rood" of "alleen Blauw".
function vindplaatsenHtml(s, versie) {
  const g = versie.gen1 ? ((s.gen1 || {})[versie.sleutel] || {}) : null;
  const plekken = g ? (g.vindplaatsen || [])
    : (s.vindplaatsen || []).filter((p) => !(p.versies || []).length || p.versies.includes(versie.sleutel));
  // Alleen in bepaalde versies te krijgen? Dat hoort bovenaan te staan, niet per regel — het
  // gaat over het beestje, niet over die ene plek.
  const alleenIn = g ? (g.alleenIn || []) : (s.inVersies || []).map(versieLabel);
  const alleen = alleenIn.length ? `<p class="dexalleen">Alleen in ${esc(opsomming(alleenIn))}</p>` : '';
  if (!plekken.length) {
    // Niet in dit spel: dan is "alleen in …" het hele antwoord.
    if (!g && (s.inVersies || []).length && !s.inVersies.includes(versie.sleutel)) return alleen;
    // Geen enkele plek: dan komt hij uit een ei of uit een evolutie, en dat staat al in het
    // evolutieblok. Beter dat zeggen dan een leeg kopje tonen.
    return alleen ? `${alleen}<p class="uitleg">Niet in het wild te vangen.</p>` : '';
  }
  const rijen = MANIEREN.map(([sleutel, label]) => {
    const van = plekken.filter((p) => p.soort === sleutel);
    if (!van.length) return '';
    const delen = van.map((p) => {
      const variant = (p.alleen || []).length && p.alleen.join() !== alleenIn.join()
        ? `alleen ${opsomming(p.alleen)}` : '';
      const bij = [p.tijd, variant].filter(Boolean).join(', ');
      return `<li>${esc(p.locatie)}${bij ? ` <span class="dexmeta">${esc(bij)}</span>` : ''}</li>`;
    });
    return `<div class="vindwijze">
        <h3>${esc(label)}</h3>
        <ul class="vindlijst">${delen.join('')}</ul>
      </div>`;
  }).filter(Boolean).join('');
  return `${alleen}<div class="vindplaatsen">${rijen}</div>`;
}

function detailHtml(s) {
  const bron = gekozenBron(s);
  const versie = versieVan(s, bron);
  const stats = Object.entries(versie.stats || {})
    .map(([sleutel, waarde]) => `<div class="statrij">
        <span>${esc(statNaam(versie, sleutel))}</span>
        <span class="statwaarde">${waarde}</span>
        <span class="balk" aria-hidden="true"><i style="width:${Math.min(100, Math.round(waarde / 255 * 100))}%"></i></span>
      </div>`).join('');

  const evoluties = evolutieHtml(s, versie, bron);

  // Het sprite rechtsboven: één groot beeld van de gekozen versie, met knoppen eronder om te
  // wisselen. Naast elkaar zetten kon ook, maar dan vergelijk je vijf kleine plaatjes; zo zie je
  // er één groot en wissel je ertussen. Twee rijen: Rood/Blauw en Geel boven, Kristal, Goud en
  // Zilver eronder — de rij van Gen 1 alleen bij een soort die daar al bestond.
  const plaat = (() => {
    if (!bron) return '';
    const beeld = spriteHtml(dex, s, bron, 3, 'sprite--groot');
    if (!beeld) return '';
    const knop = (b) => `<button class="wisselknop${b.sleutel === bron.sleutel ? ' is-actief' : ''}"
        data-sprite="${esc(b.sleutel)}" role="tab"
        aria-selected="${b.sleutel === bron.sleutel}">${esc(b.label)}</button>`;
    const rijen = [
      bronnen().filter((b) => b.generatie === 1 && heeftVersie(s, b)),
      bronnen().filter((b) => b.generatie !== 1),
    ].filter((rij) => rij.length);
    const knoppen = rijen.flat().length > 1
      ? rijen.map((rij) => `<div class="wissel wissel--klein" role="tablist" aria-label="Spelversie">
          ${rij.map(knop).join('')}
        </div>`).join('')
      : '';
    return `<figure class="dexplaat">${beeld}${knoppen}</figure>`;
  })();

  // De beschrijving uit elk spel, met erbij uit welk spel hij komt: Goud, Zilver en Kristal
  // vertellen over hetzelfde beestje elk een ander verhaal, en dat is precies wat een dex leuk
  // maakt.
  const dexen = s.dexen || [];
  // De soortnaam (ZAAD, VLAM) staat onder de naam bovenaan zolang de spellen het erover eens
  // zijn. Zijn ze het oneens, dan hoort hij per spel bij zijn eigen beschrijving.
  const categorieën = [...new Set(dexen.map((d) => d.categorie).filter(Boolean))];
  const soortnaam = categorieën.length === 1 ? categorieën[0] : '';
  // Lengte en gewicht volgen dezelfde regel als de soortnaam: zijn de spellen het eens — en dat
  // zijn ze bijna altijd — dan staan ze één keer bovenaan, op dezelfde regel als de soortnaam
  // (ZAAD · Lengte 0,7 m · Gewicht 6,9 kg). Verschillen ze, dan hoort het bij de beschrijving
  // van dat ene spel te staan en niet als losse bewering bovenaan.
  //
  // De scheidingstekens staan als eigen element in de regel en niet als CSS-pseudo-element: zo
  // klopt de regel ook als er geen soortnaam is (dan begint hij gewoon bij "Lengte"), en een
  // schermlezer slaat ze over in plaats van "middelpunt" voor te lezen.
  const maten = [...new Set(dexen.map(maatTekst).filter(Boolean))];
  const kopregel = [
    soortnaam ? `<span class="dexsoortnaam">${esc(soortnaam)}</span>` : '',
    ...(maten.length === 1
      ? maatDelen(dexen.find((d) => maatTekst(d)))
        .map(([naam, waarde]) => `<span class="dexmaat">${naam} <b>${esc(waarde)}</b></span>`)
      : []),
  ].filter(Boolean);
  const soortregel = kopregel.length
    ? `<p class="dexsoort">${kopregel.join('<span class="scheiding" aria-hidden="true">·</span>')}</p>`
    : '';
  // Net als de knoppen onder de sprite: Rood/Blauw en Geel op één rij, Kristal, Goud en Zilver
  // daaronder.
  const gen1Sleutels = new Set(bronnen().filter((b) => b.generatie === 1).map((b) => b.sleutel));
  const dexRijen = [
    dexen.filter((d) => gen1Sleutels.has(d.sleutel)),
    dexen.filter((d) => !gen1Sleutels.has(d.sleutel)),
  ].filter((rij) => rij.length);
  const beschrijving = dexRijen.map((rij) => `<dl class="beschrijvingen">${rij.map((d) => `
          <div class="beschrijving">
            <dt>${esc(d.label)}${categorieën.length > 1 && d.categorie ? ` <span class="dexmeta">${esc(d.categorie)}</span>` : ''}${
              maten.length > 1 && maatTekst(d) ? ` <span class="dexmeta">${esc(maatTekst(d))}</span>` : ''}</dt>
            <dd>${esc(d.tekst)}</dd>
          </div>`).join('')}
       </dl>`).join('');

  // Heet dit beestje in de andere uitvoering anders, dan staat die naam er grijs achter:
  // VENUSAUR (VENUSAURUS). Welke van de twee vooraan staat, hangt af van de uitvoering die je
  // hebt openstaan — zo lees je in één regel hoe hij in het andere spel heet.
  const anderenaam = s.naamSe && s.naamSe !== s.naam ? (seAan ? s.naam : s.naamSe) : '';

  // Wat deze soort met een TM of VM leert, en wat een leraar hem kan bijbrengen. Dat zijn twee
  // verschillende dingen — voor een TM loop je naar een winkel, voor een leraar naar één persoon
  // — dus staan ze in een eigen blok. De aanval linkt naar zijn eigen pagina, de TM naar het
  // voorwerp; de beschrijving staat erbij, net als in de levellijst. (Een HM heet in de
  // Nederlandse vertaling VM: Verborgen Machine.)
  const aanvalstabel = (rijen, bronkop) => `<table class="aanvallen">
      <thead><tr><th>${bronkop}</th><th>Aanval</th><th>Kracht</th></tr></thead><tbody>
        ${rijen.map((t) => `<tr>
          <td>${t.voorwerp
            ? `<a href="${voorwerpUrl(voorwerpVan(t.voorwerp, t.bron, versie.sleutel), seAan)}">${esc(t.bron)}</a>`
            : esc(t.bron)}</td>
          <td><a href="${aanvalUrl(aanvalVan(t.aanval, t.naam, versie.sleutel), seAan)}">${esc(t.naam)}</a>${t.uitleg
            ? `<span class="aanvaluitleg">${esc(t.uitleg)}</span>` : ''}</td>
          <td class="kracht">${t.kracht || '—'}</td>
        </tr>`).join('')}
      </tbody></table>`;
  const viaTm = versie.tmhm.filter((t) => t.bron !== 'leraar');
  const viaLeraar = versie.tmhm.filter((t) => t.bron === 'leraar');

  const aanvallen = versie.aanvallen.length
    ? `<table class="aanvallen"><thead><tr><th>Level</th><th>Aanval</th><th>Kracht</th></tr></thead><tbody>
        ${versie.aanvallen.map((a) => `<tr>
          <td>${a.level === 1 ? '—' : a.level}</td>
          <td>${a.aanval
            ? `<a href="${aanvalUrl(aanvalVan(a.aanval, a.naam, versie.sleutel), seAan)}">${esc(a.naam)}</a>`
            : esc(a.naam)}${a.uitleg ? `<span class="aanvaluitleg">${esc(a.uitleg)}</span>` : ''}</td>
          <td class="kracht">${a.kracht || '—'}</td>
        </tr>`).join('')}
      </tbody></table>`
    : '<p class="uitleg">Geen aanvallen door levelen.</p>';

  // Waar je hem vindt in het gekozen spel.
  const vindplaatsen = vindplaatsenHtml(s, versie);

  return `<a class="terug" href="pokedex.html${seAan ? '?se=1' : ''}">← Alle Pokémon</a>
    <div class="dexboven">
      <div class="dexkop">
        <span class="dexnr dexnr--groot">${nummer(s.nr)}</span>
        <h1>${esc(naamVan(s))}${anderenaam ? ` <span class="naam-anders">(${esc(anderenaam)})</span>` : ''}</h1>
        ${soortregel}
        <p class="dextypen">${typenHtml({ typen: versie.typen })}</p>
      </div>
      ${plaat}
    </div>

    <div class="dexdetail">
      ${beschrijving ? `<section class="blok blok--breed"><h2>Pokédex</h2>${beschrijving}</section>` : ''}
      ${vindplaatsen ? `<section class="blok blok--breed"><h2>Waar te vinden</h2>${vindplaatsen}</section>` : ''}
      <section class="blok"><h2>Basiswaarden</h2><div class="stats">${stats}</div></section>
      <section class="blok blok--evolutie"><h2>Evolutie</h2>${evoluties}</section>
      <section class="blok blok--breed"><h2>Aanvallen per level</h2>${aanvallen}</section>
      <section class="blok blok--breed"><h2>Met TM of VM</h2>${viaTm.length
        ? aanvalstabel(viaTm, 'TM of VM')
        : '<p class="uitleg">Leert niets met een TM of VM.</p>'}</section>
      ${viaLeraar.length ? `<section class="blok blok--breed"><h2>Van een leraar</h2>
        ${aanvalstabel(viaLeraar, 'Leraar')}</section>` : ''}
    </div>`;
}

function teken() {
  // Op een eigen adres (/dex/knopsaurus/) staat de naam in de pagina; anders komt het nummer
  // uit de zoekbalk.
  const gekozen = gevraagd('nr');
  if (gekozen) {
    const soort = /^\d+$/.test(String(gekozen))
      ? dex.soorten.find((s) => s.nr === Number(gekozen))
      : dex.soorten.find((s) => s.pad === gekozen);
    $('pagina').innerHTML = soort ? detailHtml(soort)
      : `<a class="terug" href="pokedex.html">← Alle Pokémon</a>
         <div class="fout-blok"><h1>Niet gevonden</h1><p>Deze Pokémon staat niet in de dex.</p></div>`;
    document.title = soort ? `${naamVan(soort)} — Pokédex` : 'Pokédex';
  } else {
    const zoek = zoekparam().get('q') || '';
    // Geen "terug naar de site" boven de lijst: dat is precies wat de kopbalk doet.
    $('pagina').innerHTML = `
      <h1>Pokédex</h1>
      ${knoppenbalk(zoek)}
      <div id="lijst">${lijstHtml(zoek)}</div>`;
    const veld = $('zoek');
    if (veld) {
      veld.oninput = () => { $('lijst').innerHTML = lijstHtml(veld.value); };
      if (zoek) { veld.focus(); veld.setSelectionRange(zoek.length, zoek.length); }
    }
  }

  for (const knop of document.querySelectorAll('[data-se]')) {
    knop.onclick = () => {
      seAan = zetSe(knop.dataset.se === '1');
      const p = zoekparam();
      if (seAan) p.set('se', '1'); else p.delete('se');
      history.replaceState(null, '', `?${p}`);
      teken();
    };
  }

  // Wisselen van spelversie: het sprite rechtsboven, en daarmee ook de basiswaarden, de
  // aanvallen en wat hij met een TM of VM leert.
  for (const knop of document.querySelectorAll('[data-sprite]')) {
    knop.onclick = () => {
      spriteBron = zetVersie(knop.dataset.sprite);
      teken();
    };
  }
}

(async () => {
  const site = await laadSite().catch(() => ({}));
  merknaam(site.titel);
  $('voet').innerHTML = markdown(site.footer || '');

  try {
    dex = await laadDex();
    // Op een detailpagina staan verwijzingen naar aanvallen en voorwerpen, en daarvoor moeten we
    // hun adressen kennen. Alleen dán halen we die twee lijsten op: de overzichtspagina heeft ze
    // niet nodig en hoeft er dus ook niet op te wachten.
    if (gevraagd('nr')) {
      [aanvaldata, voorwerpdata] = await Promise.all([
        laadLijst('aanvallen').catch(() => null),
        laadLijst('voorwerpen').catch(() => null),
      ]);
    }
  } catch (err) {
    console.error(err);
    $('pagina').innerHTML = `${TERUG}<div class="fout-blok"><h1>Pokédex nog niet beschikbaar</h1>
      <p>Zodra een vertaling is afgerond, verschijnt hij hier.</p></div>`;
    return;
  }

  // De uitvoering geldt voor de hele site; `?se=1` in de URL wint, zodat een gedeelde link
  // opent waar hij op wijst.
  seAan = seActief();
  teken();
})();
