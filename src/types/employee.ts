import type { OfficeLocation } from './location';

export type UserRole = 'EMPLOYEE' | 'SUPER_ADMIN' | 'ADMIN';
export interface Employee {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  designation: string;
  role: UserRole; // drives what the user may see. Backend must ALSO enforce it.
  assignedCenterIds: string[]; // an employee can be assigned to multiple centers
  defaultShiftId: string;
  biometricEnabled: boolean;
  avatarUrl?: string;
  /**
   * All offices/geofences the employee is assigned to, returned by
   * /api/employees/me. The employee can punch in from any of these locations.
   * No extra API call needed — data is embedded in the login response.
   */
  offices?: OfficeLocation[];
  //isNew: boolean;
}
