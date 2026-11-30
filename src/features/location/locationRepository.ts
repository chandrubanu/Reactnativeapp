import { OfficeLocation } from '../../types/location';
//import { MOCK_OFFICE_LOCATIONS, MOCK_EMPLOYEE_CENTER_ASSIGNMENTS } from './mockLocations';
import { useSessionStore } from '../../store/sessionStore';

/**
 * Interface-first repository pattern: screens/hooks depend on
 * ILocationRepository, never on the implementation directly.
 */
export interface ILocationRepository {
  getAuthorizedLocationsForEmployee(employeeId: string): Promise<OfficeLocation[]>;
}

class HttpLocationRepository implements ILocationRepository {
  async getAuthorizedLocationsForEmployee(employeeId: string): Promise<OfficeLocation[]> {
    const employee = useSessionStore.getState().employee;

    // ✅ New shape: employee.offices[] (multiple locations)
    if (employee?.offices && employee.offices.length > 0) {
      return employee.offices;
    }

    // No offices found — return empty array as safe fallback
    return [];
  }
}

// Swap this single export for a different implementation without touching
// any screen or hook — everything importing locationRepository only depends
// on ILocationRepository, not on the concrete class.
export const locationRepository: ILocationRepository = new HttpLocationRepository();
