import type { MockSpot } from "@/data/mock-spots";
import { haversineDistanceMeters } from "@/lib/geo/haversine";
import type { GoogleMapsTourTravelMode } from "@/lib/spots/google-maps";

export type WorkTour = {
  group: string;
  workTitle: string;
  spots: MockSpot[];
};

const WALKING_MAX_METERS = 8_000;

/** 実地確認済みタイトルの推奨順（名前一致で並べ替え） */
const CURATED_SPOT_ORDER: Record<string, string[]> = {
  サイレントマジョリティー: [
    "渋谷ストリーム",
    "稲荷橋",
    "さくら通り",
    "西武渋谷店前",
    "渋谷ストリーム外階段（山手線ホーム眺望）",
    "渋谷川（ジャケット撮影地）",
    "富士見橋",
  ],
  "SUNDAY MORNING": [
    "北野町広場",
    "トーマス坂",
    "風見鶏本舗 北野本店前",
    "北野通り",
  ],
  "Bye-Bye Show": [
    "浦安・鉄鋼通り（工業地帯）",
    "浦安・千鳥エリア",
  ],
  LETTERS: [
    "道玄坂上交差点周辺",
    "渋谷スクランブル交差点",
    "宮益坂歩道橋",
    "宇田川町・公園通り歩道橋付近",
  ],
  僕たちは空を見る: ["渋谷スクランブル交差点", "六本木交差点周辺"],
  いつの日かどこかで: [
    "秩父ミューズパーク 野外ステージ",
    "旧三田川中学校",
  ],
  シルクハットパレード: ["Le CAVE STUDIO", "クリフサイド"],
  "HAPPY PARTY NIGHT": [
    "ビッグエコー品川港南口駅前店",
    "ビッグエコー品川港南口中央店",
  ],
  星空帰り道: [
    "渋谷スクランブル交差点",
    "センター街入口（宇田川町）",
    "タワーレコード渋谷店",
  ],
  ゼンマイ仕掛けの夢: ["小湊鐵道 上総山田駅", "小湊鐵道 光風台駅", "江川海岸"],
};

export type TourOriginPreset = "current" | "station";

/** 作品ごとの最寄り駅（実地・撮影地ベース） */
const NEAREST_STATION_BY_TITLE: Record<string, string> = {
  サイレントマジョリティー: "渋谷駅",
  世界には愛しかない: "旭川駅",
  "SUNDAY MORNING": "三宮駅",
  ゼンマイ仕掛けの夢: "五井駅",
  "Bye-Bye Show": "新浦安駅",
  "BiSH-星が瞬く夜に": "新浦安駅",
  LETTERS: "渋谷駅",
  僕たちは空を見る: "渋谷駅",
  いつの日かどこかで: "西武秩父駅",
  シルクハットパレード: "渋谷駅",
  "Next Flight": "天空橋駅",
  "バチェロレッテは終わらない": "立川駅",
  "HAPPY PARTY NIGHT": "品川駅",
  星空帰り道: "渋谷駅",
  "CONVERSATION FANCY": "渋谷駅",
};

export function nearestStationForTour(
  workTitle: string,
  spots: MockSpot[] = [],
): string | null {
  const curated = NEAREST_STATION_BY_TITLE[workTitle.trim()];
  if (curated) return curated;

  const sample = spots[0];
  if (!sample) return null;
  const area = `${sample.prefecture}${sample.address}${sample.name}`;
  const byArea: [string, string][] = [
    ["旭川", "旭川駅"],
    ["秋葉原", "秋葉原駅"],
    ["外神田", "秋葉原駅"],
    ["神宮前", "原宿駅"],
    ["原宿", "原宿駅"],
    ["渋谷", "渋谷駅"],
    ["新宿", "新宿駅"],
    ["池袋", "池袋駅"],
    ["上野", "上野駅"],
    ["品川", "品川駅"],
    ["お台場", "お台場海浜公園駅"],
    ["有明", "お台場海浜公園駅"],
    ["横浜", "横浜駅"],
    ["中華街", "元町・中華街駅"],
    ["元町", "元町・中華街駅"],
    ["北野", "三宮駅"],
    ["神戸", "三宮駅"],
    ["浦安", "新浦安駅"],
    ["天空橋", "天空橋駅"],
    ["羽田", "天空橋駅"],
    ["立川", "立川駅"],
    ["中野", "中野駅"],
    ["秩父", "西武秩父駅"],
    ["市原", "五井駅"],
    ["五井", "五井駅"],
    ["上総", "五井駅"],
    ["木更津", "木更津駅"],
  ];
  for (const [keyword, station] of byArea) {
    if (area.includes(keyword)) return station;
  }
  return null;
}

export function defaultTourOrigin(
  workTitle: string,
  spots: MockSpot[] = [],
): TourOriginPreset {
  return nearestStationForTour(workTitle, spots) ? "station" : "current";
}

export function tourOriginLabel(
  origin: TourOriginPreset,
  stationName: string | null,
): string | undefined {
  if (origin === "station") return stationName ?? undefined;
  return undefined;
}

function hasCoords(spot: MockSpot) {
  return (
    typeof spot.latitude === "number" &&
    Number.isFinite(spot.latitude) &&
    typeof spot.longitude === "number" &&
    Number.isFinite(spot.longitude)
  );
}

export function encodeWorkTourId(group: string, workTitle: string) {
  return `${group}::${workTitle}`;
}

export function decodeWorkTourId(id: string) {
  let decoded = id;
  try {
    decoded = decodeURIComponent(id);
  } catch {
    decoded = id;
  }
  const idx = decoded.indexOf("::");
  if (idx <= 0 || idx >= decoded.length - 2) return null;
  const group = decoded.slice(0, idx).trim();
  const workTitle = decoded.slice(idx + 2).trim();
  if (!group || !workTitle) return null;
  return { group, workTitle };
}

export function groupSpotsByWork(spots: MockSpot[]): WorkTour[] {
  const map = new Map<string, WorkTour>();
  for (const spot of spots) {
    const group = spot.group.trim();
    const workTitle = spot.workTitle.trim();
    if (!group || !workTitle) continue;
    const key = `${group}::${workTitle}`;
    const existing = map.get(key);
    if (existing) {
      existing.spots.push(spot);
    } else {
      map.set(key, { group, workTitle, spots: [spot] });
    }
  }

  return [...map.values()].sort((a, b) => {
    if (b.spots.length !== a.spots.length) return b.spots.length - a.spots.length;
    const groupCmp = a.group.localeCompare(b.group, "ja");
    if (groupCmp !== 0) return groupCmp;
    return a.workTitle.localeCompare(b.workTitle, "ja");
  });
}

/** 曲名・グループ名でタイトル巡礼一覧を絞り込む */
export function filterWorkTours(tours: WorkTour[], query: string): WorkTour[] {
  const q = query.trim().toLowerCase();
  if (!q) return tours;
  return tours.filter(
    (tour) =>
      tour.workTitle.toLowerCase().includes(q) ||
      tour.group.toLowerCase().includes(q),
  );
}

export function findWorkTour(
  spots: MockSpot[],
  group: string,
  workTitle: string,
): WorkTour | null {
  const matched = spots.filter(
    (spot) => spot.group === group && spot.workTitle === workTitle,
  );
  if (matched.length === 0) return null;
  return { group, workTitle, spots: matched };
}

function orderByCuratedNames(
  spots: MockSpot[],
  names: string[],
): MockSpot[] | null {
  const byName = new Map(spots.map((spot) => [spot.name, spot]));
  const ordered: MockSpot[] = [];
  for (const name of names) {
    const spot = byName.get(name);
    if (!spot) continue;
    ordered.push(spot);
    byName.delete(name);
  }
  if (ordered.length === 0) return null;
  return [...ordered, ...byName.values()];
}

/** 先頭の聖地から近い順に辿る（座標なしは末尾）。実地確認済みは推奨順を優先 */
export function orderTourSpots(spots: MockSpot[]): MockSpot[] {
  const workTitle = spots.find((spot) => spot.workTitle.trim())?.workTitle.trim();
  if (workTitle) {
    const curated = CURATED_SPOT_ORDER[workTitle];
    if (curated) {
      const named = orderByCuratedNames(spots, curated);
      if (named) return named;
    }
  }

  const withCoords = spots.filter(hasCoords);
  const withoutCoords = spots.filter((spot) => !hasCoords(spot));
  if (withCoords.length <= 2) return [...withCoords, ...withoutCoords];

  const remaining = [...withCoords];
  const ordered: MockSpot[] = [remaining.shift()!];
  while (remaining.length > 0) {
    const last = ordered[ordered.length - 1];
    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    remaining.forEach((spot, index) => {
      const distance = haversineDistanceMeters(
        { latitude: last.latitude!, longitude: last.longitude! },
        { latitude: spot.latitude!, longitude: spot.longitude! },
      );
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    });
    ordered.push(remaining.splice(bestIndex, 1)[0]);
  }
  return [...ordered, ...withoutCoords];
}

export function suggestTourTravelMode(
  spots: MockSpot[],
): Exclude<GoogleMapsTourTravelMode, "transit"> {
  const coords = spots.filter(hasCoords);
  if (coords.length < 2) return "walking";

  let maxMeters = 0;
  for (let i = 0; i < coords.length; i += 1) {
    for (let j = i + 1; j < coords.length; j += 1) {
      const meters = haversineDistanceMeters(
        { latitude: coords[i].latitude!, longitude: coords[i].longitude! },
        { latitude: coords[j].latitude!, longitude: coords[j].longitude! },
      );
      if (meters > maxMeters) maxMeters = meters;
    }
  }
  return maxMeters > WALKING_MAX_METERS ? "driving" : "walking";
}

const WALK_METERS_PER_MINUTE = 80;
const STEPS_PER_METER = 1.3;

export type TourWalkEstimate = {
  meters: number;
  walkMinutes: number;
  steps: number;
  label: string;
};

/** 選んだ聖地を順に歩いたときのざっくり距離・時間・歩数目安 */
export function estimateTourWalkStats(spots: MockSpot[]): TourWalkEstimate | null {
  const coords = spots.filter(hasCoords);
  if (coords.length < 2) return null;

  let meters = 0;
  for (let i = 0; i < coords.length - 1; i += 1) {
    meters += haversineDistanceMeters(
      { latitude: coords[i].latitude!, longitude: coords[i].longitude! },
      {
        latitude: coords[i + 1].latitude!,
        longitude: coords[i + 1].longitude!,
      },
    );
  }

  const walkMinutes = Math.max(1, Math.round(meters / WALK_METERS_PER_MINUTE));
  const steps = Math.round(meters * STEPS_PER_METER);
  const km = meters / 1000;
  const distanceLabel =
    km < 1 ? `約${Math.round(meters)}m` : `約${km.toFixed(1)}km`;

  return {
    meters: Math.round(meters),
    walkMinutes,
    steps,
    label: `${distanceLabel} · 徒歩おおよそ${walkMinutes}分 · 歩数目安${steps.toLocaleString("ja-JP")}歩`,
  };
}
