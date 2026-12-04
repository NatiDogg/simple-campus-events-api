import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../auth/strategies/jwt.strategy';
import type { CampusEvent } from '../interface/events.model';


@Injectable()
export class EventPolicy {
  canManage(user: AuthUser, event: CampusEvent): boolean {
    if (user.roles.includes('ADMIN')) return true;
    return user.roles.includes('ORGANIZER') && event.organizerId === user.id;
  }

  canView(user: AuthUser, event: CampusEvent): boolean {
    if (event.isPublished) return true;
    return this.canManage(user, event); // unpublished: admin or owner only
  }
}