# Customy 5v5

Aplikacja full-stack oparta na **SvelteKit 3**, **Svelte 5**, **TypeScript**, **Tailwind CSS 4**, komponentach **shadcn-svelte** oraz ikonach **Lucide**. Nowa wersja aplikacji znajduje się w `client2/`, a łącznik League of Legends w `connector-rs2/`.

## Uruchomienie lokalne

Backend (Discord OAuth, bot, API oraz SQLite/Neon) jest wbudowany w `client2/` — **nie trzeba** uruchamiać osobnego `server.js`:

```powershell
npm install --prefix client2
npm run dev
```

Aplikacja uruchamia się pod `http://localhost:3000` i automatycznie wczytuje zmienne z pliku `.env` w katalogu głównym.

## Connector League of Legends (`connector-rs2`)

Zbuduj `connector2.exe`:

```powershell
cd connector-rs2
cargo build --release
```

Uruchom przy włączonym kliencie LoL:

- lokalnie: `connector-rs2\target\release\connector2.exe http://localhost:3000`
- produkcyjnie (domyślnie `https://k4g13s-league-of-customs.vercel.app`): `connector-rs2\target\release\connector2.exe`

`connector2.exe` wystawia `GET /status`, `GET /games` oraz `GET /game/{id}` na `http://127.0.0.1:5123`.

## Konfiguracja Discorda

1. W [Discord Developer Portal](https://discord.com/developers/applications) utwórz aplikację.
2. W **OAuth2** skopiuj Client ID i Client Secret oraz dodaj redirect:
   `<BASE_URL>/auth/callback` (lokalnie: `http://localhost:3000/auth/callback`).
3. W **Bot** skopiuj token i włącz intent członków serwera.
4. Zaproś bota na swój serwer:
   `https://discord.com/oauth2/authorize?client_id=TWOJE_CLIENT_ID&scope=bot`
5. Skopiuj `.env.example` jako `.env` i uzupełnij dane (`ADMIN_ID` to Twoje ID użytkownika Discord).
6. Zaloguj się i w **Ustawieniach** administratora wpisz ID serwera i dokładną nazwę roli.

## Wdrożenie na Vercel

Konfiguracja w `vercel.json` i `package.json` automatycznie buduje `client2/` z `@sveltejs/adapter-vercel` i przenosi `.vercel/output` do katalogu głównego (`scripts/move-vercel-output.js`).

Wymagane zmienne środowiskowe na Vercel:
- `DATABASE_URL` — connection string do Neon Postgres (bez tej zmiennej lokalnie używany jest `mecze.db` SQLite),
- `BASE_URL` — publiczny adres HTTPS aplikacji (np. `https://k4g13s-league-of-customs.vercel.app`),
- `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_BOT_TOKEN`, `ADMIN_ID`.

W Discord Developer Portal upewnij się, że redirect OAuth2 ma wartość `<BASE_URL>/auth/callback`.

## Migracja SQLite → Neon

```powershell
$env:DATABASE_URL="postgresql://..."
npm run migrate-neon
```

## Struktura

- `client2/` — aktualna aplikacja full-stack SvelteKit 3 + TypeScript:
  - `src/routes/` — strony `/`, `/statistics`, `/teams`, `/settings` oraz endpointy `/api/*` i `/auth/*`.
  - `src/lib/server/` — baza danych (SQLite / Neon), Discord OAuth/bot i normalizacja meczów.
  - `src/lib/components/` — komponenty UI (`ui/` shadcn-svelte, `layout/`, `matches/`, `shared/`).
- `connector-rs2/` — nowy łącznik Rust (`connector2.exe`) ze statusem połączenia `GET /status`.
- `scripts/move-vercel-output.js` — przenosi `client2/.vercel/output` do `.vercel/output` podczas buildu na Vercel.
