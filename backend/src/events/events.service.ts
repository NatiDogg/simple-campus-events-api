import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { CampusEvent, Session } from './interface/events.model';
import { CreateEventDto } from './dto/create-event.dto';
import { FindEventsQueryDto } from './dto/find-events-query.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { CreateSessionDto } from './dto/create-session.dto';
import { EventPolicy } from './policy/event.policy';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

@Injectable()
export class EventsService {
  constructor(private readonly policy: EventPolicy) {}

  private events: CampusEvent[] = [
    {
      id: '1',
      ownerId: 'org-1',
      title: 'AI & Machine Learning Hackathon',
      description: 'Build innovative solutions using cutting-edge AI models.',
      location: 'main',
      eventDate: '2026-06-15T09:00:00Z',
      category: 'technology',
      isPublished: true,
    },
    {
      id: '2',
      ownerId: 'org-1',
      title: 'Web Development Bootcamp',
      description: 'Learn modern full-stack development with NestJS and React.',
      location: 'main',
      eventDate: '2026-06-20T10:00:00Z',
      category: 'technology',
      isPublished: true,
    },
    {
      id: '3',
      ownerId: 'org-2',
      title: 'Annual Art Exhibition',
      description: 'Showcasing contemporary works by student artists.',
      location: 'east-wing',
      eventDate: '2026-05-10T14:00:00Z',
      category: 'arts',
      isPublished: true,
    },
    {
      id: '4',
      ownerId: 'org-2',
      title: 'Inter-College Basketball Finals',
      description: 'Watch the campus titans battle for the championship trophy.',
      location: 'sports-complex',
      eventDate: '2026-07-01T16:00:00Z',
      category: 'sports',
      isPublished: true,
    },
    {
      id: '5',
      ownerId: 'org-1',
      title: 'Drafting Entrepreneurship Pitches',
      description: 'Unpublished workshop session for startup founders.',
      location: 'business-hall',
      eventDate: '2026-07-10T11:00:00Z',
      category: 'business',
      isPublished: false,
    },
  ];

  private sessions: Session[] = [
    {
      id: 's1',
      eventId: '1',
      title: 'Introduction to LLM Fine-Tuning',
      startsAt: '2026-06-15T09:30:00Z',
      endsAt: '2026-06-15T11:00:00Z',
      room: 'Lab 3A',
    },
    {
      id: 's2',
      eventId: '1',
      title: 'Prompt Engineering Best Practices',
      startsAt: '2026-06-15T11:30:00Z',
      endsAt: '2026-06-15T13:00:00Z',
      room: 'Auditorium B',
    },
    {
      id: 's3',
      eventId: '2',
      title: 'NestJS Architecture Deep Dive',
      startsAt: '2026-06-20T10:30:00Z',
      endsAt: '2026-06-20T12:00:00Z',
      room: 'Room 204',
    },
    {
      id: 's4',
      eventId: '2',
      title: 'State Management with Zustand & React',
      startsAt: '2026-06-20T13:00:00Z',
      endsAt: '2026-06-20T14:30:00Z',
      room: 'Room 204',
    },
  ];

  findAll(query: FindEventsQueryDto, user: AuthUser) {

    let result = this.events.filter((e) => this.policy.can(user, 'read', e));

    if (query.category) {
      result = result.filter((e) => e.category.toLowerCase() === query.category?.toLowerCase());
    }
    if (query.location) {
      result = result.filter((e) => e.location.toLowerCase() === query.location?.toLowerCase());
    }
    if (query.isPublished !== undefined) {
      const isPub = query.isPublished === 'true';
      result = result.filter((e) => e.isPublished === isPub);
    }

    if (query.sortBy) {
      const order = query.order === 'desc' ? -1 : 1;
      result.sort((a, b) => {
        if (query.sortBy === 'eventDate') {
          return (new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime()) * order;
        }
        if (query.sortBy === 'title') {
          return a.title.localeCompare(b.title) * order;
        }
        return 0;
      });
    }

    const page = Math.max(1, parseInt(query.page || '1', 10));
    const limit = Math.max(1, parseInt(query.limit || '5', 10));
    const total = result.length;
    const totalPages = Math.ceil(total / limit) || 1;

    const offset = (page - 1) * limit;
    const items = result.slice(offset, offset + limit);

    return {
      items,
      total,
      page,
      limit,
      totalPages,
    };
  }

  findUpcoming(user: AuthUser) {
    const now = new Date();
    return this.events.filter(
      (e) => new Date(e.eventDate) >= now && this.policy.can(user, 'read', e),
    );
  }

  findOne(id: string): CampusEvent {
    const event = this.events.find((e) => e.id === id);
    if (!event) {
      throw new NotFoundException(`Event with ID '${id}' not found`);
    }
    return event;
  }

  findSessions(eventId: string): Session[] {
    this.findOne(eventId);
    return this.sessions.filter((s) => s.eventId === eventId);
  }

  findSessionById(eventId: string, sessionId: string): Session {
    this.findOne(eventId);
    const session = this.sessions.find((s) => s.id === sessionId && s.eventId === eventId);
    if (!session) {
      throw new NotFoundException(`Session with ID '${sessionId}' not found for event '${eventId}'`);
    }
    return session;
  }

  create(dto: CreateEventDto, owner: AuthUser): CampusEvent {
    if (!dto.title || !dto.eventDate || !dto.category || !dto.location) {
      throw new BadRequestException('Missing required event fields');
    }

    const newEvent: CampusEvent = {
      id: String(Math.max(0, ...this.events.map((e) => Number(e.id))) + 1),
      ownerId: owner.id, 
      title: dto.title,
      description: dto.description || '',
      location: dto.location,
      eventDate: dto.eventDate,
      category: dto.category,
      isPublished: dto.isPublished ?? true,
    };

    this.events.push(newEvent);
    return newEvent;
  }

  update(id: string, dto: UpdateEventDto): CampusEvent {
    const event = this.findOne(id);
    Object.assign(event, dto);
    return event;
  }

  remove(id: string): void {
    this.findOne(id);
    this.events = this.events.filter((e) => e.id !== id);
    this.sessions = this.sessions.filter((s) => s.eventId !== id);
  }

  createSession(eventId: string, dto: CreateSessionDto): Session {
    this.findOne(eventId);

    if (new Date(dto.endsAt) <= new Date(dto.startsAt)) {
      throw new BadRequestException('endsAt must be after startsAt');
    }
    const session: Session = { id: `s-${randomUUID().slice(0, 8)}`, eventId, ...dto };
    this.sessions.push(session);
    return session;
  }

  removeSession(eventId: string, sessionId: string): void {
    this.findSessionById(eventId, sessionId); // 404 if missing
    this.sessions = this.sessions.filter(
      (s) => !(s.id === sessionId && s.eventId === eventId),
    );
  }
}