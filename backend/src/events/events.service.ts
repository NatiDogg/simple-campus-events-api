import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { randomInt, randomUUID } from 'crypto';
import { createReadStream, promises as fs } from 'fs';
import { join } from 'path';
import { CampusEvent, Session } from './interface/events.model';
import { CreateEventDto } from './dto/create-event.dto';
import { FindEventsQueryDto } from './dto/find-events-query.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { CreateSessionDto } from './dto/create-session.dto';
import { UpdateSessionDto } from './dto/update-session.dto';
import { EventPolicy } from './policy/event.policy';
import { UsersService } from '../users/users.service';
import { MailService } from '../mail/mail.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import {Multer} from 'multer'
const UPLOAD_DIR = join(process.cwd(), 'uploads');

// Only these fields may ever be copied from a body. Never id or organizerId.
const EDITABLE_EVENT_FIELDS = [
  'title',
  'description',
  'location',
  'eventDate',
  'category',
  'isPublished',
] as const;
const EDITABLE_SESSION_FIELDS = ['title', 'startsAt', 'endsAt', 'room'] as const;

// Check the real file signature, because the MIME type is client-reported.
function detectImage(buf: Buffer): { ext: '.jpg' | '.png'; mime: string } | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length > 8 && buf.subarray(0, 8).equals(png)) {
    return { ext: '.png', mime: 'image/png' };
  }
  return null;
}

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly policy: EventPolicy,
    private readonly users: UsersService,
    private readonly mail: MailService,
  ) {}

  private events: CampusEvent[] = [
    {
      id: 'evt-101',
      organizerId: 'user-10',
      title: 'Robotics Showcase',
      description: 'Student robots compete and demo live.',
      location: 'main',
      eventDate: '2026-12-20T10:00:00Z',
      category: 'technology',
      isPublished: true,
    },
    {
      id: 'evt-102',
      organizerId: 'user-20',
      title: 'Student Art Exhibition',
      description: 'Showcasing contemporary works by student artists.',
      location: 'east-wing',
      eventDate: '2026-12-22T14:00:00Z',
      category: 'arts',
      isPublished: true,
    },
    {
      id: '1',
      organizerId: 'user-10',
      title: 'AI & Machine Learning Hackathon',
      description: 'Build innovative solutions using cutting-edge AI models.',
      location: 'main',
      eventDate: '2026-06-15T09:00:00Z',
      category: 'technology',
      isPublished: true,
    },
    {
      id: '2',
      organizerId: 'user-10',
      title: 'Web Development Bootcamp',
      description: 'Learn modern full-stack development with NestJS and React.',
      location: 'main',
      eventDate: '2026-06-20T10:00:00Z',
      category: 'technology',
      isPublished: true,
    },
    {
      id: '3',
      organizerId: 'user-20',
      title: 'Annual Art Exhibition',
      description: 'Showcasing contemporary works by student artists.',
      location: 'east-wing',
      eventDate: '2026-05-10T14:00:00Z',
      category: 'arts',
      isPublished: true,
    },
    {
      id: '4',
      organizerId: 'user-20',
      title: 'Inter-College Basketball Finals',
      description: 'Watch the campus titans battle for the championship trophy.',
      location: 'sports-complex',
      eventDate: '2026-07-01T16:00:00Z',
      category: 'sports',
      isPublished: true,
    },
    {
      id: '5',
      organizerId: 'user-10',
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
      id: 'ses-101',
      eventId: 'evt-101',
      title: 'Robot Build Challenge',
      startsAt: '2026-12-20T10:30:00Z',
      endsAt: '2026-12-20T12:00:00Z',
      room: 'Workshop 1',
    },
    {
      id: 'ses-102',
      eventId: 'evt-102',
      title: 'Gallery Opening Night',
      startsAt: '2026-12-22T17:00:00Z',
      endsAt: '2026-12-22T19:00:00Z',
      room: 'East Hall',
    },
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

  // ---------- internal lookups (one place for every 404 and ownership rule) ----------

  private eventNotFound(id: string) {
    return new NotFoundException(`Event with ID '${id}' not found`);
  }

  private sessionNotFound(eventId: string, sessionId: string) {
    return new NotFoundException(
      `Session with ID '${sessionId}' not found for event '${eventId}'`,
    );
  }

  private loadEvent(id: string): CampusEvent {
    const event = this.events.find((e) => e.id === id);
    if (!event) throw this.eventNotFound(id);
    return event;
  }

  /** Missing and hidden look identical: same 404 and same message. */
  private loadViewable(user: AuthUser, id: string): CampusEvent {
    const event = this.loadEvent(id);
    if (!this.policy.canView(user, event)) throw this.eventNotFound(id);
    return event;
  }

  /** Missing and not-yours look identical: same 404 and same message. */
  private loadManageable(user: AuthUser, id: string): CampusEvent {
    const event = this.loadEvent(id);
    if (!this.policy.canManage(user, event)) throw this.eventNotFound(id);
    return event;
  }

  // ---------- reads ----------

  findAll(query: FindEventsQueryDto, user: AuthUser) {
    let result = this.events.filter((e) => this.policy.canView(user, e));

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

    return { items, total, page, limit, totalPages };
  }

  findUpcoming(user: AuthUser) {
    const now = new Date();
    return this.events.filter(
      (e) => new Date(e.eventDate) >= now && this.policy.canView(user, e),
    );
  }

  findOne(user: AuthUser, id: string): CampusEvent {
    return this.loadViewable(user, id);
  }

  findSessions(user: AuthUser, eventId: string): Session[] {
    this.loadViewable(user, eventId);
    return this.sessions.filter((s) => s.eventId === eventId);
  }

  findSessionById(user: AuthUser, eventId: string, sessionId: string): Session {
    this.loadViewable(user, eventId);
    const session = this.sessions.find((s) => s.id === sessionId && s.eventId === eventId);
    if (!session) throw this.sessionNotFound(eventId, sessionId);
    return session;
  }

  // ---------- events: writes ----------

  create(dto: CreateEventDto, user: AuthUser): CampusEvent {
    const newEvent: CampusEvent = {
      id: `evt-${randomUUID().slice(0, 8)}`,
      organizerId: user.id, // always from the token, never from the body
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

  update(user: AuthUser, id: string, dto: UpdateEventDto): CampusEvent {
    const event = this.loadManageable(user, id); // 404 if missing or not yours

    const changes = Object.fromEntries(
      EDITABLE_EVENT_FIELDS.filter((k) => dto[k] !== undefined).map((k) => [k, dto[k]]),
    );
    Object.assign(event, changes);

    void this.notifyOrganizer(user, event); // never blocks or breaks the update
    return event;
  }

  remove(user: AuthUser, id: string): void {
    const event = this.loadManageable(user, id);
    if (event.posterFile) void this.deletePosterFile(event.posterFile);
    this.events = this.events.filter((e) => e.id !== id);
    this.sessions = this.sessions.filter((s) => s.eventId !== id);
  }

  // ---------- sessions: writes (owner = owner of the parent event) ----------

  createSession(user: AuthUser, eventId: string, dto: CreateSessionDto): Session {
    this.loadManageable(user, eventId);

    if (new Date(dto.endsAt) <= new Date(dto.startsAt)) {
      throw new BadRequestException('endsAt must be after startsAt');
    }
    const session: Session = {
      id: `ses-${randomUUID().slice(0, 8)}`,
      eventId,
      title: dto.title,
      startsAt: dto.startsAt,
      endsAt: dto.endsAt,
      room: dto.room,
    };
    this.sessions.push(session);
    return session;
  }

  updateSession(
    user: AuthUser,
    eventId: string,
    sessionId: string,
    dto: UpdateSessionDto,
  ): Session {
    const event = this.loadManageable(user, eventId); // missing event or not owner: 404

    // Looking up by the parent event's id also covers "session belongs to a different event": 404.
    const session = this.sessions.find((s) => s.id === sessionId && s.eventId === event.id);
    if (!session) throw this.sessionNotFound(eventId, sessionId);

    const startsAt = dto.startsAt ?? session.startsAt;
    const endsAt = dto.endsAt ?? session.endsAt;
    if (new Date(endsAt) <= new Date(startsAt)) {
      throw new BadRequestException('endsAt must be after startsAt');
    }

    const changes = Object.fromEntries(
      EDITABLE_SESSION_FIELDS.filter((k) => dto[k] !== undefined).map((k) => [k, dto[k]]),
    );
    Object.assign(session, changes);
    return session;
  }

  removeSession(user: AuthUser, eventId: string, sessionId: string): void {
    const event = this.loadManageable(user, eventId);
    const session = this.sessions.find((s) => s.id === sessionId && s.eventId === event.id);
    if (!session) throw this.sessionNotFound(eventId, sessionId);
    this.sessions = this.sessions.filter((s) => s !== session);
  }

  // ---------- extra: poster upload ----------

  async setPoster(user: AuthUser, id: string, file: Express.Multer.File) {
    const event = this.loadManageable(user, id); // authorize BEFORE anything touches the disk

    const kind = detectImage(file.buffer);
    if (!kind) throw new BadRequestException('File content is not a valid JPEG or PNG image');

    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    const storedName = `${Date.now()}-${randomInt(1_000_000_000)}${kind.ext}`; // server-generated
    await fs.writeFile(join(UPLOAD_DIR, storedName), file.buffer);

    const oldFile = event.posterFile;
    event.posterFile = storedName;
    if (oldFile) await this.deletePosterFile(oldFile);

    return { id: event.id, posterFile: storedName };
  }

  async getPoster(user: AuthUser, id: string): Promise<StreamableFile> {
    const event = this.loadViewable(user, id); // same visibility rule as the event itself
    if (!event.posterFile) throw new NotFoundException('Poster not found');

    const path = join(UPLOAD_DIR, event.posterFile);
    try {
      await fs.access(path);
    } catch {
      throw new NotFoundException('Poster not found');
    }
    const type = event.posterFile.endsWith('.png') ? 'image/png' : 'image/jpeg';
    return new StreamableFile(createReadStream(path), { type });
  }

  private async deletePosterFile(name: string) {
    await fs.unlink(join(UPLOAD_DIR, name)).catch(() => undefined);
  }

  // ---------- extra: email ----------

  private async notifyOrganizer(actor: AuthUser, event: CampusEvent) {
    if (actor.id === event.organizerId) return; // only when someone else edited it
    try {
      const organizer = this.users.findById(event.organizerId);
      if (!organizer) return;
      await this.mail.sendEventUpdated(organizer.email, event.title);
    } catch (err) {
      this.logger.error(
        `Could not send update email for event ${event.id}`,
        err instanceof Error ? err.stack : String(err),
      );
    }
  }
}