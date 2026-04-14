/**
 * Tính tổng số ngày phép thường (PHEP_THUONG) dựa trên:
 *  - Mã nhóm cấp bậc (rankGroupCode)
 *  - Số năm công tác (yearsOfService)
 *  - Khoảng cách từ nơi ở đến đơn vị (distanceToUnit, km)
 *
 * Quy tắc:
 *  - N1_HSQ_BS (Hạ sĩ quan / Binh sĩ): cố định 12 ngày
 *  - N2_HUONG_LUONG (Cán bộ hưởng lương):
 *      Số ngày cơ bản:
 *        < 15 năm  → 20 ngày
 *        15–<25 năm → 25 ngày
 *        ≥ 25 năm  → 30 ngày
 *      Số ngày đi đường (cộng thêm):
 *        khoảng cách ≥ 500 km → +10 ngày
 *        300 ≤ khoảng cách < 500 km → +5 ngày
 *        < 300 km → +0 ngày
 */
export function calculateLeaveDays(
  rankGroupCode: string | undefined | null,
  yearsOfService: number,
  distanceToUnit: number | undefined | null,
): number {
  if (rankGroupCode === 'N1_HSQ_BS') {
    return 12;
  }

  if (rankGroupCode === 'N2_HUONG_LUONG') {
    let baseDays: number;
    if (yearsOfService < 15) {
      baseDays = 20;
    } else if (yearsOfService < 25) {
      baseDays = 25;
    } else {
      baseDays = 30;
    }

    const distance = distanceToUnit ?? 0;
    let travelDays: number;
    if (distance >= 500) {
      travelDays = 10;
    } else if (distance >= 300) {
      travelDays = 5;
    } else {
      travelDays = 0;
    }

    return baseDays + travelDays;
  }

  // Nhóm chưa xác định — trả về 0 (sẽ không ghi đè giá trị thủ công)
  return 0;
}
