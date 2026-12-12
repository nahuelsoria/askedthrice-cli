// El CLI de askedthrice.com. RETIRADO: las herramientas gratis que envolvia
// (/api/check, /api/tools/repeat, /api/audit) se cerraron el 29/10/2026 y
// contestan 410. El producto es el escaneo pago del sitio.
//
// El codigo de los comandos queda como estaba: si se corre, imprime el error
// de la API, que ya dice que la herramienta se retiro. No se publica una
// version nueva ni se reabre nada desde aca.
//
// `--json` imprime la respuesta cruda de la API. Es lo que usa un agente o un
// script; la salida legible es para una persona.

import { ApiError, DEFAULT_BASE_URL, DEFAULT_TIMEOUT_MS, checkBrand, getBuyerQuestionMap, repeatQuestion, startAudit, startBuyerQuestionMap } from "./api.js";
import { renderAudit, renderCheck, renderMap, renderRepeat } from "./render.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// La version sale de package.json y no de un literal: dos numeros que hay que
// acordarse de subir juntos terminan diciendo cosas distintas, y el que ve el
// usuario seria el que nadie actualiza.
export const VERSION = JSON.parse(
  readFileSync(fileURLToPath(new URL("../package.json", import.meta.url)), "utf8"),
).version;

// La ayuda dice arriba de todo que el CLI esta retirado, para que nadie
// (persona o agente) arme algo sobre comandos que ya no miden. Si un dia las
// herramientas se reabren, este texto se revierte.
const HELP = `askedthrice — RETIRED on 2026-10-29

  This CLI is retired. The free measurements it wrapped were closed on
  2026-10-29, so check, repeat and audit now fail with HTTP 410 ("gone"), and
  map has no new audits to read. There is no newer version to upgrade to.

  The product is now the paid scan at https://askedthrice.com

What the commands did (kept for reference; they no longer measure)
  askedthrice check <brand> [--category <text>]
      Asked one model whether it knew the brand, and whether it named the brand
      in a list for the category built from a prompt that never mentioned it.

  askedthrice repeat <question> [--provider openai|gemini|anthropic]
      Asked one buyer question five times and reported what changed between runs.

  askedthrice audit <brand> --website <url> --category <text>
                            [--location <text>] [--language en|es]
      Crawled the site, asked several providers and repeated each prompt.
      Returned an audit id.

  askedthrice map <audit-id> [--start]
      Read the buyer-question map of an audit.

Options
  --json            Print the raw API response instead of the readable form.
  --timeout <ms>    Give up after this long (default ${DEFAULT_TIMEOUT_MS}).
  --base <url>      Point at another deployment (default ${DEFAULT_BASE_URL}).
  --version, -v     Print the version.
  --help, -h        Print this.

Site   https://askedthrice.com
`;

/**
 * Parseo de argumentos a mano, sin dependencia. Soporta `--flag valor` y
 * `--flag=valor`; los que no empiezan con `--` son posicionales.
 */
export function parseArgs(argv) {
  const positional = [];
  const flags = {};

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("-")) {
      positional.push(arg);
      continue;
    }

    const clean = arg.replace(/^--?/, "");
    const [name, inline] = clean.includes("=") ? [clean.slice(0, clean.indexOf("=")), clean.slice(clean.indexOf("=") + 1)] : [clean, undefined];

    if (inline !== undefined) {
      flags[name] = inline;
      continue;
    }

    // Las banderas booleanas no se comen el siguiente argumento: sin esto,
    // `askedthrice check Acme --json` dejaba "Acme" como valor de --json.
    if (["json", "help", "h", "version", "v", "start"].includes(name)) {
      flags[name] = true;
      continue;
    }

    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      flags[name] = true;
      continue;
    }
    flags[name] = next;
    i += 1;
  }

  return { command: positional[0], positional: positional.slice(1), flags };
}

function requestOptions(flags) {
  const timeout = Number(flags.timeout);
  return {
    baseUrl: typeof flags.base === "string" ? flags.base : DEFAULT_BASE_URL,
    ...(Number.isFinite(timeout) && timeout > 0 ? { timeoutMs: timeout } : {}),
  };
}

class UsageError extends Error {}

/**
 * Corre un comando y devuelve el texto a imprimir. Separado de `main` para que
 * los tests puedan ejercitarlo sin process.exit ni stdout de verdad.
 */
export async function run(argv, { fetchImpl = fetch } = {}) {
  const { command, positional, flags } = parseArgs(argv);

  // --version antes que el caso "sin comando", o `askedthrice --version` cae en
  // la ayuda por no traer un comando adelante.
  if (flags.version || flags.v) return VERSION;
  if (flags.help || flags.h || !command) return HELP;

  const options = { ...requestOptions(flags), fetchImpl };
  const asJson = flags.json === true;

  switch (command) {
    case "check": {
      const brand = positional.join(" ").trim();
      if (!brand) throw new UsageError("Which brand? Try: askedthrice check \"Acme\" --category \"project management\"");
      const result = await checkBrand({ brand, category: typeof flags.category === "string" ? flags.category : undefined, ...options });
      return asJson ? JSON.stringify(result, null, 2) : renderCheck(result);
    }

    case "repeat": {
      const question = positional.join(" ").trim();
      if (!question) throw new UsageError('Which question? Try: askedthrice repeat "best CRM for a small team"');
      const result = await repeatQuestion({ question, provider: typeof flags.provider === "string" ? flags.provider : undefined, ...options });
      return asJson ? JSON.stringify(result, null, 2) : renderRepeat(result);
    }

    case "audit": {
      const brand = positional.join(" ").trim();
      if (!brand) throw new UsageError("Which brand? Try: askedthrice audit \"Acme\" --website acme.com --category \"project management\"");
      if (typeof flags.website !== "string") throw new UsageError("--website is required. A bare domain is fine: --website acme.com");
      if (typeof flags.category !== "string") throw new UsageError('--category is required: the words a buyer would search, like --category "project management"');
      const result = await startAudit({
        brand,
        website: flags.website,
        category: flags.category,
        location: typeof flags.location === "string" ? flags.location : undefined,
        promptLanguage: typeof flags.language === "string" ? flags.language : undefined,
        ...options,
      });
      return asJson ? JSON.stringify(result, null, 2) : renderAudit(result);
    }

    case "map": {
      const auditId = positional[0];
      if (!auditId) throw new UsageError("Which audit? Pass the id that `askedthrice audit` printed.");
      const result = flags.start === true
        ? await startBuyerQuestionMap({ auditId, ...options })
        : await getBuyerQuestionMap({ auditId, ...options });
      return asJson ? JSON.stringify(result, null, 2) : renderMap(result);
    }

    default:
      throw new UsageError(`There is no "${command}" command. Run askedthrice --help for the four that exist.`);
  }
}

/**
 * El mensaje de un fallo. Imprime el `hint` de la API, que es lo unico que le
 * dice a alguien que se comio un 429 si tiene que esperar o cambiar algo.
 */
export function describeFailure(error) {
  if (error instanceof UsageError) return error.message;
  if (!(error instanceof ApiError)) return error?.message ?? "Unknown error.";

  const lines = [error.message];
  if (error.hint) lines.push(`  ${error.hint}`);
  if (error.retryAfterSeconds) {
    const minutes = Math.ceil(error.retryAfterSeconds / 60);
    lines.push(`  Wait about ${minutes} minute${minutes === 1 ? "" : "s"} before trying again.`);
  }
  return lines.join("\n");
}

export async function main(argv = process.argv.slice(2)) {
  try {
    const output = await run(argv);
    process.stdout.write(`${output}\n`);
    return 0;
  } catch (error) {
    process.stderr.write(`${describeFailure(error)}\n`);
    return 1;
  }
}

export { UsageError };
