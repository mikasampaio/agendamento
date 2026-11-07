import Image from 'next/image';
import type { ReactNode } from 'react';
import type { AppointmentStatus } from '../../lib/appointments';
import { cn } from '../../lib/utils';

const statusLabels: Record<AppointmentStatus, string> = {
  CONFIRMED: 'Confirmado',
  CANCELLED: 'Cancelado',
  COMPLETED: 'Concluído',
  NO_SHOW: 'Não compareceu',
};
const statusIcons: Record<AppointmentStatus, string> = {
  CONFIRMED: 'check',
  CANCELLED: 'alert',
  COMPLETED: 'success',
  NO_SHOW: 'alert',
};

export function Icon({ name }: { name: string }) {
  const size =
    name === 'person'
      ? 24
      : name === 'dot'
        ? 8
        : ['check', 'success', 'coffee', 'blocked', 'alert', 'active', 'inactive', 'sort'].includes(
              name,
            )
          ? 16
          : 20;

  return (
    <Image
      className="panel-icon"
      src={`/figma/${name}.svg`}
      width={size}
      height={size}
      unoptimized
      alt=""
    />
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('');

  return (
    <span className={cn('panel-avatar', className)} aria-hidden="true">
      {initials}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <header className="panel-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}

export function Brand() {
  return (
    <div className="panel-brand">
      <span className="brand-symbol" aria-hidden="true">
        <span className="brand-pole" />
        <span className="brand-top" />
        <span className="brand-base" />
      </span>
      <strong>Barbearia</strong>
    </div>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span className={`status-badge ${active ? 'badge-COMPLETED' : 'badge-CANCELLED'}`}>
      <Icon name={active ? 'active' : 'inactive'} />
      {active ? 'Ativo' : 'Inativo'}
    </span>
  );
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return (
    <span className={`status-badge badge-${status}`}>
      <Icon name={statusIcons[status]} />
      {statusLabels[status]}
    </span>
  );
}
