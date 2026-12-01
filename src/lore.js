// Stick-Clash — nawiązania do serialu: tytuły, rola (decyduje o stroju), okrzyki na start rundy, przy domenie i po wygranej.
(function (root) {
  "use strict";
  // role -> outfit family used by the renderer
  const ROLES = {
    king: "Król Klątw",
    teacher: "Nauczyciel Jujutsu High",
    student: "Uczeń Jujutsu High",
    curse: "Klątwa specjalnej klasy",
    brawler: "Czarownik-zabijaka",
    salaryman: "Czarownik w garniturze",
    painting: "Obraz Śmierci",
    god: "Ukryty bóg",
  };
  const LORE = {
    duelist: { role: "king", title: "Najsilniejsza klątwa w historii", start: "Znaj swoje miejsce, głupcze.", domain: "Rozszerzenie domeny… Malevolent Shrine.", win: "Nudy. Następny." },
    gojo: { role: "teacher", title: "Najsilniejszy czarownik", start: "Spokojnie. Jestem najsilniejszy.", domain: "Ryōiki Tenkai — Unlimited Void.", win: "Przecież mówiłem, że jestem najsilniejszy." },
    yuta: { role: "student", title: "Czarownik specjalnej klasy", start: "Rika, pomóż mi.", domain: "Prawdziwa i wzajemna miłość.", win: "Rika… już po wszystkim." },
    hakari: { role: "brawler", title: "Hazardzista z trzeciego roku", start: "Czujesz to? Gorączkę hazardu!", domain: "Idle Death Gamble — kręcimy!", win: "JACKPOT!" },
    itadori: { role: "student", title: "Naczynie Sukuny", start: "Nie przegram tu!", domain: "Rozszerzenie domeny!", win: "Każdy zasługuje na właściwą śmierć." },
    megumi: { role: "student", title: "Władca Dziesięciu Cieni", start: "Psy Demony!", domain: "Chimera Shadow Garden.", win: "Ratuję ludzi wybiórczo. Ciebie nie." },
    jogo: { role: "curse", title: "Klątwa wulkanu", start: "To my, klątwy, jesteśmy prawdziwymi ludźmi!", domain: "Coffin of the Iron Mountain!", win: "Ludzie to tylko fałszywe istoty." },
    mahito: { role: "curse", title: "Klątwa ludzkiej nienawiści", start: "Dusza poprzedza ciało.", domain: "Self-Embodiment of Perfection.", win: "Przemieniłem cię… na zawsze." },
    todo: { role: "brawler", title: "Najlepszy przyjaciel (tak twierdzi)", start: "Jaki typ kobiet lubisz?", domain: "Mój najlepszy przyjaciel… BOOGIE WOOGIE!", win: "Nudny typ. Żegnaj." },
    nanami: { role: "salaryman", title: "Czarownik pierwszej klasy", start: "Nie lubię nadgodzin.", domain: "Stosunek 7:3. Teraz.", win: "Koniec zmiany. Idę do domu." },
    choso: { role: "painting", title: "Najstarszy z braci", start: "Jestem starszym bratem!", domain: "Krew mojej krwi — Krwawa Rzeka.", win: "Starszy brat zawsze chroni młodszych." },
    higuruma: { role: "salaryman", title: "Adwokat, który został czarownikiem", start: "Sąd rozpoczyna obrady.", domain: "Deadly Sentencing. Proszę wstać.", win: "Sprawa zamknięta." },
    chaos: { role: "god", title: "Bóg Chaosu — błąd w kodzie świata", start: "Błąd krytyczny. Twoja rzeczywistość przestała odpowiadać.", domain: "Rozpad Świata. Niech wszystko się rozsypie.", win: "Nie da się naprawić. Nie da się wygrać." },
    balance: { role: "god", title: "Bóg Równowagi — strażnik porządku", start: "Wszystko wróci na swoje miejsce.", domain: "Przywrócenie Równowagi.", win: "Równowaga została zachowana." },
  };
  root.StickLore = { LORE, ROLES, of: (id) => LORE[id] || LORE.duelist, roleName: (id) => ROLES[(LORE[id] || LORE.duelist).role] };
})(typeof window !== "undefined" ? window : globalThis);
