import {
  Controller, Get, Post, Patch, Delete, Param, Query, Body, HttpCode, HttpStatus,
  UseInterceptors, ParseIntPipe, UploadedFile, BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags, ApiOperation, ApiResponse, ApiParam, ApiBearerAuth, ApiConsumes, ApiBody,
} from '@nestjs/swagger';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { CreateSessionDto } from './dto/create-session.dto';
import { UpdateSessionDto } from './dto/update-session.dto';
import { FindEventsQueryDto } from './dto/find-events-query.dto';
import { TimingInterceptor } from '../common/timing/timing.interceptor';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

const WRITE_LIMIT = { default: { limit: 30, ttl: 60000 } };
const UPLOAD_LIMIT = { default: { limit: 10, ttl: 60000 } };

// The controller reads params and body, calls ONE service method, returns the result.
// No role or ownership logic here: the RolesGuard gates roles, the service applies EventPolicy.
@ApiTags('events')
@ApiBearerAuth()
@UseInterceptors(TimingInterceptor)
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @ApiOperation({ summary: 'List events the caller may see' })
  findAll(@Query() query: FindEventsQueryDto, @CurrentUser() user: AuthUser) {
    return this.eventsService.findAll(query, user);
  }

  @Get('upcoming')
  @ApiOperation({ summary: 'Upcoming events the caller may see' })
  findUpcoming(@CurrentUser() user: AuthUser) {
    return this.eventsService.findUpcoming(user);
  }

  @Get('example')
  @ApiOperation({ summary: 'Demo: ParseIntPipe on a query parameter' })
  example(@Query('page', ParseIntPipe) page: number) {
    return { page, message: 'Page received successfully' };
  }

  @Get(':id')
  @ApiParam({ name: 'id', type: 'string' })
  @ApiOperation({ summary: 'Get one event (404 if missing or hidden from you)' })
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.eventsService.findOne(user, id);
  }

  @Get(':id/poster')
  @ApiParam({ name: 'id', type: 'string' })
  @ApiOperation({ summary: 'Download the event poster (same visibility as the event)' })
  getPoster(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.eventsService.getPoster(user, id);
  }

  @Get(':id/sessions')
  @ApiParam({ name: 'id', type: 'string' })
  @ApiOperation({ summary: 'List sessions of a visible event' })
  findSessions(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.eventsService.findSessions(user, id);
  }

  @Get(':id/sessions/:sessionId')
  @ApiParam({ name: 'id', type: 'string' })
  @ApiParam({ name: 'sessionId', type: 'string' })
  @ApiOperation({ summary: 'Get one session of a visible event' })
  findSessionById(
    @Param('id') id: string,
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.eventsService.findSessionById(user, id, sessionId);
  }

  @Post()
  @Roles('ORGANIZER', 'ADMIN')
  @Throttle(WRITE_LIMIT)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an event. The caller becomes the owner.' })
  @ApiResponse({ status: 403, description: 'Caller is not an organizer or admin.' })
  create(@Body() dto: CreateEventDto, @CurrentUser() user: AuthUser) {
    return this.eventsService.create(dto, user);
  }

  @Patch(':id')
  @Roles('ORGANIZER', 'ADMIN')
  @Throttle(WRITE_LIMIT)
  @ApiParam({ name: 'id', type: 'string' })
  @ApiOperation({ summary: 'Update an event (admin, or the organizer who owns it)' })
  @ApiResponse({ status: 403, description: 'Student.' })
  @ApiResponse({ status: 404, description: 'Missing, or owned by another organizer.' })
  update(@Param('id') id: string, @Body() dto: UpdateEventDto, @CurrentUser() user: AuthUser) {
    return this.eventsService.update(user, id, dto);
  }

  @Delete(':id')
  @Roles('ORGANIZER', 'ADMIN')
  @Throttle(WRITE_LIMIT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'id', type: 'string' })
  @ApiOperation({ summary: 'Delete an event (admin, or the organizer who owns it)' })
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    this.eventsService.remove(user, id);
  }

  @Post(':id/sessions')
  @Roles('ORGANIZER', 'ADMIN')
  @Throttle(WRITE_LIMIT)
  @HttpCode(HttpStatus.CREATED)
  @ApiParam({ name: 'id', type: 'string' })
  @ApiOperation({ summary: 'Add a session to an event you manage' })
  createSession(
    @Param('id') id: string,
    @Body() dto: CreateSessionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.eventsService.createSession(user, id, dto);
  }

  @Patch(':id/sessions/:sessionId')
  @Roles('ORGANIZER', 'ADMIN')
  @Throttle(WRITE_LIMIT)
  @ApiParam({ name: 'id', type: 'string' })
  @ApiParam({ name: 'sessionId', type: 'string' })
  @ApiOperation({ summary: 'Update a session (owner of the parent event, or admin)' })
  @ApiResponse({ status: 403, description: 'Student.' })
  @ApiResponse({ status: 404, description: 'Missing event/session, wrong parent, or not yours.' })
  updateSession(
    @Param('id') id: string,
    @Param('sessionId') sessionId: string,
    @Body() dto: UpdateSessionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.eventsService.updateSession(user, id, sessionId, dto);
  }

  @Delete(':id/sessions/:sessionId')
  @Roles('ORGANIZER', 'ADMIN')
  @Throttle(WRITE_LIMIT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'id', type: 'string' })
  @ApiParam({ name: 'sessionId', type: 'string' })
  @ApiOperation({ summary: 'Remove a session from an event you manage' })
  removeSession(
    @Param('id') id: string,
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.eventsService.removeSession(user, id, sessionId);
  }

  // ---- extra: poster upload ----
  // Guards run before this interceptor, so a STUDENT gets 403 before any file is parsed.
  @Post(':id/poster')
  @Roles('ORGANIZER', 'ADMIN')
  @Throttle(UPLOAD_LIMIT)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('file', {
      // No `storage` option = memory storage: nothing hits the disk until the policy passes.
      limits: { fileSize: 5 * 1024 * 1024 }, // too large -> 413
      fileFilter: (_req, file, cb) => {
        if (!['image/jpeg', 'image/png'].includes(file.mimetype)) {
          return cb(new BadRequestException('Only JPEG and PNG images are allowed'), false);
        }
        cb(null, true);
      },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
  })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiOperation({ summary: 'Upload an event poster (admin, or the organizer who owns it)' })
  uploadPoster(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: AuthUser,
  ) {
    if (!file) throw new BadRequestException("A 'file' field is required");
    return this.eventsService.setPoster(user, id, file);
  }
}