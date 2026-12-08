import { describe, expect, it } from "vitest";

import type { MockSpot } from "@/data/mock-spots";
import {
  decodeWorkTourId,
  defaultTourOrigin,
  encodeWorkTourId,
  estimateTourWalkStats,
  filterWorkTours,
  findWorkTour,
  groupSpotsByWork,
  nearestStationForTour,
  orderTourSpots,
  suggestTourTravelMode,
} from "@/lib/spots/work-tours";

function spot(partial: Partial<MockSpot> & Pick<MockSpot, "id" | "name">): MockSpot {
  return {
    workTitle: "作品",
    group: "グループ",
    category: "MV",
    prefecture: "東京都",
    region: "関東",
    address: "住所",
    description: "",
    source: "official",
    ...partial,
  };
}

describe("work tour id", () => {
  it("グループとタイトルを往復できる", () => {
    const id = encodeWorkTourId("欅坂46", "サイレントマジョリティー");
    expect(decodeWorkTourId(id)).toEqual({
      group: "欅坂46",
      workTitle: "サイレントマジョリティー",
    });
  });
});

describe("groupSpotsByWork", () => {
  it("同じタイトルをまとめ、か所数が多い順にする", () => {
    const tours = groupSpotsByWork([
      spot({ id: "a", name: "A", workTitle: "一か所" }),
      spot({ id: "b", name: "B", workTitle: "四か所" }),
      spot({ id: "c", name: "C", workTitle: "四か所" }),
      spot({ id: "d", name: "D", workTitle: "四か所" }),
    ]);
    expect(tours.map((tour) => tour.workTitle)).toEqual(["四か所", "一か所"]);
    expect(tours[0].spots).toHaveLength(3);
  });
});

describe("filterWorkTours", () => {
  it("曲名・グループ名で絞り込む", () => {
    const tours = groupSpotsByWork([
      spot({
        id: "a",
        name: "A",
        group: "欅坂46",
        workTitle: "サイレントマジョリティー",
      }),
      spot({
        id: "b",
        name: "B",
        group: "BiSH",
        workTitle: "Bye-Bye Show",
      }),
    ]);
    expect(
      filterWorkTours(tours, "サイレント").map((tour) => tour.workTitle),
    ).toEqual(["サイレントマジョリティー"]);
    expect(filterWorkTours(tours, "BiSH").map((tour) => tour.group)).toEqual([
      "BiSH",
    ]);
    expect(filterWorkTours(tours, "")).toHaveLength(2);
  });
});

describe("findWorkTour", () => {
  it("指定タイトルの聖地だけ返す", () => {
    const tour = findWorkTour(
      [
        spot({ id: "a", name: "A", workTitle: "SUNDAY MORNING" }),
        spot({ id: "b", name: "B", workTitle: "別" }),
      ],
      "グループ",
      "SUNDAY MORNING",
    );
    expect(tour?.spots.map((item) => item.id)).toEqual(["a"]);
  });
});

describe("orderTourSpots", () => {
  it("先頭から近い順に並べる", () => {
    const ordered = orderTourSpots([
      spot({
        id: "start",
        name: "Start",
        latitude: 35.0,
        longitude: 139.0,
      }),
      spot({
        id: "far",
        name: "Far",
        latitude: 35.2,
        longitude: 139.2,
      }),
      spot({
        id: "near",
        name: "Near",
        latitude: 35.01,
        longitude: 139.01,
      }),
    ]);
    expect(ordered.map((item) => item.id)).toEqual(["start", "near", "far"]);
  });

  it("サイレントマジョリティーは実地確認の順にする", () => {
    const ordered = orderTourSpots([
      spot({
        id: "sakura",
        name: "さくら通り",
        workTitle: "サイレントマジョリティー",
        latitude: 35.65615,
        longitude: 139.70005,
      }),
      spot({
        id: "stream",
        name: "渋谷ストリーム",
        workTitle: "サイレントマジョリティー",
        latitude: 35.6467,
        longitude: 139.709,
      }),
      spot({
        id: "inari",
        name: "稲荷橋",
        workTitle: "サイレントマジョリティー",
        latitude: 35.657674,
        longitude: 139.702947,
      }),
      spot({
        id: "seibu",
        name: "西武渋谷店前",
        workTitle: "サイレントマジョリティー",
        latitude: 35.66056,
        longitude: 139.69822,
      }),
    ]);
    expect(ordered.map((item) => item.name)).toEqual([
      "渋谷ストリーム",
      "稲荷橋",
      "さくら通り",
      "西武渋谷店前",
    ]);
  });
});

describe("nearestStationForTour", () => {
  it("作品の最寄り駅を返す", () => {
    expect(nearestStationForTour("サイレントマジョリティー")).toBe("渋谷駅");
    expect(nearestStationForTour("Bye-Bye Show")).toBe("新浦安駅");
    expect(nearestStationForTour("LETTERS")).toBe("渋谷駅");
    expect(nearestStationForTour("僕たちは空を見る")).toBe("渋谷駅");
    expect(nearestStationForTour("HAPPY PARTY NIGHT")).toBe("品川駅");
    expect(nearestStationForTour("星空帰り道")).toBe("渋谷駅");
    expect(nearestStationForTour("ゼンマイ仕掛けの夢")).toBe("五井駅");
    expect(
      nearestStationForTour(
        "未登録の曲",
        [
          spot({
            id: "aki",
            name: "秋葉原の店",
            address: "東京都千代田区外神田1丁目",
          }),
        ],
      ),
    ).toBe("秋葉原駅");
    expect(nearestStationForTour("世界には愛しかない")).toBe("旭川駅");
    expect(nearestStationForTour("その他")).toBeNull();
  });
});

describe("defaultTourOrigin", () => {
  it("最寄り駅がある作品は駅出発を既定にする", () => {
    expect(defaultTourOrigin("サイレントマジョリティー")).toBe("station");
    expect(defaultTourOrigin("世界には愛しかない")).toBe("station");
    expect(defaultTourOrigin("その他")).toBe("current");
  });
});

describe("estimateTourWalkStats", () => {
  it("選んだ聖地の徒歩目安を返す", () => {
    const stats = estimateTourWalkStats([
      spot({
        id: "a",
        name: "A",
        latitude: 35.659,
        longitude: 139.7,
      }),
      spot({
        id: "b",
        name: "B",
        latitude: 35.66,
        longitude: 139.701,
      }),
    ]);
    expect(stats).not.toBeNull();
    expect(stats!.meters).toBeGreaterThan(0);
    expect(stats!.walkMinutes).toBeGreaterThan(0);
    expect(stats!.label).toContain("徒歩おおよそ");
  });
});

describe("suggestTourTravelMode", () => {
  it("近ければ徒歩、遠ければ車", () => {
    expect(
      suggestTourTravelMode([
        spot({ id: "a", name: "A", latitude: 35.659, longitude: 139.7 }),
        spot({ id: "b", name: "B", latitude: 35.66, longitude: 139.701 }),
      ]),
    ).toBe("walking");

    expect(
      suggestTourTravelMode([
        spot({ id: "a", name: "A", latitude: 43.77, longitude: 142.36 }),
        spot({ id: "b", name: "B", latitude: 43.42, longitude: 142.27 }),
      ]),
    ).toBe("driving");
  });
});
