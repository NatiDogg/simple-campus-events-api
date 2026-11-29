import { Module } from '@nestjs/common';
import { EventsService } from './events.service';
import { EventsController } from './events.controller';
import { EventPolicy } from './policy/event.policy';

@Module({
  providers: [EventsService, EventPolicy],
  controllers: [EventsController],
})
export class EventsModule {}
