import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EventsService } from '../events.service';
import { EventPolicy, EventAction } from './event.policy';
import { POLICY_KEY } from './check-policy.decorator';

@Injectable()
export class EventPolicyGuard implements CanActivate {
  private readonly logger = new Logger(EventPolicyGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly events: EventsService,
    private readonly policy: EventPolicy,
  ) {}

  canActivate(ctx: ExecutionContext): boolean {
    const action = this.reflector.get<EventAction>(POLICY_KEY, ctx.getHandler());
    if (!action) return true; // route has no resource rule

    const req = ctx.switchToHttp().getRequest();
    const user = req.user;
    const id: string = req.params.id;

    const event = this.events.findOne(id); // genuine miss => 404

  
    if (!this.policy.can(user, 'read', event)) {
      this.logger.warn(`404 (hidden): user ${user.id} tried '${action}' on event ${id}`);
      throw new NotFoundException(`Event with ID '${id}' not found`);
    }
 
    if (!this.policy.can(user, action, event)) {
      this.logger.warn(`403: user ${user.id} tried '${action}' on event ${id}`);
      throw new ForbiddenException('You are not allowed to perform this action on this event');
    }

    req.event = event; 
    return true;
  }
}