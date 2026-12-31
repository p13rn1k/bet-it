# Typy sportowe

Bot (`bot.js`) pobiera z ESPN mecze, kursy i statystyki, liczy typy i rozlicza poprzednie. Strona (`index.html`) pokazuje wynik i co 30 sekund odświeża wyniki trwających meczów. Bez kluczy, bez bibliotek, bez Claude.

## Uruchomienie
1. Repozytorium musi być publiczne (darmowe GitHub Pages).
2. Settings → Pages → Source: **GitHub Actions**.
3. Actions → „Bot i strona” → Run workflow. Potem działa samo co godzinę.

Lokalnie: `node bot.js`, potem `python3 -m http.server`.

## Pliki
- `compare.js` średnie kursy firm z The Odds API, które poprawiają szansę zwycięzcy; klucz tylko w Settings → Secrets → Actions jako `ODDS_API_KEY`
- `market.js` odczyt kursów
- `search.js` wyszukiwarka szans: rozumie wpisany mecz i typ
- `typy.js` jedna wspólna lista typów: zapis i odczyt dla wszystkich zakładek (test: `node test.js`)
- `teams.js` mecze, `players.js` zawodnicy, `live.js` wyniki na żywo i rozliczanie
- `sports.json`, `players.json`, `history.json` dane zapisywane przez bota

Adresy ESPN są publiczne, ale nieoficjalne: mogą się zmienić lub zablokować bota.
Żaden typ nie jest pewny. 18+
