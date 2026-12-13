import type { Bank, Category, ImportResult, ParsedRow } from "./types";
import { CATEGORY_NAMES } from "./types";
import { parseAmount, toISODate } from "./utils";

type Cell = string | number | boolean | Date | null | undefined;
type Grid = Cell[][];

const CATEGORY_KEYWORDS: { category: Category; terms: string[] }[] = [
  {
    category: "Subscriptions",
    terms: [
      "netflix",
      "spotify",
      "disney+",
      "disney plus",
      "icloud",
      "apple.com/bill",
      "apple bill",
      "chatgpt",
      "openai",
      "adobe",
      "puregym",
      "pure gym",
      "youtube premium",
      "google one",
      "microsoft 365",
      "audible",
      "patreon",
      "substack",
      "prime video",
      "amazon prime",
      "gym membership",
      "membership",
    ],
  },
  {
    category: "Housing",
    terms: ["rent", "landlord", "mortgage", "letting", "property management", "management fee"],
  },
  {
    category: "Utilities",
    terms: [
      "electric ireland",
      "bord gais",
      "bord gáis",
      "energia",
      "sse airtricity",
      "pinergy",
      "vodafone",
      "virgin media",
      "eir",
      "sky ireland",
      "broadband",
      "irish water",
      "waste",
      "gas bill",
      "electricity",
    ],
  },
  {
    category: "Groceries",
    terms: [
      "tesco",
      "lidl",
      "aldi",
      "dunnes",
      "supervalu",
      "supervalu",
      "centra",
      "spar",
      "marks & spencer",
      "marks and spencer",
      "m&s",
      "londis",
      "fresh",
      "grocer",
      "supermarket",
      "butcher",
      "bakery",
      "donnybrook fair",
      "fallon & byrne",
    ],
  },
  {
    category: "Dining",
    terms: [
      "starbucks",
      "costa",
      "pret",
      "coffee",
      "cafe",
      "café",
      "restaurant",
      "nando",
      "boojum",
      "bunsen",
      "wigwam",
      "deliveroo",
      "just eat",
      "justeat",
      "uber eats",
      "mcdonald",
      "kfc",
      "burger",
      "pizza",
      "pub",
      "bar ",
      "the porterhouse",
      "the church",
      "etto",
      "sprout",
      "fumbally",
      "bewley",
      "kaph",
      "clement",
      "insomnia",
      "takeaway",
      "dinner",
      "brunch",
    ],
  },
  {
    category: "Transport",
    terms: [
      "dublin bus",
      "leap card",
      "irish rail",
      "iarnrod",
      "free now",
      "freenow",
      "uber",
      "taxi",
      "ryanair",
      "aer lingus",
      "luas",
      "dublin bikes",
      "toll",
      "parking",
      "circle k",
      "applegreen",
      "fuel",
      "transport",
      "bus ",
      "railway",
    ],
  },
  {
    category: "Health",
    terms: [
      "boots",
      "pharmacy",
      "docmorris",
      "chemist",
      "hospital",
      "clinic",
      "dentist",
      "dental",
      "health",
      "pure pharmacy",
      "optical",
      "physio",
    ],
  },
  {
    category: "Entertainment",
    terms: [
      "cinema",
      "lighthouse",
      "ticketmaster",
      "eventbrite",
      "gig",
      "theatre",
      "theater",
      "museum",
      "concert",
      "steam games",
      "playstation",
      "xbox",
      "entertainment",
    ],
  },
  {
    category: "Shopping",
    terms: [
      "amazon",
      "zara",
      "h&m",
      "penneys",
      "primark",
      "arnotts",
      "brown thomas",
      "ikea",
      "liffey valley",
      "asos",
      "ebay",
      "tk maxx",
      "shopping",
      "clothing",
      "furniture",
      "home store",
    ],
  },
];

const CATEGORY_ALIASES: Record<string, Category> = {
  groceries: "Groceries",
  grocery: "Groceries",
  food: "Groceries",
  dining: "Dining",
  restaurants: "Dining",
  restaurant: "Dining",
  "eating out": "Dining",
  subscriptions: "Subscriptions",
  subscription: "Subscriptions",
  transport: "Transport",
  transportation: "Transport",
  utilities: "Utilities",
  bills: "Utilities",
  shopping: "Shopping",
  health: "Health",
  entertainment: "Entertainment",
  housing: "Housing",
  rent: "Housing",
  income: "Income",
  salary: "Income",
  transfers: "Transfers",
  transfer: "Transfers",
  other: "Other",
  uncategorised: "Other",
};

export function categorizeMerchant(description: string, amount = -1): Category {
  if (amount > 0) return "Income";
  const text = description.toLowerCase();
  if (/\b(salary|payroll|wages|interest paid|refund|reimbursement|cashback)\b/.test(text)) {
    return "Income";
  }
  for (const rule of CATEGORY_KEYWORDS) {
    if (rule.terms.some((term) => text.includes(term))) return rule.category;
  }
  if (/\b(bank fee|account fee|atm|withdrawal|charge)\b/.test(text)) return "Other";
  return "Other";
}

function normalizeHeader(value: Cell): string {
  return String(value ?? "")
    .replace(/\uFEFF/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function findHeaderRow(grid: Grid): number {
  let bestIndex = 0;
  let bestScore = 0;

  for (let index = 0; index < Math.min(grid.length, 30); index += 1) {
    const row = grid[index] ?? [];
    const headers = row.map(normalizeHeader);
    const joined = headers.join("|");
    if (!joined) continue;

    let score = 0;
    const hasDescription = headers.some((header) =>
      /description|merchant|narrative|details|payee/.test(header),
    );
    const hasAmount = headers.some((header) =>
      /amount|debit|credit|paidout|paidin|value/.test(header),
    );
    const hasDate = headers.some((header) => /date|posted|started|completed/.test(header));
    if (hasDescription) score += 3;
    if (hasAmount) score += 3;
    if (hasDate) score += 2;
    if (hasDescription && hasAmount) score += 4;
    if (headers.filter(Boolean).length >= 3) score += 1;

    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  }

  if (bestScore < 4) {
    throw new Error(
      "We couldn't find a transaction table in this file. Check that it has date, description and amount columns.",
    );
  }
  return bestIndex;
}

function columnIndex(headers: string[], candidates: string[]): number {
  for (const candidate of candidates) {
    const exact = headers.indexOf(candidate);
    if (exact >= 0) return exact;
  }
  for (const candidate of candidates) {
    const partial = headers.findIndex((header) => header.includes(candidate));
    if (partial >= 0) return partial;
  }
  return -1;
}

function detectDelimiter(text: string): string {
  const lines = text.split(/\r?\n/).slice(0, 8);
  const counts = {
    ",": lines.reduce((sum, line) => sum + (line.match(/,/g)?.length ?? 0), 0),
    ";": lines.reduce((sum, line) => sum + (line.match(/;/g)?.length ?? 0), 0),
    "\t": lines.reduce((sum, line) => sum + (line.match(/\t/g)?.length ?? 0), 0),
  };
  if (counts[";"] > counts[","] && counts[";"] >= counts["\t"]) return ";";
  if (counts["\t"] > counts[","] && counts["\t"] > counts[";"]) return "\t";
  return ",";
}

function excelSerialToDate(serial: number): Date | null {
  if (!Number.isFinite(serial) || serial < 20000 || serial > 80000) return null;
  // Excel's day zero is 1899-12-30, which already accounts for the 1900 leap-year quirk.
  const utc = new Date(Date.UTC(1899, 11, 30) + Math.round(serial * 86_400_000));
  if (Number.isNaN(utc.getTime())) return null;
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

export function parseFlexibleDate(raw: Cell): string | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return toISODate(raw);
  }
  if (typeof raw === "number") {
    const fromSerial = excelSerialToDate(raw);
    return fromSerial ? toISODate(fromSerial) : null;
  }

  const text = String(raw ?? "").trim();
  if (!text) return null;

  const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    const date = new Date(Number(year), Number(month) - 1, Number(day));
    return Number.isNaN(date.getTime()) ? null : toISODate(date);
  }

  const slashMatch = text.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})/);
  if (slashMatch) {
    const [, first, second, year] = slashMatch;
    let day = Number(first);
    let month = Number(second);
    // Statements in Ireland are day-first. Flip only when the day-first
    // reading is invalid and the month-first one is unambiguous.
    if (day > 12 && month > 12) return null;
    if (month > 12 && day <= 12) {
      [day, month] = [month, day];
    }
    const fullYear = year.length === 2 ? `20${year}` : year;
    const date = new Date(Number(fullYear), month - 1, day);
    if (
      Number.isNaN(date.getTime()) ||
      date.getDate() !== day ||
      date.getMonth() !== month - 1
    ) {
      return null;
    }
    return toISODate(date);
  }

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return toISODate(parsed);
  return null;
}

function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split(" ")
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");
}

function cleanMerchant(description: string): string {
  let merchant = description
    .replace(/\s+/g, " ")
    .replace(/^(card payment( to)?|pos( purchase)?|visa purchase|contactless|debit card)\s+/i, "")
    .replace(/\s+ref(erence)?[:#]?\s*\w+$/i, "")
    .trim();

  if (merchant === merchant.toUpperCase()) {
    merchant = titleCase(merchant);
  }
  return merchant.slice(0, 64) || "Unknown merchant";
}

function normalizeCategory(raw: Cell, description: string, amount: number): Category {
  const value = String(raw ?? "").trim().toLowerCase();
  if (!value) return categorizeMerchant(description, amount);
  if (CATEGORY_ALIASES[value]) return CATEGORY_ALIASES[value];
  const matched = CATEGORY_NAMES.find((category) => category.toLowerCase() === value);
  if (matched) return matched;
  return categorizeMerchant(description, amount);
}

type Format = ImportResult["format"];

function detectFormat(headers: string[], filename: string): Format {
  const joined = headers.join("|");
  if (
    joined.includes("starteddate") ||
    joined.includes("completeddate") ||
    joined.includes("state") ||
    /revolut/i.test(filename)
  ) {
    return "Revolut";
  }
  if (
    joined.includes("description1") ||
    joined.includes("debitamount") ||
    joined.includes("creditamount") ||
    joined.includes("postedtransactionsdate") ||
    /aib/i.test(filename)
  ) {
    return "AIB";
  }
  if (
    headers.some((header) => header.includes("debit")) &&
    headers.some((header) => header.includes("credit"))
  ) {
    return "AIB";
  }
  return "Generic";
}

function bankFromFormat(format: Format, filename: string, fallback: Bank): Bank {
  if (format === "Revolut") return "Revolut";
  if (format === "AIB") return "AIB";
  if (/aib/i.test(filename)) return "AIB";
  if (/revolut/i.test(filename)) return "Revolut";
  return fallback;
}

function extractRows(
  grid: Grid,
  headerRow: number,
  bank: Bank,
): { rows: ParsedRow[]; skipped: number; columns: string[] } {
  const headerValues = (grid[headerRow] ?? []).map((cell) => String(cell ?? "").trim());
  const headers = headerValues.map(normalizeHeader);
  const rows: ParsedRow[] = [];
  let skipped = 0;

  const dateIndex = columnIndex(headers, [
    "completeddate",
    "postedtransactionsdate",
    "postingdate",
    "transactiondate",
    "starteddate",
    "dateposted",
    "date",
  ]);
  const descriptionIndex = columnIndex(headers, [
    "description1",
    "description",
    "merchant",
    "narrative",
    "details",
    "payee",
    "transactiondescription",
  ]);
  const debitIndex = columnIndex(headers, ["debitamount", "debit", "paidout", "moneyout"]);
  const creditIndex = columnIndex(headers, ["creditamount", "credit", "paidin", "moneyin"]);
  const exactAmountIndex = headers.findIndex((header) =>
    ["amount", "transactionamount", "value"].includes(header),
  );
  const amountIndex =
    debitIndex >= 0 || creditIndex >= 0
      ? exactAmountIndex
      : columnIndex(headers, ["amount", "transactionamount", "value"]);
  const categoryIndex = columnIndex(headers, ["category"]);
  const stateIndex = columnIndex(headers, ["state", "status"]);
  const currencyIndex = columnIndex(headers, ["currency"]);

  if (dateIndex < 0 || descriptionIndex < 0) {
    throw new Error("The statement needs both a date and a description column.");
  }
  if (amountIndex < 0 && debitIndex < 0 && creditIndex < 0) {
    throw new Error(
      "No amount column was found. Try a Revolut or AIB export, or a CSV with an Amount column.",
    );
  }

  for (let index = headerRow + 1; index < grid.length; index += 1) {
    const raw = grid[index] ?? [];
    if (!raw.some((cell) => String(cell ?? "").trim() !== "")) continue;

    const date = parseFlexibleDate(raw[dateIndex]);
    const description = String(raw[descriptionIndex] ?? "").trim();
    if (!date || !description) {
      skipped += 1;
      continue;
    }
    if (/^(balance|total|opening|closing|statement|account)\b/i.test(description)) {
      skipped += 1;
      continue;
    }

    if (stateIndex >= 0) {
      const state = String(raw[stateIndex] ?? "").trim().toUpperCase();
      if (state && !["COMPLETED", "SETTLED", "POSTED", ""].includes(state)) {
        skipped += 1;
        continue;
      }
    }

    let amount: number | null = null;
    if (amountIndex >= 0) {
      amount = parseAmount(raw[amountIndex]);
    }
    if (amount === null || amount === 0) {
      const debit = debitIndex >= 0 ? parseAmount(raw[debitIndex]) : null;
      const credit = creditIndex >= 0 ? parseAmount(raw[creditIndex]) : null;
      if (debit !== null && debit !== 0) {
        amount = -Math.abs(debit);
      } else if (credit !== null && credit !== 0) {
        amount = Math.abs(credit);
      }
    }

    if (amount === null || amount === 0) {
      skipped += 1;
      continue;
    }

    const currencyValue = currencyIndex >= 0 ? String(raw[currencyIndex] ?? "").trim() : "EUR";
    if (currencyValue && currencyValue.toUpperCase() !== "EUR") {
      skipped += 1;
      continue;
    }

    const merchant = cleanMerchant(description);
    const category = normalizeCategory(
      categoryIndex >= 0 ? raw[categoryIndex] : "",
      description,
      amount,
    );

    rows.push({
      date,
      merchant,
      description,
      amount,
      currency: "EUR",
      category,
      bank,
    });
  }

  return { rows, skipped, columns: headerValues.filter(Boolean) };
}


/**
 * A small RFC-4180-ish CSV parser. We deliberately avoid SheetJS for CSV:
 * it guesses ambiguous slash dates as US dates, which silently corrupts
 * European statements (12/10/2026 must stay 12 October).
 */
export function parseCsvText(text: string, delimiter: string): Grid {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char === "\r") {
      if (text[index + 1] !== "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      }
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

export async function readGridFromFile(file: File): Promise<Grid> {
  const name = file.name.toLowerCase();
  const extension = name.split(".").pop() ?? "";
  if (!["csv", "xlsx", "xls", "txt"].includes(extension)) {
    throw new Error("Unsupported file type. Upload a CSV or Excel statement.");
  }

  const buffer = await file.arrayBuffer();

  if (extension === "csv" || extension === "txt") {
    const text = new TextDecoder("utf-8").decode(buffer).replace(/^\uFEFF/, "");
    if (!text.trim()) throw new Error("That file is empty.");
    return parseCsvText(text, detectDelimiter(text));
  }

  // Excel support is only paid for when an .xlsx/.xls file is actually read.
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error("The workbook does not contain a sheet.");
  return XLSX.utils.sheet_to_json<Cell[]>(sheet, {
    header: 1,
    raw: true,
    defval: "",
    blankrows: false,
  }) as Grid;
}

export async function importStatementFile(
  file: File,
  options: { format?: "auto" | Format; fallbackBank?: Bank } = {},
): Promise<ImportResult> {
  const grid = await readGridFromFile(file);
  if (grid.length < 2) {
    throw new Error("The file has a header, but no transactions to import.");
  }

  const headerRow = findHeaderRow(grid);
  const headers = (grid[headerRow] ?? []).map(normalizeHeader);
  const format =
    options.format && options.format !== "auto"
      ? options.format
      : detectFormat(headers, file.name);
  const bank = bankFromFormat(format, file.name, options.fallbackBank ?? "Revolut");

  const { rows, skipped, columns } = extractRows(grid, headerRow, bank);
  if (rows.length === 0) {
    throw new Error(
      "We found the columns, but no valid transactions. Check the dates and amounts in your export.",
    );
  }

  const warnings: string[] = [];
  if (skipped > 0) {
    warnings.push(
      `${skipped} row${skipped === 1 ? " was" : "s were"} skipped because they were incomplete, non-EUR or not a transaction.`,
    );
  }
  const nonEur = columns.some((column) => /currency/i.test(column));
  if (!nonEur) {
    warnings.push("No currency column found — all transactions are treated as EUR.");
  }

  return { bank, format, rows, skipped, warnings, columns };
}

export function formatForDisplay(format: ImportResult["format"]): string {
  if (format === "Revolut") return "Revolut export";
  if (format === "AIB") return "AIB export";
  return "Generic statement";
}

