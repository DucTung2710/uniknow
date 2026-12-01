import type { ClassAdmission } from '../types';
import type { HashAppRoute } from './hashRouter';
export function classAdmissionDestination(status: ClassAdmission['class_status']): HashAppRoute | null {
  return status === 'approved' ? null : status === 'pending' ? 'waiting-approval' : 'join-class';
}
