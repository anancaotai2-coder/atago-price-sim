import { promises as fs } from "fs";
import path from "path";
import {
  ApplicabilityFlags,
  PriceData,
  School,
  SchoolCampaign,
  defaultApplicability,
  defaultGuaranteeTiers,
  defaultReferralTypes,
} from "./pricing";

type LegacyCampaign = Omit<SchoolCampaign, "id" | "enabled" | "applicability" | "audience" | "extraDiscountMT" | "nightFree" | "nightDiscount" | "benefitLabel" | "benefitValue" | "exclusiveWithStudentDiscount">;

const DATA_FILE = path.join(process.cwd(), "data", "schools.json");
const BLOB_PATHNAME = "schools.json";
const useBlob = !!process.env.BLOB_READ_WRITE_TOKEN;

const SEED_DATA: PriceData = {
  schools: [
    {
      id: "atago",
      name: "あたご自動車学校",
      isTarget: true,
      isPlaceholder: false,
      hideName: false,
      pricing: {
        baseAT: 335855,
        baseMT: 353675,
        nightSurcharge: 27500,
        shortTermSurcharge: 22000,
        safeCourseSurcharge: 0,
        overLessonFee: 5940,
        skillRetestFee: 5500,
        graduationRetestFee: 5500,
        provisionalWrittenRetestFee: 1800,
        freeOverLessonCount: 0,
        freeSkillRetestCount: 0,
        freeGraduationRetestCount: 0,
        freeProvisionalWrittenRetestCount: 0,
        studentDiscount: 0,
        studentDiscountApplicability: defaultApplicability(),
        studentNightFree: true,
        pricingNote: "",
        discountNote: "",
      },
      campaigns: [],
      referralTypeDiscounts: {},
      studentSchoolDiscounts: {},
    },
    {
      id: "school-a",
      name: "近隣A自動車学校",
      isTarget: false,
      isPlaceholder: true,
      hideName: true,
      pricing: {
        baseAT: 340000,
        baseMT: 358000,
        nightSurcharge: 25000,
        shortTermSurcharge: 20000,
        safeCourseSurcharge: 0,
        overLessonFee: 6000,
        skillRetestFee: 6000,
        graduationRetestFee: 6000,
        provisionalWrittenRetestFee: 2000,
        freeOverLessonCount: 3,
        freeSkillRetestCount: 1,
        freeGraduationRetestCount: 1,
        freeProvisionalWrittenRetestCount: 1,
        studentDiscount: 10000,
        studentDiscountApplicability: defaultApplicability(),
        studentNightFree: false,
        pricingNote: "",
        discountNote: "",
      },
      campaigns: [],
      referralTypeDiscounts: {},
      studentSchoolDiscounts: {},
    },
    {
      id: "school-b",
      name: "近隣B自動車学校",
      isTarget: false,
      isPlaceholder: true,
      hideName: true,
      pricing: {
        baseAT: 330000,
        baseMT: 348000,
        nightSurcharge: 26000,
        shortTermSurcharge: 25000,
        safeCourseSurcharge: 0,
        overLessonFee: 5500,
        skillRetestFee: 5000,
        graduationRetestFee: 5000,
        provisionalWrittenRetestFee: 1500,
        freeOverLessonCount: 0,
        freeSkillRetestCount: 0,
        freeGraduationRetestCount: 0,
        freeProvisionalWrittenRetestCount: 0,
        studentDiscount: 8000,
        studentDiscountApplicability: defaultApplicability(),
        studentNightFree: false,
        pricingNote: "",
        discountNote: "",
      },
      campaigns: [],
      referralTypeDiscounts: {},
      studentSchoolDiscounts: {},
    },
  ],
  studentSchools: [],
  referralTypes: defaultReferralTypes(),
  guaranteeTiers: defaultGuaranteeTiers(),
  anxietyScenario: {
    overLessonChoiceMax: 10,
    assumedOverLessonCount: 3,
    assumedSkillRetestCount: 1,
    assumedGraduationRetestCount: 1,
    assumedProvisionalWrittenRetestCount: 1,
  },
  speedCourseEnabled: false,
  guaranteeCourseEnabled: false,
  updatedAt: new Date().toISOString(),
};

async function ensureDataFile(): Promise<void> {
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(SEED_DATA, null, 2), "utf-8");
  }
}

async function getDataFromFile(): Promise<PriceData> {
  await ensureDataFile();
  const raw = await fs.readFile(DATA_FILE, "utf-8");
  return JSON.parse(raw) as PriceData;
}

async function saveDataToFile(data: PriceData): Promise<void> {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
}

// Vercelのサーバーレス環境ではファイルシステムへの書き込みが永続化されないため、
// BLOB_READ_WRITE_TOKEN が設定されている本番環境では Vercel Blob を使う。
async function getDataFromBlob(): Promise<PriceData> {
  const { head, BlobNotFoundError } = await import("@vercel/blob");
  try {
    const info = await head(BLOB_PATHNAME);
    // Vercel Blobの公開URLはCDNでキャッシュされるため、保存直後に古い内容が返ることがある。
    // クエリ文字列を変えて別リソース扱いにし、CDNキャッシュを回避する。
    const res = await fetch(`${info.url}?v=${info.uploadedAt.getTime()}`, { cache: "no-store" });
    return (await res.json()) as PriceData;
  } catch (e) {
    // 未保存の初回のみ初期値を返す。それ以外の一時的な失敗で既存データを初期値で上書きしないよう、書き込みはしない。
    if (e instanceof BlobNotFoundError) return SEED_DATA;
    throw e;
  }
}

async function saveDataToBlob(data: PriceData): Promise<void> {
  const { put } = await import("@vercel/blob");
  await put(BLOB_PATHNAME, JSON.stringify(data, null, 2), {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
}

// 古い保存データに新しいフィールドが無い場合の後方互換用の補完。
// キャンペーン・学割の適用先が未設定の場合は defaultApplicability()（スピードコースなしのみ）になる。
// これは「スピードコース・安心保証コースには適用しない」という仕様変更の意図どおりの挙動。
function normalize(data: PriceData): PriceData {
  return {
    ...data,
    studentSchools: data.studentSchools ?? [],
    referralTypes: data.referralTypes ?? defaultReferralTypes(),
    guaranteeTiers: data.guaranteeTiers ?? defaultGuaranteeTiers(),
    // 未設定の古いデータは期間外（OFF）として扱う。
    speedCourseEnabled: data.speedCourseEnabled ?? false,
    guaranteeCourseEnabled: data.guaranteeCourseEnabled ?? false,
    anxietyScenario: {
      ...data.anxietyScenario,
      overLessonChoiceMax: Math.max(
        data.anxietyScenario.overLessonChoiceMax ?? 10,
        data.anxietyScenario.assumedOverLessonCount
      ),
    },
    schools: data.schools.map((saved) => {
      // 旧形式（1校1キャンペーン）の `campaign` を `campaigns` 配列へ移行する。
      const { campaign: legacy, ...school } = saved as School & { campaign?: LegacyCampaign };
      const campaigns: SchoolCampaign[] = (
        school.campaigns ??
        (legacy && (legacy.label || legacy.freeCouponCount || legacy.freeRetestCount || legacy.extraDiscount)
          ? [{ id: `${school.id}-campaign-1`, enabled: true, ...legacy, applicability: defaultApplicability() }]
          : [])
      ).map((c) => ({
        ...c,
        applicability: normalizeApplicability(c.applicability),
        note: c.note ?? "",
        // 対象者・MT割引額・夜間無料が無い古いデータは「全員・ATと同額・夜間無料なし」として扱う。
        audience: c.audience ?? "all",
        extraDiscountMT: c.extraDiscountMT ?? c.extraDiscount,
        nightFree: c.nightFree ?? false,
        nightDiscount: c.nightDiscount ?? 0,
        benefitLabel: c.benefitLabel ?? "",
        benefitValue: c.benefitValue ?? 0,
        exclusiveWithStudentDiscount: c.exclusiveWithStudentDiscount ?? false,
      }));
      return {
        ...school,
        campaigns,
        // 旧仕様（学校ごとに自由な名前で登録する紹介割引 referralDiscounts）は使わない。
        referralTypeDiscounts: school.referralTypeDiscounts ?? {},
        studentSchoolDiscounts: school.studentSchoolDiscounts ?? {},
        hideName: school.hideName ?? !school.isTarget,
        pricing: {
          ...school.pricing,
          safeCourseSurcharge: school.pricing.safeCourseSurcharge ?? 0,
          studentDiscountApplicability: normalizeApplicability(school.pricing.studentDiscountApplicability),
          // 未設定の古いデータでは、当校（あたご）だけ「学生は夜間料金サービス」をONにしておく。
          studentNightFree: school.pricing.studentNightFree ?? school.isTarget,
          pricingNote: school.pricing.pricingNote ?? "",
          discountNote: school.pricing.discountNote ?? "",
        },
      };
    }),
  };
}

function normalizeApplicability(flags?: Partial<ApplicabilityFlags>): ApplicabilityFlags {
  return flags ? { ...defaultApplicability(), ...flags } : defaultApplicability();
}

export async function getData(): Promise<PriceData> {
  const data = useBlob ? await getDataFromBlob() : await getDataFromFile();
  return normalize(data);
}

export async function saveData(data: PriceData): Promise<void> {
  data.updatedAt = new Date().toISOString();
  return useBlob ? saveDataToBlob(data) : saveDataToFile(data);
}
