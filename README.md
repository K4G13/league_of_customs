# Customy 5v5


Backend działa na Node.js, a interfejs użytkownika jest aplikacją SvelteKit 3 i Svelte 5. Style bazują na Tailwind CSS 4, współdzielone elementy UI są w stylu shadcn-svelte, a ikony interfejsu pochodzą z Lucide.

## Uruchomienie

W katalogu projektu uruchom:

```powershell
npm install --prefix client
npm --prefix client run build
node --env-file=.env server.js
```

Otwórz `http://localhost:3000`. Po zmianach w interfejsie ponownie wykonaj `npm --prefix client run build`; serwer Node nie wymaga wtedy restartu.

Zalogowany administrator ma nad nawigacją przyciski podglądu zwykłego użytkownika i osoby niezalogowanej. Podgląd nie zmienia sesji i jest tylko do odczytu; przyciskiem „Wróć do administratora” wrócisz do pełnego widoku.

## Praca nad klientem

Uruchom backend na porcie `3001` w jednym terminalu:

```powershell
$env:PORT = "3001"
node --env-file=.env server.js
```

W drugim terminalu uruchom Vite:

```powershell
npm --prefix client run dev
```

Klient deweloperski działa pod `http://localhost:3000` i przekazuje `/api` oraz `/auth` do backendu. `.env` powinien mieć `BASE_URL=http://localhost:3000`, a ten redirect musi być zarejestrowany w Discordzie. Zatrzymaj serwer Node przed przełączeniem z trybu deweloperskiego na build produkcyjny.

## Konfiguracja Discorda

1. W [Discord Developer Portal](https://discord.com/developers/applications) utwórz aplikację.
2. W **OAuth2** skopiuj Client ID i Client Secret oraz dodaj redirect:
   `http://localhost:3000/auth/callback`
3. W **Bot** skopiuj token i włącz intent członków serwera.
4. Zaproś bota na swój serwer:
   `https://discord.com/oauth2/authorize?client_id=TWOJE_CLIENT_ID&scope=bot`
5. Skopiuj `.env.example` jako `.env` i uzupełnij dane. `ADMIN_ID` to Twoje ID użytkownika Discord (włącz tryb dewelopera, a następnie użyj „Kopiuj identyfikator użytkownika”).
6. Zaloguj się w aplikacji. W **Ustawieniach** administratora wpisz ID serwera i dokładną nazwę roli.

Każdy może zalogować się przez Discorda, ale tylko administrator i użytkownicy z wymaganą rolą zobaczą aplikację. Zalogowana osoba bez tej roli zobaczy jej nazwę i prośbę o nadanie dostępu; niezalogowani zobaczą wyłącznie ekran logowania.

## Łącznik League of Legends

Zbuduj łącznik Rust:

```powershell
cd connector-rs
cargo build --release
```

Uruchom `connector-rs\target\release\connector.exe http://localhost:3000` przy włączonym kliencie LoL.

## Wdrożenie online
Na Vercel ustaw `DATABASE_URL` na connection string z Neona oraz `BASE_URL` na publiczny adres HTTPS. Discord OAuth redirect musi mieć wartość `<BASE_URL>/auth/callback`.

Migracja istniejących danych SQLite do Neon:

```powershell
$env:DATABASE_URL="postgresql://..."
npm run migrate-neon
```

Po migracji możesz usunąć `DB` i `PORT` z konfiguracji produkcyjnej. Aplikacja automatycznie używa Neon, gdy jest ustawione `DATABASE_URL`, a SQLite nadal działa lokalnie bez tej zmiennej.

## Struktura klienta

- `client/src/routes/` — strony `/`, `/statistics`, `/teams` i `/settings` oraz wspólny layout.
- `client/src/lib/components/` — komponenty strony pogrupowane według obszaru; `ui/` zawiera elementy shadcn-svelte.
- `client/src/lib/app-state.svelte.js` — stan klienta i aktualizacje danych po operacjach API.
- `client/src/lib/data/` — wywołania API i obliczenia statystyk/grupowanie meczów.
- `client/src/routes/layout.css` — Tailwind CSS 4 i style aplikacji.
- `client/postcss.config.js` — integracja Tailwinda z PostCSS.
