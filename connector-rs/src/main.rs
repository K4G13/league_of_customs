//! connector.exe https://adres-strony  (domyślnie http://localhost:3000)
use reqwest::blocking::Client;
use serde_json::{json, Value};
use std::{collections::HashMap, env, fs, time::Duration};
use tiny_http::{Header, Method, Request, Response, Server};

type Res<T> = Result<T, String>;

struct Lcu {
    http: Client,
    lockfile: String,
    cache: HashMap<String, Value>,
}

impl Lcu {
    fn get(&self, path: &str) -> Res<Value> {
        // port i hasło zmieniają się przy każdym starcie klienta
        let lock = fs::read_to_string(&self.lockfile).map_err(|_| "Włącz klienta LoL.")?;
        let parts: Vec<&str> = lock.trim().split(':').collect();
        if parts.len() < 5 {
            return Err("Nieznany format pliku lockfile.".into());
        }
        let r = self
            .http
            .get(format!("https://127.0.0.1:{}{}", parts[2], path))
            .basic_auth("riot", Some(parts[3]))
            .send()
            .map_err(|_| "Brak połączenia z klientem.")?;
        if !r.status().is_success() {
            return Err(format!("Klient odpowiedział błędem {}.", r.status().as_u16()));
        }
        let text = r.text().map_err(|e| e.to_string())?;
        serde_json::from_str(&text).map_err(|e| e.to_string())
    }

    fn game(&mut self, id: &str) -> Res<Value> {
        if let Some(g) = self.cache.get(id) {
            return Ok(g.clone());
        }
        let mut g = self.get(&format!("/lol-match-history/v1/games/{id}"))?;
        if let Ok(t) = self.get(&format!("/lol-match-history/v1/game-timelines/{id}")) {
            g["timeline"] = t;
        }
        let buys = fs::read_to_string(format!("buys_{id}.json")).ok();
        if let Some(b) = buys.and_then(|b| serde_json::from_str::<Value>(&b).ok()) {
            g["buys"] = b;
        }
        self.cache.insert(id.to_string(), g.clone());
        Ok(g)
    }

    /// ostatnie customy 5v5 z historii zalogowanego gracza
    fn list(&mut self) -> Res<Value> {
        let h = self.get(
            "/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=99",
        )?;
        let games = h["games"]["games"].as_array().ok_or("Brak historii meczów.")?;
        let mut out = Vec::new();
        for g in games.iter().filter(|g| g["gameType"] == "CUSTOM_GAME") {
            let id = g["gameId"].to_string();
            if let Ok(d) = self.game(&id) {
                if d["participants"].as_array().map_or(0, Vec::len) == 10 {
                    out.push(json!({ "id": id, "date": d["gameCreation"] }));
                }
            }
        }
        Ok(Value::Array(out))
    }
}

/// podczas gry co 5 s zapisuje nowe przedmioty graczy (historia meczu ich nie ma)
fn record(lcu: Lcu) {
    let mut game = 0;
    let mut prev: HashMap<(String, u64), u64> = HashMap::new();
    let mut log: Vec<Value> = Vec::new();
    loop {
        std::thread::sleep(Duration::from_secs(5));
        let url = "https://127.0.0.1:2999/liveclientdata/allgamedata";
        let Ok(text) = lcu.http.get(url).send().and_then(|r| r.error_for_status()).and_then(|r| r.text()) else { continue };
        let Ok(live) = serde_json::from_str::<Value>(&text) else { continue };
        let Ok(session) = lcu.get("/lol-gameflow/v1/session") else { continue };
        let Some(id) = session["gameData"]["gameId"].as_u64().filter(|id| *id > 0) else { continue };
        if id != game {
            game = id;
            prev.clear();
            log.clear();
            println!("Nagrywam zakupy w meczu {id}");
        }
        let t = (live["gameData"]["gameTime"].as_f64().unwrap_or(0.0) * 1000.0) as u64;
        for p in live["allPlayers"].as_array().into_iter().flatten() {
            let name = p["riotIdGameName"].as_str().or(p["summonerName"].as_str()).unwrap_or("");
            let name = name.split('#').next().unwrap_or("").to_string();
            let mut now: HashMap<u64, u64> = HashMap::new();
            for i in p["items"].as_array().into_iter().flatten() {
                *now.entry(i["itemID"].as_u64().unwrap_or(0)).or_default() += i["count"].as_u64().unwrap_or(1);
            }
            for (item, count) in &now {
                if *count > prev.get(&(name.clone(), *item)).copied().unwrap_or(0) {
                    log.push(json!({ "name": name, "item": item, "t": t }));
                }
            }
            prev.retain(|k, _| k.0 != name);
            prev.extend(now.into_iter().map(|(item, c)| ((name.clone(), item), c)));
        }
        let _ = fs::write(format!("buys_{id}.json"), Value::Array(log.clone()).to_string());
    }
}

fn header(name: &str, value: &str) -> Header {
    Header::from_bytes(name, value).expect("poprawny nagłówek")
}

fn handle(req: Request, lcu: &mut Lcu, origin: &str) {
    // odpowiadamy tylko naszej stronie
    let allowed = req
        .headers()
        .iter()
        .any(|h| h.field.equiv("Origin") && h.value.as_str() == origin);
    if !allowed {
        let _ = req.respond(Response::empty(403));
        return;
    }
    let cors = header("Access-Control-Allow-Origin", origin);
    let private = header("Access-Control-Allow-Private-Network", "true");
    if *req.method() == Method::Options {
        let _ = req.respond(Response::empty(204).with_header(cors).with_header(private));
        return;
    }
    let result = match req.url() {
        "/games" => lcu.list(),
        url => match url.strip_prefix("/game/") {
            Some(id) if !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit()) => lcu.game(id),
            _ => Err("Błędny adres.".into()),
        },
    };
    let (status, body) = match result {
        Ok(v) => (200, v),
        Err(e) => (502, json!({ "error": e })),
    };
    let response = Response::from_string(body.to_string())
        .with_status_code(status)
        .with_header(header("Content-Type", "application/json"))
        .with_header(cors)
        .with_header(private);
    let _ = req.respond(response);
}

fn main() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    // let origin = env::args().nth(1).unwrap_or_else(|| "http://localhost:3000".into());
    let origin = env::args().nth(1).unwrap_or_else(|| "https://k4g13s-league-of-customs.vercel.app/".into());    
    let origin = origin.trim_end_matches('/');
    let mut lcu = Lcu {
        // klient LoL ma własny certyfikat; łączymy się wyłącznie z 127.0.0.1
        http: Client::builder()
            .danger_accept_invalid_certs(true)
            .no_proxy()
            .timeout(Duration::from_secs(10))
            .build()?,
        lockfile: env::var("LOL_LOCKFILE")
            .unwrap_or_else(|_| r"C:\Riot Games\League of Legends\lockfile".into()),
        cache: HashMap::new(),
    };
    let server = Server::http("127.0.0.1:5123")?;
    let recorder = Lcu { http: lcu.http.clone(), lockfile: lcu.lockfile.clone(), cache: HashMap::new() };
    std::thread::spawn(move || record(recorder));
    println!("Łącznik działa dla {origin}");
    for req in server.incoming_requests() {
        handle(req, &mut lcu, origin);
    }
    Ok(())
}
