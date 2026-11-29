import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../auth/strategies/jwt.strategy';
import type { CampusEvent } from '../interface/events.model';

export type EventAction = 'read' | 'update' | 'delete' | 'manageSessions';


@Injectable()
export class EventPolicy {
  can(user: AuthUser, action: EventAction, event: CampusEvent): boolean {
    if (user.roles.includes('admin')) return true;
    const isOwnerOrganizer =
      user.roles.includes('organizer') && event.ownerId === user.id;

    switch (action) {
      case 'read':
        return event.isPublished || isOwnerOrganizer;
      case 'update':
      case 'delete':
      case 'manageSessions':
        return isOwnerOrganizer;
      default: {
      
        const unreachable: never = action;
        return unreachable;
      }
    }
  }
}