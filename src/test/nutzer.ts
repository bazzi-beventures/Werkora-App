import type { UserInfo } from '../api/auth'

/** Ein angemeldetes Konto für Tests, die einen Screen mit `user` rendern. */
export function testNutzer(over: Partial<UserInfo> = {}): UserInfo {
  return {
    authorized_user_id: 'u1', username: 'monteur', display_name: 'Monteur', email: null,
    staff_id: 's1', staff_name: 'Monteur', tenant_id: 't1', role: 'user',
    consent_version: '1', consent_required: false, enabled_modules: [], ...over,
  }
}
