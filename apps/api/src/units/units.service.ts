import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { formatAddress, UnitDto } from '../catalog/dto/catalog.dto';
import { Database } from '../database';
import { UnitAccess } from './unit-access';

const unitFields = {
  id: true,
  name: true,
  address: true,
  phone: true,
  timezone: true,
  active: true,
} as const;

/** Operações da rede: unidades e atribuição de gestores. Escritas são exclusivas do dono. */
@Injectable()
export class UnitsService {
  constructor(
    private readonly db: Database,
    private readonly units: UnitAccess,
  ) {}

  list(managerId: string) {
    return this.units.managedUnits(managerId);
  }

  async create(ownerId: string, data: UnitDto) {
    await this.units.assertOwner(ownerId);

    return this.db.establishment.create({
      data: { ...data, address: formatAddress(data) },
      select: unitFields,
    });
  }

  /** Desativar não exclui nem cancela: reservas seguem válidas e novas são recusadas. */
  async setActive(ownerId: string, unitId: number, active: boolean) {
    await this.units.assertOwner(ownerId);

    const { count } = await this.db.establishment.updateMany({
      where: { id: unitId },
      data: { active },
    });

    if (!count) throw new NotFoundException('Unidade não encontrada.');

    return this.db.establishment.findUniqueOrThrow({ where: { id: unitId }, select: unitFields });
  }

  async managers(ownerId: string, unitId: number) {
    await this.units.assertOwner(ownerId);
    await this.unit(unitId);

    return this.db.user.findMany({
      where: { managedUnits: { some: { unitId } } },
      select: { id: true, name: true, email: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  /** Contas MANAGER da rede, para o dono escolher a quem atribuir unidades. */
  async managerAccounts(ownerId: string) {
    await this.units.assertOwner(ownerId);

    return this.db.user.findMany({
      where: { role: 'MANAGER' },
      select: { id: true, name: true, email: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  /** Atribui só contas MANAGER existentes: não há promoção de cliente nem criação de conta. */
  async assign(ownerId: string, unitId: number, userId: string) {
    await this.units.assertOwner(ownerId);
    await this.unit(unitId);

    const user = await this.db.user.findUnique({ where: { id: userId }, select: { role: true } });

    if (!user) throw new NotFoundException('Conta não encontrada.');
    if (user.role !== 'MANAGER')
      throw new BadRequestException('Somente contas de gestor podem ser atribuídas a unidades.');

    await this.db.managerUnit.upsert({
      where: { userId_unitId: { userId, unitId } },
      update: {},
      create: { userId, unitId },
    });
  }

  async unassign(ownerId: string, unitId: number, userId: string) {
    await this.units.assertOwner(ownerId);
    await this.db.managerUnit.deleteMany({ where: { userId, unitId } });
  }

  private async unit(id: number) {
    const exists = await this.db.establishment.count({ where: { id } });

    if (!exists) throw new NotFoundException('Unidade não encontrada.');
  }
}
