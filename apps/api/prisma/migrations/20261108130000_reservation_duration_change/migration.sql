-- Gestor ajusta a duração de uma reserva confirmada (arrastar na agenda); o preço não muda.
ALTER TYPE "ReservationEventType" ADD VALUE 'DURATION_CHANGED';
