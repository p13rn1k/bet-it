# Typy sportowe

Strona do prywatnego, niekomercyjnego użytku. Bot (`bot.js`) pobiera mecze, kursy i wyniki z The Odds API, liczy typy i rozlicza poprzednie. Strona (`index.html`) pokazuje wynik.

## Źródła i ich warunki
- **The Odds API** (darmowy plan, 500 zapytań miesięcznie): regulamin pozwala pokazywać i przechowywać dane oraz własne wyliczenia, nie pozwala odsprzedawać surowych danych.
- **openfootball**: wyniki piłkarskie do jesieni 2026, CC0 (domena publiczna).
- Nowe źródło wolno dodać dopiero po przeczytaniu jego regulaminu.

## Uruchomienie
1. Settings → Pages → Source: **GitHub Actions**.
2. Settings → Secrets and variables → Actions: `ODDS_API_KEY`.
3. Actions → „Bot i strona” → Run workflow. Potem działa samo.

Testy: `node test.js` i `node site/test.js`. Podgląd: `python3 -m http.server`.

## Pliki
- `zrodlo.js` pobieranie z The Odds API i plan zapytań, `stan.json` jego pamięć (mecze, własne wyniki)
- `nazwy.js` nazwy drużyn, `historia.js` tworzy `historia.json` z openfootball
- `teams.js` szanse i typy, `live.js` rozliczanie, `market.js` ruch kursów, `search.js` wyszukiwarka
- `players.js` zawodnicy (nieużywane, brak źródła)
- `sports.json`, `history.json`, `odds.json` dane dla strony
- `site/` wersja z kontami, obecnie zamknięta

Żaden typ nie jest pewny. 18+
