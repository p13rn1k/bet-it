# Płatna wersja strony (konta i subskrypcja)

## Zamknięta wersja (stan obecny)

Strona jest zamknięta: `CLOSED` w `wrangler.jsonc` i `build.js` bez `OPEN=1`. Nie ma kont, płatności ani danych, a bot nic tu nie wysyła. Budzik (`crons`) działa dalej, ale tylko dla prywatnej strony na GitHub Pages. Przed otwarciem:

1. Pisemna zgoda Stripe na sprzedaż typów oraz regulaminy sprawdzone przez prawnika.
2. Dane tylko ze źródeł, które pozwalają na użytek komercyjny. ESPN nie pozwala. Wersja bota bez ESPN jest w historii gita: `git show ffe338f`.
3. Bot poza GitHub Actions i wyłączony budzik (regulamin GitHuba nie pozwala na obsługę płatnej usługi).
4. Przywrócić w `bot.yml` krok wysyłający dane i dopasować tłumaczenia `en*.txt`. Braki pokaże `OPEN=1 node build.js`.
5. Każde nowe źródło danych dopiero po przeczytaniu jego regulaminu.

Obecna strona na GitHub Pages działa bez zmian. Ten katalog to osobna wersja po angielsku: 3 darmowe typy dziennie, reszta po wykupieniu subskrypcji.

- `worker.js`: serwer (Cloudflare Worker). Płatne dane oddaje tylko osobom z aktywną subskrypcją.
- `public/`: strona główna, konto, regulamin i prywatność (**szkice**, żółte pola trzeba uzupełnić).
- `build.js` + `en*.txt`: angielska wersja aplikacji z tego samego kodu co polska. Po zmianie polskiego tekstu popraw też jego wiersz w `en.txt`, inaczej budowanie się zatrzyma.
- `publish.js`: bot wybiera 3 darmowe typy na dzień (UTC) i wysyła dane na serwer.
- `test.js`: test blokady, płatności i kont bez internetu.

```
node site/build.js && node site/test.js
```

## Uruchomienie testowe

1. **Supabase**: nowy projekt → SQL Editor → wklej `schema.sql`. W Authentication ustaw Site URL i Redirect URL na `https://ADRES/account`. Zostaw włączone potwierdzanie maila. Przed startem podłącz własną skrzynkę SMTP, bo wbudowana wysyłka jest tylko do testów.
2. **Stripe, tryb testowy**: produkt z ceną miesięczną 7,99 USD i kategorią podatkową oznaczoną „Eligible for Managed Payments”; w Customer Portal włącz anulowanie; webhook na `https://ADRES/api/webhook` ze zdarzeniami `checkout.session.completed` i `customer.subscription.created`, `.updated`, `.deleted`.
3. **Cloudflare**: id magazynu KV i `vars` są w `wrangler.jsonc`. Klucze tajne dodaj przez `npx wrangler secret put NAZWA` (nigdy do repo): `SUPABASE_SERVICE_KEY`, `STRIPE_KEY`, `STRIPE_WEBHOOK_SECRET`, `INGEST_KEY` (długi losowy ciąg), `GH_TOKEN` (token tylko do tego repo z prawem Actions: write). Potem `node build.js && npx wrangler deploy`.
4. **GitHub**: Settings → Secrets and variables → Actions: zmienna `SITE_URL`, sekret `INGEST_KEY` (ten sam co wyżej).

Nazwa: `NAME` na początku `build.js`. Cena (teraz wpisana jest testowa, w prawdziwym trybie Stripe będzie inna): zmień cenę w Stripe, `STRIPE_PRICE` i `PRICE_LABEL`. Kraje bez sprzedaży: `BLOCKED_COUNTRIES`, np. `"US,AU"`.

## Zanim przyjmiesz prawdziwe pieniądze

- Pisemna zgoda Stripe na sprzedaż typów. Podatki od sprzedaży rozlicza Stripe (Managed Payments, `STRIPE_MANAGED`). Jeśli Stripe na to nie pozwoli: `STRIPE_MANAGED` na `off`, a `STRIPE_TAX` na `on` po konfiguracji Stripe Tax.
- Prywatne repozytorium i wyłączona strona na GitHub Pages. Dopóki są publiczne, płatne typy każdy zobaczy za darmo.
- Źródła danych z prawem do użytku komercyjnego. ESPN takiej zgody nie daje, a wyniki na żywo pobiera przeglądarka użytkownika prosto z ESPN.
- Regulamin, prywatność, zwroty i lista krajów sprawdzone przez prawnika; działalność i podatki z księgowym.
