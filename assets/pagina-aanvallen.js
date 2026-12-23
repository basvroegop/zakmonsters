// De aanvallen-pagina. Staat als los bestand zodat elke Pokémon,
// aanval en voorwerp een eigen adres kan krijgen zonder dit script te herhalen.

import { esc, markdown, laadSite } from './content.js';
import { kopbalk, merknaam } from './kop.js';
import { dexRegelHtml, laadDex, laadLijst, seActief, zetSe, naamVoor, dexUrl, aanvalUrl,
  voorwerpUrl, gevraagd, versieKeuze, zetVersie, actieveVersie, zoekIn, versieKnoppen,
  bronnenVan } from './dex.js';

kopbalk();

const $ = (id) => document.getElementById(id);
const zoekparam = () => new URLSearchParams(location.search);

// Eén bestand met alle aanvallen; zoeken en de detailpagina komen daarna uit de pagina zelf.
// De dexgegevens komen erbij voor de soorten die een aanval leren: die staan hier in dezelfde
// vorm als op de Pokédex — met sprite, nummer en typen — zodat het één lijst blijft.
let lijst = null;
let dex = null;
// De uitvoering geldt voor de hele site: kom je hier vanaf een pagina van de Speciale Editie,
// dan staan de namen hier ook in die editie.
let seAan = seActief();
// Rood/Blauw, Geel of Kristal: dezelfde keuze als op de Pokédex. Gen 1 heeft een eigen lijst —
// minder aanvallen, andere cijfers, en wie ze leert is daar een ander rijtje.
let versieSleutel = versieKeuze();
const actief = () => actieveVersie(lijst, 'aanvallen', versieSleutel);

const typeHtml = (a) => (a.type
  ? `<span class="type type--${esc(a.type.soort)}">${esc(a.type.naam.toLowerCase())}</span>` : '');
// Een aanval zonder kracht doet geen schade (statusaanval); een streepje zegt dat duidelijker
// dan een 0.
const kracht = (a) => (a.kracht ? String(a.kracht) : '—');

function lijstHtml(zoek) {
  const term = String(zoek || '').trim().toLowerCase();
  const treffers = actief().lijst.filter((a) => !term
    || a.naam.toLowerCase().includes(term)
    || String(a.beschrijving || '').toLowerCase().includes(term)
    || (a.type && a.type.naam.toLowerCase().includes(term))
    || (a.tmhm || []).some((t) => t.naam.toLowerCase().includes(term)));
  if (!treffers.length) return '<p class="leeg">Geen aanvallen gevonden.</p>';
  return `<div class="dexlijst">${treffers.map((a) => `
      <a class="dexknop" href="${aanvalUrl(a, seAan)}">
        <span class="dexregel">
          <span class="dexnaam">${esc(a.naam)}</span>
          <span class="dextypen">${typeHtml(a)}
            <span class="aanvalkracht">${kracht(a)}</span></span>
        </span>
      </a>`).join('')}</div>`;
}

// De soorten die een aanval leren, in dezelfde vorm als op de Pokédex zelf — maar zonder het
// dexnummer: hier zegt het level meer. Ontbreken de dexgegevens, dan blijft het bij een naam met
// een link, beter dan niets.
//
// In Gen 1 staat elke soort er zoals hij in die versie is: met het Gen 1-sprite, de naam uit
// die vertaling en zijn typen van toen (MAGNEMITE was nog geen STAAL).
function monsterlijst(wie, metLevel) {
  if (!wie || !wie.length) return '';
  const v = actief();
  // Het plaatje uit het gekozen spel: bij Goud/Zilver dat van Goud óf Zilver, wat je koos.
  const spriteSleutel = (v.bron.sleutels || []).includes(versieSleutel) ? versieSleutel : v.sleutel;
  const bron = v.hoofd ? null : bronnenVan(dex).find((b) => b.sleutel === spriteSleutel);
  return `<div class="dexlijst">${wie.map((m) => {
    const soort = dex && dex.soorten.find((s) => s.nr === m.nr);
    if (!soort) return `<a class="dexknop" href="pokedex.html?nr=${m.nr}"><span class="dexregel">
        <span class="dexnaam">${esc(m.naam)}</span></span></a>`;
    const gen1 = v.generatie === 1 && (soort.gen1 || {})[v.sleutel];
    return dexRegelHtml(dex, gen1 ? { ...soort, typen: gen1.typen } : soort, {
      naam: gen1 ? m.naam : naamVoor(soort, seAan),
      href: dexUrl(soort, seAan),
      metNummer: false,
      bron,
      bij: metLevel && m.level ? (m.level === 1 ? 'start' : `lv. ${m.level}`) : '',
    });
  }).join('')}</div>`;
}

function detailHtml(a) {
  const cijfers = [
    ['Kracht', kracht(a)],
    ['Precisie', a.precisie ? `${a.precisie}%` : '—'],
    ['PP', a.pp || '—'],
  ].map(([label, waarde]) => `<div class="aanvalcijfer">
      <span class="aanvalcijferlabel">${label}</span><span class="aanvalcijferwaarde">${esc(String(waarde))}</span>
    </div>`).join('');

  // De TM of HM waar deze aanval in zit, linkt door naar het voorwerp — daar staat wat hij kost
  // en waar hij te koop is.
  const tmhm = (a.tmhm || []).map((t) => `<a class="tmknop"
      href="${voorwerpUrl(t, seAan)}">${esc(t.naam)}</a>`).join('');

  // Wisselen van uitvoering: de aanval heet in beide hetzelfde, de soorten eronder niet. Alleen
  // bij Kristal: de Speciale Editie is een uitvoering van Kristal, niet van Rood/Blauw.
  const wissel = dex && dex.seNamen && actief().hoofd ? `<div class="wissel wissel--klein" role="tablist"
      aria-label="Uitvoering">
      <button class="wisselknop${seAan ? '' : ' is-actief'}" data-se="0" role="tab"
        aria-selected="${!seAan}">${esc(dex.spel)}</button>
      <button class="wisselknop${seAan ? ' is-actief' : ''}" data-se="1" role="tab"
        aria-selected="${seAan}">Speciale Editie</button>
    </div>` : '';

  return `<a class="terug" href="aanvallen.html">← Alle aanvallen</a>
    <div class="dexkop">
      <h1>${esc(a.naam)}</h1>
      <p class="dextypen">${typeHtml(a)}${tmhm ? `<span class="tmhm">${tmhm}</span>` : ''}</p>
      ${versieKnoppen(lijst, actief().sleutel)}
      ${wissel}
    </div>

    <div class="dexdetail">
      <section class="blok blok--breed">
        ${a.beschrijving ? `<p class="aanvaltekst">${esc(a.beschrijving)}</p>` : ''}
        <div class="aanvalcijfers">${cijfers}</div>
      </section>

      ${(a.leren || []).length ? `<section class="blok blok--breed">
        <h2>Leert het zelf</h2>
        ${monsterlijst(a.leren, true)}
      </section>` : ''}

      ${(a.viaTmhm || []).length ? `<section class="blok blok--breed">
        <h2>Via ${tmhm ? 'TM of VM' : 'een leraar'}</h2>
        ${monsterlijst(a.viaTmhm, false)}
      </section>` : ''}

      ${!(a.leren || []).length && !(a.viaTmhm || []).length ? `<section class="blok blok--breed">
        <p class="uitleg">Geen enkele soort leert deze aanval — hij bestaat wel in het spel,
          maar niemand krijgt hem.</p>
      </section>` : ''}
    </div>`;
}

function teken() {
  const gekozen = gevraagd('a');
  if (gekozen) {
    const aanval = zoekIn(lijst, 'aanvallen', versieSleutel, gekozen);
    // Bestaat de aanval niet in de gekozen versie (een Gen 2-aanval terwijl je op Geel staat),
    // dan zeggen we dat — met de knoppen erbij, zodat je terug kunt.
    $('pagina').innerHTML = aanval ? detailHtml(aanval)
      : `<a class="terug" href="aanvallen.html">← Alle aanvallen</a>
         <div class="fout-blok"><h1>Niet gevonden</h1><p>${!actief().hoofd
          ? `Deze aanval bestaat niet in ${esc(actief().label)}.` : 'Deze aanval staat niet in de lijst.'}</p>
          ${versieKnoppen(lijst, actief().sleutel)}</div>`;
    document.title = aanval ? `${aanval.naam} — Aanvallen` : 'Aanvallen';
    knoppenAan();
    return;
  }

  const zoek = zoekparam().get('q') || '';
  $('pagina').innerHTML = `
    <h1>Aanvallen</h1>
    <div class="dexbalk">
      <input id="zoek" type="search" placeholder="Zoek op naam, type of beschrijving" value="${esc(zoek)}"
             aria-label="Zoek een aanval">
      ${versieKnoppen(lijst, actief().sleutel)}
    </div>
    <div id="lijst">${lijstHtml(zoek)}</div>`;
  const veld = $('zoek');
  if (veld) {
    veld.oninput = () => { $('lijst').innerHTML = lijstHtml(veld.value); };
    if (zoek) { veld.focus(); veld.setSelectionRange(zoek.length, zoek.length); }
  }
  knoppenAan();
}

// De knoppen voor de uitvoering (Speciale Editie) en de spelversie. Na een wissel blijft wat je
// in het zoekveld had getypt staan.
function knoppenAan() {
  for (const knop of document.querySelectorAll('[data-se]')) {
    knop.onclick = () => { seAan = zetSe(knop.dataset.se === '1'); teken(); };
  }
  for (const knop of document.querySelectorAll('[data-versie]')) {
    knop.onclick = () => {
      versieSleutel = zetVersie(knop.dataset.versie);
      const term = $('zoek') ? $('zoek').value : '';
      teken();
      if (term && $('zoek')) { $('zoek').value = term; $('lijst').innerHTML = lijstHtml(term); }
    };
  }
}

(async () => {
  const site = await laadSite().catch(() => ({}));
  merknaam(site.titel);
  $('voet').innerHTML = markdown(site.footer || '');

  try {
    lijst = await laadLijst('aanvallen');
    // De dex mag ontbreken; dan staan de soorten er zonder sprite.
    dex = await laadDex().catch(() => null);
  } catch (err) {
    console.error(err);
    $('pagina').innerHTML = `<a class="terug" href="index.html">← Terug naar de projecten</a>
      <div class="fout-blok"><h1>Aanvallen nog niet beschikbaar</h1>
      <p>Zodra een vertaling is afgerond, verschijnen ze hier.</p></div>`;
    return;
  }

  teken();
})();
