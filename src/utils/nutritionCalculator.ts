import { ActivityLevel, Gender, GoalMode } from '@/types';

export interface BulkingTargetsInput {
  jenisKelamin: Gender;
  goalMode?: GoalMode;
  tinggiCm: number;
  beratAwalKg: number;
  targetBeratKg: number;
  usia: number;
  tingkatAktivitas: ActivityLevel;
}

export interface BulkingTargetsResult {
  targetKalori: number;
  targetProtein: number;
  alasanSingkat: string;
}

const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  jarang_olahraga: 1.35,
  latihan_2_3x: 1.5,
  latihan_4_5x: 1.65,
};

export function calculateBulkingTargets(
  input: BulkingTargetsInput
): BulkingTargetsResult {
  const mode: GoalMode = input.goalMode ?? 'bulking';
  const bmr =
    input.jenisKelamin === 'wanita'
      ? 10 * input.beratAwalKg + 6.25 * input.tinggiCm - 5 * input.usia - 161
      : 10 * input.beratAwalKg + 6.25 * input.tinggiCm - 5 * input.usia + 5;

  const tdee = bmr * ACTIVITY_FACTORS[input.tingkatAktivitas];
  const tdeeRounded = Math.round(tdee);

  let targetKalori: number;
  let targetProtein: number;
  let alasanSingkat: string;

  if (mode === 'cutting') {
    targetKalori = Math.max(1200, Math.round(tdee - 400));
    targetProtein = Math.round(input.beratAwalKg * 2.0);
    alasanSingkat = `TDEE ${tdeeRounded.toLocaleString('id-ID')} kkal (-400 kkal) untuk defisit cutting dengan protein tinggi.`;
  } else if (mode === 'maintain') {
    targetKalori = tdeeRounded;
    targetProtein = Math.round(input.beratAwalKg * 1.8);
    alasanSingkat = `TDEE ${tdeeRounded.toLocaleString('id-ID')} kkal (0 kkal) untuk menjaga berat badan tetap stabil.`;
  } else {
    targetKalori = Math.round(tdee + 400);
    targetProtein = Math.round(input.beratAwalKg * 1.8);
    alasanSingkat = `TDEE ${tdeeRounded.toLocaleString('id-ID')} kkal (+400 kkal) untuk surplus bulking menuju ${input.targetBeratKg} kg.`;
  }

  return {
    targetKalori,
    targetProtein,
    alasanSingkat,
  };
}
