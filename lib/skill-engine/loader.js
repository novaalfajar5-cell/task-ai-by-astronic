/**
 * Loader SKILL.md — Fase 1 Universal Skill Engine (proposal §3.1).
 *
 * Membaca file SKILL.md (format Agent Skills: frontmatter YAML + isi
 * Markdown) menjadi { meta, body }. Parser frontmatter di sini sengaja
 * minimal — hanya mendukung bentuk yang dipakai skill Task AI:
 *  - key: value (string / angka / kosong)
 *  - key: >- / |- / > / | (block scalar, baris-baris berindentasi)
 *  - metadata: (peta satu level: subkey: value)
 *  - allowed-tools: satu nilai string
 * Kalau ada bentuk lain, parser mengembalikan error — jangan ditebak.
 */

export function parseFrontmatter(text) {
  const s = String(text || "");
  if (!s.startsWith("---")) {
    return { data: null, body: s, error: "SKILL.md harus diawali frontmatter ---" };
  }
  const end = s.indexOf("\n---", 3);
  if (end === -1) {
    return { data: null, body: s, error: "frontmatter tidak ditutup (--- penutup tidak ditemukan)" };
  }
  const raw = s.slice(3, end);
  const body = s.slice(end + 4).replace(/^\n+/, "");
  const data = {};
  const lines = raw.split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    i++;
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const m = line.match(/^([A-Za-z0-9_.-]+):\s*(.*)$/);
    if (!m) {
      return { data: null, body, error: `baris frontmatter tidak dikenal: ${line.trim()}` };
    }
    const key = m[1];
    let value = m[2].trim();
    // Block scalar: >- / |- / > / |
    if (value === ">-" || value === "|-" || value === ">" || value === "|") {
      const folded = value.startsWith(">");
      const chomp = value.endsWith("-");
      const block = [];
      while (i < lines.length && /^  +\S/.test(lines[i])) {
        block.push(lines[i].replace(/^  /, ""));
        i++;
      }
      value = folded ? block.join(" ") : block.join("\n");
      if (!chomp) value += "\n";
      data[key] = value;
      continue;
    }
    if (value === "") {
      // Peta satu level (mis. metadata:) — baris berindentasi "  subkey: value"
      const nested = {};
      let any = false;
      while (i < lines.length) {
        const nm = lines[i].match(/^  +([A-Za-z0-9_.-]+):\s*(.*)$/);
        if (!nm) break;
        nested[nm[1]] = nm[2].trim().replace(/^["']|["']$/g, "");
        any = true;
        i++;
      }
      data[key] = any ? nested : "";
      continue;
    }
    data[key] = value.replace(/^["']|["']$/g, "");
  }
  return { data, body, error: null };
}

/** Parse satu file SKILL.md lengkap. */
export function parseSkillMd(text) {
  const { data, body, error } = parseFrontmatter(text);
  if (error || !data) return { meta: null, body, error };
  const meta = {
    name: data.name || "",
    description: data.description || "",
    license: data.license || "",
    compatibility: data.compatibility || "",
    category: (data.metadata && data.metadata["taskai.category"]) || "",
    version: (data.metadata && data.metadata["taskai.version"]) || "",
    tier: (data.metadata && data.metadata["taskai.tier"]) || "",
    risk: (data.metadata && data.metadata["taskai.risk"]) || "",
    connectors: (data.metadata && data.metadata["taskai.connectors"]) || "",
    mcpTools: (data.metadata && data.metadata["taskai.mcp-tools"]) || "",
    dependsOn: (data.metadata && data.metadata["taskai.depends-on"]) || "",
    source: (data.metadata && data.metadata["taskai.source"]) || "",
    creditCost: (data.metadata && data.metadata["taskai.credit-cost"]) || "",
    // Model yang boleh memakai skill ini (taskai.models: arunika).
    // Kosong = semua model (skill lama tidak punya field ini).
    models: ((data.metadata && data.metadata["taskai.models"]) || "")
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean),
    allowedTools: (data["allowed-tools"] || "")
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean),
  };
  return { meta, body, error: null };
}
