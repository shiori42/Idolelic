import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const ENV_PATH = resolve(ROOT, ".env.local");

function loadEnvFile(path) {
  if (!existsSync(path)) return {};

  return Object.fromEntries(
    readFileSync(path, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const separator = line.indexOf("=");
        if (separator === -1) return [line, ""];
        return [line.slice(0, separator), line.slice(separator + 1)];
      }),
  );
}

const env = loadEnvFile(ENV_PATH);
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Supabase が未設定です。.env.local に NEXT_PUBLIC_SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY を設定してください。",
  );
  process.exit(1);
}

const spots = [
  {
    legacy_id: "kamiyado-6",
    name: "渋谷スクランブル交差点",
    work_title: "星空帰り道",
    group_name: "神宿",
    category: "MV",
    prefecture: "東京都",
    region: "関東",
    address: "東京都渋谷区道玄坂2丁目・宇田川町付近",
    description:
      "『星空帰り道』の夜の渋谷巡礼のハブ。タワレコ渋谷店やセンター街とあわせて回りやすい。\n年代: 2010年代",
    latitude: 35.6595,
    longitude: 139.7005,
    source: "official",
  },
  {
    legacy_id: "kamiyado-7",
    name: "センター街入口（宇田川町）",
    work_title: "星空帰り道",
    group_name: "神宿",
    category: "MV",
    prefecture: "東京都",
    region: "関東",
    address: "東京都渋谷区宇田川町付近",
    description:
      "『星空帰り道』の街歩き動線上のポイント。スクランブルからタワレコ方面へつなぐ。\n年代: 2010年代",
    latitude: 35.66035,
    longitude: 139.6989,
    source: "official",
  },
];

const response = await fetch(
  `${supabaseUrl}/rest/v1/community_spots?on_conflict=legacy_id`,
  {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify(spots),
  },
);

if (!response.ok) {
  const detail = await response.text();
  console.error(`投入に失敗しました: ${response.status} ${detail}`);
  process.exit(1);
}

const rows = await response.json();
console.log(`神宿 追加聖地を ${rows.length} 件投入しました。`);
