import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { connectDatabase } from "./db.js";
import { Channel } from "./models.js";

const playlistPath = process.env.IPTV_PLAYLIST
  ?? path.resolve(process.cwd(), "..", "Free-TV-IPTV", "playlist.m3u8");
const limit = Number(process.env.IPTV_LIMIT ?? 0);
const allowHttp = process.env.IPTV_ALLOW_HTTP === "true";

interface ParsedChannel {
  name: string;
  logo?: string;
  tvgId?: string;
  countryCode?: string;
  group?: string;
  language?: string;
  url: string;
}

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
const languageByCountry: Record<string, string> = {
  US: "English", GB: "English", AU: "English", CA: "English", IE: "English",
  NZ: "English", IN: "Hindi", PK: "Urdu", BD: "Bengali", LK: "Sinhala",
  DE: "German", AT: "German", CH: "German", FR: "French", BE: "French",
  ES: "Spanish", MX: "Spanish", AR: "Spanish", CL: "Spanish", CO: "Spanish",
  PE: "Spanish", VE: "Spanish", UY: "Spanish", PY: "Spanish", CR: "Spanish",
  DO: "Spanish", IT: "Italian", PT: "Portuguese", BR: "Portuguese",
  NL: "Dutch", SE: "Swedish", NO: "Norwegian", DK: "Danish", FI: "Finnish",
  IS: "Icelandic", PL: "Polish", CZ: "Czech", SK: "Slovak", HU: "Hungarian",
  RO: "Romanian", BG: "Bulgarian", GR: "Greek", TR: "Turkish", RU: "Russian",
  UA: "Ukrainian", BY: "Belarusian", RS: "Serbian", HR: "Croatian",
  SI: "Slovenian", BA: "Bosnian", ME: "Montenegrin", MK: "Macedonian",
  AL: "Albanian", XK: "Albanian", IL: "Hebrew", SA: "Arabic", AE: "Arabic",
  QA: "Arabic", EG: "Arabic", IQ: "Arabic", IR: "Persian", JP: "Japanese",
  KR: "Korean", CN: "Chinese", HK: "Chinese", TW: "Chinese", MO: "Chinese",
  TH: "Thai", VN: "Vietnamese", ID: "Indonesian", MY: "Malay", PH: "Filipino",
  SG: "English", ZA: "English", NG: "English", KE: "English", GH: "English",
};

function parseAttributes(line: string) {
  const attributes: Record<string, string> = {};
  const pattern = /([\w-]+)="([^"]*)"/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(line))) attributes[match[1]] = match[2];
  return attributes;
}

function cleanName(value: string) {
  return value.replace(/[ⓈⓎⓉⒼ]/g, "").replace(/\s+/g, " ").trim();
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function countryName(code?: string) {
  if (!code) return "International";
  try {
    return countryNames.of(code.toUpperCase()) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

function categoryFor(name: string) {
  if (/\b(news|noticias|notícias|nouvelles|nachrichten|haber|cnn|bbc|al jazeera|euronews|24)\b/i.test(name)) return "News";
  if (/\b(sport|sports|deportes|esporte|football|soccer|cricket|basketball|nba|nfl|f1|motorsport|tennis)\b/i.test(name)) return "Sports";
  if (/\b(kids?|children|cartoon|junior|baby)\b/i.test(name)) return "Kids";
  if (/\b(movie|movies|cinema|film|films|kino)\b/i.test(name)) return "Movies";
  if (/\b(music|musica|música|hits|radio)\b/i.test(name)) return "Music";
  if (/\b(documentary|documentales|doku)\b/i.test(name)) return "Documentary";
  return "Entertainment";
}

function parsePlaylist(text: string) {
  const parsed: ParsedChannel[] = [];
  let pending: { attributes: Record<string, string>; title: string } | null = null;

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith("#EXTINF")) {
      const comma = trimmed.lastIndexOf(",");
      const metadata = comma >= 0 ? trimmed.slice(0, comma) : trimmed;
      pending = {
        attributes: parseAttributes(metadata),
        title: comma >= 0 ? trimmed.slice(comma + 1).trim() : "",
      };
      continue;
    }

    if (trimmed.startsWith("#") || !pending) continue;

    const name = cleanName(pending.title || pending.attributes["tvg-name"] || "");
    if (name && /^https?:\/\//i.test(trimmed)) {
      parsed.push({
        name,
        logo: pending.attributes["tvg-logo"] || undefined,
        tvgId: pending.attributes["tvg-id"] || undefined,
        countryCode: pending.attributes["tvg-country"] || undefined,
        group: pending.attributes["group-title"] || undefined,
        language: pending.attributes["tvg-language"] || undefined,
        url: trimmed,
      });
    }
    pending = null;
  }

  return parsed;
}

async function importChannels() {
  if (!fs.existsSync(playlistPath)) {
    throw new Error(`Playlist not found at ${playlistPath}. Set IPTV_PLAYLIST to the M3U path.`);
  }

  const parsed = parsePlaylist(fs.readFileSync(playlistPath, "utf8"));
  const seenUrls = new Set<string>();
  let playable = parsed.filter((entry) => {
    if (seenUrls.has(entry.url)) return false;
    seenUrls.add(entry.url);
    const protocolOk = allowHttp ? /^https?:\/\//i.test(entry.url) : /^https:\/\//i.test(entry.url);
    const formatOk = /\.(m3u8|mpd)(\?|$)/i.test(entry.url);
    const directStream = !/youtube\.com|youtu\.be|twitch\.tv/i.test(entry.url);
    return protocolOk && formatOk && directStream;
  });

  if (limit > 0) playable = playable.slice(0, limit);
  if (!playable.length) throw new Error("No playable HTTPS HLS/DASH channels found in the playlist.");

  const usedSlugs = new Set<string>();
  const documents = playable.map((entry, index) => {
    const base = slugify(entry.tvgId || `${entry.name}-${entry.countryCode ?? "int"}`) || `channel-${index + 1}`;
    let slug = base;
    if (usedSlugs.has(slug)) slug = `${base}-${index + 1}`;
    while (usedSlugs.has(slug)) slug = `${slug}-x`;
    usedSlugs.add(slug);

    const group = entry.group?.trim();
    const country = group && !/^(news|sports|music|movies|kids|entertainment|documentary)$/i.test(group)
      ? group
      : countryName(entry.countryCode);
    const language = entry.language || languageByCountry[entry.countryCode?.toUpperCase() ?? ""] || "International";

    return {
      slug,
      name: entry.name,
      logoUrl: entry.logo,
      category: categoryFor(entry.name),
      country,
      language,
      streamUrl: entry.url,
      licensed: false,
      publicStream: true,
      source: "Free-TV/IPTV",
      tvgId: entry.tvgId,
      isDemo: false,
      published: true,
      minimumPlan: "FREE" as const,
    };
  });

  await connectDatabase();
  const operations = documents.map((document) => ({
    updateOne: {
      filter: { slug: document.slug },
      update: { $set: document },
      upsert: true,
    },
  }));

  for (let index = 0; index < operations.length; index += 500) {
    await Channel.bulkWrite(operations.slice(index, index + 500), { ordered: false });
  }

  if (limit === 0) {
    await Channel.deleteMany({ source: "Free-TV/IPTV", slug: { $nin: documents.map((document) => document.slug) } });
  }

  const total = await Channel.countDocuments({ source: "Free-TV/IPTV", published: true });
  console.log(`Imported ${documents.length} public channels from ${playlistPath}.`);
  console.log(`Total Free-TV/IPTV channels in the database: ${total}.`);
  await mongoose.disconnect();
}

importChannels().catch(async (error) => {
  console.error("IPTV import failed:", error);
  await mongoose.disconnect();
  process.exit(1);
});
