/**
 * Seed awal (aman dijalankan berulang):
 * - layanan dari Excel "Form Chat dan Estimasi"
 * - template Gap Analysis (HACCP, CPPOB, Halal) dan draf template pendampingan
 * - akun Admin pertama
 * - data demo (SEED_DEMO=true) bila database masih kosong
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { PrismaClient } from "../src/generated/prisma/client";
import { GAP_TEMPLATES } from "./data/gap-templates";
import { PENDAMPINGAN_TEMPLATES } from "./data/pendampingan-templates";
import services from "./data/services.json";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const DAY = 86400000;
const daysFromNow = (n: number) => new Date(Date.now() + n * DAY);

function evidenceFor(raw: string): { title: string; evidenceTypes: string[] } {
  if (raw.startsWith("F:")) return { title: raw.slice(2), evidenceTypes: ["FOTO", "VIDEO"] };
  if (raw.startsWith("D:")) return { title: raw.slice(2), evidenceTypes: ["DOKUMEN", "LINK"] };
  return { title: raw, evidenceTypes: ["FOTO", "DOKUMEN"] };
}

async function setCounter(key: string, value: number) {
  await db.counter.upsert({ where: { key }, create: { key, value }, update: { value: { set: value } } });
}

async function bumpCounter(key: string, atLeast: number) {
  const c = await db.counter.findUnique({ where: { key } });
  if (!c || c.value < atLeast) await setCounter(key, atLeast);
}

async function createUser(data: { name: string; email: string; role: "ADMIN" | "KONSULTAN" | "CLIENT"; password: string; companyId?: string; title?: string; phone?: string }) {
  const existing = await db.user.findUnique({ where: { email: data.email } });
  if (existing) return existing;
  const id = randomUUID();
  const user = await db.user.create({
    data: { id, name: data.name, email: data.email, role: data.role, status: "ACTIVE", emailVerified: true, companyId: data.companyId, title: data.title, phone: data.phone },
  });
  await db.account.create({ data: { id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: await hashPassword(data.password) } });
  return user;
}

async function seedServices() {
  for (const s of services) {
    await db.service.upsert({
      where: { code: s.code },
      create: s,
      update: { name: s.name, estimateMonths: s.estimateMonths, estimateNote: s.estimateNote, intakeQuestions: s.intakeQuestions },
    });
  }
  console.log(`✓ ${services.length} layanan`);
}

async function seedTemplates() {
  let created = 0;
  for (const t of GAP_TEMPLATES) {
    if (await db.template.findUnique({ where: { code: t.code } })) continue;
    const service = await db.service.findUniqueOrThrow({ where: { code: t.service } });
    let n = 0;
    await db.template.create({
      data: {
        code: t.code,
        name: t.name,
        kind: "GAP",
        serviceId: service.id,
        description: t.description,
        status: "AKTIF",
        answerOptions: t.answerOptions,
        aspects: {
          create: t.aspects.map(([name, items], order) => ({
            name,
            order,
            items: { create: items.map((raw, i) => ({ code: `GA-${String(++n).padStart(2, "0")}`, ...evidenceFor(raw), mandatory: true, order: i })) },
          })),
        },
      },
    });
    created++;
  }
  for (const t of PENDAMPINGAN_TEMPLATES) {
    if (await db.template.findUnique({ where: { code: t.code } })) continue;
    const service = await db.service.findUniqueOrThrow({ where: { code: t.service } });
    let n = 0;
    await db.template.create({
      data: {
        code: t.code,
        name: t.name,
        kind: "PENDAMPINGAN",
        serviceId: service.id,
        description: t.description,
        status: "DRAFT",
        aspects: {
          create: t.aspects.map(([name, tasks], order) => ({
            name,
            order,
            items: {
              create: tasks.map(([title, guidance, priority, due, evidenceTypes], i) => ({
                code: `T-${String(++n).padStart(2, "0")}`,
                title,
                guidance,
                defaultPriority: priority,
                dueOffsetDays: due,
                evidenceTypes,
                mandatory: true,
                order: i,
              })),
            },
          })),
        },
      },
    });
    created++;
  }
  await bumpCounter("TMP", GAP_TEMPLATES.length + PENDAMPINGAN_TEMPLATES.length);
  console.log(`✓ template (${created} baru)`);
}

async function seedAdmin() {
  if (await db.user.count({ where: { role: "ADMIN" } })) return;
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@agavi.local").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? "agavi12345";
  await createUser({ name: "Admin AGAVI", email, role: "ADMIN", password, title: "Administrator" });
  console.log(`✓ akun Admin: ${email} / ${password}  (segera ganti password lewat "Kirim ulang undangan")`);
}

async function seedDemo() {
  if (process.env.SEED_DEMO === "false") return;
  if (await db.company.count()) return;
  const password = "agavi12345";

  const roti = await db.company.create({
    data: {
      code: "COMP-001",
      name: "PT Roti Makmur",
      businessType: "Industri roti",
      address: "Jl. Contoh Industri No. 12, Bandung",
      picName: "Bu Dina",
      picPhone: "0812-0000-1111",
      picEmail: "dina@contoh.test",
      nib: "1234567890123",
      scale: "Usaha Menengah",
      scopes: ["Penerimaan bahan baku", "Penyimpanan bahan baku", "Produksi/pengolahan", "Pengemasan", "Distribusi produk"],
      facilityNote: "Satu lokasi produksi",
      profileCompletedAt: daysFromNow(-40),
      intake: { "Nama PIC": "Bu Dina", "Sudah punya BPOM dan Halal?": "Sudah BPOM, Halal dalam proses", "Kebutuhan pendampingan": "Implementasi HACCP" },
    },
  });
  const sentosa = await db.company.create({
    data: { code: "COMP-002", name: "PT Sentosa Food", businessType: "Makanan beku", address: "Jl. Raya Industri 8, Bekasi", picName: "Pak Adi", picEmail: "adi@contoh.test", picPhone: "0813-0000-2222" },
  });
  await setCounter("COMP", 2);

  const dina = await createUser({ name: "Bu Dina", email: "dina@contoh.test", role: "CLIENT", password, companyId: roti.id, title: "PIC Mutu", phone: "0812-0000-1111" });
  await createUser({ name: "Pak Adi", email: "adi@contoh.test", role: "CLIENT", password, companyId: sentosa.id, title: "Pemilik" });
  const ka = await createUser({ name: "Konsultan A", email: "konsultan.a@contoh.test", role: "KONSULTAN", password, title: "Lead Konsultan" });
  const kb = await createUser({ name: "Konsultan B", email: "konsultan.b@contoh.test", role: "KONSULTAN", password, title: "Konsultan" });
  const admin = await db.user.findFirstOrThrow({ where: { role: "ADMIN" } });

  // GA-001: HACCP PT Roti Makmur, sudah terbit
  const haccpTpl = await db.template.findUniqueOrThrow({
    where: { code: "TMP-001" },
    include: { aspects: { orderBy: { order: "asc" }, include: { items: { orderBy: { order: "asc" } } } } },
  });
  const flat = haccpTpl.aspects.flatMap((a) => a.items.map((it) => ({ a, it })));
  const gaps = new Set([1, 4, 9, 12, 17, 22, 26, 30, 33, 38, 41, 44, 48, 51, 55]);
  const ga = await db.assessment.create({
    data: {
      code: "GA-001",
      companyId: roti.id,
      templateId: haccpTpl.id,
      serviceId: haccpTpl.serviceId,
      consultantId: ka.id,
      method: "REMOTE",
      status: "TERBIT",
      answerOptions: haccpTpl.answerOptions ?? [],
      submittedAt: daysFromNow(-35),
      publishedAt: daysFromNow(-30),
      followUp: "LANJUT",
      summary: "Dokumentasi sanitasi dan pemantauan suhu belum konsisten; pemisahan area perlu didokumentasikan. Dasar program prasyarat sudah berjalan.",
      createdById: admin.id,
      items: {
        create: flat.map(({ a, it }, order) => {
          const tidak = gaps.has(order);
          return {
            aspect: a.name,
            code: it.code,
            title: it.title,
            guidance: it.guidance,
            evidenceTypes: it.evidenceTypes,
            order,
            status: "DITINJAU" as const,
            answer: tidak ? "TIDAK_SESUAI" : "SESUAI",
            note: tidak ? "Belum tersedia / belum konsisten." : "Sudah diterapkan dan terdokumentasi.",
            filledById: dina.id,
            filledAt: daysFromNow(-36),
            finalAnswer: tidak ? "TIDAK_SESUAI" : "SESUAI",
            reviewNote: tidak ? "Perlu dilengkapi dan didokumentasikan; masuk checklist pendampingan." : "Sesuai. Pertahankan dan verifikasi berkala.",
            reviewedById: ka.id,
            reviewedAt: daysFromNow(-31),
          };
        }),
      },
    },
    include: { items: { orderBy: { order: "asc" } } },
  });

  // GA-002: HACCP PT Sentosa Food, sedang pengisian (site visit)
  await db.assessment.create({
    data: {
      code: "GA-002",
      companyId: sentosa.id,
      templateId: haccpTpl.id,
      serviceId: haccpTpl.serviceId,
      consultantId: ka.id,
      siteConsultants: { connect: [{ id: kb.id }] },
      method: "SITE_VISIT",
      status: "PENGISIAN",
      targetDate: daysFromNow(14),
      answerOptions: haccpTpl.answerOptions ?? [],
      createdById: admin.id,
      items: { create: flat.map(({ a, it }, order) => ({ aspect: a.name, code: it.code, title: it.title, guidance: it.guidance, evidenceTypes: it.evidenceTypes, order })) },
    },
  });
  await setCounter("GA", 2);

  // PRJ-001: pendampingan HACCP dari temuan GA-001
  const findings = ga.items.filter((i) => i.finalAnswer === "TIDAK_SESUAI").slice(0, 10);
  const statuses = ["ACC", "ACC", "PERLU_REVISI", "MENUNGGU_REVIEW", "ACC", "ACC", "BELUM_DIKIRIM", "ACC", "PERLU_REVISI", "ACC"] as const;
  const prios = ["TINGGI", "TINGGI", "TINGGI", "TINGGI", "SEDANG", "SEDANG", "SEDANG", "SEDANG", "RENDAH", "RENDAH"] as const;
  const project = await db.project.create({
    data: {
      code: "PRJ-001",
      name: "Pendampingan Implementasi HACCP",
      companyId: roti.id,
      serviceId: haccpTpl.serviceId,
      assessmentId: ga.id,
      status: "BERJALAN",
      startDate: daysFromNow(-25),
      targetDate: daysFromNow(65),
      createdById: admin.id,
      members: { create: [{ userId: ka.id, isLead: true }, { userId: kb.id, isLead: false }] },
    },
  });
  for (const [i, it] of findings.entries()) {
    const status = statuses[i];
    const task = await db.task.create({
      data: {
        projectId: project.id,
        code: `TASK-${String(i + 1).padStart(3, "0")}`,
        title: it.title,
        instructions: `Rekomendasi GA: ${it.reviewNote}`,
        aspect: it.aspect,
        priority: prios[i],
        dueDate: daysFromNow([-3, 2, 5, 9, 14, 20, 25, 30, 40, 50][i]),
        picUserId: dina.id,
        status,
        evidenceTypes: it.evidenceTypes,
        order: i,
        sourceItemId: it.id,
      },
    });
    if (status === "BELUM_DIKIRIM") continue;
    const sub = await db.submission.create({
      data: {
        taskId: task.id,
        version: 1,
        note: "Dokumen dan foto bukti sudah kami siapkan.",
        submittedById: dina.id,
        submittedAt: daysFromNow(-10 + i),
        ...(status === "MENUNGGU_REVIEW"
          ? {}
          : {
              decision: status,
              reviewNote: status === "ACC" ? "Sudah sesuai." : "Tambahkan penanggung jawab dan frekuensi; lengkapi halaman persetujuan.",
              revisionDueDate: status === "PERLU_REVISI" ? daysFromNow(5) : null,
              reviewedById: ka.id,
              reviewedAt: daysFromNow(-8 + i),
            }),
      },
    });
    await db.evidence.create({ data: { kind: "LINK", name: "Google Docs: dokumen kerja", url: "https://docs.google.com/", uploadedById: dina.id, submissionId: sub.id } });
  }
  await setCounter("PRJ", 1);
  await db.internalNote.create({ data: { projectId: project.id, authorId: ka.id, title: "Kelengkapan SOP", body: "SOP sanitasi versi klien masih umum; minta contoh form pemantauan harian." } });

  await db.activityLog.createMany({
    data: [
      { actorId: admin.id, companyId: roti.id, ref: "PT Roti Makmur", action: "Perusahaan didaftarkan", createdAt: daysFromNow(-45) },
      { actorId: dina.id, companyId: roti.id, ref: "PT Roti Makmur", action: "Profil perusahaan dilengkapi", createdAt: daysFromNow(-40) },
      { actorId: dina.id, companyId: roti.id, assessmentId: ga.id, ref: "GA-001", action: "Checklist Gap Analysis dikirim untuk review", createdAt: daysFromNow(-35) },
      { actorId: ka.id, companyId: roti.id, assessmentId: ga.id, ref: "GA-001", action: "Hasil Gap Analysis diterbitkan", createdAt: daysFromNow(-30) },
      { actorId: admin.id, companyId: roti.id, projectId: project.id, ref: "PRJ-001", action: "Kick-off: proyek mulai berjalan", createdAt: daysFromNow(-25) },
    ],
  });
  console.log(`✓ data demo (semua password demo: ${password})`);
  console.log("  client    dina@contoh.test");
  console.log("  konsultan konsultan.a@contoh.test (lead), konsultan.b@contoh.test");
}

async function main() {
  await seedServices();
  await seedTemplates();
  await seedAdmin();
  await seedDemo();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
