/**
 * Model Adapter — Fase 1 Universal Skill Engine (proposal §3.3, §4).
 *
 * SATU definisi tool kanonis (JSON Schema) dipakai untuk semua model.
 * Adapter menerjemahkan definisi itu ke format masing-masing provider:
 *  - Groq / OpenAI: function tools
 *  - Gemini: functionDeclarations
 *
 * Modul ini juga berisi:
 *  - validateToolArgs(): validasi parameter tool di server (lapis 5)
 *  - extractGroqToolCalls() / extractGeminiFunctionCalls(): membaca
 *    permintaan tool dari jawaban model
 */

const GEMINI_UNSUPPORTED_KEYS = new Set([
  "format", // Gemini tidak mendukung format:"email" dkk — server yang memvalidasi
  "additionalProperties", // Gemini menolak additionalProperties:false di beberapa model
  "$schema",
  "$ref",
  "const",
  "examples",
  "default",
  "exclusiveMinimum",
  "exclusiveMaximum",
]);

/**
 * Bersihkan JSON Schema supaya diterima Gemini (subset OpenAPI 3.0).
 * Mengembalikan { schema, stripped } — stripped berisi path kunci yang dibuang,
 * supaya validasi server tetap memakai skema ASLI (bukan yang dibersihkan).
 */
export function sanitizeForGemini(schema, path = "$") {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) {
    return { schema, stripped: [] };
  }
  const out = {};
  const stripped = [];
  for (const [k, v] of Object.entries(schema)) {
    if (GEMINI_UNSUPPORTED_KEYS.has(k)) {
      stripped.push(`${path}.${k}`);
      continue;
    }
    if (k === "properties" && v && typeof v === "object") {
      out.properties = {};
      for (const [pk, pv] of Object.entries(v)) {
        const r = sanitizeForGemini(pv, `${path}.properties.${pk}`);
        out.properties[pk] = r.schema;
        stripped.push(...r.stripped);
      }
      continue;
    }
    if (k === "items") {
      const r = sanitizeForGemini(v, `${path}.items`);
      out.items = r.schema;
      stripped.push(...r.stripped);
      continue;
    }
    out[k] = v;
  }
  return { schema: out, stripped };
}

/** Kanonis → Gemini functionDeclarations. */
export function translateToolsForGemini(tools) {
  const stripped = [];
  const functionDeclarations = (tools || []).map((t) => {
    const r = sanitizeForGemini(t.parameters || { type: "object", properties: {} });
    stripped.push(...r.stripped.map((p) => `${t.name}:${p}`));
    return { name: t.name, description: t.description, parameters: r.schema };
  });
  return { functionDeclarations, stripped };
}

/**
 * Kanonis → Groq / OpenAI function tools.
 * Groq memakai format Chat Completions yang sama dengan OpenAI:
 * { type: "function", function: { name, description, parameters } }.
 * Tidak ada pembersihan skema — OpenAI menerima JSON Schema penuh
 * (termasuk additionalProperties:false dan format).
 */
export function translateToolsForGroq(tools) {
  return (tools || []).map((t) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters || { type: "object", properties: {} },
    },
  }));
}

/**
 * Validasi argumen tool terhadap JSON Schema kanonis (subset).
 * Mengembalikan { ok: boolean, errors: string[] }.
 * Validasi ini berjalan di SERVER dan mengikat — bukan di model.
 */
export function validateToolArgs(tool, args) {
  const errors = [];
  const schema = (tool && tool.parameters) || { type: "object", properties: {} };
  if (args === null || typeof args !== "object" || Array.isArray(args)) {
    return { ok: false, errors: ["argumen tool harus berupa objek"] };
  }
  const props = schema.properties || {};
  const required = schema.required || [];
  for (const name of required) {
    if (args[name] === undefined || args[name] === null || args[name] === "") {
      errors.push(`parameter wajib "${name}" tidak diisi`);
    }
  }
  if (schema.additionalProperties === false) {
    for (const k of Object.keys(args)) {
      if (!Object.prototype.hasOwnProperty.call(props, k)) {
        errors.push(`parameter "${k}" tidak dikenal`);
      }
    }
  }
  for (const [name, value] of Object.entries(args)) {
    const ps = props[name];
    if (!ps || value === undefined || value === null) continue;
    checkValue(name, value, ps, errors);
  }
  return { ok: errors.length === 0, errors };
}

function checkValue(path, value, schema, errors) {
  const t = schema.type;
  if (t === "string") {
    if (typeof value !== "string") return errors.push(`"${path}" harus string`);
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push(`"${path}" minimal ${schema.minLength} karakter`);
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      errors.push(`"${path}" maksimal ${schema.maxLength} karakter`);
    }
    if (schema.pattern) {
      try {
        if (!new RegExp(schema.pattern).test(value)) {
          errors.push(`"${path}" tidak sesuai format yang diminta`);
        }
      } catch (_) {}
    }
  } else if (t === "integer") {
    if (typeof value !== "number" || !Number.isInteger(value)) {
      return errors.push(`"${path}" harus bilangan bulat`);
    }
    checkRange(path, value, schema, errors);
  } else if (t === "number") {
    if (typeof value !== "number" || Number.isNaN(value)) {
      return errors.push(`"${path}" harus angka`);
    }
    checkRange(path, value, schema, errors);
  } else if (t === "boolean") {
    if (typeof value !== "boolean") errors.push(`"${path}" harus true/false`);
  } else if (t === "array") {
    if (!Array.isArray(value)) return errors.push(`"${path}" harus array`);
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`"${path}" minimal ${schema.minItems} item`);
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push(`"${path}" maksimal ${schema.maxItems} item`);
    }
    if (schema.items) {
      value.forEach((item, i) => checkValue(`${path}[${i}]`, item, schema.items, errors));
    }
  } else if (t === "object") {
    if (typeof value !== "object" || Array.isArray(value)) {
      return errors.push(`"${path}" harus objek`);
    }
    const sub = validateToolArgs({ parameters: schema }, value);
    for (const e of sub.errors) errors.push(`${path}: ${e}`);
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`"${path}" harus salah satu dari: ${schema.enum.join(", ")}`);
  }
}

function checkRange(path, value, schema, errors) {
  if (schema.minimum !== undefined && value < schema.minimum) {
    errors.push(`"${path}" minimal ${schema.minimum}`);
  }
  if (schema.maximum !== undefined && value > schema.maximum) {
    errors.push(`"${path}" maksimal ${schema.maximum}`);
  }
}

/**
 * Baca permintaan tool dari jawaban Groq / OpenAI (choice.message).
 * Mengembalikan { text, toolCalls: [{ id, name, args }], errors: [] }.
 * arguments adalah string JSON — kalau gagal di-parse, tool itu dilewati
 * dan dicatat di errors (bukan crash).
 */
export function extractGroqToolCalls(message) {
  const textParts = [];
  const toolCalls = [];
  const errors = [];
  if (!message || typeof message !== "object") return { text: "", toolCalls, errors };
  if (typeof message.content === "string" && message.content) textParts.push(message.content);
  const calls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
  for (const c of calls) {
    const fn = (c && c.function) || {};
    if (!fn.name) {
      errors.push("tool_call tanpa nama fungsi");
      continue;
    }
    let args = {};
    const raw = fn.arguments;
    if (typeof raw === "string") {
      if (raw.trim()) {
        try {
          args = JSON.parse(raw);
        } catch (_) {
          errors.push(`tool "${fn.name}": argumen bukan JSON yang valid`);
          continue;
        }
      }
    } else if (raw && typeof raw === "object") {
      args = raw;
    }
    if (!args || typeof args !== "object" || Array.isArray(args)) {
      errors.push(`tool "${fn.name}": argumen harus berupa objek`);
      continue;
    }
    toolCalls.push({ id: c.id || null, name: fn.name, args });
  }
  return { text: textParts.join(""), toolCalls, errors };
}

/**
 * Baca permintaan function dari jawaban Gemini (candidate).
 * Mengembalikan { text, toolCalls: [{ name, args }], errors: [] }.
 */
export function extractGeminiFunctionCalls(candidate) {
  const textParts = [];
  const toolCalls = [];
  const errors = [];
  const parts = (candidate && candidate.content && candidate.content.parts) || [];
  for (const part of parts) {
    if (!part || typeof part !== "object") continue;
    if (typeof part.text === "string") textParts.push(part.text);
    if (part.functionCall) {
      const fc = part.functionCall;
      if (!fc.name) {
        errors.push("functionCall tanpa nama");
        continue;
      }
      const args = fc.args || {};
      if (typeof args !== "object" || Array.isArray(args)) {
        errors.push(`function "${fc.name}": argumen harus berupa objek`);
        continue;
      }
      toolCalls.push({ name: fc.name, args });
    }
  }
  return { text: textParts.join(""), toolCalls, errors };
}
