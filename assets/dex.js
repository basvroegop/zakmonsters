// Wat de Pokédex en de aanvallenpagina delen: de sprites uit de atlas en de regel waarmee een
// soort in een lijst staat. Beide pagina's tonen dezelfde lijst — op de dex alle 251, op een
// aanvalspagina wie hem leert — en dan hoort dat er ook hetzelfde uit te zien.

import { esc } from './content.js';

// De spelsprites zitten in één atlas per repo (content/sprites/<repo>.png): alle beestjes naast
// elkaar, 16 per rij. cms/pokedex.js zet per soort het vaknummer in de dexdata; hier schuiven we
// de atlas met background-position naar het juiste vak. Eén plaatje voor de hele dex, dus na het
// eerste sprite kost er geen enkele nog verkeer.
export const bronnenVan = (dex) => (dex && dex.sprites) || [];

export function spriteHtml(dex, soort, bron, schaal, klasse = '') {
  const vak = (soort.vakken || {})[bron.sleutel];
  if (vak === undefined) return '';
  const zijde = bron.grootte * schaal;
  const x = (vak % bron.kolommen) * zijde;
  const y = Math.floor(vak / bron.kolommen) * zijde;
  return `<span class="sprite${klasse ? ` ${klasse}` : ''}" aria-hidden="true" style="
      width:${zijde}px;height:${zijde}px;
      background-image:url('content/sprites/${esc(bron.bestand)}');
      background-position:-${x}px -${y}px;background-size:${bron.kolommen * zijde}px auto;"></span>`;
}

// Het kleine sprite naast een naam: in de lijst altijd de eerste versie, want dat is het spel
// van deze dex zelf. Een keuze voor Goud of Zilver elders op de pagina verandert daar niets aan
// — anders zouden 251 lijstregels van uitvoering wisselen omdat je één sprite wilde vergelijken.
//
// Alleen waar je naar een Gen 1-versie kijkt (de evolutielijn, wie een Gen 1-aanval leert) geeft
// de pagina die versie mee: daar hoort Rood/Blauw bij Rood/Blauw. Heeft een soort in die versie
// geen sprite, dan valt hij terug op de eerste.
export function kleinSprite(dex, soort, voorkeur) {
  const eerste = bronnenVan(dex)[0];
  const bron = voorkeur && (soort.vakken || {})[voorkeur.sleutel] !== undefined ? voorkeur : eerste;
  return bron ? spriteHtml(dex, soort, bron, 1, 'sprite--klein') : '';
}

// ---- Spelversie ----
// Rood/Blauw, Geel, Kristal, Goud of Zilver: één keuze voor de hele site. Kies je op de dex
// voor Geel en klik je door naar een aanval, dan hoort die pagina ook over Geel te gaan. Zonder
// geheugen sprong hij bij elke klik terug naar Kristal — precies wanneer je aan het vergelijken
// bent. `?versie=geel` in de URL wint (zo kun je een link delen) en wordt meteen onthouden.
const VERSIE_SLEUTEL = 'dexsprite';

export function zetVersie(sleutel) {
  try { localStorage.setItem(VERSIE_SLEUTEL, sleutel); } catch { /* privémodus */ }
  return sleutel;
}

export function versieKeuze() {
  const p = new URLSearchParams(location.search);
  if (p.get('versie')) return zetVersie(p.get('versie'));
  try { return localStorage.getItem(VERSIE_SLEUTEL); } catch { return null; }
}

// De aanvallen en voorwerpen staan per spel in een eigen lijst: Kristal in de hoofdlijst,
// Rood/Blauw, Geel en Goud/Zilver elk in `versies`. Goud en Zilver delen één lijst; `sleutels`
// zegt welke keuzes (de knoppen Goud en Zilver in de dex) erop uitkomen.
export function actieveVersie(data, veld, sleutel) {
  const v = ((data && data.versies) || [])
    .find((x) => x.sleutel === sleutel || (x.sleutels || []).includes(sleutel));
  if (v) return { sleutel: v.sleutel, label: v.label, generatie: v.generatie || 1, hoofd: false, lijst: v[veld] || [], bron: v };
  const hoofd = (data && data.versie) || {};
  return { sleutel: hoofd.sleutel, label: hoofd.label, generatie: 2, hoofd: true, lijst: (data && data[veld]) || [], bron: data };
}

// Zoek iets op in de lijst van de gekozen versie: op zijn adres of zijn constante. Staat het
// adres alleen in een andere versie (je wisselt op de pagina van een Gen 1-voorwerp naar
// Kristal), dan via de constante van dat ding alsnog in de gekozen lijst.
export function zoekIn(data, veld, sleutel, gezocht) {
  const actief = actieveVersie(data, veld, sleutel);
  const raak = (lijst) => lijst.find((x) => x.const === gezocht || x.pad === gezocht);
  const hier = raak(actief.lijst);
  if (hier) return hier;
  for (const lijst of [data[veld] || [], ...((data.versies || []).map((v) => v[veld] || []))]) {
    const elders = raak(lijst);
    if (elders) return actief.lijst.find((x) => x.const === elders.const) || null;
  }
  return null;
}

// De knoppen om tussen de versies te wisselen, in de volgorde waarin de spellen uitkwamen:
// Rood/Blauw, Geel, Goud/Zilver, Kristal. Zonder andere versies in de gegevens is er niets te
// kiezen en blijft het leeg.
export function versieKnoppen(data, actief) {
  const versies = (data && data.versies) || [];
  if (!versies.length || !data.versie) return '';
  const knop = (v) => `<button class="wisselknop${v.sleutel === actief ? ' is-actief' : ''}"
      data-versie="${esc(v.sleutel)}" role="tab" aria-selected="${v.sleutel === actief}">${esc(v.label)}</button>`;
  const gen1 = versies.filter((v) => (v.generatie || 1) === 1);
  const gen2 = versies.filter((v) => (v.generatie || 1) !== 1);
  return `<div class="wissel wissel--klein" role="tablist" aria-label="Spelversie">
      ${[...gen1, ...gen2, data.versie].map(knop).join('')}
    </div>`;
}

// De typetags. De naam komt uit de vertaling (IJS, VUUR), de kleur uit het type-id van het spel
// zelf — zo houdt een herziene term dezelfde kleur. Een onbekend type valt terug op grijs.
export function typenHtml(soort) {
  return (soort.typen || []).map((t) => {
    const naam = typeof t === 'string' ? t : t.naam;
    const sleutel = typeof t === 'string' ? '' : t.soort;
    return `<span class="type${sleutel ? ` type--${esc(sleutel)}` : ''}">${esc(String(naam).toLowerCase())}</span>`;
  }).join('');
}

export const nummer = (n) => String(n).padStart(3, '0');

// ---- Speciale Editie ----
// De keuze geldt voor de hele site: klik je vanaf de dexpagina van KNOPSAURUS door naar een
// aanval, dan hoort die pagina ook de namen van de Speciale Editie te tonen. Vandaar één plek
// waar het antwoord vandaan komt: `?se=1` in de URL als die er staat (zo kun je een link delen),
// anders wat de bezoeker eerder koos.
const SE_SLEUTEL = 'editie';

export function zetSe(aan) {
  try { localStorage.setItem(SE_SLEUTEL, aan ? '1' : '0'); } catch { /* privémodus */ }
  return aan;
}

export function seActief() {
  const p = new URLSearchParams(location.search);
  // Staat het in de URL, dan onthouden we dat meteen: wie op een gedeelde link naar de Speciale
  // Editie binnenkomt, blijft daarin doorklikken zonder het opnieuw aan te zetten.
  if (p.has('se')) return zetSe(p.get('se') === '1');
  try { return localStorage.getItem(SE_SLEUTEL) === '1'; } catch { return false; }
}

// De naam die bij de gekozen uitvoering hoort. Heeft een soort in de editie geen eigen naam,
// dan blijft het de gewone.
export const naamVoor = (iets, se) => (se && iets && iets.naamSe ? iets.naamSe : (iets || {}).naam);

// Eén regel in een soortenlijst: sprite, nummer, naam en de typen. `bij` is wat er nog achter
// mag (het level waarop een aanval geleerd wordt); met `metNummer: false` blijft het dexnummer
// weg — op een aanvalspagina zegt het level meer dan het nummer.
export function dexRegelHtml(dex, soort, { naam, href, bij = '', metNummer = true, bron = null } = {}) {
  const voor = metNummer ? nummer(soort.nr) : '';
  return `<a class="dexknop" href="${esc(href || `pokedex.html?nr=${soort.nr}`)}">
      ${kleinSprite(dex, soort, bron)}
      <span class="dexregel">
        ${voor || bij ? `<span class="dexnr">${voor}${bij
          ? `${voor ? ' ' : ''}<span class="dexbij">${esc(bij)}</span>` : ''}</span>` : ''}
        <span class="dexnaam">${esc(naam || soort.naam)}</span>
        <span class="dextypen">${typenHtml(soort)}</span>
      </span>
    </a>`;
}

// ---- Adressen ----
// Elke Pokémon, aanval en voorwerp heeft een eigen adres: /dex/knopsaurus/, /aanvallen/tackle/,
// /voorwerpen/hyperbal/. Die mappen maakt site/bouw.js bij het publiceren; daar zet hij ook
// `mooieUrls` aan. Zolang dat niet zo is (lokaal bekijken, de voorvertoning in het CMS) blijven
// het gewone vraagtekens — dan bestaan die mappen namelijk niet.
export const mooieUrls = () => typeof window !== 'undefined' && !!window.__mooieUrls;

// Het pad van een soort, aanval of voorwerp staat in de gegevens zelf (cms/pokedex.js rekent het
// uit, en lost daar meteen op dat twee dingen hetzelfde kunnen heten). Hier alleen nog de vraag:
// het mooie adres of de vraagteken-URL?
const metSe = (url, se) => (se ? `${url}${url.includes('?') ? '&' : '?'}se=1` : url);

export const dexUrl = (soort, se) => metSe(mooieUrls() && soort.pad
  ? `/dex/${soort.pad}/` : `pokedex.html?nr=${soort.nr}`, se);
export const aanvalUrl = (aanval, se) => metSe(mooieUrls() && aanval.pad
  ? `/aanvallen/${aanval.pad}/` : `aanvallen.html?a=${encodeURIComponent(aanval.const)}`, se);
export const voorwerpUrl = (voorwerp, se) => metSe(mooieUrls() && voorwerp.pad
  ? `/voorwerpen/${voorwerp.pad}/` : `voorwerpen.html?v=${encodeURIComponent(voorwerp.const)}`, se);

// Waar de pagina zelf over gaat. Op een eigen adres zet bouw.js dat in de pagina; anders staat
// het in de zoekbalk (?nr=, ?a=, ?v=).
export const gevraagd = (param) => (typeof window !== 'undefined' && window.__entiteit)
  || new URLSearchParams(location.search).get(param) || '';

// De gegevens van het eerste (en enige) afgeronde project: de dex, de aanvallen of de
// voorwerpen. Elke pagina heeft er minstens één nodig, en soms een tweede om ergens naartoe te
// kunnen linken.
export async function laadLijst(map) {
  const index = await (await fetch(`content/${map}/index.json`, { cache: 'no-cache' })).json();
  const eerste = (index.dexen || [])[0];
  if (!eerste) throw new Error(`geen ${map}`);
  return (await fetch(`content/${map}/${eerste.project}.json`, { cache: 'no-cache' })).json();
}

export const laadDex = () => laadLijst('pokedex');
