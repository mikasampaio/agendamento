import { Injectable } from '@nestjs/common';

@Injectable()
export class AvailabilityClock {
  now() {
    return new Date();
  }
}
