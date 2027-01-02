//! connector.exe https://adres-strony  (domyślnie https://k4g13s-league-of-customs.vercel.app)
//! Lokalnie: connector.exe http://localhost:3000

use reqwest::blocking::Client;
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    env, fs,
    io::{self, Write},
    path::{Path, PathBuf},
    time::Duration,
};
use tiny_http::{Header, Method, Request, Response, Server};

type Res<T> = Result<T, String>;

const BIND_ADDR: &str = "127.0.0.1:5123";
const DEFAULT_ORIGIN: &str = "https://k4g13s-league-of-customs.vercel.app";
const DEFAULT_LOCKFILE: &str = r"C:\Riot Games\League of Legends\lockfile";
const LIVE_CLIENT_URL: &str = "https://127.0.0.1:2999/liveclientdata/allgamedata";
const VERSION: &str = env!("CARGO_PKG_VERSION");

struct Lcu {
    http: Client,
    status_http: Client,
    lockfile: String,
    cache: HashMap<String, Value>,
}

impl Lcu {
    fn read_lockfile(&self) -> Res<(String, String)> {
        let lock = fs::read_to_string(&self.lockfile).map_err(|_| "Włącz klienta LoL.".to_string())?;
        let parts: Vec<&str> = lock.trim().split(':').collect();
        if parts.len() < 5 {
            return Err("Nieznany format pliku lockfile.".into());
        }
        Ok((parts[2].to_string(), parts[3].to_string()))
    }

    fn get_with(&self, client: &Client, path: &str) -> Res<Value> {
        let (port, password) = self.read_lockfile()?;
        let response = client
            .get(format!("https://127.0.0.1:{port}{path}"))
            .basic_auth("riot", Some(&password))
            .send()
            .map_err(|_| "Brak połączenia z klientem.".to_string())?;
        if !response.status().is_success() {
            return Err(format!(
                "Klient odpowiedział błędem {}.",
                response.status().as_u16()
            ));
        }
        let text = response.text().map_err(|e| e.to_string())?;
        serde_json::from_str(&text).map_err(|e| e.to_string())
    }

    fn get(&self, path: &str) -> Res<Value> {
        self.get_with(&self.http, path)
    }

    fn status(&self) -> Value {
        match self.get_with(&self.status_http, "/lol-summoner/v1/current-summoner") {
            Ok(summoner) => {
                let summoner_name = summoner["gameName"]
                    .as_str()
                    .or_else(|| summoner["displayName"].as_str())
                    .map(|name| match summoner["tagLine"].as_str() {
                        Some(tag) if !tag.is_empty() => format!("{name}#{tag}"),
                        _ => name.to_string(),
                    });
                let phase = self
                    .get_with(&self.status_http, "/lol-gameflow/v1/gameflow-phase")
                    .ok()
                    .and_then(|value| value.as_str().map(String::from));
                let in_game = matches!(phase.as_deref(), Some("InProgress"));

                json!({
                    "ok": true,
                    "version": VERSION,
                    "lcuConnected": true,
                    "summoner": summoner_name,
                    "phase": phase,
                    "inGame": in_game,
                    "error": Value::Null,
                })
            }
            Err(error) => json!({
                "ok": true,
                "version": VERSION,
                "lcuConnected": false,
                "summoner": Value::Null,
                "phase": Value::Null,
                "inGame": false,
                "error": error,
            }),
        }
    }

    fn game(&mut self, id: &str) -> Res<Value> {
        if let Some(cached) = self.cache.get(id) {
            return Ok(cached.clone());
        }
        let mut game = self.get(&format!("/lol-match-history/v1/games/{id}"))?;
        if let Ok(timeline) = self.get(&format!("/lol-match-history/v1/game-timelines/{id}")) {
            game["timeline"] = timeline;
        }
        let buys = fs::read_to_string(format!("buys_{id}.json")).ok();
        if let Some(parsed_buys) = buys.and_then(|raw| serde_json::from_str::<Value>(&raw).ok()) {
            game["buys"] = parsed_buys;
        }
        self.cache.insert(id.to_string(), game.clone());
        Ok(game)
    }

    /// Ostatnie customy 5v5 z historii zalogowanego gracza.
    fn list(&mut self) -> Res<Value> {
        let history = self.get(
            "/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=99",
        )?;
        let games = history["games"]["games"]
            .as_array()
            .ok_or("Brak historii meczów.")?;
        let mut out = Vec::new();
        for game in games.iter().filter(|g| g["gameType"] == "CUSTOM_GAME") {
            let id = game["gameId"].to_string();
            if let Ok(details) = self.game(&id) {
                if details["participants"].as_array().map_or(0, Vec::len) == 10 {
                    out.push(json!({ "id": id, "date": details["gameCreation"] }));
                }
            }
        }
        Ok(Value::Array(out))
    }
}

/// Podczas gry co 5 s zapisuje nowe przedmioty graczy (historia meczu ich nie ma).
fn record(lcu: Lcu) {
    let mut active_game_id = 0;
    let mut prev: HashMap<(String, u64), u64> = HashMap::new();
    let mut log: Vec<Value> = Vec::new();

    loop {
        std::thread::sleep(Duration::from_secs(5));
        let Ok(text) = lcu
            .http
            .get(LIVE_CLIENT_URL)
            .send()
            .and_then(|r| r.error_for_status())
            .and_then(|r| r.text())
        else {
            continue;
        };
        let Ok(live) = serde_json::from_str::<Value>(&text) else {
            continue;
        };
        let Ok(session) = lcu.get("/lol-gameflow/v1/session") else {
            continue;
        };
        let Some(id) = session["gameData"]["gameId"].as_u64().filter(|id| *id > 0) else {
            continue;
        };
        if id != active_game_id {
            active_game_id = id;
            prev.clear();
            log.clear();
            println!("Nagrywam zakupy w meczu {id}");
        }
        let t = (live["gameData"]["gameTime"].as_f64().unwrap_or(0.0) * 1000.0) as u64;
        for player in live["allPlayers"].as_array().into_iter().flatten() {
            let name = player["riotIdGameName"]
                .as_str()
                .or(player["summonerName"].as_str())
                .unwrap_or("");
            let name = name.split('#').next().unwrap_or("").to_string();
            let mut now: HashMap<u64, u64> = HashMap::new();
            for item in player["items"].as_array().into_iter().flatten() {
                *now.entry(item["itemID"].as_u64().unwrap_or(0)).or_default() +=
                    item["count"].as_u64().unwrap_or(1);
            }
            for (item, count) in &now {
                if *count > prev.get(&(name.clone(), *item)).copied().unwrap_or(0) {
                    log.push(json!({ "name": name, "item": item, "t": t }));
                }
            }
            prev.retain(|k, _| k.0 != name);
            prev.extend(now.into_iter().map(|(item, c)| ((name.clone(), item), c)));
        }
        let _ = fs::write(
            format!("buys_{id}.json"),
            Value::Array(log.clone()).to_string(),
        );
    }
}

fn header(name: &str, value: &str) -> Header {
    Header::from_bytes(name, value).expect("poprawny nagłówek")
}

fn respond_json(req: Request, status: u16, body: Value, origin: &str) {
    let response = Response::from_string(body.to_string())
        .with_status_code(status)
        .with_header(header("Content-Type", "application/json"))
        .with_header(header("Access-Control-Allow-Origin", origin))
        .with_header(header("Access-Control-Allow-Methods", "GET, OPTIONS"))
        .with_header(header("Access-Control-Allow-Headers", "Content-Type"))
        .with_header(header("Access-Control-Allow-Private-Network", "true"));
    let _ = req.respond(response);
}

fn handle(req: Request, lcu: &mut Lcu, origin: &str) {
    let allowed = req
        .headers()
        .iter()
        .any(|h| h.field.equiv("Origin") && h.value.as_str() == origin);
    if !allowed {
        let _ = req.respond(Response::empty(403));
        return;
    }
    if *req.method() == Method::Options {
        let response = Response::empty(204)
            .with_header(header("Access-Control-Allow-Origin", origin))
            .with_header(header("Access-Control-Allow-Methods", "GET, OPTIONS"))
            .with_header(header("Access-Control-Allow-Headers", "Content-Type"))
            .with_header(header("Access-Control-Allow-Private-Network", "true"));
        let _ = req.respond(response);
        return;
    }

    let path = req.url().split('?').next().unwrap_or("/");
    if path == "/status" {
        let status = lcu.status();
        respond_json(req, 200, status, origin);
        return;
    }

    let result = match path {
        "/games" => lcu.list().map_err(|e| (502, e)),
        url => match url.strip_prefix("/game/") {
            Some(id) if !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit()) => {
                lcu.game(id).map_err(|e| (502, e))
            }
            _ => Err((404, "Nieznany adres.".into())),
        },
    };

    match result {
        Ok(value) => respond_json(req, 200, value, origin),
        Err((status, message)) => respond_json(req, status, json!({ "error": message }), origin),
    }
}

fn build_client(timeout_secs: u64) -> Result<Client, reqwest::Error> {
    // Klient LoL ma własny certyfikat; łączymy się wyłącznie z 127.0.0.1.
    Client::builder()
        .danger_accept_invalid_certs(true)
        .no_proxy()
        .timeout(Duration::from_secs(timeout_secs))
        .build()
}

fn config_path() -> PathBuf {
    env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|dir| dir.join("connector-config.json")))
        .unwrap_or_else(|| PathBuf::from("connector-config.json"))
}

fn normalize_lockfile_input(raw: &str) -> String {
    let trimmed = raw.trim().trim_matches('"');
    let path = Path::new(trimmed);
    if path
        .file_name()
        .and_then(|n| n.to_str())
        .is_some_and(|n| n.eq_ignore_ascii_case("lockfile"))
    {
        trimmed.to_string()
    } else {
        path.join("lockfile").to_string_lossy().into_owned()
    }
}

fn find_lol_dir() -> Option<PathBuf> {
    let drives = ["C:", "D:", "E:", "F:", "G:"];
    let subdirs = [
        r"Riot Games\League of Legends",
        r"Games\Riot Games\League of Legends",
        r"Gry\Riot Games\League of Legends",
        r"Program Files\Riot Games\League of Legends",
        r"Program Files (x86)\Riot Games\League of Legends",
        r"League of Legends",
        r"Games\League of Legends",
        r"Gry\League of Legends",
    ];
    for drive in drives {
        for sub in subdirs {
            let candidate = PathBuf::from(format!(r"{drive}\{sub}"));
            if candidate.join("lockfile").exists() || candidate.join("LeagueClient.exe").exists() {
                return Some(candidate);
            }
        }
    }
    None
}

fn resolve_lockfile() -> String {
    if let Ok(env_path) = env::var("LOL_LOCKFILE") {
        let trimmed = env_path.trim();
        if !trimmed.is_empty() {
            return normalize_lockfile_input(trimmed);
        }
    }

    let cfg = config_path();
    if let Ok(raw) = fs::read_to_string(&cfg) {
        if let Ok(val) = serde_json::from_str::<Value>(&raw) {
            if let Some(saved) = val.get("lockfile").and_then(Value::as_str) {
                if !saved.trim().is_empty() {
                    return saved.to_string();
                }
            }
        }
    }

    if let Some(dir) = find_lol_dir() {
        let lock = dir.join("lockfile").to_string_lossy().into_owned();
        println!("Znaleziono League of Legends: {}", dir.display());
        return lock;
    }

    println!("Nie znaleziono automatycznie folderu League of Legends.");
    print!("Podaj ścieżkę do folderu gry (np. D:\\Gry\\League of Legends) lub Enter dla domyślnej: ");
    let _ = io::stdout().flush();

    let mut input = String::new();
    if io::stdin().read_line(&mut input).is_ok() {
        let trimmed = input.trim();
        if !trimmed.is_empty() {
            let lock = normalize_lockfile_input(trimmed);
            let _ = fs::write(&cfg, json!({ "lockfile": lock }).to_string());
            println!("Zapisano ścieżkę w {}", cfg.display());
            return lock;
        }
    }

    DEFAULT_LOCKFILE.into()
}

fn main() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let origin = env::args()
        .nth(1)
        .unwrap_or_else(|| DEFAULT_ORIGIN.into());
    let origin = origin.trim_end_matches('/').to_string();
    let lockfile = resolve_lockfile();

    let http = build_client(10)?;
    let status_http = build_client(2)?;

    let mut lcu = Lcu {
        http: http.clone(),
        status_http: status_http.clone(),
        lockfile: lockfile.clone(),
        cache: HashMap::new(),
    };
    let recorder = Lcu {
        http,
        status_http,
        lockfile,
        cache: HashMap::new(),
    };

    let server = Server::http(BIND_ADDR)?;
    std::thread::spawn(move || record(recorder));
    println!("Łącznik v{VERSION} działa na http://{BIND_ADDR} dla {origin}");
    println!("Wskazówka: lokalnie uruchom `connector.exe http://localhost:3000`");

    for req in server.incoming_requests() {
        handle(req, &mut lcu, &origin);
    }
    Ok(())
}
