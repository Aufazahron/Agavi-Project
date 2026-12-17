import { describe, expect, it } from "vitest";
import { answerCategory, computeProgress, computeReadiness, DEFAULT_ANSWER_OPTIONS, deadlineText, deadlineTone, parseAnswerOptions, type AnswerOption } from "./domain";

const HALAL: AnswerOption[] = [
  { value: "Y", label: "Ya", category: "SESUAI" },
  { value: "T", label: "Tidak", category: "TIDAK_SESUAI" },
  { value: "TR", label: "Tidak Relevan", category: "TIDAK_RELEVAN" },
];

describe("computeProgress", () => {
  it("menghitung ACC dibagi tugas yang berlaku, tanpa bobot", () => {
    const p = computeProgress([
      { status: "ACC", applicable: true },
      { status: "ACC", applicable: true },
      { status: "MENUNGGU_REVIEW", applicable: true },
      { status: "PERLU_REVISI", applicable: true },
      { status: "ACC", applicable: false },
    ]);
    expect(p).toMatchObject({ done: 2, total: 4, percent: 50 });
    expect(p.counts.MENUNGGU_REVIEW).toBe(1);
  });

  it("bukti yang baru dikirim belum dihitung selesai", () => {
    expect(computeProgress([{ status: "MENUNGGU_REVIEW", applicable: true }]).percent).toBe(0);
  });

  it("proyek tanpa tugas = 0%", () => {
    expect(computeProgress([]).percent).toBe(0);
  });
});

describe("computeReadiness", () => {
  it("contoh AGAVI: 10 poin, 5 terpenuhi = 50%", () => {
    const items = Array.from({ length: 10 }, (_, i) => ({ aspect: "Area & Fasilitas", finalAnswer: i < 5 ? "SESUAI" : "TIDAK_SESUAI" }));
    expect(computeReadiness(items, DEFAULT_ANSWER_OPTIONS).total.percent).toBe(50);
  });

  it("item Tidak Relevan dikeluarkan dari penyebut, per aspek dan total", () => {
    const r = computeReadiness(
      [
        { aspect: "A", finalAnswer: "Y" },
        { aspect: "A", finalAnswer: "T" },
        { aspect: "A", finalAnswer: "TR" },
        { aspect: "B", finalAnswer: "Y" },
        { aspect: "B", finalAnswer: "TR" },
      ],
      HALAL,
    );
    expect(r.aspects.find((a) => a.aspect === "A")).toMatchObject({ sesuai: 1, tidakSesuai: 1, tidakRelevan: 1, dinilai: 2, percent: 50 });
    expect(r.aspects.find((a) => a.aspect === "B")?.percent).toBe(100);
    expect(r.total).toMatchObject({ sesuai: 2, dinilai: 3, percent: 67 });
  });

  it("item belum dinilai tidak dihitung", () => {
    const r = computeReadiness([{ aspect: "A", finalAnswer: null }, { aspect: "A", finalAnswer: "SESUAI" }], DEFAULT_ANSWER_OPTIONS);
    expect(r.total).toMatchObject({ belumDinilai: 1, dinilai: 1, percent: 100 });
  });
});

describe("deadlineTone", () => {
  const now = new Date("2026-12-17T10:00:00");
  it("hijau bila masih lama, kuning <= 7 hari, merah bila lewat", () => {
    expect(deadlineTone("2027-01-30", false, now)).toBe("aman");
    expect(deadlineTone("2026-12-24", false, now)).toBe("mendekati");
    expect(deadlineTone("2026-12-17", false, now)).toBe("mendekati");
    expect(deadlineTone("2026-12-16", false, now)).toBe("lewat");
  });
  it("tugas selesai tidak dianggap terlambat", () => {
    expect(deadlineTone("2026-01-01", true, now)).toBe("selesai");
  });
  it("teks sisa hari", () => {
    expect(deadlineText("2026-12-14", false, now)).toBe("Lewat 3 hari");
    expect(deadlineText("2026-12-17", false, now)).toBe("Hari ini");
    expect(deadlineText("2026-12-20", false, now)).toBe("3 hari lagi");
  });
});

describe("opsi jawaban", () => {
  it("memakai default bila template tidak mengatur", () => {
    expect(parseAnswerOptions(null)).toEqual(DEFAULT_ANSWER_OPTIONS);
    expect(parseAnswerOptions([{ foo: 1 }])).toEqual(DEFAULT_ANSWER_OPTIONS);
  });
  it("membaca kategori opsi Halal", () => {
    expect(answerCategory(parseAnswerOptions(HALAL), "TR")).toBe("TIDAK_RELEVAN");
    expect(answerCategory(HALAL, "X")).toBeNull();
  });
});
