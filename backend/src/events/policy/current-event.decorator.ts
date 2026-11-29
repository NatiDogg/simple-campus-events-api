import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { CampusEvent } from '../interface/events.model';

export const CurrentEvent = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): CampusEvent =>
    ctx.switchToHttp().getRequest().event,
);