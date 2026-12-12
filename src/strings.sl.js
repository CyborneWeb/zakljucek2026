/**
 * All user-facing Slovenian UI strings and pluralization helpers.
 * Language: slovenščina (natural, informal-but-polite, neutral imperative).
 */

/**
 * Format a count with proper Slovenian singular / dual / plural forms.
 * Rules (CLDR sl):
 *   n % 100 === 1 -> one (1 član, 101 član)
 *   n % 100 === 2 -> two (2 člana, 102 člana)
 *   n % 100 === 3 or 4 -> few (3 člani, 4 člani)
 *   otherwise -> other (0 članov, 5 članov, 11 članov, 21 članov)
 *
 * For non-integer values (e.g. 0.5, 1.5), pass an optional 5th decimalForm (e.g. 'točke')
 * or it falls back to `few`.
 *
 * @param {number} count
 * @param {[string, string, string, string, string?]} forms - [one, two, few, other, decimal?]
 * @returns {string}
 */
export function pluralWord(count, forms) {
  const abs = Math.abs(Number(count) || 0);
  if (!Number.isInteger(abs)) {
    return forms[4] ?? forms[2];
  }
  const mod100 = abs % 100;
  if (mod100 === 1) return forms[0];
  if (mod100 === 2) return forms[1];
  if (mod100 === 3 || mod100 === 4) return forms[2];
  return forms[3];
}

/**
 * Format number + Slovenian pluralized noun (e.g. "3 člani", "5 tekem").
 * @param {number} count
 * @param {[string, string, string, string, string?]} forms
 * @returns {string}
 */
export function formatCount(count, forms) {
  return `${formatNumberSl(count)} ${pluralWord(count, forms)}`;
}

/**
 * Format numbers using Slovenian decimal comma where needed.
 * @param {number} value
 * @returns {string}
 */
export function formatNumberSl(value) {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 100) / 100;
  return String(rounded).replace('.', ',');
}

export const PLURALS = {
  member: ['član', 'člana', 'člani', 'članov'],
  group: ['skupina', 'skupini', 'skupine', 'skupin'],
  game: ['igra', 'igri', 'igre', 'iger'],
  match: ['tekma', 'tekmi', 'tekme', 'tekem'],
  playedMatch: ['odigrana tekma', 'odigrani tekmi', 'odigrane tekme', 'odigranih tekem'],
  spectator: ['gledalec', 'gledalca', 'gledalci', 'gledalcev'],
  round: ['runda', 'rundi', 'runde', 'rund'],
  openSlot: ['prosto mesto', 'prosti mesti', 'prosta mesta', 'prostih mest'],
  point: ['točka', 'točki', 'točke', 'točk', 'točke'],
  vote: ['glas', 'glasova', 'glasovi', 'glasov'],
  win: ['zmaga', 'zmagi', 'zmage', 'zmag'],
  draw: ['izenačenje', 'izenačenji', 'izenačenja', 'izenačenj'],
  tournament: ['turnir', 'turnirja', 'turnirji', 'turnirjev'],
  team: ['ekipa', 'ekipi', 'ekipe', 'ekip'],
};

export const STRINGS = {
  app: {
    title: 'PGD Trebija organizator',
    subtitle: 'PGD Trebija',
    defaultTournamentName: 'Zaključek operative 2026',
    logoAlt: 'Znak PGD Trebija',
    skipToContent: 'Preskoči na vsebino',
  },

  steps: {
    navLabel: 'Koraki turnirja',
    members: 'Člani',
    games: 'Igre',
    groups: 'Skupine',
    tournament: 'Turnir',
    results: 'Rezultati',
  },

  stepHints: {
    needMembersForGroups: 'Za sestavo skupin dodaj vsaj 2 člana.',
    needLockedGroupsForTournament: 'Najprej zakleni skupine in dodaj vsaj 1 igro.',
    needGamesForTournament: 'Dodaj vsaj 1 igro za začetek turnirja.',
  },

  header: {
    share: 'Deli',
    openMenu: 'Meni',
    closeMenu: 'Zapri',
    installApp: 'Namesti aplikacijo',
    installDialogTitle: 'Namestitev aplikacije',
    installIosInstructions: 'V Safariju tapni »Deli« in izberi »Dodaj na začetni zaslon«.',
    installBrowserInstructions: 'V meniju brskalnika izberi »Namesti aplikacijo« ali »Dodaj na začetni zaslon«.',
    sharingLive: 'Deljenje v živo',
    settings: 'Nastavitve',
    joinSpectator: 'Pridruži se kot gledalec',
    leaveSpectator: 'Zapusti ogled',
    readOnlyBadge: 'Samo za ogled',
    snapshotBanner: (time) => `Posnetek stanja ob ${time}`,
    resumeShareBanner: (code) => `Prejšnje deljenje v živo (koda ${code}) je bilo prekinjeno ob osvežitvi strani.`,
    resumeShareBtn: 'Nadaljuj deljenje',
    dismissResumeBtn: 'Opusti',
    switchToLight: 'Preklopi na svetlo temo',
    switchToDark: 'Preklopi na temno temo',
    enterFullscreen: 'Celozaslonski način',
    exitFullscreen: 'Zapusti celozaslonski način',
    tvMode: 'TV način',
    tvModeTitle: 'Celozaslonski TV način (samodejno vrtenje lestvice in iger)',
    fullscreenIosHint: 'Za pravi celozaslonski način na iOS uporabi »Dodaj na začetni zaslon«.',
  },

  members: {
    title: 'Člani',
    description: 'Dodaj vse udeležence večera. Imena morajo biti edinstvena.',
    presetLegend: 'Izberi člane s seznama',
    searchLabel: 'Išči člane',
    searchPlaceholder: 'Išči po imenu …',
    filterLabel: 'Filtriraj seznam članov',
    filterAll: (count) => `Vsi (${count})`,
    filterChecked: (count) => `Izbrani (${count})`,
    filterUnchecked: (count) => `Neizbrani (${count})`,
    noSearchResults: 'Ni najdenih članov.',
    noCheckedResults: 'Noben član s seznama še ni izbran.',
    noUncheckedResults: 'Vsi člani s seznama so že izbrani.',
    inputLabel: 'Ime člana',
    inputPlaceholder: 'Ime & Priimek člana',
    addButton: 'Dodaj člana',
    editButton: 'Uredi',
    saveButton: 'Shrani',
    cancelButton: 'Prekliči',
    removeButton: 'Odstrani',
    sortAlpha: 'Uredi po abecedi',
    emptyState: 'Še ni dodanih članov. Dodaj prvega zgoraj.',
    errorEmpty: 'Vnesi ime člana.',
    errorDuplicate: 'Član s tem imenom je že na seznamu.',
    lockedNotice: 'Skupine so zaklenjene. Obstoječih članov ni mogoče urejati, lahko pa dodaš zamudnika neposredno v obstoječo skupino.',
    nextStep: 'Naprej na igre',
  },

  games: {
    title: 'Igre',
    description: 'Uradne igre turnirja s kratkimi pravili. Več iger lahko poteka hkrati na različnih lokacijah, po želji pa lahko dodaš tudi dodatne igre.',
    inputLabel: 'Ime dodatne igre',
    inputPlaceholder: 'Npr. Pikado, Šnops, Metanje vrvi …',
    addButton: 'Dodaj igro',
    removeButton: 'Odstrani',
    emptyState: 'Še ni dodanih iger. Dodaj igro ali obnovi uradne igre večera.',
    errorEmpty: 'Vnesi ime igre.',
    errorDuplicate: 'Igra s tem imenom je že na seznamu.',
    lockedNotice: 'Turnir že poteka. Odstranitev igre izbriše tudi njene rezultate.',
    confirmRemoveGameTitle: 'Odstrani igro?',
    confirmRemoveGameBody: (name) => `Ali res želiš odstraniti igro »${name}« in vse njene že vpisane rezultate?`,
    nextStep: 'Naprej na skupine',
    officialBadge: 'Uradna igra',
    officialSectionHeading: 'Uradne igre turnirja',
    officialSectionHint: 'Uradne igre vključi ali izključi s kljukico — tako jih lahko kadarkoli znova vklopiš.',
    customSectionHeading: 'Dodatne igre po meri',
    toggleOfficialLabel: (name, active) =>
      active ? `Izključi igro ${name}` : `Vključi igro ${name}`,
    inactiveBadge: 'Izključena',
    showRules: 'Pravila',
    hideRules: 'Skrij pravila',
    roundsBadge: (count) => formatCount(count, PLURALS.round),
    maxRoundsBadge: (count) => `Največ ${formatCount(count, PLURALS.round)}`,
    downloadPdf: 'Pravila za tisk (PDF)',
    downloadStationPostersPdf: 'Plakati za postaje (PDF)',
    generalRulesTitle: 'Splošna pravila turnirja',
    generalRulesPoints: [
      'Igra se po sistemu vsak z vsakim na vseh postajah, ne glede na število ekip.',
      'Brez merjenja časa: vsaka igra ima vnaprej določeno največje število rund, da poteka hitro in se ne vleče v neskončnost.',
      'Pri neenakem številu članov v ekipah imata obe ekipi v posamezni rundi enako število metov (z izmeničnim dopolnjevanjem).',
      'Če po rednih rundah nobena ekipa še nima točke (0 : 0), se začnejo podaljški — zmaga prva ekipa, ki na katerikoli veljaven način osvoji prvo točko. Pri izenačenju s točkami se odigra največ 1 odločilna runda ali pa se zabeleži izenačenje.',
    ],
  },

  officialGameRules: {
    cornhole: {
      name: 'Cornhole',
      badges: ['6 rund', '6–8 m'],
      points: [
        {
          label: 'Postavitev',
          text: 'Dve deski na razdalji 6 do 8 m. V posamezni rundi obe ekipi stojita na isti strani in mečeta proti nasprotni deski.',
        },
        {
          label: 'Trajanje in metanje',
          text: 'Točno 6 rund brez merjenja časa. V eni rundi obe ekipi mečeta z iste strani na isto desko z izmeničnimi meti (A–B–A–B …; vsak član vrže 1 vrečko, pri neenakih ekipah imata obe enako število metov). V naslednji rundi se stran zamenja in vrečke se mečejo z nasprotne deske nazaj proti originalni.',
        },
        {
          label: 'Točkovanje (brez odštevanja)',
          text: 'Vrečka v luknji = 3 točke (velja tudi, če jo potisne naslednja ali pade po odboju od tal). Vrečka na deski = 1 točka (ne sme se dotikati tal). Na tleh = 0 točk.',
        },
        {
          label: 'Zmagovalec',
          text: 'Zmaga ekipa z višjim skupnim seštevkom po 6 rundah. Če po 6 rundah nobena ekipa nima točke (0 : 0), se začnejo podaljški — zmaga prva ekipa, ki osvoji točko na katerikoli veljaven način. Pri izenačenju s točkami se odigra največ 1 odločilna runda ali izenačenje.',
        },
      ],
    },
    'beer-pong': {
      name: 'Beer Pong',
      badges: ['Največ 6 rund', '10 ali 15 kozarcev'],
      points: [
        {
          label: 'Postavitev',
          text: 'Večji trikotnik kozarcev, napolnjenih do 1/4–1/3: 10 kozarcev (4–3–2–1) ali 15 kozarcev (5–4–3–2–1), odvisno od mize.',
        },
        {
          label: 'Trajanje in metanje',
          text: 'Največ 6 rund na ekipo. V vsaki rundi vrže vsak član po 1 žogico (pri neenakih ekipah imata obe ekipi enako število metov na rundo).',
        },
        {
          label: 'Vračanje žogic (Balls back)',
          text: 'Če zadenejo vsi meti ekipe v isti rundi, dobi ekipa žogice nazaj za en bonus met v isti rundi (največ enkrat na rundo).',
        },
        {
          label: 'Način meta (največ 1 odboj)',
          text: 'Igralec se sam odloči, ali vrže žogico naravnost ali z odbojem od mize — zadetek vedno šteje 1 kozarec (brez blokiranja). Dovoljen je največ 1 odboj; če se žogica odbije večkrat, se šteje kot 0 točk in kozarca se ne umakne.',
        },
        {
          label: 'Hitra pravila in zmagovalec',
          text: 'Brez preurejanja kozarcev (re-rack); zadeti kozarec se takoj umakne in spije izmenično. Zmaga ekipa, ki prva počisti vse kozarce ali jih ima po 6 rundah več. Če po 6 rundah ni zadet noben kozarec (0 : 0), se začnejo podaljški — zmaga prva ekipa, ki zadene prvi kozarec (pri izenačenju z zadetki največ 1 odločilna runda ali izenačenje).',
        },
      ],
    },
    'kegljanje-s-cevjo': {
      name: 'Kegljanje',
      badges: ['3 runde', '8–10 m'],
      points: [
        {
          label: 'Postavitev',
          text: '6 plastenk (do 1/4 polnih z vodo ali peskom) v trikotniku (3–2–1) na razdalji 8 do 10 m od štartne črte. Na štartu sta pripravljeni 2 dvojno zviti C-cevi.',
        },
        {
          label: 'Trajanje in hitra menjava',
          text: 'Točno 3 runde (po 1 met na ekipo v rundi; ekipi se izmenjujeta, člani pa se pri metih menjavajo). Po metu se plastenke poberejo in cev navije, medtem ko naslednja ekipa že meče z drugo cevjo.',
        },
        {
          label: 'Način meta',
          text: 'Gasilec prime dvojno zvito C-cev za obe spojki in zviti del z zamahom zaluča naprej po tleh, da se cev razvije proti plastenkam.',
        },
        {
          label: 'Točkovanje in zmagovalec',
          text: 'Vsaka podrta plastenka = 1 točka. Strike (vseh 6 podrtih z enim metom) = 6 + 2 bonus = 8 točk. Zmaga višji seštevek po 3 rundah. Če po 3 rundah nobena ekipa nima točke (0 : 0), se začnejo podaljški — zmaga prva ekipa, ki podre prvo plastenko (pri izenačenju s točkami največ 1 odločilna runda ali izenačenje).',
        },
      ],
    },
    'metanje-vrvi': {
      name: 'Metanje reševalne vrvi',
      badges: ['3 runde', '10–12 m', 'Tarča Ø 3 m'],
      points: [
        {
          label: 'Postavitev in oprema',
          text: 'Tarča na tleh (premer cca. 3 m s tremi krogi) na razdalji 10 do 12 m od štartne črte. Uporablja se gasilska reševalna vrv v vreči (metalka / throw bag).',
        },
        {
          label: 'Trajanje in način meta',
          text: 'Točno 3 runde brez merjenja časa; v vsaki rundi ima vsak član ekipe 1 met (pri neenakih ekipah enako število metov na ekipo). Gasilec zaluča vrečo proti tarči, konec vrvi pa obdrži v roki.',
        },
        {
          label: 'Točkovanje (vse se sešteva)',
          text: 'Center = 5 točk, srednji krog = 3 točke, zunanji krog = 1 točka, izven tarče = 0 točk. Šteje se samo končni položaj vreče — v kateri coni leži večina vreče, tista cona velja.',
        },
        {
          label: 'Hitra menjava in zmagovalec',
          text: 'Po metu član potegne vrv nazaj in jo hitro pospravi v vrečo (ali uporabi drugo pripravljeno vrečo). Zmaga višji seštevek po 3 rundah. Če po 3 rundah nobena ekipa nima točke (0 : 0), se začnejo podaljški — zmaga prva ekipa, ki osvoji prvo točko (pri izenačenju s točkami največ 1 odločilna runda ali izenačenje).',
        },
      ],
    },
  },

  groups: {
    title: 'Skupine',
    description: 'Določi velikost skupin, naključno razporedi člane in po potrebi ročno prestavi posameznike.',
    groupSizeLabel: 'Velikost skupine',
    leftoverLabel: 'Preostali člani',
    leftoverExtra: 'Ustvari dodatno manjšo skupino',
    leftoverDistribute: 'Razporedi preostale v obstoječe skupine',
    generateButton: 'Naključno sestavi skupine',
    reshuffleButton: 'Ponovno premešaj',
    skipAnimation: 'Preskoči animacijo',
    revealingGroupsStatus: (shown, total) => `Skupina ${shown} / ${total}`,
    revealingNowBadge: 'Nova ekipa',
    revealingCompleteBadge: 'Ekipa sestavljena!',
    shufflingPoolTitle: 'Mešanje članov …',
    dealingStatus: (dealt, total) => `Razdeljevanje: ${dealt} / ${total}`,
    lockButton: 'Zakleni skupine in začni turnir',
    unlockButton: 'Odkleni skupine',
    lockedBadge: 'Skupine so zaklenjene',
    editGroupNameLabel: 'Ime skupine',
    renameGroupButton: 'Preimenuj skupino',
    renameGroupTitle: 'Preimenuj skupino',
    renameGroupLabel: 'Novo ime skupine',
    renameGroupMembersLabel: 'Člani skupine',
    renameGroupPreserveHint:
      'Vse dosedanje točke, odigrane tekme, bonusi in napredek skupine se samodejno ohranijo.',
    renameGroupErrorEmpty: 'Vnesi ime skupine.',
    renameGroupErrorDuplicate: 'Skupina s tem imenom že obstaja.',
    renameGroupSave: 'Shrani ime',
    renameGroupSuccess: (oldName, newName) =>
      `Skupina »${oldName}« je preimenovana v »${newName}«.`,
    defaultGroupName: (n) => `Skupina ${n}`,
    moveMemberButton: 'Prestavi',
    moveMemberTitle: (name) => `Prestavi člana: ${name}`,
    moveMemberTo: (groupName) => `V skupino ${groupName}`,
    dragHint: 'Povleci člana za ročaj (⋮⋮) v drugo skupino ali klikni »Prestavi«.',
    dragHandleLabel: (name) => `Povleci člana ${name}`,
    emptyState: 'Klikni »Naključno sestavi skupine« za razporeditev članov.',
    needMoreMembers: 'Dodaj vsaj 2 člana, da lahko sestaviš skupine.',
    needAtLeastTwoGroups: 'Za turnir potrebujete vsaj 2 neprazni skupini. Zmanjšaj velikost skupine, razporedi člane ali dodaj več članov.',
    emptyGroupsPruneNotice: (count) =>
      `Prazne skupine (${count}) bodo ob zaklepu samodejno odstranjene.`,
    emptyGroupsPrunedToast: (count) =>
      `Ob zaklepu so bile odstranjene prazne skupine (${count}).`,
    confirmLockTitle: 'Zakleni skupine in začni turnir?',
    confirmLockBody: 'Zaklepanje skupin začne turnir in ponastavi vse obstoječe rezultate tekem ter razrešitve neodločenih izidov.',
    confirmLockBodyWithEmpty: (count) =>
      `Zaklepanje skupin začne turnir in ponastavi vse obstoječe rezultate tekem ter razrešitve neodločenih izidov. Prazne skupine (${count}) bodo ob zaklepu samodejno izbrisane.`,
    confirmUnlockTitle: 'Odkleni skupine?',
    confirmUnlockBody: 'Odklepanje omogoča urejanje skupin in članov. Ob ponovnem zaklepanju se bodo obstoječi rezultati ponastavili.',
    groupEmpty: 'Prazen seznam članov',
    goToTournament: 'Pojdi na turnir',
    lateArrivalButton: 'Dodaj zamudnika',
    printGroupsPdf: 'Natisni skupine (PDF)',
    printGroupsPdfBusy: 'Pripravljam PDF …',
    printGroupsPdfError: 'PDF dokumenta skupin ni bilo mogoče ustvariti.',
    lateArrivalTitle: 'Dodaj zamudnike',
    lateArrivalDescription: 'Dodaj posameznega zamudnika v obstoječo skupino ali sestavi povsem novo skupino zamudnikov brez brisanja obstoječih rezultatov.',
    lateArrivalTabExisting: 'V obstoječo skupino',
    lateArrivalTabNewGroup: 'Nova skupina',
    lateArrivalGroupLabel: 'Izbira skupine',
    lateArrivalAutoOption: (priorityNames) =>
      priorityNames
        ? `Samodejno s prednostjo (${priorityNames})`
        : 'Samodejno (najmanjša skupina)',
    lateArrivalUnderfullBadge: 'Nepolna',
    lateArrivalPriorityBadge: 'Prednost',
    lateArrivalSubmit: 'Dodaj v skupino',
    lateArrivalSuccess: (memberName, groupName) =>
      `${memberName} je dodan v skupino ${groupName}.`,
    lateNewGroupNameLabel: 'Ime nove skupine',
    lateNewGroupMembersLabel: 'Člani nove skupine',
    lateNewGroupAddMemberBtn: 'Dodaj',
    lateNewGroupEmptyMembers: 'Dodaj vsaj enega člana za novo skupino.',
    lateNewGroupDuplicateMember: (name) => `Član »${name}« je že na seznamu.`,
    lateNewGroupPreserveHint: 'Nova skupina bo samodejno dodana v vse mreže rezultatov iger, dosedanji rezultati pa ostanejo ohranjeni.',
    lateNewGroupSubmit: 'Ustvari novo skupino',
    lateNewGroupSuccess: (groupName, memberCount) =>
      `Nova skupina ${groupName} (${formatCount(memberCount, PLURALS.member)}) je dodana v turnir.`,
  },

  tournament: {
    title: 'Turnir',
    description: 'Vsaka skupina igra proti vsaki v vseh igrah. Klikni polje v tabeli za vnos rezultata.',
    progressLabel: (played, total) => `${played} / ${total} ${pluralWord(total, PLURALS.playedMatch)}`,
    allPlayedBadge: 'Zaključeno',
    expandAll: 'Razširi vse',
    collapseAll: 'Strni vse',
    filterAllGames: 'Vse igre',
    vs: 'proti',
    pickResultTitle: (a, b) => `${a} proti ${b}`,
    winnerOption: (name) => `Zmaga: ${name}`,
    drawOption: 'Izenačenje',
    clearOption: 'Počisti rezultat',
    drawShort: 'Izenačenje',
    unplayedCell: 'Klikni za vnos',
    readOnlyUnplayed: 'Še neodigrano',
    matrixCorner: 'Skupina',
    noGamesNotice: 'Ni dodanih iger. Dodaj vsaj eno igro v zavihku Igre.',
    lockedRequiredNotice: 'Najprej zakleni skupine v zavihku Skupine.',
    allCompleteBanner: 'Vse tekme so odigrane! Oglej si končne rezultate.',
    goToResults: 'Oglej si rezultate',
    schedulerTitle: 'Predlogi naslednjih tekem',
    schedulerHint: 'Samo predlog za lažji potek — tekme lahko kadarkoli igraš in vpišeš v poljubnem vrstnem redu.',
    schedulerActiveHeading: 'Trenutno v teku',
    schedulerSuggestedHeading: 'Predlagane naslednje tekme',
    schedulerEmptyActive: 'Nobena tekma še ni označena kot v teku.',
    schedulerEmptySuggested: 'Trenutno ni prostih ekip in iger za nov predlog. Ko se tekma zaključi, se takoj pojavi nov predlog.',
    schedulerStartMatch: 'Začni tekmo',
    schedulerStartAll: 'Začni vse predloge',
    schedulerEnterResult: 'Vnesi rezultat',
    schedulerReleaseMatch: 'Sprosti tekmo',
    schedulerShuffleSuggestion: 'Drugi predlog',
    schedulerActiveCellBadge: 'V teku',
    schedulerFreeTeams: (names) => `Proste ekipe: ${names}`,
    schedulerCollapse: 'Skrij',
    schedulerExpand: 'Prikaži',
    highlightBannerRemaining: (groupName, count) =>
      `${groupName} — še ${formatCount(count, PLURALS.match)} do konca`,
    highlightBannerAllDone: (groupName) => `${groupName} je že odigrala vse tekme!`,
    highlightClear: 'Počisti izbor',
    highlightGameRemaining: (count) => `Še ${formatCount(count, PLURALS.match)}`,
    highlightCellLabel: 'Še igra',
  },

  leaderboard: {
    title: 'Lestvica',
    rank: '#',
    group: 'Skupina',
    wins: 'Z',
    draws: 'I',
    losses: 'P',
    played: 'Odigrano',
    points: 'Točke',
    winsFull: 'Zmaga',
    drawsFull: 'Izenačenje',
    lossesFull: 'Poraz',
    perGameTitle: 'Točke po igrah',
    showPerGame: 'Prikaži točke po igrah',
    hidePerGame: 'Skrij točke po igrah',
    bonusColumn: 'Dodatno',
    totalColumn: 'Skupaj',
    empty: 'Lestvica bo vidna po sestavi skupin.',
    tieBadge: 'Neodločeno',
    winnerBadge: 'Zmagovalec',
    streakTitle: (n) => `Vroč niz: ${formatCount(n, PLURALS.win)} zapored`,
    bonusTooltip: (pts) => `Dodatne točke: ${pts > 0 ? '+' : ''}${formatNumberSl(pts)}`,
    selectGroupHint: 'Klikni ekipo za označbo njenih še neodigranih tekem.',
    clearSelection: 'Počisti',
    myTeamBadge: 'Moja',
    inspectTeamButton: (name) => `Člani in tekme ekipe ${name}`,
  },

  teamInfo: {
    membersHeading: 'Člani ekipe',
    noMembers: 'V tej ekipi še ni vpisanih članov.',
    statsHeading: 'Trenutni izkupiček',
    sealedStatsNote: 'Točke in uvrstitev so skriti do uradne razglasitve zmagovalca.',
    activeMatchHeading: 'Trenutno v igri',
    remainingHeading: 'Še neodigrane tekme',
    allMatchesDone: 'Ta ekipa je že odigrala vse tekme!',
    setMyTeam: 'Označi kot mojo ekipo',
    unsetMyTeam: 'Odstrani oznako »Moja ekipa«',
    myTeamActiveBadge: 'Moja ekipa',
    highlightMatches: 'Poudari tekme na tabeli',
  },

  myTeam: {
    cardEyebrow: 'Moja ekipa',
    pickPrompt: 'Izberi svojo ekipo za hiter pregled soigralcev in tekem:',
    pickPlaceholder: 'Izberi svojo ekipo …',
    changeButton: 'Zamenjaj',
    clearButton: 'Počisti',
    membersLabel: 'Soigralci',
    playingNowBadge: 'Zdaj ste na vrsti!',
    playingNowLine: (gameName, opponentName) => `${gameName} proti ${opponentName}`,
    remainingLabel: (count) => `Še ${formatCount(count, PLURALS.match)} do konca`,
    showRemaining: 'Prikaži',
    hideRemaining: 'Skrij',
    allDoneLabel: 'Vse vaše tekme so zaključene!',
    highlightButton: 'Poudari na tabeli',
    unhighlightButton: 'Skrij poudarek',
    openCounterButton: 'Odpri števec',
    setAsMyTeamShort: 'Moja ekipa',
    turnAlertToast: (gameName, opponentName) =>
      `Na vrsti ste! ${gameName} proti ${opponentName}.`,
  },

  stationCounter: {
    buttonLabel: 'Števec',
    dialogTitle: 'Pomožni števec točk',
    localOnlyNote: 'Lokalni pripomoček na tej napravi — rezultati se sami ne vpišejo na glavno lestvico.',
    teamALabel: 'Ekipa A',
    teamBLabel: 'Ekipa B',
    roundLabel: (current, total) => `Runda ${current} / ${total}`,
    decidingRoundBadge: 'Odločilna runda',
    prevRound: '← Prejšnja',
    nextRound: 'Naslednja runda →',
    startDecidingRound: 'Začni odločilno rundo',
    resetCounter: 'Ponastavi števec',
    roundsHistoryHeading: 'Pregled rund',
    roundShort: (n) => `R${n}`,
    decidingShort: 'ODL',
    leadingBanner: (name) => `Vodi: ${name}`,
    tiedBanner: 'Trenutno izenačeno',
    finishedWinnerBanner: (name) => `Zmagovalec tekme: ${name}`,
    finishedTieBanner: 'Po rednih rundah je izenačeno — odigrajte 1 odločilno rundo ali zabeležite izenačenje.',
    saveToTournament: 'Shrani rezultat v turnir',
    savedToTournamentToast: (gameName, label) => `Rezultat za ${gameName} shranjen (${label}).`,
    selectDistinctTeamsHint: 'Za neposreden vpis v turnir izberi dve različni ekipi.',

    // Cornhole specific
    cornholeHoleBtn: '+3 Luknja',
    cornholeBoardBtn: '+1 Deska',
    cornholeUndoBtn: '−1',
    cornholeOddSide: 'Liha runda — obe ekipi mečeta z iste strani (A–B–A–B …)',
    cornholeEvenSide: 'Soda runda — menjava strani, mečeta nazaj ←',
    cornholeThisRound: (pts) => `V tej rundi: ${pts}`,

    // Beer Pong specific
    beerPongCupsLabel: 'Število kozarcev',
    beerPongHitBtn: '+1 Zadetek',
    beerPongUndoBtn: '−1',
    beerPongProgress: (hit, total) => `Zadetih: ${hit} / ${total}`,
    beerPongCleared: 'Vsi kozarci počiščeni!',

    // Gasilsko kegljanje specific
    kegljanjePrompt: 'Izberi število podrtih plastenk v tej rundi:',
    kegljanjeStrikeBtn: '6 (Strike = 8 t.)',
    kegljanjeStrikeBadge: 'STRIKE! (+2 bonus)',
    kegljanjeNotThrown: 'Še ni metala',
    kegljanjePointsShort: (pts) => `${pts} t.`,

    // Metanje reševalne vrvi specific
    vrvCenterBtn: '+5 Center',
    vrvMiddleBtn: '+3 Srednji krog',
    vrvOuterBtn: '+1 Zunanji krog',
    vrvUndoBtn: '−1',
    vrvHint: 'Šteje končni položaj vreče (kjer leži večina vreče). Konec vrvi ostane v roki.',

    // Generic game
    genericPlusBtn: '+1 Točka',
    genericMinusBtn: '−1',
  },

  bonus: {
    buttonLabel: 'Dodatne točke',
    dialogTitle: 'Dodatne točke (kviz, izzivi)',
    description: 'Dodaj ali odštej dodatne točke posamezni ekipi (npr. za kviz, gasilski izziv ali bonus). Točke se takoj prištejejo na skupno lestvico.',
    teamLabel: 'Izberi ekipo',
    pointsLabel: 'Število točk',
    reasonLabel: 'Razlog / opis (neobvezno)',
    reasonPlaceholder: 'Npr. Zmagovalci kviza, gasilski izziv …',
    presets: ['Kviz', 'Gasilski izziv', 'Fair play', 'Bonus'],
    addButton: 'Dodaj točke',
    listHeading: 'Vnesene dodatne točke',
    emptyList: 'Še ni vnesenih dodatnih točk.',
    removeButton: 'Odstrani',
    errorZero: 'Vnesi število točk različno od 0.',
    errorNoGroup: 'Izberi ekipo.',
    addedToast: (groupName, pts) =>
      `${pts > 0 ? '+' : ''}${formatNumberSl(pts)} za ${groupName}.`,
    removedToast: 'Vnos dodatnih točk je odstranjen.',
  },

  awards: {
    sectionTitle: 'Posebna priznanja večera',
    hotStreakTitle: 'Vroč niz večera',
    hotStreakStat: (n) => `${formatCount(n, PLURALS.win)} zapored`,
    gameKingTitle: (gameName) => `Mojstri igre: ${gameName}`,
    gameKingStat: (pts) => formatCount(pts, PLURALS.point),
    bonusKingTitle: 'Mojstri dodatnih izzivov',
    bonusKingStat: (pts) => `+${formatCount(pts, PLURALS.point)}`,
    drawKingTitle: 'Kralji izenačenj',
    drawKingStat: (n) => formatCount(n, PLURALS.draw),
  },

  results: {
    title: 'Rezultati',
    inProgressTitle: 'Turnir še poteka',
    inProgressBody: (played, total) => `Odigranih je ${played} od ${total} ${pluralWord(total, PLURALS.match)}. Končni zmagovalec bo znan po zaključku vseh tekem.`,
    winnerBannerTitle: 'Zmagovalec večera',
    winnerBannerSubtitle: (points) => `Osvojene točke: ${formatCount(points, PLURALS.point)}`,
    winnerViaTieBreaker: 'Zmagovalec po razrešitvi neodločenega izida!',
    replayCelebration: 'Prikaži slavje zmagovalca',
    printLeaderboard: 'Natisni lestvico',
    tieDetectedTitle: 'Neodločeno na prvem mestu!',
    tieDetectedBody: (names) => `Na prvem mestu so izenačene skupine: ${names}.`,
    startTieBreaker: 'Naključno izžrebaj igro',
    repeatTieBreaker: 'Nov krog — naključni žreb',
    tieBreakerModeLabel: 'Način izbire odločitvene igre',
    tieBreakerModeRandom: 'Naključni žreb',
    tieBreakerModeManual: 'Ročna izbira',
    tieBreakerModeVote: 'Glasovanje ekip',
    tieBreakerManualLabel: 'Izberi odločitveno igro',
    tieBreakerManualSubmit: 'Začni krog z izbrano igro',
    tieBreakerUsedBadge: 'Že igrano',
    tieBreakerVoteHint: 'Vsaka izenačena ekipa izbere igro, ki bi jo želela igrati. Če ena igra prevladuje, je izbrana; ob izenačenju se izžreba med izglasovanimi možnostmi.',
    tieBreakerVoteProgress: (voted, total) => `Glasovalo ekip: ${voted} / ${total}`,
    tieBreakerVoteMajority: (gameName, count) =>
      `Z večino glasov vodi igra ${gameName} (${formatCount(count, PLURALS.vote)}).`,
    tieBreakerVoteTied: (gameNames) =>
      `Izenačeno glasovanje med: ${gameNames} — igra bo izžrebana med izglasovanimi možnostmi.`,
    tieBreakerVoteConfirmSubmit: (gameName) => `Začni krog (${gameName})`,
    tieBreakerVoteDrawSubmit: 'Izžrebaj med izglasovanimi',
    tieBreakerMethodRandom: 'Naključni žreb',
    tieBreakerMethodManual: 'Ročna izbira',
    tieBreakerMethodVoteMajority: 'Izglasovano z večino',
    tieBreakerMethodVoteDraw: 'Žreb med izglasovanimi',
    tieBreakerTitle: 'Razrešitev neodločenega izida',
    tieBreakerRoundLabel: (n, gameName) => `${n}. krog — Igra: ${gameName}`,
    tieBreakerStillTied: (names) => `Tudi po tem krogu je še neodločeno med: ${names}. Zaženi nov krog razrešitve.`,
    tieBreakerSpinning: 'Žrebam igro za razrešitev …',
    tieBreakerChosen: (gameName) => `Izžrebana igra: ${gameName}`,
    tieBreakerInProgress: 'Vnesi rezultate tekem razrešitve spodaj. Odločajo samo rezultati tega kroga.',
    tieBreakerDecided: (winnerName) => `Zmagovalec razrešitve: ${winnerName}`,
    spectatorTieWaiting: 'Čakanje na voditelja, da zažene razrešitev neodločenega izida …',
  },

  celebration: {
    eyebrow: 'Zmagovalec večera',
    close: 'Zapri',
    membersHeading: 'Člani zmagovalne ekipe',
    readyEyebrow: 'Konec turnirja',
    readyTitle: 'Vse tekme so odigrane!',
    readyBody: 'Lestvica in točke ekip so skrite do uradne razglasitve zmagovalca.',
    revealButton: 'Razglasi zmagovalca',
    editResultsButton: 'Nazaj na urejanje rezultatov',
    spectatorWaitingTitle: 'Zmagovalec je znan!',
    spectatorWaitingBody: 'Lestvica in točke so skrite. Čakamo na voditelja, da sproži razglasitev zmagovalca …',
    sealedLeaderboardTitle: 'Lestvica in točke so skrite',
    sealedLeaderboardHint: 'Končna razvrstitev in točke ekip se prikažejo po razglasitvi zmagovalca.',
    ceremonyHeader: 'Razglasitev zmagovalca',
    skipButton: 'Preskoči',
    replayButton: 'Ponovi razglasitev',
    showLeaderboardButton: 'Prikaži končno lestvico',
    stageIntro: 'Priklapljamo gasilsko cev …',
    stageUnrolling: (place) => `Razvijamo cev za ${place}. mesto …`,
    placeLabel: (rank) => `${rank}. mesto`,
    stageSuspenseTitle: '1. mesto …',
    stageSuspenseHint: 'Kdo je zmagovalec večera?',
    tieBreakerNote: 'Zmagovalec po razrešitvi neodločenega izida',
  },

  sharing: {
    dialogTitle: 'Deljenje v živo',
    startSharing: 'Začni deljenje v živo',
    stopSharing: 'Ustavi deljenje',
    roomCodeLabel: 'Koda sobe',
    copyLink: 'Kopiraj povezavo',
    linkCopied: 'Povezava za gledalce je kopirana.',
    copySnapshotLink: 'Kopiraj povezavo do posnetka',
    snapshotCopied: 'Povezava do posnetka stanja je kopirana.',
    snapshotError: 'Posnetka stanja ni bilo mogoče ustvariti.',
    connectedCount: (count) => `Povezanih: ${formatCount(count, PLURALS.spectator)}`,
    qrAlt: 'QR koda za pridružitev kot gledalec',
    cornerQrTitle: 'Pridruži se v živo',
    cornerQrStartBtn: 'QR za gledalce',
    cornerQrStarting: 'Vzpostavljam QR …',
    cornerQrMinimize: 'Strni QR kodo',
    cornerQrExpand: 'Prikaži QR kodo',
    cornerQrOpenShare: 'Odpri možnosti deljenja',
    hostNoteTitle: 'Pomembno pri deljenju v živo',
    hostNoteBody: 'Naprava voditelja mora ostati odprta z aplikacijo v ospredju (mobilni brskalniki lahko prekinejo zavihke v ozadju). Deljenje v živo zahteva internetno povezavo na vseh napravah. Če omrežje blokira povezavo, uporabi »Kopiraj povezavo do posnetka«.',
    hostStatusStarting: 'Vzpostavljanje sobe …',
    hostStatusActive: 'Soba je aktivna',
    hostStatusError: 'Napaka pri vzpostavitvi deljenja v živo.',
    hostRetry: 'Poskusi znova',
    maxSpectatorsNote: (max) => `Največ ${max} hkratnih gledalcev.`,
    wakeLockActive: 'Zaslon naprave ostaja buden (samodejni zaklep je preprečen).',
    wakeLockUnsupported: 'Ta brskalnik ne podpira samodejnega ohranjanja budnega zaslona — po potrebi podaljšaj čas zaklepa zaslona v nastavitvah naprave.',
    wakeLockPending: 'Tapni kamorkoli na zaslon, da se vklopi zaščita pred spanjem zaslona.',

    joinDialogTitle: 'Pridruži se kot gledalec',
    joinDescription: 'Vnesi 6-mestno kodo sobe, ki jo prikaže voditelj na svojem zaslonu.',
    joinInputLabel: 'Koda sobe',
    joinInputPlaceholder: 'Npr. K7M4PX',
    joinSubmit: 'Pridruži se',
    joinInvalidCode: 'Koda sobe mora vsebovati 6 veljavnih znakov.',

    statusConnecting: 'Povezovanje …',
    statusConnected: 'Povezan v živo',
    statusDisconnected: 'Povezava prekinjena',
    statusFull: 'Soba je polna',
    statusError: 'Povezava ni uspela',
    retryButton: 'Poskusi znova',
    roomFullMessage: 'Doseženo je največje število hkratnih gledalcev za to sobo. Poskusi kasneje ali prosi voditelja za povezavo do posnetka stanja.',
    connectionFailedHint: 'Povezava v živo ni uspela (to se včasih zgodi na strožjih mobilnih omrežjih ali požarnih zidovih). Prosi voditelja za »povezavo do posnetka«, ki deluje brez povezave v živo.',
    waitingForSnapshot: 'Povezovanje z voditeljem in nalaganje stanja turnirja …',
    snapshotInvalidTitle: 'Neveljavna povezava posnetka',
    snapshotInvalidBody: 'Povezava do posnetka stanja je poškodovana ali nepopolna. Prosi voditelja za novo povezavo.',
    snapshotReadOnlyHint: 'To je statičen posnetek stanja in se ne osvežuje samodejno.',
  },

  settings: {
    title: 'Nastavitve in orodja',
    scoringHeading: 'Točkovanje',
    pointsWin: 'Zmaga',
    pointsDraw: 'Izenačenje',
    pointsLoss: 'Poraz',
    roundsHeading: 'Število rund po igrah',
    roundsHint: 'Prilagodi število rednih rund za posamezno igro (uporablja se v števcu postaje in prikazu iger).',
    roundsEmpty: 'Najprej dodaj vsaj eno igro v zavihku Igre.',
    roundsResetDefault: 'Ponastavi privzeto',
    animationsHeading: 'Animacije',
    animationsToggle: (enabled) => (enabled ? 'Animacije: vklopljene' : 'Animacije: izklopljene'),
    animationsReducedOsNote: 'V operacijskem sistemu je vklopljena nastavitev za zmanjšano gibanje.',
    wakeLockHeading: 'Budnost zaslona (voditelj)',
    wakeLockToggle: (enabled) =>
      enabled ? 'Ohrani zaslon buden: vklopljeno' : 'Ohrani zaslon buden: izklopljeno',
    wakeLockHint: 'Prepreči samodejno ugašanje zaslona na glavni napravi. Med deljenjem v živo je budnost zaslona vedno vklopljena.',
    wakeLockActiveBadge: 'Aktivno',
    wakeLockUnsupportedNote: 'Ta brskalnik ne podpira Screen Wake Lock API.',
    backupHeading: 'Varnostna kopija',
    exportJson: 'Izvozi JSON',
    importJson: 'Uvozi JSON',
    exportSuccess: 'Varnostna kopija je prenesena.',
    importSuccess: 'Podatki so uspešno uvoženi.',
    importError: 'Datoteka ni veljavna varnostna kopija turnirja.',
    dangerHeading: 'Ponastavitev',
    resetTournament: 'Ponastavi turnir',
    resetTournamentHint: 'Ohrani člane in igre, počisti skupine in rezultate.',
    resetAll: 'Ponastavi vse',
    resetAllHint: 'Izbriše vse člane, igre, skupine in rezultate.',
    confirmResetTournamentTitle: 'Ponastavi turnir?',
    confirmResetTournamentBody: 'To bo počistilo skupine, zaklep, rezultate tekem in razrešitve. Člani in igre bodo ostali shranjeni.',
    confirmResetAllTitle: 'Ponastavi vse podatke?',
    confirmResetAllBody: 'To bo trajno izbrisalo vse člane, igre, skupine in rezultate na tej napravi.',
    close: 'Zapri',
  },

  tvMode: {
    ariaLabel: 'TV način — pregled turnirja v celozaslonskem pogledu',
    exitButton: 'Zapri TV',
    pause: 'Pavza',
    resume: 'Nadaljuj',
    prevSlide: 'Prejšnji prikaz',
    nextSlide: 'Naslednji prikaz',
    speedTooltip: 'Hitrost samodejnega menjavanja prikazov',
    slidesNavLabel: 'Prikazi v TV načinu',
    slideLeaderboard: 'Skupna lestvica',
    slidePerGame: 'Točke po igrah',
    slideStations: 'Stanje postaj',
    slideStandby: 'Priprave na turnir',
    slideSealed: 'Razglasitev zmagovalca',
    standbyEyebrow: 'TV prikaz v živo',
    standbyHint: 'Čakamo na žreb skupin in začetek turnirja …',
    playingNowHeading: 'Trenutno v igri',
    playingNowShort: 'V igri',
    upNextHeading: 'Predlagane naslednje tekme',
    gamePointsHeading: 'Točke v tej igri',
    roomCodeBadge: (code) => `Koda sobe: ${code}`,
    kbdHint: 'Preslednica: pavza  •  ← / →: zamenjaj prikaz  •  Esc: izhod',
  },

  groupsPdf: {
    pdfTitle: 'Zaključek operative 2026 — Razporeditev skupin (PGD Trebija)',
    heading: 'Razporeditev skupin',
    continued: 'nadaljevanje',
    footerLabel: 'Razporeditev skupin',
    targetSizePill: (size) => `Velikost skupine: ${size}`,
    openSlotsPill: (count) => `${formatCount(count, PLURALS.openSlot)} za dopis`,
    pageNumber: (page, total) => `Stran ${page} / ${total}`,
  },

  tournamentTypes: {
    'game-night-round-robin': {
      name: 'Večer iger — vsak z vsakim',
      shortName: 'Večer iger',
      description:
        'Več hkratnih iger na različnih postajah, sistem vsak z vsakim, žreb ekip, lestvica v živo, števec postaj in razglasitev zmagovalca.',
    },
    'cornhole-tournament': {
      name: 'Cornhole turnir',
      shortName: 'Cornhole turnir',
      description:
        'Občinski turnir ekip gasilskih društev: v vsakem krogu vsak z vsakim, zadnja ekipa izpade (dvoboj ali sudden death ob izenačenju) vse do velikega finala.',
    },
    'knockout-bracket': {
      name: 'Izločilni turnir (drevo)',
      shortName: 'Izločilni turnir',
      description:
        'Klasično turnirsko drevo na izpadanje (npr. Šnops, Pikado, Namizni nogomet) s polfinalom, finalom in tekmo za 3. mesto.',
    },
    'groups-playoffs': {
      name: 'Skupinski del + izločilni boji',
      shortName: 'Skupine + končnica',
      description:
        'Ekipe razdeljene v skupine (A, B, …), nato napredovanje najboljših v četrtfinale, polfinale in finale.',
    },
    comingSoonBadge: 'Kmalu na voljo',
    availableBadge: 'Na voljo',
  },

  hub: {
    navLabel: 'Navigacija turnirjev',
    allTournamentsBtn: 'Vsi turnirji',
    newTournamentBtn: 'Nov turnir',
    switchLockedInProgress: 'Turnir je v teku — menjava turnirja je zaklenjena do zaključka ali odklepa skupin.',
    switchLockedSharing: 'Deljenje v živo je aktivno — najprej ustavi deljenje, če želiš zamenjati turnir.',
    switchLockedShort: 'Menjava zaklenjena (turnir v teku)',
    switchLockedSharingShort: 'Menjava zaklenjena (deljenje v živo)',
    heroTitle: 'Pregled turnirjev',
    heroDescription:
      'Ustvari, vodi in arhiviraj različne gasilske turnirje ter večere iger. Podatki se hranijo lokalno v brskalniku.',
    activeHeading: 'Aktivni turnirji',
    archivedHeading: 'Arhivirani turnirji',
    noActiveTournaments: 'Trenutno nimaš nobenega aktivnega turnirja. Ustvari prvega zgoraj.',
    openBtn: 'Odpri',
    continueBtn: 'Nadaljuj',
    renameBtn: 'Preimenuj',
    duplicateBtn: 'Podvoji',
    archiveBtn: 'Arhiviraj',
    unarchiveBtn: 'Obnovi',
    deleteBtn: 'Izbriši',
    copySuffix: '(kopija)',
    statusDraft: 'V pripravi',
    statusInProgress: 'V teku',
    statusFinished: 'Zaključeno',
    statusArchived: 'Arhivirano',
    winnerBadge: (name) => `Zmagovalec: ${name}`,
    updatedLabel: (dateStr) => `Posodobljeno: ${dateStr}`,
    inProgressNotice:
      'Eden od turnirjev je trenutno v teku. Dokler se ne zaključi ali ga ne odkleneš, ustvarjanje in odpiranje drugih turnirjev ostaja zaklenjeno.',
    createModalTitle: 'Ustvari nov turnir',
    nameLabel: 'Ime turnirja / dogodka',
    namePlaceholder: 'Npr. Zaključek operative 2026, Turnir v pikadu …',
    nameErrorEmpty: 'Vnesi ime turnirja.',
    typeLabel: 'Izberi vrsto turnirja',
    typeLockedHint: 'Vrste turnirja ni mogoče spreminjati, ko turnir že poteka.',
    preloadOfficialLabel: 'Prednaloži 4 uradne igre PGD Trebija (Cornhole, Beer Pong, Kegljanje, Reševalna vrv)',
    createSubmitBtn: 'Ustvari in odpri',
    renameModalTitle: 'Preimenuj turnir',
    renameSaveBtn: 'Shrani ime',
    confirmDeleteTitle: 'Izbriši turnir?',
    confirmDeleteBody: (name) =>
      `Ali res želiš trajno izbrisati turnir »${name}« in vse njegove člane, skupine ter rezultate?`,
    createdToast: (name) => `Ustvarjen turnir »${name}«.`,
    duplicatedToast: (name) => `Ustvarjena kopija turnirja »${name}«.`,
    archivedToast: (name) => `Turnir »${name}« je arhiviran.`,
    unarchivedToast: (name) => `Turnir »${name}« je obnovljen iz arhiva.`,
    deletedToast: (name) => `Turnir »${name}« je izbrisan.`,
    renamedToast: (name) => `Turnir je preimenovan v »${name}«.`,
    formatsOverviewHeading: 'Podprte in načrtovane vrste turnirjev',
  },

  cornholeTournament: {
    stepTeams: 'Ekipe',
    stepBracket: 'Turnir in drevo',
    stepResults: 'Končni vrstni red',
    teamsTitle: 'Prijavljene ekipe (PGD)',
    teamsDescription:
      'Ročno vnesi ekipe iz gasilskih društev v občini. V vsakem krogu igra vsak z vsakim, ekipa z najmanj točkami pa izpade vse do finala.',
    teamNameLabel: 'Ime ekipe',
    teamNamePlaceholder: 'Npr. PGD Trebija 1, PGD Poljane …',
    societyLabel: 'Gasilsko društvo (neobvezno)',
    societyPlaceholder: 'Npr. PGD Trebija',
    membersLabel: 'Člani ekipe (neobvezno, ločeni z vejico)',
    membersPlaceholder: 'Npr. Matic Štucin, Jan Urh',
    addTeamBtn: 'Dodaj ekipo',
    saveTeamBtn: 'Shrani spremembe',
    editTeamBtn: 'Uredi',
    removeTeamBtn: 'Odstrani',
    errorEmptyName: 'Vnesi ime ekipe.',
    errorDuplicateName: 'Ekipa s tem imenom je že prijavljena.',
    emptyTeams: 'Še ni prijavljenih ekip. Dodaj vsaj 2 ekipi za začetek turnirja.',
    needTwoTeams: 'Za začetek Cornhole turnirja dodaj vsaj 2 ekipi.',
    startedTeamsNotice:
      'Turnir je že v teku. Imena in člane ekip lahko še urediš, dodajanje ali brisanje ekip pa je zaklenjeno.',
    formatSummary: (teamCount) =>
      teamCount <= 2
        ? '2 ekipi → neposreden finale za 1. mesto.'
        : `${formatCount(teamCount, PLURALS.team)} → ${teamCount - 2} izločilnih krogov (v vsakem izpade zadnja ekipa) + veliki finale najboljših 2 ekip.`,
    startTournamentBtn: 'Začni Cornhole turnir',
    confirmStartTitle: 'Začni Cornhole turnir?',
    confirmStartBody: (teamCount) =>
      `Prijavljenih je ${formatCount(teamCount, PLURALS.team)}. Po začetku se seznam ekip zaklene in odpre se 1. krog turnirja.`,
    goToTournamentBtn: 'Pojdi na turnir',
    treeHeading: 'Drevesna struktura turnirja',
    treeSubtitle: 'Vsak nivo predstavlja en krog tekmovanja — iz vsakega kroga izpade zadnja ekipa, najboljši 2 pa gresta v finale.',
    roundTitle: (num, teamCount, isFinal) => {
      if (isFinal) return '🏆 Finale';
      if (teamCount === 3) return `${num}. krog — Polfinale`;
      return `${num}. krog`;
    },
    roundTeamsBadge: (count) => formatCount(count, PLURALS.team),
    roundStatusActive: 'V teku',
    roundStatusDone: 'Zaključeno',
    roundStatusUpcoming: 'Naslednji nivo',
    statusAdvancing: 'Napreduje',
    statusEliminated: (rank) => `Izpadla (${rank}. mesto)`,
    statusChampion: 'Zmagovalec',
    statusRunnerUp: '2. mesto',
    inspectingPastRound: (label) => `Ogled zaključenega kroga: ${label}`,
    backToActiveRound: 'Nazaj na trenutni krog',
    remainingHeading: 'Preostale tekme v trenutni rundi',
    remainingCountBadge: (count) =>
      count === 0 ? 'Vse odigrano!' : `Še ${formatCount(count, PLURALS.match)}`,
    remainingAllDone: 'Vse tekme v tem krogu so odigrane.',
    activeMatchesHeading: 'Trenutno v teku',
    freeMatchesHeading: 'Proste ekipe — pripravljeno za igro',
    waitingMatchesHeading: 'Čaka na proste ekipe',
    startMatchBtn: 'Začni tekmo',
    releaseMatchBtn: 'Sprosti',
    inProgressBadge: 'V teku',
    waitingForTeamsNote: (names) => `Trenutno igra: ${names}`,
    recordResultBtn: 'Vnesi izid',
    playedMatchesHeading: 'Odigrane tekme v tem krogu',
    standingsHeading: 'Lestvica kroga',
    finalMatchHeading: 'Veliki finale (1. in 2. mesto)',
    finalDrawNotAllowed: 'V finalu izenačenje ne odloča zmagovalca — izberi zmagovalca finala.',
    pickMatchTitle: (a, b) => `${a} proti ${b}`,
    scoreOptionalHint: 'Točke tekme (neobvezno)',
    winnerWinsBtn: (name) => `Zmaga ${name}`,
    drawBtn: 'Izenačenje',
    clearResultBtn: 'Počisti rezultat',
    lastPlaceEliminationHeading: 'Odločitev o izpadu iz kroga',
    uniqueLastPlaceBody: (name) =>
      `Na zadnjem mestu kroga je ekipa ${name}. Potrdi izpad in napredovanje ostalih ekip v naslednji krog.`,
    confirmEliminateBtn: (name, rank) =>
      `Izloči ${name} (${rank}. mesto) in začni naslednji krog →`,
    confirmFinalBtn: (name) => `Zaključi finale — zmagovalec ${name} 🏆`,
    tieAtBottomHeading: 'Izenačenje na zadnjem mestu!',
    tieAtBottomBody: (names) =>
      `Na zadnjem mestu kroga so izenačene ekipe: ${names}. Izberi način razrešitve za izpad zadnje ekipe:`,
    chooseDuelBtn: 'Odločilni dvoboj (1 na 1)',
    chooseDuelHint: 'Na voljo samo pri izenačenju točno dveh ekip — zmagovalec napreduje, poraženec izpade.',
    chooseSuddenDeathBtn: 'Sudden death (1 met na ekipo)',
    chooseSuddenDeathHint:
      'Vsaka izenačena ekipa izbere enega člana. Veljajo šele točke, ko vržejo vsi — najvišji rezultat zmaga in obstane, najnižji izpade (igra se toliko rund, kot je treba).',
    duelHeading: 'Odločilni dvoboj za obstanek',
    duelWinnerLabel: (name) => `Obstane: ${name}`,
    duelResolvedBody: (winner, loser) =>
      `${winner} ostane v turnirju, izpade ekipa ${loser}.`,
    suddenDeathHeading: 'Sudden death — runde za obstanek',
    suddenDeathRuleNote:
      'Vsaka ogrožena ekipa izbere člana, ki izvede met. Točke štejejo šele, ko vržejo vsi v rundi — ekipe z višjim rezultatom od najnižjega obstanejo; ob izenačenju na dnu se odigra naslednja runda.',
    sdRoundLabel: (n) => `${n}. runda sudden death`,
    sdQuickHole: '3 (luknja)',
    sdQuickBoard: '1 (deska)',
    sdQuickMiss: '0 (mimo)',
    sdSafeBadge: 'Obstane ✓',
    sdStillTiedNote: 'Na dnu je še vedno izenačeno — dodaj naslednjo rundo sudden death.',
    sdAddNextRoundBtn: '+ Naslednja runda sudden death',
    sdResolvedBody: (loser) => `Sudden death je odločen — izpade ekipa ${loser}.`,
    changeTieModeBtn: 'Zamenjaj način razrešitve',
    resultsHeading: 'Končni vrstni red turnirja',
    resultsInProgressHint:
      'Turnir še poteka. Spodaj so že znane uvrstitve izpadlih ekip; 1. in 2. mesto se določita v finalu.',
    thirdPlaceNote: 'Izpadla v polfinalu (3. mesto)',
    eliminatedRoundNote: (n) => `Izpadla v ${n}. krogu`,
    finalistNote: 'Finalist',
    championNote: 'Zmagovalec finala',
    runnerUpNote: 'Poraz v finalu',
    tvSlideTree: 'Drevo turnirja',
    tvSlideCurrentRound: 'Trenutni krog in preostale tekme',
    tvSlidePlacements: 'Končni vrstni red',
  },

  common: {
    confirm: 'Potrdi',
    cancel: 'Prekliči',
    close: 'Zapri',
    delete: 'Izbriši',
    decreaseValue: 'Zmanjšaj vrednost',
    increaseValue: 'Povečaj vrednost',
    unknownGroup: 'Neznana skupina',
    unknownGame: 'Neznana igra',
    copiedFallback: 'Kopiranje v odložišče ni uspelo. Kopiraj povezavo ročno.',
  },
};
