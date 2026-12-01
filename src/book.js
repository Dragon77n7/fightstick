// Stick-Clash — "Księga Technik": an in-game book with every general mechanic and every fighter's full kit.
// All numbers are read from StickSim.TUNING, so the book always matches the real rules.
(() => {
  "use strict";
  const T = window.StickSim.TUNING;
  const n = (v, d = 1) => { const r = Math.round(v * 10 ** d) / 10 ** d; return String(r).replace(".", ","); };
  const pct = (v) => Math.round(v * 100) + "%";
  const s = (v) => n(v) + " s";
  const k = (key) => `<kbd>${key}</kbd>`;

  const CLASSES = [
    { id: "duelist", name: "SUKUNA", color: "#ff2b3d", role: "Dystans i chwyt — króluje na średnim dystansie",
      passive: "Brak pasywki — za to najlepsza kontrola pola: szybkie cięcia na dystans i chwyt, z którego nie da się uciec.",
      skills: [
        ["E", "Dismantle", `Cięcie-pocisk lekko naprowadzane na cel: <b>${n(T.slash.dmg)}</b> obrażeń, odrzut. Odnowienie ${s(T.slash.cd)}.`],
        ["Q", "Fuga (ognista strzała)", `Ładowanie ${s(T.fireCharge)} (poruszasz się wolniej — 55%), potem strzała: <b>${n(T.fire.dmg)}</b> obrażeń + wybuch ${n(T.fire.splash)} w promieniu ${T.fire.splashR}. Ogłuszenie przerywa ładowanie (odnowienie 5 s). Odnowienie ${s(T.fire.cd)}.`],
        ["R", "Cleave", `Chwyta wroga w zasięgu ${T.cleave.range} i tnie przez ${s(T.cleave.time)}: ${n(T.cleave.dmg)} co ${s(T.cleave.pulse)} (≈${Math.round(T.cleave.dmg * T.cleave.time / T.cleave.pulse)} obrażeń, nie do zablokowania). Na przywołańca: 40 obrażeń. Trafienie: odnowienie ${s(T.cleave.cd)}, pudło: ${s(T.cleave.missCd)}.`],
        ["X", "Pajęcza sieć (Dismantle)", `${T.web.n} cięć wachlarzem po <b>${n(T.web.dmg)}</b>. Odnowienie ${s(T.web.cd)}.`],
        ["F", "Malevolent Shrine", `Domena na ${s(T.shrine.time)}: co ${s(T.shrine.every)} każdy wróg poza Simple Domain dostaje <b>${n(T.shrine.dmg)}</b> (pewne trafienie). Tnie też przywołańce. Wyrafinowanie ${T.domain.refine.duelist}.`],
      ] },
    { id: "gojo", name: "GOJO", color: "#7fd7ff", role: "Kontrola przestrzeni i ogromne obrażenia z daleka",
      passive: `<b>Nieskończoność</b>: ciosy wręcz zadają mu tylko ${pct(T.infinity.melee)} obrażeń (${pct(T.infinity.awakMelee)} po przebudzeniu). Nie działa, gdy atakujący jest właścicielem aktywnej domeny.`,
      skills: [
        ["E", "Blue", `Punkt przyciągania w miejscu celowania (${T.blue.minDist}–${T.blue.maxDist}): przez ${s(T.blue.life)} ściąga wrogów w promieniu ${T.blue.pullR}, a blisko środka zadaje <b>${n(T.blue.dmg)}</b> co ${s(T.blue.tick)}. Odnowienie ${s(T.blue.cd)}.`],
        ["Q", "Red", `Szybki pocisk: <b>${n(T.red.dmg)}</b> obrażeń i bardzo mocne odrzucenie. Odnowienie ${s(T.red.cd)}.`],
        ["R", "Hollow Purple", `${s(T.purpleCharge)} ładowania w miejscu, potem ogromna kula: <b>${n(T.purple.dmg)}</b>, przebija wszystkich, niszczy wrogie pociski i przywołańce. Przerwane: odnowienie ${s(T.purple.failCd)}. Odnowienie ${s(T.purple.cd)}.`],
        ["X", "Teleport", `Przenosi za plecy celu (do ${T.blink.maxDist}) z ${s(T.blink.iframes)} nietykalności; następny cios to od razu finisher combo. Bez celu: skok o ${T.blink.forward} do przodu. Odnowienie ${s(T.blink.cd)}.`],
        ["F", "Unlimited Void", `Domena na ${s(T.void.time)}: każdy wróg poza Simple Domain jest <b>całkowicie sparaliżowany</b> — razem z jego pociskami i przywołańcami. Wyrafinowanie ${T.domain.refine.gojo}.`],
      ] },
    { id: "yuta", name: "YUTA", color: "#c89cff", role: "Kopiowanie technik i potężna Rika",
      passive: `Walczy kataną: ciosy combo mają zasięg ${T.combo.yutaReach} (zamiast ${T.combo.reach}) i zadają ×${n(T.combo.yutaMul)} obrażeń.`,
      skills: [
        ["E", "Kopiowanie", `Aura na ${s(T.copy.aura)}: pierwsza wroga technika, która go trafi, zadaje tylko ${pct(T.copy.absorb)} i zostaje skopiowana. Kolejne E używa kopii z mocą ${pct(T.copy.scale)} (odnowienie ${s(T.copy.useCd)}). Aura: odnowienie ${s(T.copy.cd)}.`],
        ["Q", "Rika", `Przyzywa Rikę: ${T.rika.hp} HP, ${s(T.rika.life)}, atakuje za <b>${n(T.rika.dmg)}</b> co ${s(T.rika.every)}. Gdy zniknie lub zginie — odnowienie ${s(T.rika.cd)}.`],
        ["R", "Pure Love (promień miłości)", `Wymaga Riki. ${s(T.love.gather)} + ${s(T.love.charge)} ładowania, potem promień na ${s(T.love.beam)}: <b>${n(T.love.dmg)}</b> co ${s(T.love.tick)} (do ${Math.round(T.love.dmg * T.love.beam / T.love.tick)}), długość ${T.love.length}. Rika znika. Przerwany: ${s(T.love.failCd)}. Odnowienie ${s(T.love.cd)}.`],
        ["X", "Cursed Speech (przeklęta mowa)", `Stożek przed sobą do ${T.speech.range}: ogłusza na ${s(T.speech.stun)} i zadaje ${n(T.speech.dmg)}. Kosztuje ${T.speech.self} HP. Odnowienie ${s(T.speech.cd)}.`],
        ["F", "Authentic Mutual Love", `Domena na ${s(T.swords.time)}: co ${s(T.swords.every)} miecz leci w losowego wroga (<b>${n(T.swords.dmg)}</b>, Simple Domain go zatrzymuje). W domenie skopiowana technika nie znika (odnowienie 1,5 s). Wyrafinowanie ${T.domain.refine.yuta}.`],
      ] },
    { id: "hakari", name: "HAKARI", color: "#70ff99", role: "Hazardzista — jackpot zmienia go w potwora",
      passive: `Najszybszy z bazowych wojowników (${T.speed.hakari}). Podczas <b>JACKPOTA</b> (${s(T.gamble.jackpot)}): regeneracja ${T.gamble.regen} HP/s, ciosy ×1,3 i szybsze, zerowe odnowienia, a E i Q zmieniają się w Szarżę i Cios energii.`,
      skills: [
        ["E", "Shutter Doors / Szarża", `Drzwi: po ${s(T.door.delay)} zatrzaskują się w punkcie (do ${T.door.maxDist}): ogłuszenie ${s(T.door.stun)} + ${n(T.door.dmg)}. Odnowienie ${s(T.door.cd)} (pudło ${s(T.door.missCd)}). Jackpot — Szarża: <b>${n(T.rush.dmg)}</b>, odnowienie ${s(T.rush.cd)}.`],
        ["Q", "Pachinko / Cios energii", `3 kule po <b>${n(T.ball.dmg)}</b>, odnowienie ${s(T.ball.cd)}. Jackpot — Cios energii: <b>${n(T.energy.dmg)}</b> z bliska, odnowienie ${s(T.energy.cd)}.`],
        ["R", "Cursed Strike", `Doskok z ciosem: <b>${n(T.strike.dmg)}</b> i odrzut. Odnowienie ${s(T.strike.cd)}.`],
        ["X", "Rough Energy (grad ciosów)", `${T.barrage.hits} błyskawicznych ciosów po <b>${n(T.barrage.dmg)}</b>. Odnowienie ${s(T.barrage.cd)} (jackpot: ${s(T.barrage.jackCd)} i ×1,3).`],
        ["F", "Idle Death Gamble", `Domena na ${s(T.gamble.time)} bez obrażeń: co ${s(T.gamble.every)} losowanie — ${pct(T.gamble.chance)} szans na JACKPOT (${pct(T.gamble.simpleChance)}, gdy wszyscy wrogowie są w Simple Domain). Jackpot kończy domenę <b>bez wypalenia</b>; brak jackpota = wypalenie. Wyrafinowanie ${T.domain.refine.hakari}.`],
      ] },
    { id: "itadori", name: "ITADORI", color: "#ff5030", role: "Mistrz walki wręcz i Black Flasha",
      passive: `Najwięcej HP z bazowych (${T.hp.itadori}) i największa szybkość (${T.speed.itadori}). Okno Black Flasha ${s(T.yujiBfWindow)} zamiast ${s(T.blackFlash.window)}. Trafia duszę: Mahito dostaje od niego ${pct(T.mahito.soulMul)} obrażeń.`,
      skills: [
        ["E", "Divergent Fist", `Cios za <b>${n(T.divergent.dmg)}</b>, a po ${s(T.divergent.delay)} drugie uderzenie energii za <b>${n(T.divergent.dmg2)}</b> (nie do uniknięcia, jeśli cel jest blisko). Odnowienie ${s(T.divergent.cd)} (pudło ${s(T.divergent.missCd)}).`],
        ["Q", "Manji Kick", `Szarża z kopnięciem: <b>${n(T.rush.dmg * T.kick.scale)}</b> i odrzut. Odnowienie ${s(T.kick.cd)}.`],
        ["R", "Black Flash (skupienie)", `Na ${s(T.focus.time)}: ciosy ×${n(T.focus.punch)}, a następny ciężki cios to <b>pewny Black Flash</b>. Odnowienie ${s(T.focus.cd)}.`],
        ["X", "Dismantle", `Cięcie pożyczone od Sukuny z mocą ${pct(T.yujiSlash.scale)} (≈${n(T.slash.dmg * T.yujiSlash.scale)}). Odnowienie ${s(T.yujiSlash.cd)}.`],
        ["F", "Ryōiki Tenkai (domena Yujiego)", `Domena na ${s(T.soulDomain.time)}: co ${s(T.soulDomain.every)} <b>${n(T.soulDomain.dmg)}</b> i zachwianie każdemu wrogowi; w niej każdy ciężki cios Itadoriego to Black Flash. Wyrafinowanie ${T.domain.refine.itadori}.`],
      ] },
    { id: "megumi", name: "MEGUMI", color: "#3a4cff", role: "Przywoływacz shikigami",
      passive: "W swojej domenie porusza się szybciej. Shikigami odciągają uwagę i przyjmują ciosy za niego.",
      skills: [
        ["E", "Psy Demony (Divine Dogs)", `Boski pies: ${T.dog.hp} HP, ${s(T.dog.life)}, gryzie za <b>${n(T.dog.dmg)}</b> co ${s(T.dog.every)}. Jeden naraz. Odnowienie ${s(T.dog.cd)}.`],
        ["Q", "Nue", `Ptak-pocisk: <b>${n(T.nue.dmg)}</b> i zachwianie ${s(T.nue.stagger)}. Odnowienie ${s(T.nue.cd)}.`],
        ["R", "Max Elephant", `Po ${s(T.elephant.delay)} słoń spada w punkt (promień ${T.elephant.r}): <b>${n(T.elephant.dmg)}</b> i podrzut. Odnowienie ${s(T.elephant.cd)}.`],
        ["X", "Cienie (nurkowanie)", `Nurkuje w cień na ${s(T.shadow.time)} (nietykalny, szybszy ×${n(T.shadow.speed)}), potem wyskakuje: <b>${n(T.shadow.dmg)}</b> w promieniu ${T.shadow.r} i podrzut. Odnowienie ${s(T.shadow.cd)}.`],
        ["F", "Chimera Shadow Garden", `Domena na ${s(T.garden.time)}: co ${s(T.garden.every)} cienie uderzają spod ziemi (<b>${n(T.garden.dmg)}</b> + podrzut); Megumi ×${n(T.garden.speed)} szybszy. Wyrafinowanie ${T.domain.refine.megumi}.`],
      ] },
    { id: "jogo", name: "JOGO", color: "#ff7a1a", role: "Artyleria ognia",
      passive: "Bije z daleka — najlepiej trzymać wroga na dystansie wybuchem (X) i zasypywać go owadami.",
      skills: [
        ["E", "Ember Insects", `${T.ember.n} płonące owady (naprowadzane) po <b>${n(T.ember.dmg)}</b>. Odnowienie ${s(T.ember.cd)}.`],
        ["Q", "Disaster Flames (wulkan)", `Po ${s(T.volcano.delay)} erupcja pod celem (promień ${T.volcano.r}): <b>${n(T.volcano.dmg)}</b> i wysoki podrzut. Odnowienie ${s(T.volcano.cd)}.`],
        ["R", "Maximum: Meteor", `${s(T.meteor.charge)} ładowania, potem meteor spada w przewidywane miejsce celu: <b>${n(T.meteor.dmg)}</b> + wybuch ${n(T.meteor.splash)} (promień ${T.meteor.splashR}). Odnowienie ${s(T.meteor.cd)}.`],
        ["X", "Erupcja", `Fala ognia wokół siebie (promień ${T.nova.r}): <b>${n(T.nova.dmg)}</b> i mocne odrzucenie. Odnowienie ${s(T.nova.cd)}.`],
        ["F", "Coffin of the Iron Mountain", `Domena na ${s(T.coffin.time)}: <b>${n(T.coffin.dmg)}</b> co ${s(T.coffin.every)} każdemu wrogowi. Wyrafinowanie ${T.domain.refine.jogo}.`],
      ] },
    { id: "mahito", name: "MAHITO", color: "#8fe6ff", role: "Przemiana duszy i przetrwanie",
      passive: `Ciało z duszy: otrzymuje tylko ${pct(T.mahito.armor)} obrażeń (ale od Itadoriego ${pct(T.mahito.soulMul)}). Po ${s(T.mahito.regenDelay)} bez obrażeń regeneruje ${n(T.mahito.regen)} HP/s.`,
      skills: [
        ["E", "Idle Transfiguration", `Cios za <b>${n(T.touch.dmg)}</b> + przemiana duszy na ${s(T.touch.soul)}: spowolnienie do ${pct(T.touch.slow)} i ${n(T.touch.soulDmg)} co ${s(T.touch.soulEvery)} (nie do uniknięcia). Odnowienie ${s(T.touch.cd)} (pudło ${s(T.touch.missCd)}).`],
        ["Q", "Przemienieni ludzie", `${T.husk.n} przemienieni ludzie: po ${T.husk.hp} HP, ${s(T.husk.life)}, ${n(T.husk.dmg)} co ${s(T.husk.every)}. Odnowienie ${s(T.husk.cd)}.`],
        ["R", "Ostrze duszy", `Ręka zmienia się w ostrze — zasięg ${T.blade.reach}: <b>${n(T.blade.dmg)}</b> i odrzut. Odnowienie ${s(T.blade.cd)}.`],
        ["X", "Polymorphic Soul Isomer", `Pocisk z przemienionego ciała: <b>${n(T.isomer.dmg)}</b>. Odnowienie ${s(T.isomer.cd)}.`],
        ["F", "Self-Embodiment of Perfection", `Domena na ${s(T.perfection.time)}: ${n(T.perfection.dmg)} co ${s(T.perfection.every)}, a po ${s(T.perfection.burstAt)} <b>TRANSFIGURACJA</b>: ${n(T.perfection.burst)} obrażeń i dotyk duszy każdemu wrogowi. Wyrafinowanie ${T.domain.refine.mahito}.`],
      ] },
    { id: "todo", name: "TODO", color: "#ffb84a", role: "NOWY · Zapaśnik z Boogie Woogie — zamiany miejsc i odbijanie",
      passive: `Najwięcej HP w grze (${T.hp.todo}), szybki (${T.speed.todo}) i ma ogromne pięści: ciosy combo ×${n(T.swap.punch)}. Każda udana zamiana otwiera okno Black Flasha.`,
      skills: [
        ["E", "Boogie Woogie (zamiana)", `Klaśnięcie — zamienia się miejscami z celem (do ${T.swap.range}). Cel dostaje ${n(T.swap.dmg)} i jest zdezorientowany (zachwianie ${s(T.swap.stagger)}), Todo ma ${s(T.swap.iframes)} nietykalności, następny cios to finisher, a ciężki cios od razu po zamianie = <b>Black Flash</b>. Nie działa na wroga w uniku. Odnowienie ${s(T.swap.cd)} (pudło ${s(T.swap.missCd)}).`],
        ["Q", "Rzut kamieniem", `Kamień-pocisk: <b>${n(T.rock.dmg)}</b> i zachwianie ${s(T.rock.stagger)}. Odnowienie ${s(T.rock.cd)}.`],
        ["R", "Suplex", `Chwyt z bliska (zasięg ${T.suplex.reach}): rzuca wroga za siebie i wysoko w górę — <b>${n(T.suplex.dmg)}</b>, nie do zablokowania (ale można go uniknąć dashem). Odnowienie ${s(T.suplex.cd)} (pudło ${s(T.suplex.missCd)}).`],
        ["X", "Klaśnięcie odbicia", `Przez ${s(T.clap.window)} każdy wrogi pocisk w promieniu ${T.clap.r} zostaje <b>odwrócony</b> — leci z powrotem w strzelca jako pocisk Todo (+10% obrażeń). Nie odbija Hollow Purple, Meteoru ani pewnych trafień domeny. Odnowienie ${s(T.clap.cd)}.`],
        ["F", "Boogie Woogie: Wielki Koncert", `Domena na ${s(T.boogie.time)}: co ${s(T.boogie.every)} <b>${n(T.boogie.dmg)}</b> i zachwianie każdemu wrogowi. Słabe wyrafinowanie (${T.domain.refine.todo}) — Todo przegrywa większość starć domen, więc lepiej używać jej, gdy wróg ma wypalenie.`],
      ] },
    { id: "nanami", name: "NANAMI", color: "#ffd75a", role: "NOWY · Precyzyjny wojownik — krytyki 7:3, kontra i nadgodziny",
      passive: `Wytrzymały (${T.hp.nanami} HP) i szybki (${T.speed.nanami}). Po ${s(T.overtime.after)} rundy odblokowuje <b>Nadgodziny</b>.`,
      skills: [
        ["E", "Ratio 7:3", `Cięcie tępym ostrzem: <b>${n(T.ratio.dmg)}</b> i oznacza słaby punkt wroga na ${s(T.ratio.mark)}. Następne trafienie E w oznaczonego wroga to <b>KRYTYK ×${n(T.ratio.crit)}</b> (${n(T.ratio.dmg * T.ratio.crit)}) z mocnym odrzutem. Rytm: znacz → krytyk → znacz… Odnowienie ${s(T.ratio.cd)} (pudło ${s(T.ratio.missCd)}).`],
        ["Q", "Collapse (zawalenie)", `Uderza w słaby punkt podłoża: po ${s(T.collapse.delay)} ziemia zapada się w punkcie (promień ${T.collapse.r}) — <b>${n(T.collapse.dmg)}</b> i podrzut. Odnowienie ${s(T.collapse.cd)}.`],
        ["R", "Overtime (nadgodziny)", `Dostępne dopiero od ${s(T.overtime.after)} rundy. Na ${s(T.overtime.time)}: wszystkie obrażenia ×${n(T.overtime.dmg)}, szybkość ×${n(T.overtime.speed)}, a <b>każde</b> trafienie E to krytyk. Odnowienie ${s(T.overtime.cd)}.`],
        ["X", "Kontra", `Postawa obronna na ${s(T.counter.time)}: jeśli wróg trafi go wręcz (cios, ciężki cios, szarża, Cursed Strike, chwyt itp.), atak zostaje <b>sparowany</b> — wróg jest ogłuszony na ${s(T.counter.stun)} i dostaje ${n(T.counter.dmg)}. Udana kontra: odnowienie tylko ${s(T.counter.hitCd)}, nieudana: ${s(T.counter.cd)}. Nie działa na pociski.`],
        ["F", "Overtime: Collapse", `Domena na ${s(T.office.time)}: co ${s(T.office.every)} sypie się gruz — <b>${n(T.office.dmg)}</b> i zachwianie każdemu wrogowi. Wyrafinowanie ${T.domain.refine.nanami}.`],
      ] },
    { id: "choso", name: "CHOSO", color: "#d0102a", role: "NOWY · Manipulacja krwią — snajper, który płaci zdrowiem",
      passive: `Krew to jego broń: Przebijająca Krew kosztuje ${T.blood.self} HP, ale Czerwona Łuska leczy i wzmacnia.`,
      skills: [
        ["E", "Piercing Blood", `Błyskawiczny strumień krwi (najszybszy pocisk w grze): <b>${n(T.blood.dmg)}</b>, przebija wszystkich na linii. Kosztuje ${T.blood.self} HP. Odnowienie ${s(T.blood.cd)}.`],
        ["Q", "Slicing Exorcism", `${T.disc.n} wirujące dyski krwi mocno naprowadzane na cel, po <b>${n(T.disc.dmg)}</b>. Odnowienie ${s(T.disc.cd)}.`],
        ["R", "Supernova", `Kule krwi otaczają cel i po ${s(T.supernova.delay)} wybuchają (promień ${T.supernova.r}): <b>${n(T.supernova.dmg)}</b> i odrzut — trafia także wrogów w powietrzu. Odnowienie ${s(T.supernova.cd)}.`],
        ["X", "Flowing Red Scale", `Na ${s(T.scale.time)}: szybkość ×${n(T.scale.speed)}, ciosy ×${n(T.scale.punch)} i regeneracja ${T.scale.regen} HP/s. Odnowienie ${s(T.scale.cd)}.`],
        ["F", "Krwawa Rzeka", `Domena na ${s(T.bloodDomain.time)}: <b>${n(T.bloodDomain.dmg)}</b> co ${s(T.bloodDomain.every)} każdemu wrogowi. Wyrafinowanie ${T.domain.refine.choso}.`],
      ] },
    { id: "higuruma", name: "HIGURUMA", color: "#e8c25a", role: "NOWY · Sędzia — wyrok zamiast obrażeń",
      passive: "Jego domena nie zadaje obrażeń — wydaje wyrok, który może odebrać wrogowi techniki albo dać Higurumie Miecz Kata.",
      skills: [
        ["E", "Młot sędziego", `Uderzenie młotkiem sędziowskim (zasięg ${T.gavel.reach}): <b>${n(T.gavel.dmg)}</b> i odrzut. Odnowienie ${s(T.gavel.cd)} (pudło ${s(T.gavel.missCd)}).`],
        ["Q", "Rzut młotem", `Młotek-pocisk: <b>${n(T.gavelThrow.dmg)}</b> i zachwianie. Odnowienie ${s(T.gavelThrow.cd)}.`],
        ["R", "Judgeman", `Przyzywa Sędziego: ${T.judge.hp} HP, ${s(T.judge.life)}, uderza za <b>${n(T.judge.dmg)}</b> co ${s(T.judge.every)}. Jeden naraz. Odnowienie ${s(T.judge.cd)}.`],
        ["X", "Sprzeciw! / Executioner's Sword", `Sprzeciw!: fala wokół siebie (promień ${T.objection.r}) — ${n(T.objection.dmg)}, mocne odrzucenie i <b>przerwanie</b> ładowanych technik wroga (Fuga, Hollow Purple, Meteor, promień miłości). Odnowienie ${s(T.objection.cd)}. Z Mieczem Kata X to cięcie mieczem (zasięg ${T.sword.reach}): <b>${n(T.sword.dmg)}</b>, odnowienie ${s(T.sword.cd)}.`],
        ["F", "Deadly Sentencing", `Domena-sala sądowa. Po ${s(T.trial.verdictAt)} każdy wróg poza Simple Domain dostaje wyrok: <b>${pct(T.trial.death)} KARA ŚMIERCI</b> — Higuruma dostaje Miecz Kata na ${s(T.sword.time)}; <b>${pct(T.trial.guilty)} KONFISKATA</b> — wróg traci wszystkie techniki (E/Q/R/X) i domenę na ${s(T.trial.confiscate)}; <b>${pct(1 - T.trial.death - T.trial.guilty)} NIEWINNY</b> — nic. Po wyroku Higuruma wychodzi z domeny <b>bez wypalenia</b>. Wyrafinowanie ${T.domain.refine.higuruma}.`],
      ] },
  ];

  const GENERAL = [
    { title: "Sterowanie", html: `
      <p>${k("W")}${k("A")}${k("S")}${k("D")} ruch · ${k("SPACJA")} skok (w powietrzu drugi skok) · ${k("SHIFT")} unik · ${k("SHIFT")}+${k("SPACJA")} unik w górę</p>
      <p>${k("LPM")} combo · ${k("PPM")}/${k("C")} ciężki cios · ${k("E")} ${k("Q")} ${k("R")} ${k("X")} techniki postaci</p>
      <p>${k("F")} Domain Expansion · ${k("G")} Simple Domain · ${k("H")} leczenie RCT</p>
      <p>${k("TAB")} zmiana celu · ${k("Z")} namierzanie · ${k("ESC")} pauza · ${k("M")} dźwięk</p>
      <p>Na telefonie: lewy drążek do ruchu, przyciski po prawej, przeciąganie po ekranie obraca kamerę.</p>` },
    { title: "Ruch i unik", html: `
      <p><b>Unik</b> (${k("SHIFT")}): krótki zryw o długości ${s(T.dash.time)}, w trakcie którego jesteś <b>nietykalny</b> (pociski i ciosy przechodzą). Odnowienie ${s(T.dash.cd)}. Kierunek = kierunek ruchu; bez ruchu — w stronę celownika.</p>
      <p>Z ${k("SPACJA")} unik leci w górę (×${n(T.dash.upBoost)} szybciej) — dobry na ucieczkę przed falami i strefami na ziemi.</p>
      <p>W powietrzu masz jeden dodatkowy skok. Arena jest okrągła, nie da się z niej wypaść.</p>` },
    { title: "Walka wręcz", html: `
      <p><b>Combo</b> (${k("LPM")}, można trzymać): 3 ciosy — ${T.combo.dmg.join(" / ")} obrażeń; trzeci odrzuca. Przerwa dłuższa niż ${s(T.combo.window)} zeruje combo.</p>
      <p><b>Ciężki cios</b> (${k("PPM")}): po ${s(T.heavy.windup)} zamachu — ${n(T.heavy.dmg)} obrażeń i podrzut w górę. Odnowienie ${s(T.heavy.cd)}.</p>
      <p>W powietrzu ciężki cios to <b>uderzenie w ziemię</b>: ${n(T.heavy.slamDmg)} obrażeń w promieniu ${T.heavy.slamR}.</p>
      <p><b style="color:#ff2a3d">BLACK FLASH</b>: ciężki cios wciśnięty najpóźniej ${s(T.blackFlash.window)} po trafieniu zwykłym ciosem (lub ${pct(T.blackFlash.chance)} szans losowo) zadaje <b>×${n(T.blackFlash.mult)}</b> obrażeń i daje +${T.blackFlash.awak} paska przemiany.</p>
      <p>Trafiony wojownik na chwilę się <b>zachwiewa</b> (nie może atakować ani chodzić).</p>` },
    { title: "Domeny", html: `
      <p>${k("F")} — <b>Domain Expansion</b>. Rzucanie trwa ${s(T.domain.windup)}; w tym czasie każdy może odpowiedzieć własną domeną. Pierwsze odnowienie w rundzie ${s(T.domain.startCd)}, potem ${s(T.domain.cd)}.</p>
      <p>Aktywna domena działa przez czas zależny od postaci i zwykle zadaje <b>pewne trafienia</b> (nie da się ich uniknąć dashem).</p>
      <p>Po końcu domeny przychodzi <b>WYPALENIE</b> na ${s(T.burnout)}: techniki i domena są zablokowane. RCT leczy wypalenie. Wyjątki: Hakari z jackpotem i Higuruma po wyroku.</p>
      <p><b>Starcie domen</b>: gdy rzuca więcej drużyn, przez ${s(T.domain.clash)} liczy się wynik = wyrafinowanie domeny + obrażenia zadane w trakcie starcia. Zwycięzca dostaje domenę na ${pct(T.domain.clashWinScale)} czasu, przegrani dostają wypalenie, remis = wszyscy wypaleni.</p>
      <p>Domeny sojuszników <b>łączą się</b> (${pct(T.domain.fusion)} czasu). 3+ domeny naraz tworzą niestabilną przestrzeń: ${T.domain.chaosDmg} obrażeń co ${s(T.domain.chaosEvery)} wszystkim w starciu. Do trwającego starcia można dołączyć.</p>` },
    { title: "Simple Domain i RCT", html: `
      <p>${k("G")} <b>Simple Domain</b>: na ${s(T.simple.time)} chroni przed pewnymi trafieniami i paraliżem domen (ruch ×${n(T.simple.speedScale)}, bez technik). Odnowienie ${s(T.simple.cd)}.</p>
      <p>${k("H")} <b>RCT (odwrócona technika)</b>: pojawia się pasek ze wskazówką — wciśnij ${k("H")} ponownie, gdy jest w zielonym polu: +${T.rct.heal} HP, w jasnym środku <b>PERFEKT</b> +${T.rct.perfect} HP. Leczy też wypalenie. Odnowienie ${s(T.rct.cd)}, pudło ${s(T.rct.failCd)}. Z pełnym HP nie zadziała.</p>` },
    { title: "Przemiana i przebudzenie", html: `
      <p>Pasek przemiany rośnie z zadanych obrażeń (techniki: ${n(T.awak.tech, 2)} pkt/obrażenie, wręcz: ${n(T.awak.melee, 2)}), otrzymanych (${n(T.awak.taken, 2)}) i za domenę (+${T.awak.domain}).</p>
      <p>Na 33% i 66% zmienia się wygląd postaci. Na 100% — <b>PRZEBUDZENIE</b> na ${s(T.awak.time)}: obrażenia ×${n(T.awak.dmg)}, szybkość ×${n(T.awak.speed)}, odnowienia ×${n(T.awak.cdRate)} szybciej.</p>` },
    { title: "Rundy, drużyny, przywołańce", html: `
      <p>Runda trwa ${T.roundTime} s. Wygrywa ostatnia drużyna na nogach; po czasie — drużyna z większym % zdrowia. Mecz do ${T.roundsToWin} wygranych rund (do ustawienia w pokoju).</p>
      <p>Tryby: 1v1, 2v2, 2v1, każdy na każdego (3–4), boty łatwe/średnie/trudne. Sojusznicy nie ranią się nawzajem.</p>
      <p><b>Przywołańce</b> (Rika, pies, przemienieni, Judgeman) ścigają cel właściciela i przyjmują ciosy. Ciosy, które nie trafiły wojownika, ranią przywołańca w zasięgu.</p>` },
  ];

  // ---------- UI ----------
  const css = document.createElement("style");
  css.textContent = `
  #book { position:absolute; inset:0; z-index:40; display:grid; place-items:center; padding:12px; background:#03050acc; backdrop-filter:blur(3px); }
  .bk { position:relative; width:min(1080px,100%); height:min(680px,calc(100dvh - 24px)); display:grid; grid-template-columns:250px 1fr; background:#2a1a10; border-radius:14px; padding:10px; box-shadow:0 30px 80px #000c, inset 0 0 0 2px #6b4422; }
  .bk-side, .bk-page { background:linear-gradient(90deg,#efe3c8,#f7eedb 12%,#f4ead2); color:#2a2016; border-radius:6px; overflow:auto; }
  .bk-side { border-right:3px solid #c9b48a; border-radius:6px 0 0 6px; padding:14px 10px; box-shadow:inset -14px 0 18px -14px #0005; }
  .bk-page { border-radius:0 6px 6px 0; padding:22px 28px 64px; box-shadow:inset 14px 0 18px -14px #0005; user-select:text; }
  .bk-side h3 { margin:0 0 2px; font:900 20px Georgia, serif; letter-spacing:.06em; text-align:center; color:#5a2a10; }
  .bk-side .sub { text-align:center; font:italic 12px Georgia, serif; color:#7a6040; margin-bottom:10px; }
  .bk-side h4 { margin:12px 4px 4px; font:800 11px system-ui; letter-spacing:.12em; color:#8a6a40; }
  .bk-toc { display:grid; gap:2px; }
  .bk-toc button { display:flex; align-items:center; gap:8px; text-align:left; background:none; border:0; border-radius:6px; padding:5px 8px; color:#3a2a18; font:700 13px Georgia, serif; }
  .bk-toc button:hover { background:#0000000d; }
  .bk-toc button.on { background:#5a2a10; color:#fff3dc; }
  .bk-toc i { width:10px; height:10px; border-radius:50%; flex:none; background:var(--c,#8a6a40); box-shadow:0 0 0 1px #0004; }
  .bk-toc small { margin-left:auto; font:800 9px system-ui; color:#b0342a; letter-spacing:.05em; }
  .bk-toc button.on small { color:#ffd27a; }
  .bk-page h2 { margin:0; font:900 34px Georgia, serif; color:var(--c,#5a2a10); text-shadow:0 1px 0 #0003; letter-spacing:.03em; }
  .bk-page .role { font:italic 15px Georgia, serif; color:#6a5030; margin:2px 0 12px; }
  .bk-stats { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px; }
  .bk-stats span { background:#0000000d; border:1px solid #0000001a; border-radius:20px; padding:3px 10px; font:700 12px system-ui; }
  .bk-pass { background:#fff8e8; border-left:4px solid var(--c,#5a2a10); padding:8px 12px; border-radius:4px; margin-bottom:12px; font:14px/1.5 Georgia, serif; }
  .bk-skill { display:grid; grid-template-columns:44px 1fr; gap:10px; padding:9px 0; border-top:1px dashed #b8a07a; }
  .bk-skill .key { width:40px; height:40px; border-radius:9px; display:grid; place-items:center; background:#2a2016; color:#ffe9c0; font:900 17px system-ui; box-shadow:inset 0 -3px 0 #0008; }
  .bk-skill b.t { display:block; font:900 16px Georgia, serif; color:#3a1a08; }
  .bk-skill p, .bk-gen p { margin:2px 0 6px; font:14px/1.5 Georgia, serif; }
  .bk-gen h2 { margin-bottom:10px; }
  .bk-page kbd { background:#2a2016; color:#ffe9c0; border-color:#0008; }
  .bk-nav { position:absolute; right:22px; bottom:20px; display:flex; gap:8px; align-items:center; }
  .bk-nav button { background:#5a2a10; color:#fff3dc; border-color:#3a1a08; }
  .bk-nav span { font:700 12px Georgia, serif; color:#7a6040; background:#f4ead2; padding:2px 8px; border-radius:8px; }
  .bk-close { position:absolute; top:-6px; right:-6px; width:36px; height:36px; border-radius:50%; padding:0; background:#5a2a10; color:#fff; border:2px solid #f4ead2; z-index:2; }
  .bk-menu { display:none; }
  @media (max-width:760px) {
    .bk { grid-template-columns:1fr; grid-template-rows:auto 1fr; height:calc(100dvh - 24px); padding:6px; }
    .bk-side { border-right:0; border-bottom:3px solid #c9b48a; border-radius:6px 6px 0 0; padding:8px; max-height:30dvh; }
    .bk-side h4, .bk-side .sub { display:none; }
    .bk-toc { grid-template-columns:repeat(2,1fr); }
    .bk-page { border-radius:0 0 6px 6px; padding:14px 14px 64px; }
    .bk-page h2 { font-size:26px; }
    .bk-nav { right:14px; bottom:14px; }
    .bk-nav span { display:none; }
  }`;
  document.head.appendChild(css);

  // the hidden gods' chapters appear only after their secret codes were entered
  const CH = T.chaos, BA = T.balance, GD = T.god;
  const fly = `<b>Lot</b>: przytrzymaj ${k("Spacja")} w powietrzu, by się wznosić; puść — powoli szybuje w dół.`;
  const SECRETS = {
    chaos: { id: "chaos", name: "BÓG CHAOSU", color: "#ff2bd6", role: "UKRYTY BÓG — psuje samą grę",
      passive: `Zwykłe ciało (${T.hp.chaos} HP), ale szybszy od wszystkich (${T.speed.chaos}). ${fly} Jego siła to <b>błędy</b>: okienka, zawieszenia i laser, którym kieruje sam.`,
      skills: [
        ["E", "Błąd krytyczny (okienka)", `Wystrzeliwuje ${CH.glitch.n} uszkodzone pakiety wachlarzem (${n(CH.glitch.dmg)} obrażeń każdy). Trafionemu <b>wyskakuje okienko błędu</b> na ekranie i <b>blokuje mu techniki</b> (E/Q/R/X), dopóki go nie zamknie: kliknięciem <b>✕</b> w rogu okienka albo klawiszem podanym w okienku (to zawsze nieużywany klawisz). Okienko samo znika po ${s(CH.glitch.popup)}. Odnowienie ${s(CH.glitch.cd)}.`],
        ["Q", "Zawieszenie (lag)", `Pocisk-zawiecha: trafiony <b>zamiera w miejscu na ${s(CH.freeze.stun)}</b> — nie rusza się i nic nie robi. Zawieszają się też jego sojusznicy w promieniu ${CH.freeze.r}. Odnowienie ${s(CH.freeze.cd)}.`],
        ["R", "Laser chaosu (sterowany)", `Przez ${s(CH.laser.time)} z dłoni bije laser, którym <b>kierujesz sam</b> — idzie za twoim celownikiem (obraca się najwyżej ${n(CH.laser.turn)} rad/s, więc da się przed nim uciekać). Co ${s(CH.laser.every)} <b>${n(CH.laser.dmg)}</b> każdemu na linii (zasięg ${CH.laser.len}). Kamienne golemy Boga Równowagi zasłaniają przed nim. Odnowienie ${s(CH.laser.cd)}.`],
        ["X", "Ściana", `Stawia przed sobą ścianę (${CH.wall.len} szerokości, ${CH.wall.h} wysokości) na ${s(CH.wall.life)}: to prawdziwa ściana: nie przejdą przez nią żadni gracze (także sojusznicy i sam Bóg Chaosu), potwory ani przywołańce, i zatrzymuje każdy pocisk. Przechodzą tylko <b>lasery</b> — i rozbijają ją na drobinki. Da się ją przeskoczyć podwójnym skokiem albo przelecieć. Odnowienie ${s(CH.wall.cd)}.`],
        ["F", "Rozpad Świata", `Domena na ${s(CH.domain.time)}: <b>arena pęka na 4 kawałki</b>, które odsuwają się na ${Math.round(T.split.off * Math.SQRT2)} — tyle, że zwykła postać przeskoczy szczelinę. Każdy kawałek przechyla się o kilka stopni w inną stronę i podnosi albo opada (do ok. ${Math.max(...Object.values(T.split.pieces).map((p) => Math.abs(p.up)))} px) — na każdy da się wskoczyć zwykłym skokiem. Spadnięcie w otchłań = ${T.split.fallDmg} obrażeń i powrót na kawałek. <b>Kawałki nie wracają po końcu domeny</b> (scala je dopiero domena Boga Równowagi albo nowa runda). Bóg Chaosu <b>lata</b> przez całą domenę, a zamiast ciosów rzuca pociski (LPM ${n(CH.domain.bolt.dmg)}, PPM kula ${n(CH.domain.orb.dmg)}). Kiedy lasery dwóch wrogich bogów spotkają się (Chaos z Równowagą, ale też Chaos z Chaosem albo Równowaga z Równowagą), zaczyna się <b>starcie laserów</b>: obaj klikają ${k("LPM")} — kto klika szybciej, przepycha wiązkę; przegrany dostaje ${T.beamWar.dmg} obrażeń i przez ${s(T.beamWar.stun)} nie może się ruszać. Co ${s(CH.domain.every)} arenę przecina <b>zabłąkany laser</b>: czerwona linia ostrzega przez ${s(CH.domain.warn)}, potem ${n(CH.domain.beamDmg)} obrażeń każdemu na linii — uciekaj w bok! Wyrafinowanie ${T.domain.refine.chaos}.`],
      ] },
    balance: { id: "balance", name: "BÓG RÓWNOWAGI", color: "#e8c25a", role: "UKRYTY BÓG — przywraca porządek",
      passive: `Zwykłe ciało (${T.hp.balance} HP), szybszy od zwykłych (${T.speed.balance}). ${fly} <b>Odporność na chaos</b>: wszystko, co robi Bóg Chaosu, rani go tylko w ${pct(BA.wardDmg)}, a jego okienka i zawieszenia trwają ${pct(BA.ward)} czasu.`,
      skills: [
        ["E", "Oczy Równowagi", `Przez ${s(BA.eyes.time)} z oczu bije laser, którym <b>kierujesz sam</b> (jak laserem Chaosu): co ${s(BA.eyes.every)} <b>${n(BA.eyes.dmg)}</b> każdemu na linii (zasięg ${BA.eyes.len}). Lasery bogów tylko zabierają HP — trafiony może się ruszać i odpowiedzieć własnym laserem. Odnowienie ${s(BA.eyes.cd)}.`],
        ["Q", "Znacznik / Powrót", `Stoisz przy znaczniku (bliżej niż ${BA.mark.near}) albo nie masz go jeszcze — <b>stawiasz znacznik</b> w tym miejscu. Jesteś dalej — <b>teleportujesz się do znacznika</b> z ${s(BA.mark.iframes)} nietykalności. Odnowienie ${s(BA.mark.cd)} (w domenie tylko ${s(BA.mark.domainCd)}).`],
        ["R", "Kamienne golemy", `Przywołuje ${BA.golem.n} kamienne potwory (po ${BA.golem.hp} HP, biją za <b>${n(BA.golem.dmg)}</b> co ${s(BA.golem.every)}, żyją ${s(BA.golem.life)}). Same gonią wrogów, w latających rzucają kamieniami (${n(BA.golem.rock.dmg)}), a lasery wroga zatrzymują się na nich. Odnowienie ${s(BA.golem.cd)}.`],
        ["X", "Uleczenie", `Natychmiast leczy <b>${BA.heal.amount} HP</b>. Odnowienie ${s(BA.heal.cd)}.`],
        ["F", "Przywrócenie Równowagi", `Domena na ${s(BA.domain.time)}: <b>kawałki rozbitej areny wracają na miejsce</b>, Bóg Równowagi leczy się ${n(BA.domain.regen)} HP/s i może <b>cały czas teleportować się do znacznika</b> (odnowienie ${s(BA.mark.domainCd)}). Co ${s(BA.domain.every)} z różnych stron areny wlatują <b>kule równowagi</b> (${n(BA.domain.orb.dmg)} obrażeń, lekko naprowadzane — da się ich unikać). Wyrafinowanie ${T.domain.refine.balance}.`],
      ] },
  };
  const pages = [
    { id: "intro", title: "Wstęp", group: "gen" },
    ...GENERAL.map((g, i) => ({ id: "g" + i, title: g.title, group: "gen", g })),
    ...CLASSES.map((c) => ({ id: c.id, title: c.name, group: "cls", c })),
  ];
  const el = document.createElement("div");
  el.id = "book"; el.className = "hidden";
  el.innerHTML = `<div class="bk"><button class="bk-close" title="Zamknij (ESC)">✕</button>
    <aside class="bk-side"><h3>KSIĘGA TECHNIK</h3><div class="sub">Stick Clash · wszystkie mechaniki</div>
      <h4>MECHANIKI</h4><div class="bk-toc" data-g="gen"></div><h4>WOJOWNICY</h4><div class="bk-toc" data-g="cls"></div></aside>
    <article class="bk-page"></article>
    <div class="bk-nav"><button data-d="-1">← Poprzednia</button><span></span><button data-d="1">Następna →</button></div></div>`;
  (document.querySelector("#app") || document.body).appendChild(el);
  const pageEl = el.querySelector(".bk-page");
  function buildToc() {
    for (const grp of ["gen", "cls"]) {
      el.querySelector(`.bk-toc[data-g="${grp}"]`).innerHTML = pages.filter((p) => p.group === grp).map((p) =>
        `<button data-p="${p.id}" style="--c:${p.c ? p.c.color : "#8a6a40"}"><i></i>${p.title}${p.c && /^NOWY/.test(p.c.role) ? "<small>NOWY</small>" : Object.values(SECRETS).includes(p.c) ? "<small>UKRYTY</small>" : ""}</button>`).join("");
    }
  }
  buildToc();
  function unlockSecret(god) {
    const G = SECRETS[god];
    if (!G || pages.some((p) => p.id === G.id)) return;
    pages.push({ id: G.id, title: G.name, group: "cls", c: G });
    buildToc();
    if (!el.classList.contains("hidden")) render();
  }
  let cur = 0;
  function render() {
    const p = pages[cur];
    if (p.id === "intro") {
      pageEl.style.setProperty("--c", "#5a2a10");
      pageEl.innerHTML = `<div class="bk-gen"><h2>Księga Technik</h2><p class="role">Zapis każdej mechaniki i każdej umiejętności wszystkich ${CLASSES.length} wojowników.</p>
        <p>Po lewej znajdziesz spis treści: najpierw <b>mechaniki ogólne</b> (ruch, walka wręcz, Black Flash, domeny, RCT, przebudzenie), potem rozdział dla każdej postaci — jej pasywka, statystyki i wszystkie techniki pod klawiszami ${k("E")} ${k("Q")} ${k("R")} ${k("X")} oraz domena ${k("F")}.</p>
        <p>Wszystkie liczby w tej księdze są pobierane wprost z zasad gry, więc zawsze są aktualne.</p>
        <p><b>Nowi wojownicy:</b> ${CLASSES.filter((c) => /^NOWY/.test(c.role)).map((c) => `<a href="#" data-p="${c.id}" style="color:${c.color};font-weight:900">${c.name}</a>`).join(", ")}.</p>
        <p>Księgę otworzysz w każdej chwili przyciskiem <b>📖 Księga technik</b> w menu i w pokoju.</p></div>`;
    } else if (p.g) {
      pageEl.style.setProperty("--c", "#5a2a10");
      pageEl.innerHTML = `<div class="bk-gen"><h2>${p.g.title}</h2>${p.g.html}</div>`;
    } else {
      const c = p.c;
      pageEl.style.setProperty("--c", c.color);
      pageEl.innerHTML = `<h2>${c.name}</h2><div class="role">${c.role}</div>
        <div class="bk-stats"><span>❤ HP ${T.hp[c.id]}</span><span>👟 Szybkość ${T.speed[c.id]}</span><span>⛩ Domena ${s({ duelist: T.shrine.time, gojo: T.void.time, yuta: T.swords.time, hakari: T.gamble.time, itadori: T.soulDomain.time, megumi: T.garden.time, jogo: T.coffin.time, mahito: T.perfection.time, todo: T.boogie.time, nanami: T.office.time, choso: T.bloodDomain.time, higuruma: T.trial.time, chaos: CH.domain.time, balance: BA.domain.time }[c.id])}</span><span>✦ Wyrafinowanie ${T.domain.refine[c.id]}</span></div>
        ${(() => { const L = window.StickLore?.of(c.id); return L ? `<div class="bk-pass" style="font-style:italic">📺 <b>${L.title}</b> · ${window.StickLore.roleName(c.id)} — „${L.start}” · w domenie: „${L.domain}”</div>` : ""; })()}
        <div class="bk-pass"><b>Pasywka:</b> ${c.passive}</div>
        ${c.skills.map(([key, name, txt]) => `<div class="bk-skill"><div class="key">${key}</div><div><b class="t">${name}</b><p>${txt}</p></div></div>`).join("")}`;
    }
    pageEl.scrollTop = 0;
    el.querySelectorAll(".bk-toc button").forEach((b) => b.classList.toggle("on", b.dataset.p === p.id));
    el.querySelector(".bk-nav span").textContent = `${cur + 1} / ${pages.length}`;
  }
  function go(id) { const i = pages.findIndex((p) => p.id === id); if (i >= 0) { cur = i; render(); } }
  el.addEventListener("click", (e) => {
    const t = e.target.closest("[data-p],[data-d],.bk-close");
    if (!t) { if (e.target === el) close(); return; }
    e.preventDefault();
    if (t.classList.contains("bk-close")) close();
    else if (t.dataset.d) { cur = (cur + Number(t.dataset.d) + pages.length) % pages.length; render(); }
    else go(t.dataset.p);
  });
  addEventListener("keydown", (e) => {
    if (el.classList.contains("hidden")) return;
    if (e.code === "Escape") { e.stopImmediatePropagation(); close(); }
    else if (e.code === "ArrowRight" || e.code === "PageDown") { cur = (cur + 1) % pages.length; render(); }
    else if (e.code === "ArrowLeft" || e.code === "PageUp") { cur = (cur - 1 + pages.length) % pages.length; render(); }
  }, true);
  function open(id) { el.classList.remove("hidden"); if (id) go(id); else render(); }
  function close() { el.classList.add("hidden"); try { localStorage.setItem("sc-book-seen", "1"); } catch { /* ignore */ } }
  window.StickBook = { open, close, unlockSecret, get isOpen() { return !el.classList.contains("hidden"); }, CLASSES };
})();
