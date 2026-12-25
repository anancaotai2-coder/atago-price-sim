export type SchoolId = string;
export type PatternId = "fast" | "normal";
export type LicenseType = "AT" | "MT";
export type Attribute = "general" | "student";

// キャンペーン・学割の適用先。「スピードコースあり」「スピードコースなし」「安心保証コース利用時」を
// それぞれ独立に ON/OFF できる。安心保証コースはスピードコースの有無どちらにも付けられる横断オプションなので、
// 「ベースプランが一致」しているかどうかと「安心保証コースの有無」の両方をこのフラグで判定する。
export interface ApplicabilityFlags {
  fast: boolean;
  normal: boolean;
  safetyPack: boolean;
}

export function isApplicable(
  flags: ApplicabilityFlags,
  pattern: PatternId,
  safetyPackEnabled: boolean
): boolean {
  const matchesBasePlan = pattern === "fast" ? flags.fast : flags.normal;
  if (!matchesBasePlan) return false;
  if (safetyPackEnabled && !flags.safetyPack) return false;
  return true;
}

export function defaultApplicability(): ApplicabilityFlags {
  // 既定では「スピードコースなし・安心保証コースなし」の時だけ適用される（スピードコース・安心保証コースには効かない）。
  return { fast: false, normal: true, safetyPack: false };
}

export interface SchoolPricing {
  baseAT: number;
  baseMT: number;
  nightSurcharge: number;
  shortTermSurcharge: number;
  safeCourseSurcharge: number;
  overLessonFee: number;
  skillRetestFee: number;
  graduationRetestFee: number;
  provisionalWrittenRetestFee: number;
  freeOverLessonCount: number;
  freeSkillRetestCount: number;
  freeGraduationRetestCount: number;
  freeProvisionalWrittenRetestCount: number;
  // 高校生・リストにない学校の学生に使う学生割引。リストの大学・専門学校を選んだ場合は学校別の割引額に置き換わる。
  studentDiscount: number;
  studentDiscountApplicability: ApplicabilityFlags;
  // 学生は夜間料金を免除（サービス）するか。
  studentNightFree: boolean;
  // 「基本料金」ブロック全体に対する注釈（例：表示価格は税込です、など）。
  pricingNote: string;
  // 「割引額」ブロック（学生割引＋紹介割引）全体に対する注釈。
  discountNote: string;
}

// キャンペーンの対象者。高校生限定・大学生/専門学生限定などのキャンペーンを表すために使う。
export type CampaignAudience = "all" | "general" | "student" | "highschool" | "university";

export const CAMPAIGN_AUDIENCE_LABELS: Record<CampaignAudience, string> = {
  all: "全員",
  general: "一般（社会人）のみ",
  student: "学生のみ",
  highschool: "高校生のみ",
  university: "大学生・専門学生のみ",
};

export interface SchoolCampaign {
  id: string;
  enabled: boolean;
  label: string;
  audience: CampaignAudience;
  freeCouponCount: number;
  freeRetestCount: number;
  // 割引額（AT）。
  extraDiscount: number;
  // 割引額（MT）。ATと金額が違うキャンペーンがあるため別に持つ。
  extraDiscountMT: number;
  // 夜間料金を無料にするキャンペーンか（例：高校生は夜間料割引）。
  nightFree: boolean;
  // 夜間料金の一部割引額（例：社会人は夜間料金27,500円→10,000円で17,500円引き）。夜間を選んだときだけ効く。
  nightDiscount: number;
  // 値引き以外の特典（例：補習3時限無料）。料金には含めず、内訳に「無料」として表示する。
  benefitLabel: string;
  // 特典の相当額。学校別の学生割引とどちらがお得かを比べるときだけ使う。
  benefitValue: number;
  // 学校別の学生割引と併用しない（お得な方だけを適用する）キャンペーンか。
  exclusiveWithStudentDiscount: boolean;
  applicability: ApplicabilityFlags;
  note: string;
}

export function matchesAudience(audience: CampaignAudience, attribute: Attribute, student: StudentInfo): boolean {
  switch (audience) {
    case "all":
      return true;
    case "general":
      return attribute === "general";
    case "student":
      return attribute === "student";
    case "highschool":
      return attribute === "student" && student.category === "highschool";
    case "university":
      return attribute === "student" && student.category === "university";
  }
}

// 紹介の種類（例：家族からの紹介）。全校共通の選択肢で、割引額は教習所ごとに設定する。
export interface ReferralType {
  id: string;
  name: string;
}

export function defaultReferralTypes(): ReferralType[] {
  return [
    { id: "referral-family", name: "家族からの紹介" },
    { id: "referral-alumni", name: "卒業生からの紹介" },
    { id: "referral-club", name: "部活・サークルからの紹介" },
  ];
}

// 部活・サークルからの紹介（defaultReferralTypes の id）。これを選んだ人にだけ紹介コードを聞く。
export const CLUB_REFERRAL_TYPE_ID = "referral-club";

// 紹介コード。コードごとに当校の教習料金を固定額（税込）にする。固定額は他の割引・キャンペーンと併用不可。
// コードによって取り扱いを変えられるように一覧で持つ（今は「0000」の1つだけ）。
export interface ReferralCode {
  code: string;
  label: string;
  fixedPriceAT: number;
  fixedPriceMT: number;
}

export const REFERRAL_CODES: ReferralCode[] = [
  { code: "0000", label: "部活・サークル特別料金", fixedPriceAT: 300000, fixedPriceMT: 320000 },
];

export function findReferralCode(input: string | null | undefined): ReferralCode | null {
  const code = (input ?? "").trim();
  if (!code) return null;
  return REFERRAL_CODES.find((c) => c.code === code) ?? null;
}

// 大学生・専門学生の申し込み方法。「大学窓口」は特約店経由、「あたご直接申し込み」は当校へ直接。
export type ApplyChannel = "agency" | "direct";

export const APPLY_CHANNEL_LABELS: Record<ApplyChannel, string> = {
  agency: "大学窓口からの申し込み",
  direct: "あたご直接申し込み",
};

// 大学窓口の種類。紹介割引・キャンペーンとは併用しない。
// 教習所ごとの固定料金（fixedPrices）がある窓口と、当校の基本料金からの割引（discount）の窓口がある。
export interface Agency {
  id: string;
  name: string;
  // 料金の内訳・結果画面に出す名前。
  priceLabel: string;
  // School.id -> 固定料金（税込）。載っていない教習所は通常の料金で計算する。
  fixedPrices: Record<string, { AT: number; MT: number }>;
  // 固定料金で計算したときに出す注釈。
  fixedPriceNote: string;
  // 当校だけに適用する割引額。
  discount: number;
}

export const AGENCIES: Agency[] = [
  {
    id: "coop",
    name: "大学生協（事業連合）",
    priceLabel: "大学生協価格",
    // 出典：大学生協事業連合 九州地区の条件表（普通四輪・免許なし・通常プラン、仮免手数料2,900円は別途）。
    // 2026/1/1版と2027/1/1版で3校とも同額。 https://www.kyushu-bauc.or.jp/share/share_303.html
    fixedPrices: {
      atago: { AT: 316358, MT: 333287 },
      // 本原自動車学校
      "school-a": { AT: 315400, MT: 332320 },
      // 浦上自動車学校
      "school-b": { AT: 317940, MT: 346012 },
    },
    fixedPriceNote: "大学生協価格には仮免手数料2,900円（非課税）が含まれていません。入校手続き当日に、教習所へ別途お支払いください。",
    discount: 0,
  },
  { id: "kassui-service", name: "活水サービス", priceLabel: "活水サービス割引", fixedPrices: {}, fixedPriceNote: "", discount: 20000 },
];

export const AGENCY_NOTICE = "その他の窓口をご利用の方は、本校へお問い合わせください。";

export function findAgency(id: string | null | undefined): Agency | null {
  return AGENCIES.find((a) => a.id === id) ?? null;
}

// 生徒が在学している大学・専門学校。管理画面で追加し、教習所ごとに割引額を設定する。
export interface StudentSchool {
  id: string;
  name: string;
}

export interface School {
  id: SchoolId;
  name: string;
  isTarget: boolean;
  isPlaceholder: boolean;
  hideName: boolean;
  pricing: SchoolPricing;
  campaigns: SchoolCampaign[];
  // 紹介の種類ごとの割引額（ReferralType.id -> 円）。未設定は0円扱い。
  referralTypeDiscounts: Record<string, number>;
  // 大学・専門学校ごとの学生割引額（StudentSchool.id -> 円）。未設定は0円扱い。
  studentSchoolDiscounts: Record<string, number>;
}

// 当校（あたご）の安心保証コース。年齢区分ごとに料金が変わる。
// 追加技能教習・修了検定・卒業検定は受け放題。仮免学科試験受験料・自由教習・当日キャンセル料は対象外。
export interface GuaranteeTier {
  id: string;
  label: string;
  price: number;
  // AT（オートマ）限定の区分。MTでこの区分を選んだ場合は保証コースをつけない扱いにする。
  atOnly: boolean;
}

export function defaultGuaranteeTiers(): GuaranteeTier[] {
  return [
    { id: "age-25", label: "25歳以下", price: 27500, atOnly: false },
    { id: "age-35", label: "26〜35歳", price: 33000, atOnly: false },
    { id: "age-45", label: "36〜45歳", price: 44000, atOnly: false },
    { id: "age-70", label: "46〜70歳", price: 55000, atOnly: true },
  ];
}

export const GUARANTEE_COVERAGE = {
  covered: ["追加の技能教習が受け放題", "修了検定・卒業検定が何回でも受けられる"],
  notCovered: ["仮免学科試験の受験料", "自由教習（自由練習）", "当日キャンセル料"],
};

// 近隣校で「安心保証コースをつける」を選んだときに見込む追加費用の想定回数。
export interface AnxietyScenario {
  // 旧仕様（生徒が追加時限数を選ぶ）の名残り。今は使っていない。
  overLessonChoiceMax: number;
  assumedOverLessonCount: number;
  assumedSkillRetestCount: number;
  assumedGraduationRetestCount: number;
  assumedProvisionalWrittenRetestCount: number;
}

export interface PriceData {
  schools: School[];
  studentSchools: StudentSchool[];
  referralTypes: ReferralType[];
  guaranteeTiers: GuaranteeTier[];
  anxietyScenario: AnxietyScenario;
  // スピードコースの受付中か。あたごは夏・冬の期間限定で開催するため、期間外はOFFにして質問を出さない。
  // OFFの間は全員「スピードコースなし」で計算する。
  speedCourseEnabled: boolean;
  // 安心保証コースの受付中か。OFFの間は質問を出さず、全員「安心保証コースなし」で計算する。
  guaranteeCourseEnabled: boolean;
  updatedAt: string;
}

export function createBlankSchool(id: string): School {
  return {
    id,
    name: "新しい学校",
    isTarget: false,
    isPlaceholder: true,
    hideName: true,
    pricing: {
      baseAT: 0,
      baseMT: 0,
      nightSurcharge: 0,
      shortTermSurcharge: 0,
      safeCourseSurcharge: 0,
      overLessonFee: 0,
      skillRetestFee: 0,
      graduationRetestFee: 0,
      provisionalWrittenRetestFee: 0,
      freeOverLessonCount: 0,
      freeSkillRetestCount: 0,
      freeGraduationRetestCount: 0,
      freeProvisionalWrittenRetestCount: 0,
      studentDiscount: 0,
      studentDiscountApplicability: defaultApplicability(),
      studentNightFree: false,
      pricingNote: "",
      discountNote: "",
    },
    campaigns: [],
    referralTypeDiscounts: {},
    studentSchoolDiscounts: {},
  };
}

export function createBlankCampaign(id: string): SchoolCampaign {
  return {
    id,
    enabled: true,
    label: "",
    audience: "all",
    freeCouponCount: 0,
    freeRetestCount: 0,
    extraDiscount: 0,
    extraDiscountMT: 0,
    nightFree: false,
    nightDiscount: 0,
    benefitLabel: "",
    benefitValue: 0,
    exclusiveWithStudentDiscount: false,
    applicability: defaultApplicability(),
    note: "",
  };
}

export interface BreakdownItem {
  label: string;
  amount: number;
  // 料金がかからない「無料」項目（例：学生の夜間料金）。金額は0円で、表示だけ「無料」にする。
  free?: boolean;
}

// 学生の詳細。大学・専門学校をリストから選んだ場合だけ schoolId が入る（高校生・その他の学校は null）。
// category は学生の区分（一般は null）。高校生限定キャンペーンなどの判定に使う。
export interface StudentInfo {
  schoolId: string | null;
  schoolName: string | null;
  category: StudentCategory | null;
  // 大学窓口から申し込む場合の窓口。直接申し込み・高校生・一般は null。
  agency: Agency | null;
}

export type StudentCategory = "university" | "highschool";

export function isStudentNightFree(school: School, attribute: Attribute): boolean {
  return attribute === "student" && school.pricing.studentNightFree && school.pricing.nightSurcharge > 0;
}

export interface PatternResult {
  license: LicenseType;
  total: number;
  breakdown: BreakdownItem[];
  notes: string[];
}

export interface SafetyPackChoice {
  enabled: boolean;
  // 当校の安心保証コースの年齢区分。当校はこの料金で計算し、近隣校は想定の追加費用で計算する。
  tier: GuaranteeTier | null;
}

// MTでAT限定の年齢区分を選んだ場合は、保証コースをつけない扱いになる。
export function isGuaranteeBlocked(safetyPack: SafetyPackChoice, license: LicenseType): boolean {
  return safetyPack.enabled && !!safetyPack.tier?.atOnly && license === "MT";
}

export function calcSchoolPrice(
  school: School,
  pattern: PatternId,
  license: LicenseType,
  attribute: Attribute,
  night: boolean,
  safetyPack: SafetyPackChoice,
  scenario: AnxietyScenario,
  referral: ReferralType | null,
  student: StudentInfo = { schoolId: null, schoolName: null, category: null, agency: null },
  referralCode: ReferralCode | null = null
): PatternResult {
  const p = school.pricing;
  const blocked = isGuaranteeBlocked(safetyPack, license);
  const safetyOn = safetyPack.enabled && !blocked;
  // 紹介コードの固定料金は当校だけに適用する。適用中は学生割引・キャンペーン・紹介割引を併用しない（学生の夜間料金無料はそのまま適用する）。
  // 大学窓口からの申し込みは、当校と、その窓口の固定料金がある教習所に適用する。紹介コード・紹介割引・キャンペーンは併用しない。
  const agencyPrice = (attribute === "student" && student.agency?.fixedPrices[school.id]) || null;
  const agency = attribute === "student" && (school.isTarget || agencyPrice) ? student.agency : null;
  const fixedCode = school.isTarget && !agency ? referralCode : null;
  const applicableCampaigns = fixedCode || agency
    ? []
    : school.campaigns.filter(
        (c) =>
          c.enabled &&
          isApplicable(c.applicability, pattern, safetyOn) &&
          matchesAudience(c.audience, attribute, student)
      );

  // 学生割引（リストの大学・専門学校を選んだ場合は学校別の割引額）。
  let studentDiscountAmount =
    !fixedCode && attribute === "student" && isApplicable(p.studentDiscountApplicability, pattern, safetyOn)
      ? agency
        ? agency.discount
        : student.schoolId
          ? school.studentSchoolDiscounts[student.schoolId] ?? 0
          : p.studentDiscount
      : 0;
  const studentDiscountLabel = agency
    ? agency.priceLabel
    : student.schoolId ? `学生割引（${student.schoolName ?? ""}）` : "学生割引";

  // 学生割引と併用しないキャンペーンは、学生割引とお得な方だけを適用し、もう一方は注釈で案内する。
  const choiceNotes: string[] = [];
  const exclusive = applicableCampaigns.filter((c) => c.exclusiveWithStudentDiscount);
  let activeCampaigns = applicableCampaigns;
  if (exclusive.length > 0 && studentDiscountAmount > 0) {
    const campaignValue = exclusive.reduce(
      (sum, c) => sum + (license === "AT" ? c.extraDiscount : c.extraDiscountMT) + c.benefitValue,
      0
    );
    const names = exclusive.map((c) => `「${c.label || "キャンペーン"}」`).join("・");
    if (studentDiscountAmount >= campaignValue) {
      activeCampaigns = applicableCampaigns.filter((c) => !c.exclusiveWithStudentDiscount);
      const perks = exclusive.map((c) => c.benefitLabel).filter(Boolean).join("・");
      choiceNotes.push(
        `${names}${perks ? `（${perks}など）` : ""}も選択できます。${studentDiscountLabel}の方がお得なため、割引で計算しています。`
      );
    } else {
      choiceNotes.push(
        `${studentDiscountLabel}の${studentDiscountAmount.toLocaleString("ja-JP")}円引きも選択できます。${names}の方がお得なため、キャンペーンで計算しています。`
      );
      studentDiscountAmount = 0;
    }
  }
  const couponCount = activeCampaigns.reduce((sum, c) => sum + c.freeCouponCount, 0);
  const retestCount = activeCampaigns.reduce((sum, c) => sum + c.freeRetestCount, 0);
  const breakdown: BreakdownItem[] = [];

  if (agency && agencyPrice) {
    breakdown.push({ label: agency.priceLabel, amount: agencyPrice[license] });
  } else if (fixedCode) {
    const fixed = license === "AT" ? fixedCode.fixedPriceAT : fixedCode.fixedPriceMT;
    breakdown.push({ label: `${fixedCode.label}（教習料金・税込）`, amount: fixed });
  } else {
    const base = license === "AT" ? p.baseAT : p.baseMT;
    breakdown.push({ label: "基本料金", amount: base });
  }

  if (pattern === "fast" && p.shortTermSurcharge) {
    breakdown.push({ label: "スピードコース加算", amount: p.shortTermSurcharge });
  }

  const guaranteeTier = safetyOn && school.isTarget ? safetyPack.tier : null;

  if (guaranteeTier) {
    // 当校の安心保証コース：追加技能教習・修了検定・卒業検定は受け放題なので、料金は年齢区分の定額のみ。
    breakdown.push({ label: `安心保証コース（${guaranteeTier.label}）`, amount: guaranteeTier.price });

    // 仮免学科試験の受験料は保証対象外なので、想定回数分を見込む。
    const writtenNeeded = Math.max(
      0,
      scenario.assumedProvisionalWrittenRetestCount - p.freeProvisionalWrittenRetestCount
    );
    if (writtenNeeded > 0) {
      breakdown.push({ label: `仮免学科再受験 ${writtenNeeded}回分（保証対象外）`, amount: writtenNeeded * p.provisionalWrittenRetestFee });
    }
  } else if (safetyOn) {
    // 近隣校：保証コースの加算額＋想定の追加教習・再検定費用で見込む。
    if (p.safeCourseSurcharge) {
      breakdown.push({ label: "保証コース加算", amount: p.safeCourseSurcharge });
    }

    const freeOver = p.freeOverLessonCount + couponCount;
    const overNeeded = Math.max(0, scenario.assumedOverLessonCount - freeOver);
    if (overNeeded > 0) {
      breakdown.push({ label: `技能オーバー教習 ${overNeeded}回分`, amount: overNeeded * p.overLessonFee });
    }

    const freeSkill = p.freeSkillRetestCount + retestCount;
    const skillNeeded = Math.max(0, scenario.assumedSkillRetestCount - freeSkill);
    if (skillNeeded > 0) {
      breakdown.push({ label: `修了検定再受験 ${skillNeeded}回分`, amount: skillNeeded * p.skillRetestFee });
    }

    const freeGrad = p.freeGraduationRetestCount + retestCount;
    const gradNeeded = Math.max(0, scenario.assumedGraduationRetestCount - freeGrad);
    if (gradNeeded > 0) {
      breakdown.push({ label: `卒業検定再受験 ${gradNeeded}回分`, amount: gradNeeded * p.graduationRetestFee });
    }

    const freeWritten = p.freeProvisionalWrittenRetestCount;
    const writtenNeeded = Math.max(0, scenario.assumedProvisionalWrittenRetestCount - freeWritten);
    if (writtenNeeded > 0) {
      breakdown.push({ label: `仮免学科再受験 ${writtenNeeded}回分`, amount: writtenNeeded * p.provisionalWrittenRetestFee });
    }
  }

  if (night && p.nightSurcharge) {
    const nightFreeCampaign = activeCampaigns.find((c) => c.nightFree);
    if (isStudentNightFree(school, attribute)) {
      breakdown.push({ label: "夜間料金（学生は無料）", amount: 0, free: true });
    } else if (nightFreeCampaign) {
      breakdown.push({ label: `夜間料金（${nightFreeCampaign.label || "キャンペーン"}で無料）`, amount: 0, free: true });
    } else {
      breakdown.push({ label: "夜間料金加算", amount: p.nightSurcharge });
    }
  }

  if (studentDiscountAmount) {
    breakdown.push({ label: studentDiscountLabel, amount: -studentDiscountAmount });
  }

  for (const c of activeCampaigns) {
    if (c.benefitLabel) {
      const value = c.benefitValue ? `（${c.benefitValue.toLocaleString("ja-JP")}円相当）` : "";
      breakdown.push({ label: `${c.benefitLabel}${value}`, amount: 0, free: true });
    }
  }

  // 夜間料金が実際にかかっている（無料扱いでない）ときだけ、夜間料金の一部割引を効かせる。
  const nightCharged = breakdown.some((item) => item.label === "夜間料金加算");
  let nightDiscountLeft = nightCharged ? p.nightSurcharge : 0;
  for (const c of activeCampaigns) {
    const nightDiscount = Math.min(c.nightDiscount, nightDiscountLeft);
    if (nightDiscount > 0) {
      nightDiscountLeft -= nightDiscount;
      breakdown.push({ label: `${c.label || "キャンペーン"}（夜間料金割引）`, amount: -nightDiscount });
    }
  }

  for (const c of activeCampaigns) {
    const discount = license === "AT" ? c.extraDiscount : c.extraDiscountMT;
    if (discount) {
      breakdown.push({ label: c.label || "キャンペーン割引", amount: -discount });
    }
  }

  if (referral && !fixedCode && !agency) {
    const amount = school.referralTypeDiscounts[referral.id] ?? 0;
    if (amount) {
      breakdown.push({ label: `紹介割引（${referral.name || "名称未設定"}）`, amount: -amount });
    }
  }

  const total = breakdown.reduce((sum, item) => sum + item.amount, 0);

  // 今の選択で実際に料金へ反映されているブロックの注釈だけを集める。
  const notes: string[] = [];
  if (fixedCode) {
    notes.push(`${fixedCode.label}が適用されています。学生割引・紹介割引・キャンペーンなど、他の割引とは併用できません。`);
  }
  if (agency?.fixedPriceNote && agencyPrice) notes.push(agency.fixedPriceNote);
  if (blocked && school.isTarget) {
    notes.push(`MT（マニュアル）は${safetyPack.tier?.label ?? ""}の安心保証コースをつけられないため、保証なしで計算しています。`);
  }
  if (guaranteeTier) {
    notes.push(`安心保証コースの対象外：${GUARANTEE_COVERAGE.notCovered.join("、")}`);
  }
  if (p.pricingNote) notes.push(p.pricingNote);
  if (p.discountNote && !fixedCode && !agencyPrice) notes.push(p.discountNote);
  for (const c of activeCampaigns) {
    if (c.note) notes.push(c.note);
  }
  notes.push(...choiceNotes);

  return { license, total, breakdown, notes };
}

// スピードコース：優先的に予約が取れるため、最短3週間程度での卒業が見込める。
export const SPEED_COURSE_DESCRIPTION = "スピードコースは優先的に予約が取れるため、最短3週間程度での卒業が見込めます。";

export const PATTERN_LABELS: Record<PatternId, { title: string; subtitle: string }> = {
  fast: { title: "つける", subtitle: "優先的に予約が取れ、最短3週間程度で卒業が見込めます" },
  normal: { title: "つけない", subtitle: "通常の予約で、自分のペースで通います" },
};
