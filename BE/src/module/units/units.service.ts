import { Injectable, NotFoundException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { Unit } from '../../entity/unit.entity';
import { UnitType } from '../../entity/unit-type.entity';
import { CreateUnitDto } from './dto/create-unit.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';

@Injectable()
export class UnitsService implements OnModuleInit {
  constructor(
    @InjectRepository(Unit)
    private readonly unitRepo: Repository<Unit>,

    @InjectRepository(UnitType)
    private readonly unitTypeRepo: Repository<UnitType>,
  ) {}

  async onModuleInit() {
    await this.fixUnitLevels();
  }

  private async fixUnitLevels() {
    const all = await this.unitRepo.find({ order: { code: 'ASC' } });
    const map = new Map<string, Unit>();
    for (const u of all) map.set(u.id, u);

    for (const u of all) {
      let expectedLevel = 1;
      if (u.parentId) {
        const parent = map.get(u.parentId);
        if (parent) {
          expectedLevel = parent.level + 1;
        }
      }
      
      if (u.level !== expectedLevel) {
        u.level = expectedLevel;
        await this.unitRepo.update(u.id, { level: expectedLevel });
        console.log(`[UnitsService] Fixed level for unit ${u.code}: ${expectedLevel}`);
      }
    }
  }

  async getAccessibleUnitIds(unitId: string): Promise<string[]> {
    const units = await this.unitRepo.find({
      select: ['id', 'parentId'],
      order: { code: 'ASC' },
    });

    const allowed = new Set<string>([unitId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const unit of units) {
        if (unit.parentId && allowed.has(unit.parentId) && !allowed.has(unit.id)) {
          allowed.add(unit.id);
          changed = true;
        }
      }
    }

    return [...allowed];
  }

  // ── Tạo mã đơn vị tự động ───────────────────────────────────────────────
  private async generateCode(parentId?: string): Promise<string> {
    if (!parentId) {
      // Đơn vị gốc: tìm mã lớn nhất hiện có (dạng "001", "002", ...)
      const roots = await this.unitRepo.find({ where: { parentId: IsNull() } });
      if (roots.length === 0) return '001';
      const maxNum = roots.reduce((max, u) => {
        const n = parseInt(u.code.split('.').pop() || '0', 10);
        return n > max ? n : max;
      }, 0);
      return String(maxNum + 1).padStart(3, '0');
    }

    // Đơn vị con: lấy mã cha + thêm hậu tố
    const parent = await this.unitRepo.findOne({ where: { id: parentId } });
    if (!parent) throw new NotFoundException('Đơn vị cha không tồn tại');

    const siblings = await this.unitRepo.find({ where: { parentId } });
    if (siblings.length === 0) return `${parent.code}.001`;
    const maxNum = siblings.reduce((max, u) => {
      const parts = u.code.split('.');
      const n = parseInt(parts[parts.length - 1], 10);
      return n > max ? n : max;
    }, 0);
    return `${parent.code}.${String(maxNum + 1).padStart(3, '0')}`;
  }

  // ── CRUD ────────────────────────────────────────────────────────────────
  async create(dto: CreateUnitDto): Promise<Unit> {
    if (dto.unitTypeId) {
      const unitType = await this.unitTypeRepo.findOne({ where: { id: dto.unitTypeId } });
      if (!unitType) {
        throw new BadRequestException('Loại đơn vị được chọn không tồn tại');
      }
    }

    const code = await this.generateCode(dto.parentId);
    const level = dto.parentId
      ? (await this.unitRepo.findOne({ where: { id: dto.parentId } }))!.level + 1
      : 1;

    const unit = this.unitRepo.create({
      ...dto,
      code,
      level,
      parentId: dto.parentId || null,
    });
    return this.unitRepo.save(unit);
  }

  async findAll(requester?: any): Promise<Unit[]> {
    const roles: string[] = requester?.roles ?? [];
    const isSuperAdmin = roles.includes('SUPER_ADMIN');

    if (isSuperAdmin || !requester?.unitId) {
      return this.unitRepo.find({ relations: ['unitType'], order: { code: 'ASC' } });
    }

    const allowedIds = await this.getAccessibleUnitIds(requester.unitId);
    return this.unitRepo
      .createQueryBuilder('unit')
      .leftJoinAndSelect('unit.unitType', 'unitType')
      .where('unit.id IN (:...allowedIds)', { allowedIds })
      .orderBy('unit.code', 'ASC')
      .getMany();
  }

  async findTree(requester?: any): Promise<Unit[]> {
    const all = await this.findAll(requester);
    const map = new Map<string, Unit & { children: Unit[] }>();
    const roots: (Unit & { children: Unit[] })[] = [];

    for (const u of all) {
      (u as any).children = [];
      map.set(u.id, u as any);
    }
    for (const u of all) {
      if (u.parentId) {
        const parent = map.get(u.parentId);
        if (parent) parent.children.push(u);
      } else {
        roots.push(u as any);
      }
    }
    return roots;
  }

  async findOne(id: string): Promise<Unit> {
    const unit = await this.unitRepo.findOne({
      where: { id },
      relations: ['children', 'unitType'],
    });
    if (!unit) throw new NotFoundException('Đơn vị không tồn tại');
    return unit;
  }

  async update(id: string, dto: UpdateUnitDto): Promise<Unit> {
    const unit = await this.findOne(id);
    if (dto.unitTypeId) {
      const unitType = await this.unitTypeRepo.findOne({ where: { id: dto.unitTypeId } });
      if (!unitType) {
        throw new BadRequestException('Loại đơn vị được chọn không tồn tại');
      }
    }
    // Không cho phép thay đổi parentId (sẽ làm lộn mã)
    const { parentId, ...safeDto } = dto as any;
    Object.assign(unit, safeDto);
    return this.unitRepo.save(unit);
  }

  async remove(id: string): Promise<void> {
    const unit = await this.findOne(id);
    const childCount = await this.unitRepo.count({ where: { parentId: id } });
    if (childCount > 0)
      throw new BadRequestException('Không thể xóa đơn vị đang có đơn vị con');
    await this.unitRepo.remove(unit);
  }
}
