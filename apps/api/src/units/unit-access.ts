import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Database } from '../database';

const unitSelection = { id: true, name: true, address: true, timezone: true } as const;

/**
 * Resolve e autoriza a unidade de cada chamada. OWNER acessa todas as unidades; MANAGER, só as
 * atribuídas em ManagerUnit. A consulta é feita por chamada, sem confiar no estado da tela.
 */
@Injectable()
export class UnitAccess {
  constructor(private readonly db: Database) {}

  /**
   * Unidade das consultas públicas: precisa estar ativa. `includeInactive` libera a política e o
   * fuso, que o painel usa para operar reservas de unidade desativada.
   */
  async publicUnit(unitId: number, { includeInactive = false } = {}) {
    const unit = await this.db.establishment.findFirst({
      where: { id: unitId, ...(includeInactive ? {} : { active: true }) },
      select: unitSelection,
    });

    if (!unit) throw new NotFoundException('Unidade indisponível.');

    return unit;
  }

  /** Unidade das rotas de gestão: precisa estar entre as acessíveis ao gestor. */
  async managedUnit(userId: string, unitId: number) {
    const unit = await this.db.establishment.findFirst({
      where: { ...(await this.scope(userId)), id: unitId },
      select: unitSelection,
    });

    if (unit) return unit;

    const exists = await this.db.establishment.count({ where: { id: unitId } });

    if (exists) throw new ForbiddenException('Sem acesso a esta unidade.');

    throw new NotFoundException('Unidade não encontrada.');
  }

  /** Unidades que o gestor pode gerir (todas para OWNER), incluindo inativas. */
  async managedUnits(userId: string) {
    return this.db.establishment.findMany({
      where: await this.scope(userId),
      select: { ...unitSelection, phone: true, active: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  /** Operações da rede (criar/desativar unidades, atribuir gestores) são exclusivas do dono. */
  async assertOwner(userId: string) {
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { role: true } });

    if (user?.role !== 'OWNER') throw new ForbiddenException('Acesso exclusivo do dono da rede.');
  }

  /** Recurso de uma unidade (serviço, profissional, reserva): exige acesso do gestor a ela. */
  async assertManaged(userId: string, unitId: number) {
    await this.managedUnit(userId, unitId);
  }

  private async scope(userId: string) {
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { role: true } });

    if (user?.role === 'OWNER') return {};
    if (user?.role === 'MANAGER') return { managers: { some: { userId } } };

    throw new ForbiddenException('Acesso exclusivo do gestor.');
  }
}
