// Seznam změn v aplikaci, jak ho vidí uživatel (O aplikaci → Co je nového). Nejnovější nahoře.
// Při každé změně, kterou uživatel pozná, přidej položku k dnešnímu datu (nebo nový den navrch).
// Verze aplikace je datum nejnovějšího dne a počet jeho položek (2026-11-28#3): když se změní,
// aplikace upozorní na novinky, i když přibude jen položka ke dni, který už v seznamu je.

export const CHANGES = [
  {
    date: '2026-12-26',
    items: [
      'Oprava: klepnutí na už vybraný zápas <b>nesmaže sestavy a výsledky</b>. Před změnou zápasu, družstva nebo soutěže se aplikace zeptá a změna počtu šachovnic výsledky nechá.',
      'Oprava: když upravíš zápis otevřený <b>z archivu</b>, aplikace se před jeho zahozením zeptá.',
      'Oprava: stažené soupisky zůstanou v zařízení i po aktualizaci aplikace, takže jsou dál <b>bez internetu</b>.',
      'Oprava: při změně zápasu, družstva nebo soutěže se smažou i <b>podpisy</b>, aby nezůstaly v zápisu jiného zápasu.',
      'Oprava: k vlastní soutěži jde doplnit <b>rozlosování i z uložené stránky</b> (.html) a soutěž nejde přidat bez počtu šachovnic.',
      'Bezpečnost: ze souboru <b>s profilem</b> se z vlastních soutěží načtou jen platné údaje, upravený soubor už nemůže v aplikaci spustit cizí kód.',
    ],
  },
  {
    date: '2026-12-06',
    items: [
      'Oprava: v prohlížeči <b>Brave</b> aplikace hlásila, že nejde uložit obrázek zápisu, a PDF nešlo stáhnout. Drobný šum, který Brave do obrázku přidává kvůli ochraně proti sledování, už nevadí. Když Brave čtení opravdu blokuje, aplikace poradí, jak to v něm povolit.',
    ],
  },
  {
    date: '2026-12-04',
    items: [
      '<b>Odeslání e-mailem:</b> adresa řídicího soutěže se doplní sama ze stránky soutěže na chess.cz a do <b>kopie</b> se doplní e-maily kapitánů domácích i hostů (ze stránek družstev na chess.cz). Ručně změněné adresy si aplikace pamatuje.',
    ],
  },
  {
    date: '2026-12-02',
    items: [
      '<b>Můj profil:</b> vybrané kraje jsou vidět jako štítky, celý seznam krajů se rozbalí tlačítkem Změnit.',
      'Na nejmenších telefonech (iPhone SE) se stránka už neposouvá do strany a otevřený výběr výsledku se sám posune nad lištu dole.',
      'Okno s QR kódem pro podpis na telefonu se vejde celé i na nižší monitor.',
      '<b>Výsledky nezmizí omylem:</b> když změna sestavy posune hráče a smaže tím zadané výsledky, aplikace to napíše a nabídne <b>Vrátit</b>. Vrátit jde i smazaný podpis.',
      '<b>Hledání soutěže:</b> nad výběrem soutěže je pole, kam stačí napsat třeba „kp ii b jm“ nebo „přebor ústecký“.',
      '<b>Výstup na telefonu:</b> tlačítka Stáhnout PDF a Odeslat jsou dole na dosah palce, loga jsou sbalená (rozbalí se klepnutím).',
      'Nižší hlavička na telefonu, víc místa pro zápis. Krok, kterým už jsi prošel a něco v něm chybí, má v liště červený vykřičník.',
      'Rychlejší první spuštění na mobilních datech a lepší kontrast šedého a zeleného textu.',
      '<b>Hotové kroky mají fajfku:</b> v liště nahoře je u kroku zelené ✓, když v něm nic nechybí, takže je hned vidět, kde ještě něco doplnit.',
      'Na telefonu je tlačítko <b>Pokračovat</b> pořád dole na dosah palce, není potřeba posouvat na konec stránky.',
      '<b>Sestavy na telefonu:</b> Elo je pod jménem hráče, jména se vejdou na jeden řádek a soupiska je kratší.',
      'Soupisku a šachovnice jde ovládat i klávesnicí (Tab, Enter nebo mezerník).',
      'U log ve Výstupu je na telefonu vidět celý název družstva.',
      '<b>Výsledky bez sestav:</b> když ještě nejsou vybrané sestavy, krok Výsledky to napíše a nabídne přechod na Sestavy, místo osmi neobsazených šachovnic a „konečné remízy“.',
      'Jednotné ikony v menu, u podpisů a u celé obrazovky místo barevných emoji, které vypadaly na každém zařízení jinak.',
      '<b>Zápas:</b> ruční zadání družstev (když zápas není v rozlosování) je pod seznamem zápasů, ne jako samostatná karta.',
      '<b>Kontrola zápisu</b> ve Výstupu je rozdělená podle kroků: u každého kroku je, co v něm chybí (nejdřív to, co je nutné opravit), a jedno tlačítko Opravit. Nahoře je souhrn a chybějící podpisy a kapitáni jsou v jednom řádku.',
    ],
  },
  {
    date: '2026-12-01',
    items: [
      '<b>Podpis v samostatném okně:</b> v kroku Závěr a podpisy klepneš na rámeček a podepíšeš se v okně, které se otevře. Stránka se na telefonu už nezasekává o podpisová pole a nevzniknou v nich čáry navíc.',
      'Na telefonu je v liště kroků u každého čísla i krátký název (Zápas, Sestavy, Výsledky, Podpisy, Výstup).',
      '<b>Sestavy:</b> po výběru celé sestavy se soupiska sbalí a sestava je hned vidět. Typy hráčů (K, ZK, H, V, C) mají vysvětlivky.',
      '<b>Výsledky:</b> jméno hráče se na telefonu vejde celé (na dva řádky), Elo je krátce jako v sestavě a nápověda je nad šachovnicemi.',
      '<b>Výstup:</b> náhled zápisu je na telefonu hned za kontrolou, před tlačítky pro stažení.',
      'V nabídce soutěží je u krajských soutěží zkratka kraje, takže se „KP – Krajský přebor“ různých krajů nepletou.',
      'Čitelnější hlavní tlačítka v tmavém režimu, větší popisky polí a větší tlačítka pro prst. Na celé obrazovce jsou nad šachovnicemi popisky sloupců (šach., poř.).',
    ],
  },
  {
    date: '2026-11-30',
    items: [
      '<b>Svazový originál:</b> zápis jde vytvořit i přesně ve vzhledu formuláře ŠSČR „Zápis o konaném šachovém utkání“ s vepsanými údaji a podpisy. V kroku Výstup si vybereš vzhled pro náhled, PDF, obrázek i e-mail.',
      '<b>Oblíbený vzhled zápisu</b> si nastavíš v Mém profilu, u jednotlivého zápisu ho jde v kroku Výstup změnit. Záloha profilu ho přenese na jiné zařízení.',
      '<b>Hledání hráče v LOK:</b> hráče, který na soupisce chybí, najdeš podle příjmení nebo čísla LOK. Aplikace ukáže oddíl, ročník a Elo a vyplní jméno, Elo i číslo LOK.',
      'U rozhodčího jde zapsat i <b>e-mail</b>, jak to chce svazový formulář.',
      'Svazový originál se vyplňuje tak, jak jsou lidé zvyklí: soutěž a skupina zvlášť (KP II, B), sezóna krátce, u hráče pořadí na soupisce, jméno a Elo (bez čísla LOK a typu hráče), u neobsazené šachovnice pomlčka.',
    ],
  },
  {
    date: '2026-11-28',
    items: [
      '<b>Hrací místnost se doplní sama</b> podle stránky domácího družstva na chess.cz. Když vybereš jiný zápas, vymění se za místnost nového domácího družstva.',
      'Hrací místnost, kterou přepíšeš, si zařízení u družstva zapamatuje a příště ji nabídne místo té z chess.cz.',
      '<b>Partie v PGN:</b> v kroku Výstup tlačítko <b>Stáhnout partie (PGN)</b>. Barvy se střídají podle soutěžního řádu (domácí na 1. šachovnici bílými, na 2. černými…), texty jsou bez diakritiky a uvozovek. Kontumace se nehrály, v PGN nejsou.',
      'Nový <b>Můj profil</b> v menu: víc krajů najednou, <b>oblíbené soutěže</b> úplně nahoře v nabídce, <b>moje družstva</b>, loga a můj podpis.',
      'Hvězdičkou ☆ u soutěže ji přidáš do oblíbených, u družstva ho označíš jako svoje. Po výběru kola se zápas tvého družstva vybere sám.',
      'Loga družstev můžou být v novém zápisu zapnutá vždy, jen u tvého družstva, nebo nikdy.',
      '<b>Vložit můj podpis:</b> jednou se podepíšeš v profilu a v kroku Závěr a podpisy podpis vložíš jedním klepnutím, i se jménem.',
      'Profil jde stáhnout do souboru i s logy a nastavením a nahrát na jiném zařízení. Podpis se přidá jen po zaškrtnutí.',
    ],
  },
  {
    date: '2026-11-27',
    items: [
      'Nová sekce <b>O aplikaci</b> v menu: návod krok za krokem, seznam změn a informace o aplikaci. Po aktualizaci aplikace upozorní, že má novinky.',
      'Hráči na soupiskách mají <b>aktuální Elo</b> (národní i FIDE) z listiny LOK, ne Elo z přihlášek na začátku soutěže.',
      'Soutěže, ke kterým svaz ještě nezveřejnil soupisky (třeba finále MČR mládeže), jsou v nabídce dole ve skupině <b>Zatím bez soupisek</b>. Soupisky se doplní samy.',
      'Kraj, který pro sezónu zatím nemá na chess.cz žádné soutěže (Praha hraje v kalendářním roce), to v zápisu i v Nastavení vysvětlí. Soutěže zveřejněné během sezóny přibudou samy.',
      'Když se rozpracovaný zápis nevejde do úložiště zařízení, objeví se výrazné upozornění s odkazem do archivu.',
      'Podpisy fungují správně i po otočení tabletu nebo změně velikosti okna.',
      'Při prvním uložení do archivu aplikace požádá prohlížeč, aby její data nemazal. Nápověda upozorňuje, jak je to na iPhonu a iPadu.',
      'Ikony pro plochu iPhonu a pro instalaci na Androidu.',
    ],
  },
  {
    date: '2026-11-16',
    items: [
      '<b>Podpis na telefonu přes QR kód:</b> na počítači se v kroku Závěr a podpisy ukáže QR kód, telefon otevře stejný zápis rovnou u podpisů.',
      'Aplikace se po stažení nové verze sama obnoví, nebo nabídne tlačítko <b>Načíst</b>, aby se nepřerušila rozdělaná práce.',
      '<b>Soutěže z celé republiky</b> (přes 100) přímo ze stránek svazu chess.cz: jména s diakritikou, národní Elo i Elo FIDE, typy hráčů.',
      'Nabídka soutěží po skupinách (celostátní, mládež, kraje) od nejvyšší soutěže, s jednotnými zkratkami. V Nastavení jde vybrat <b>Můj kraj</b>.',
      'Ukončené soutěže jsou v nabídce dole, zápis z nich jde pořád dodělat.',
      'Soupisky se stahují jen pro vybranou soutěž. S nastaveným krajem si je aplikace stáhne předem, takže v hrací místnosti funguje i bez internetu.',
    ],
  },
  {
    date: '2026-11-15',
    items: [
      'Oprava: v PDF byla někdy místo zápisu jen zelená plocha. Stránky se teď ukládají bez ztráty kvality.',
      'Prohlížeč, který kvůli ochraně proti sledování blokuje čtení obrázku (třeba LibreWolf), aplikace pozná a poradí, co povolit.',
    ],
  },
  {
    date: '2026-11-12',
    items: [
      '<b>Loga v zápisu:</b> Šachový svaz ČR, krajský svaz a loga obou družstev. Každé jde vypnout.',
      '<b>Odeslání zápisu e-mailem:</b> na tabletu a telefonu s PDF v příloze, na počítači přes poštovní program. Adresa se pamatuje pro každou soutěž.',
      'Dvě zobrazení: <b>Počítač</b> a <b>Tablet a mobil</b>. Aplikace vybere samo podle zařízení, přepnout jde v Nastavení.',
      'Menu v hlavičce: nový zápis, archiv, nastavení, nápověda a ochrana osobních údajů.',
      '<b>Nastavení:</b> funkce, které nepotřebuješ pokaždé, jde vypnout a zápis je pak jednodušší.',
      '<b>Archiv</b> se zálohou do souboru a nahráním zpátky (i na jiném zařízení), upozornění na staré zápisy.',
    ],
  },
  {
    date: '2026-11-03',
    items: [
      'Průběh utkání na celou obrazovku se přizpůsobí i velkému monitoru: písmo roste s obrazovkou, osm šachovnic se vejde bez posouvání.',
      'Rozhodčím může být kterýkoli hráč ze soupisky, jméno jde dál i napsat.',
      'Tlačítko <b>Celá obrazovka</b> přímo u skóre.',
      'Oprava: po aktualizaci se někdy ještě načetla stará verze aplikace.',
    ],
  },
  {
    date: '2026-11-02',
    items: [
      'Zápis v pěti krocích: zápas, sestavy, výsledky, závěr a podpisy, výstup do PDF a obrázku.',
      'Soupisky a rozlosování se obnovují samy každý pátek.',
      'Výsledky jako přehled utkání: klepnutím na šachovnici se zadá výsledek, na telefon se vejde celé utkání.',
      'Průběh utkání na celou obrazovku podle papírového zápisu a přepínání na celý zápis.',
      'Kontrola zápisu rozdělená na nutné opravy a doporučení, s odkazem na krok, kde se chyba opraví.',
      'Počet šachovnic jde v zápisu změnit. Limit hostů, volných hráčů a cizinců je jen upozornění.',
      'Přidání vlastní soutěže z chess-results ve třech krocích.',
    ],
  },
];

/** Verze aplikace: datum posledních změn a počet jejich položek (RRRR-MM-DD#N). */
export const VERSION = `${CHANGES[0].date}#${CHANGES[0].items.length}`;

/** Den seznamu změn, který uživatel s naposledy viděnou verzí ještě neviděl (celý nebo jeho nové položky). */
export function isNew(day, seen) {
  if (!seen) return false;
  const [date, count] = String(seen).split('#');
  if (day.date !== date) return day.date > date;
  // starší verze bez počtu položek: přibývat mohlo jen u nejnovějšího dne
  return count === undefined ? day === CHANGES[0] : day.items.length > Number(count);
}

/** Datum ve tvaru 27. 11. 2026. */
export function fmtChangeDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d}. ${m}. ${y}`;
}

/** Dny se změnami novějšími než naposledy viděná verze (prázdné, když uživatel vše viděl). */
export const newerThan = (seen) => CHANGES.filter((c) => !seen || isNew(c, seen));
