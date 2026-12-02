/**
 * Validasi skill — Fase 1 Universal Skill Engine (proposal §3.4, §7.5).
 *
 * Skill TIDAK boleh dijalankan sebelum lolos validasi ini. Aturan FAJAR:
 * jangan jalankan skill/kode dari repo yang belum diverifikasi.
 * Validasi meliputi metadata + hash SHA-256 (skill yang sudah disetujui
 * dicatat hash-nya; kalau isi berubah tanpa persetujuan, hash tidak cocok
 * dan skill ditolak).
 */

import { createHash } from "node:crypto";

export const VALID_CATEGORIES = ["document", "enterprise", "ai-agent", "automation"];
export const VALID_TIERS = ["free", "kirana"];
export const VALID_RISKS = ["low", "medium", "high"];
export const VALID_SOURCES = ["taskai-official", "taskai-verified"];

const NAME_RE = /^[a-z][a-z0-9-]{1,63}$/;
const VERSION_RE = /^\d+\.\d+\.\d+$/;
const TOOL_NAME_RE = /^[a-z][a-zA-Z0-9_]*\.[a-z][a-zA-Z0-9_]*$/; // camelCase diizinkan (mis. gmail.readAttachment, 1 Des 2026)

export function sha256Hex(text) {
  return createHash("sha256").update(String(text), "utf8").digest("hex");
}

/**
 * Validasi metadata skill. Mengembalikan { ok, errors }.
 */
export function validateSkillMeta(meta) {
  const errors = [];
  if (!meta || typeof meta !== "object") {
    return { ok: false, errors: ["metadata skill tidak ada"] };
  }
  if (!NAME_RE.test(meta.name || "")) {
    errors.push(`nama skill "${meta.name || ""}" tidak valid (huruf kecil, angka, tanda -, 2-64 karakter)`);
  }
  const desc = String(meta.description || "");
  if (desc.length < 1 || desc.length > 1024) {
    errors.push("description harus 1-1024 karakter");
  }
  if (!VALID_CATEGORIES.includes(meta.category)) {
    errors.push(`kategori "${meta.category || ""}" tidak dikenal (harus: ${VALID_CATEGORIES.join(", ")})`);
  }
  if (!VERSION_RE.test(meta.version || "")) {
    errors.push(`versi "${meta.version || ""}" harus format semver (mis. 1.0.0)`);
  }
  if (!VALID_TIERS.includes(meta.tier)) {
    errors.push(`tier "${meta.tier || ""}" tidak dikenal (harus: ${VALID_TIERS.join(", ")})`);
  }
  if (!VALID_RISKS.includes(meta.risk)) {
    errors.push(`risiko "${meta.risk || ""}" tidak dikenal (harus: ${VALID_RISKS.join(", ")})`);
  }
  if (!VALID_SOURCES.includes(meta.source)) {
    errors.push(`sumber "${meta.source || ""}" belum terverifikasi (harus: ${VALID_SOURCES.join(", ")})`);
  }
  if (!meta.license) errors.push("license wajib diisi");
  // allowed-tools boleh kosong untuk skill instruksi (tanpa tool, mis.
  // coding dan translate); kalau ada isinya, tiap nama harus valid.
  if (!Array.isArray(meta.allowedTools)) {
    errors.push("allowed-tools harus berupa daftar (boleh kosong untuk skill instruksi)");
  } else {
    for (const t of meta.allowedTools) {
      if (!TOOL_NAME_RE.test(t)) errors.push(`nama tool "${t}" tidak valid (format: namespace.nama)`);
    }
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Verifikasi hash skill terhadap hash yang disetujui.
 * @returns {{ ok: boolean, reason?: string }}
 */
export function verifySkillHash(skillText, expectedHash) {
  if (!expectedHash) return { ok: false, reason: "hash skill yang disetujui belum dicatat" };
  const actual = sha256Hex(skillText);
  if (actual !== expectedHash) {
    return { ok: false, reason: "isi skill berubah — hash tidak cocok dengan yang disetujui" };
  }
  return { ok: true };
}
