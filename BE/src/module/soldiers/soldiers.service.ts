import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Soldier } from 'src/entity/soldier.entity';
import { Unit } from 'src/entity/unit.entity';
import { Rank } from 'src/entity/rank.entity';
import { CreateSoldierDto, UpdateSoldierDto } from './dto/soldier.dto';
import { UnitsService } from '../units/units.service';
import { calculateLeaveDays } from 'src/helper/leave-days';

@Injectable()
export class SoldiersService {
  constructor(
    @InjectRepository(Soldier)
    private readonly soldierRepository: Repository<Soldier>,
    @InjectRepository(Unit)
    private readonly unitRepository: Repository<Unit>,
    @InjectRepository(Rank)
    private readonly rankRepository: Repository<Rank>,
    private readonly unitsService: UnitsService,
  ) {}

  private async validateRefs(unitId: string, rankId?: string) {
    const unit = await this.unitRepository.findOne({ where: { id: unitId } });
    if (!unit) {
      throw new BadRequestException('Đơn vị được chọn không tồn tại trong hệ thống');
    }

    if (rankId) {
      const rank = await this.rankRepository.findOne({ where: { id: rankId } });
      if (!rank) {
        throw new BadRequestException('Cấp bậc được chọn không tồn tại trong hệ thống');
      }
    }
  }

  private async resolveRankGroupCode(rankId?: string): Promise<string | null> {
    if (!rankId) return null;
    const rank = await this.rankRepository.findOne({
      where: { id: rankId },
      relations: ['rankGroup'],
    });
    return rank?.rankGroup?.code ?? null;
  }



  async create(payload: CreateSoldierDto) {
    await this.validateRefs(payload.unitId, payload.rankId);

    const yearsOfService = payload.yearsOfService ?? 0;
    const distanceToUnit = payload.distanceToUnit;
    const rankGroupCode = await this.resolveRankGroupCode(payload.rankId);
    const totalLeaveDays = rankGroupCode
      ? calculateLeaveDays(rankGroupCode, yearsOfService, distanceToUnit)
      : (payload.totalLeaveDays ?? 0);

    const entity = this.soldierRepository.create({
      ...payload,
      enlistmentDate: payload.enlistmentDate
        ? new Date(payload.enlistmentDate)
        : undefined,
      yearsOfService,
      totalLeaveDays,
      usedLeaveDays: payload.usedLeaveDays ?? 0,
    });

    return this.soldierRepository.save(entity);
  }

  async list(page = 1, pageSize = 10, unitId?: string, requester?: any) {
    const qb = this.soldierRepository
      .createQueryBuilder('soldier')
      .leftJoinAndSelect('soldier.unit', 'unit')
      .leftJoinAndSelect('soldier.rank', 'rank')
      .orderBy('soldier.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize);

    const requesterRoles: string[] = requester?.roles ?? [];
    const isSuperAdmin = requesterRoles.includes('SUPER_ADMIN');
    const isAdmin = requesterRoles.includes('ADMIN');

    if (!isSuperAdmin) {
      if (requester?.unitId) {
        const accessibleUnitIds = await this.unitsService.getAccessibleUnitIds(requester.unitId);
        qb.andWhere('soldier.unitId IN (:...accessibleUnitIds)', { accessibleUnitIds });
      } else if (!isAdmin) {
        qb.andWhere('1 = 0');
      }
    }

    if (unitId) {
      const accessibleIds = await this.unitsService.getAccessibleUnitIds(unitId);
      qb.andWhere('soldier.unitId IN (:...accessibleIds)', { accessibleIds });
    }

    const [data, total] = await qb.getManyAndCount();

    return {
      data,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async update(id: string, payload: UpdateSoldierDto) {
    const existing = await this.soldierRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy quân nhân');
    }

    const nextUnitId = payload.unitId ?? existing.unitId;
    const nextRankId = payload.rankId !== undefined ? payload.rankId : existing.rankId;
    await this.validateRefs(nextUnitId, nextRankId);

    const nextYearsOfService = payload.yearsOfService ?? existing.yearsOfService;
    const nextDistanceToUnit = payload.distanceToUnit !== undefined
      ? payload.distanceToUnit
      : existing.distanceToUnit;
    const rankGroupCode = await this.resolveRankGroupCode(nextRankId);

    const { enlistmentDate, ...rest } = payload;
    const updatePayload: Partial<Soldier> = {
      ...rest,
      ...(rankGroupCode
        ? { totalLeaveDays: calculateLeaveDays(rankGroupCode, nextYearsOfService, nextDistanceToUnit) }
        : {}),
    };
    if (enlistmentDate) {
      updatePayload.enlistmentDate = new Date(enlistmentDate);
    }

    await this.soldierRepository.update(id, updatePayload);
    return this.soldierRepository.findOne({
      where: { id },
      relations: ['unit', 'rank'],
    });
  }

  async remove(id: string) {
    const existing = await this.soldierRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy quân nhân');
    }

    await this.soldierRepository.delete(id);
    return { message: 'Xóa quân nhân thành công' };
  }
}
