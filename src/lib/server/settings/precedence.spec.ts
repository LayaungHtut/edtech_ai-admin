import { describe, expect, it } from 'vitest';
import {
	resolveEffectiveSettings,
	validateSettingOverride,
	type PlatformSettingDefinition
} from './precedence';

describe('platform settings precedence resolver', () => {
	const defs: PlatformSettingDefinition[] = [
		{
			key: 'security.session_ttl_hours',
			category: 'security',
			value: 8,
			allowClassroomOverride: false,
			allowStudentOverride: false
		},
		{
			key: 'hints.max_per_question',
			category: 'hints',
			value: 3,
			allowClassroomOverride: true,
			allowStudentOverride: false
		},
		{
			key: 'practice.default_mode',
			category: 'practice',
			value: 'adaptive',
			allowClassroomOverride: true,
			allowStudentOverride: true
		}
	];

	it('prevents lower scopes from overriding locked platform restrictions', () => {
		const resolved = resolveEffectiveSettings(
			defs,
			{ 'security.session_ttl_hours': 999, 'hints.max_per_question': 1 },
			{ 'security.session_ttl_hours': 999, 'hints.max_per_question': 10, 'practice.default_mode': 'drill' }
		);

		expect(resolved['security.session_ttl_hours']).toMatchObject({
			value: 8,
			effectiveSource: 'platform',
			lockedByPlatform: true
		});
		expect(resolved['hints.max_per_question']).toMatchObject({
			value: 1,
			effectiveSource: 'classroom',
			lockedByPlatform: false
		});
		expect(resolved['practice.default_mode']).toMatchObject({
			value: 'drill',
			effectiveSource: 'student',
			lockedByPlatform: false
		});
	});

	it('rejects disallowed overrides on write validation', () => {
		expect(validateSettingOverride(defs[0], 'classroom').allowed).toBe(false);
		expect(validateSettingOverride(defs[1], 'classroom').allowed).toBe(true);
		expect(validateSettingOverride(defs[1], 'student').allowed).toBe(false);
	});
});
