export async function requestJson(url, body) {
  const response = await fetch(
    url,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || `Błąd HTTP ${response.status}.`);
  }

  return result;
}

export async function requestConnector(path) {
  let response;
  try {
    response = await fetch(`http://127.0.0.1:5123${path}`);
  } catch {
    throw new Error("Uruchom łącznik LoL i spróbuj ponownie.");
  }

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || `Łącznik zwrócił błąd ${response.status}.`);
  }

  return result;
}
