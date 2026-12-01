import { SEED_USERS } from './seedData';
import type { User } from '../types';
export const SHOWCASE_STUDENTS: User[] = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Linh'].map((name, i) => ({ ...SEED_USERS[0], id: 'showcase_' + i, username: 'showcase_' + i, email: '', password: '', fullName: name + ' (Minh họa)', className: i < 3 ? '10A1' : '10A2', eloRating: 1100 + i * 60, xpPoints: 200 + i * 40 }));
