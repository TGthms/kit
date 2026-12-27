import { UNITS_BY_CATEGORY, convertUnit, formatConvertedInput, type UnitCategory } from "../converter/units";
import { CITIES } from "../converter/cities";

function arithmetic(source: string) {
  const tokens = source.match(/\d*\.?\d+|[^\s]/g) ?? [];
  let cursor = 0;
  function factor(): number {
    const token = tokens[cursor++];
    if (token === "-") return -factor();
    if (token === "(") {
      const result = sum();
      return tokens[cursor++] === ")" ? result : NaN;
    }
    return Number(token);
  }
  function product() {
    let value = factor();
    while (["*", "/"].includes(tokens[cursor])) {
      const op = tokens[cursor++];
      value = op === "*" ? value * factor() : value / factor();
    }
    return value;
  }
  function sum() {
    let value = product();
    while (["+", "-"].includes(tokens[cursor])) {
      const op = tokens[cursor++];
      value = op === "+" ? value + product() : value - product();
    }
    return value;
  }
  const value = sum();
  if (cursor === tokens.length && Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER)
    return Number.isInteger(value) ? String(value) : formatConvertedInput(value);
}

export function instant(query: string, locale: string) {
  if (query.length > 128) return;
  const q = query.trim().normalize("NFKC");
  if (!q || q.length > 96) return;
  if (/^[\d\s.+*/()×÷−-]+$/.test(q) && /[\d)]\s*[+*/×÷−-]/.test(q)) {
    const answer = arithmetic(q.replaceAll("×", "*").replaceAll("÷", "/").replaceAll("−", "-"));
    if (answer) return { id: "scientific-calculator", answer };
  }
  const city = CITIES.find((c) => q.toLowerCase() === "time in " + c.name.toLowerCase());
  if (city)
    return {
      id: "timezone-converter",
      answer: new Date().toLocaleTimeString(locale, {
        timeZone: city.zone,
        hour: "numeric",
        minute: "2-digit",
      }),
    };
  const size = q.match(/^compress(?: (?:image|photo)s?)? to (\d{1,6}) *(kib|kb|mb|mib)$/i);
  if (size && Number(size[1]) > 0) {
    const multiplier = size[2].toLowerCase().startsWith("m") ? 1024 : 1;
    return { id: "image-compress", params: "kib=" + Number(size[1]) * multiplier };
  }
  const pair = q.match(
    /^(-?\d*\.?\d+)?\s*([a-z0-9/]+)\s*(?:\s(?:to|a|en|in|nach|zu|em|para|til|till|do|na|в|у|naar|ke|sang|إلى|से|σε|เป็น|i|à|la|olarak|으로|から|轉為|k)\s|→|转|轉|转为|から|=)\s*([a-z0-9/]+)$/i,
  );
  if (!pair) return;
  const [, raw, left, right] = pair;
  if (!raw && /^(png|jpe?g|webp)$/i.test(left) && /^(png|jpe?g|webp)$/i.test(right))
    return { id: "image-convert", params: "format=" + right.toLowerCase().replace("jpg", "jpeg") };
  const value = Number(raw ?? 1);
  if (!Number.isFinite(value)) return;
  for (const category of Object.keys(UNITS_BY_CATEGORY) as UnitCategory[]) {
    const codes = UNITS_BY_CATEGORY[category];
    const find = (unit: string) =>
      codes.find((c) => c === unit) ?? codes.find((c) => c.toLowerCase() === unit.toLowerCase());
    const from = find(left),
      to = find(right);
    if (!from || !to || from === to) continue;
    try {
      const result = convertUnit(category, value, from, to);
      if (Number.isFinite(result))
        return {
          id: (category === "fuelEconomy" ? "fuel-economy" : category) + "-converter",
          answer: formatConvertedInput(result) + " " + to,
          params: new URLSearchParams({ uf: from, ut: to, uv: String(value) }).toString(),
        };
    } catch {
      return;
    }
  }
  if (
    /^[a-z]{3}$/i.test(left) &&
    /^[a-z]{3}$/i.test(right) &&
    Intl.supportedValuesOf?.("currency").includes(left.toUpperCase()) &&
    Intl.supportedValuesOf("currency").includes(right.toUpperCase())
  )
    return {
      id: "currency-converter",
      params: new URLSearchParams({
        uf: left.toUpperCase(),
        ut: right.toUpperCase(),
        uv: String(value),
      }).toString(),
    };
}
