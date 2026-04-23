import { AppDataSource } from '../data-source';
import { LeaveRequest } from '../entity/leave-request.entity';
import { LeaveType, LeaveTypeEnum } from '../entity/leave-type.entity';

async function clearTranhThu() {
  await AppDataSource.initialize();

  console.log('🧹 Xóa dữ liệu tranh thủ...');

  try {
    const leaveTypeRepo = AppDataSource.getRepository(LeaveType);
    const leaveRequestRepo = AppDataSource.getRepository(LeaveRequest);

    const tranhThuType = await leaveTypeRepo.findOne({ where: { code: LeaveTypeEnum.TRANH_THU } });

    if (!tranhThuType) {
      console.log('❌ Không tìm thấy loại nghỉ TRANH_THU');
      return;
    }

    const deleteResult = await leaveRequestRepo.delete({ leaveTypeId: tranhThuType.id });
    
    console.log(`✅ Đã xóa ${deleteResult.affected} đơn đăng ký tranh thủ.`);

  } catch (error) {
    console.error('❌ Thất bại:', error);
  } finally {
    await AppDataSource.destroy();
  }
}

clearTranhThu();
