import {
  Controller, Get, Post, Patch, Delete, Param, Query, Body, HttpCode, HttpStatus,
  UseInterceptors, UseGuards, ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { CreateSessionDto } from './dto/create-session.dto';
import { FindEventsQueryDto } from './dto/find-events-query.dto';
import { TimingInterceptor } from '../common/timing/timing.interceptor';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { CheckPolicy } from './policy/check-policy.decorator';
import { CurrentEvent } from './policy/current-event.decorator';
import { EventPolicyGuard } from './policy/event-policy.guard';
import type { CampusEvent } from './interface/events.model';

@ApiTags('events')
@ApiBearerAuth()
@UseInterceptors(TimingInterceptor)
@UseGuards(EventPolicyGuard) // runs after the global JwtAuthGuard + RolesGuard
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @ApiOperation({ summary: 'List events the caller is allowed to see' })
  @ApiResponse({ status: 200, description: 'Students: published only. Organizers: published + own. Admin: all.' })
  findAll(@Query() query: FindEventsQueryDto, @CurrentUser() user: AuthUser) {
    return this.eventsService.findAll(query, user);
  }

  @Get('upcoming')
  @ApiOperation({ summary: 'Upcoming events the caller is allowed to see' })
  findUpcoming(@CurrentUser() user: AuthUser) {
    return this.eventsService.findUpcoming(user);
  }

  @Get('example')
  @ApiOperation({ summary: 'Demo: ParseIntPipe on a query parameter' })
  example(@Query('page', ParseIntPipe) page: number) {
    return { page, message: 'Page received successfully' };
  }

  @Get(':id')
  @CheckPolicy('read')
  @ApiOperation({ summary: 'Get one event (404 if it is hidden from you)' })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiResponse({ status: 404, description: 'Not found, or not visible to the caller.' })
  findOne(@CurrentEvent() event: CampusEvent) {
    return event;
  }

  @Get(':id/sessions')
  @CheckPolicy('read')
  @ApiParam({ name: 'id', type: 'string' })
  @ApiOperation({ summary: 'List sessions of a visible event' })
  findSessions(@CurrentEvent() event: CampusEvent) {
    return this.eventsService.findSessions(event.id);
  }

  @Get(':id/sessions/:sessionId')
  @CheckPolicy('read')
  @ApiParam({ name: 'id', type: 'string' })
  @ApiParam({ name: 'sessionId', type: 'string' })
  @ApiOperation({ summary: 'Get one session of a visible event' })
  findSessionById(@CurrentEvent() event: CampusEvent, @Param('sessionId') sessionId: string) {
    return this.eventsService.findSessionById(event.id, sessionId);
  }

  @Post()
  @Roles('organizer', 'admin')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an event (organizer/admin). The caller becomes the owner.' })
  @ApiResponse({ status: 403, description: 'Caller is not an organizer or admin.' })
  create(@Body() dto: CreateEventDto, @CurrentUser() user: AuthUser) {
    return this.eventsService.create(dto, user);
  }

  @Patch(':id')
  @Roles('organizer', 'admin')
  @CheckPolicy('update')
  @ApiParam({ name: 'id', type: 'string' })
  @ApiOperation({ summary: 'Update an event (owner organizer or admin)' })
  @ApiResponse({ status: 403, description: 'Visible to you, but not yours to change.' })
  update(@Param('id') id: string, @Body() dto: UpdateEventDto) {
    return this.eventsService.update(id, dto);
  }

  @Delete(':id')
  @Roles('organizer', 'admin')
  @CheckPolicy('delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'id', type: 'string' })
  @ApiOperation({ summary: 'Delete an event (owner organizer or admin)' })
  remove(@Param('id') id: string) {
    this.eventsService.remove(id);
  }

  @Post(':id/sessions')
  @Roles('organizer', 'admin')
  @CheckPolicy('manageSessions')
  @HttpCode(HttpStatus.CREATED)
  @ApiParam({ name: 'id', type: 'string' })
  @ApiOperation({ summary: 'Add a session to an event (owner organizer or admin)' })
  createSession(@Param('id') id: string, @Body() dto: CreateSessionDto) {
    return this.eventsService.createSession(id, dto);
  }

  @Delete(':id/sessions/:sessionId')
  @Roles('organizer', 'admin')
  @CheckPolicy('manageSessions')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'id', type: 'string' })
  @ApiParam({ name: 'sessionId', type: 'string' })
  @ApiOperation({ summary: 'Remove a session (owner organizer or admin)' })
  removeSession(@Param('id') id: string, @Param('sessionId') sessionId: string) {
    this.eventsService.removeSession(id, sessionId);
  }
}