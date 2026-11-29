import { SetMetadata } from '@nestjs/common';
import type { EventAction } from './event.policy';

export const POLICY_KEY = 'eventPolicyAction';
export const CheckPolicy = (action: EventAction) => SetMetadata(POLICY_KEY, action);