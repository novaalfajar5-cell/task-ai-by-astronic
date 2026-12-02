/**
 * Definisi tool kanonis — Fase 1 Universal Skill Engine (proposal §3.3).
 *
 * SATU definisi per tool, dalam JSON Schema. Adapter (lib/model-adapter.js)
 * menerjemahkan definisi ini ke format tool masing-masing provider (Groq/OpenAI, Gemini).
 * Validator memakai definisi ini untuk memeriksa argumen di server.
 *
 * Tool konektor (Gmail, Drive, Sheets, Docs, Forms, Notion, Google Calendar)
 * didefinisikan di connector-tools.js dan digabung di sini supaya getTool
 * dan TOOLS tetap satu pintu.
 */

import { CONNECTOR_TOOLS, getConnectorTool } from "./connector-tools.js";

export const PDF_EXTRACT_TEXT = {
  name: "pdf.extract_text",
  description:
    "Membaca teks dari file PDF yang dilampirkan pengguna. Dipakai bila pengguna melampirkan PDF dan meminta ringkasan, jawaban dari isi, atau olahan lain dari dokumen itu.",
  category: "document",
  skill: "pdf",
  risk: "low",
  requiresApproval: false,
  connector: null,
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      fileName: {
        type: "string",
        maxLength: 200,
        description:
          "Nama file PDF yang dilampirkan (bila ada lebih dari satu lampiran). Kosong = pakai satu-satunya PDF yang dilampirkan.",
      },
      maxChars: {
        type: "integer",
        minimum: 100,
        maximum: 30000,
        description: "Batas karakter teks yang dikembalikan (default 12000).",
      },
    },
    required: [],
    additionalProperties: false,
  },
  returns: {
    type: "object",
    properties: {
      text: { type: "string" },
      pages: { type: "integer" },
      chars: { type: "integer" },
      truncated: { type: "boolean" },
    },
  },
};

export const WEB_SEARCH = {
  name: "web.search",
  description:
    "Mencari informasi terkini di internet (berita terbaru, harga saat ini, peristiwa yang baru terjadi). Dipakai bila pengguna meminta fakta yang mungkin sudah berubah atau butuh data terbaru.",
  category: "ai-agent",
  skill: "web-search",
  risk: "low",
  requiresApproval: false,
  connector: null,
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      query: {
        type: "string",
        minLength: 2,
        maxLength: 500,
        description: "Kata kunci pencarian yang spesifik (bukan kalimat pertanyaan panjang).",
      },
      maxResults: {
        type: "integer",
        minimum: 1,
        maximum: 10,
        description: "Jumlah hasil maksimal yang dikembalikan (default 5).",
      },
    },
    required: ["query"],
    additionalProperties: false,
  },
  returns: {
    type: "object",
    properties: {
      query: { type: "string" },
      results: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string" },
            url: { type: "string" },
            snippet: { type: "string" },
          },
        },
      },
      count: { type: "integer" },
    },
  },
};

export const SPREADSHEET_ANALYZE = {
  name: "spreadsheet.analyze",
  description:
    "Menganalisis file spreadsheet (CSV / Excel .xls / .xlsx) yang dilampirkan pengguna: ringkasan sheet, nama kolom dan tipenya, statistik kolom angka (total, rata-rata, min, maks), dan nilai teratas kolom teks. Dipakai bila pengguna melampirkan spreadsheet dan meminta analisis, ringkasan, atau perhitungan dari datanya.",
  category: "document",
  skill: "spreadsheet",
  risk: "low",
  requiresApproval: false,
  connector: null,
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      fileName: {
        type: "string",
        maxLength: 200,
        description:
          "Nama file spreadsheet yang dilampirkan (bila ada lebih dari satu lampiran). Kosong = pakai satu-satunya spreadsheet yang dilampirkan.",
      },
    },
    required: [],
    additionalProperties: false,
  },
  returns: {
    type: "object",
    properties: {
      fileName: { type: "string" },
      format: { type: "string" },
      sheetCount: { type: "integer" },
      totalRows: { type: "integer" },
      sheets: { type: "array" },
    },
  },
};

export const TOOLS = [PDF_EXTRACT_TEXT, WEB_SEARCH, SPREADSHEET_ANALYZE, ...CONNECTOR_TOOLS];

export function getTool(name) {
  return TOOLS.find((t) => t.name === name) || getConnectorTool(name) || null;
}

export function listTools() {
  return TOOLS.map((t) => ({
    name: t.name,
    description: t.description,
    category: t.category,
    skill: t.skill,
    risk: t.risk,
  }));
}
