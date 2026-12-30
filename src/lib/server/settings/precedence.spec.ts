import { describe, expect, it } from 'vitest';
import {
	resolveEffectiveSettings,
	validateSettingOverride,
	type PlatformSettingDefinition
} from './precedence';

const defs: PlatformSettingDefinition[] = [
	{
		key: 'security.session_ttl_hours',
		category: 'security',
		value: { hours: 8 },
		allowClassroomOverride: false,
		allowStudentOverride: false
	},
	{
		key: 'assessment.default_pass_threshold_pct',
		category: 'assessment',
		value: { value: 75 },
		allowClassroomOverride: true,
		allowStudentOverride: false
	},
	{
		key: 'practice.default_mode',
		category: 'practice',
		value: { mode: 'adaptive' },
		allowClassroomOverride: true,
		allowStudentOverride: true
	}
];

describe('platform settings precedence resolver', () => {
	it('enforces non-overridable platform restrictions over classroom and student overrides', () => {
		const resolved = resolveEffectiveSettings(
			defs,
			{ 'security.session_ttl_hours': { hours: 999 }, 'assessment.default_pass_threshold_pct': { value: 80 } },
			{ 'security.session_ttl_hours': { hours: 9999 }, 'assessment.default_pass_threshold_pct': { value: 50 }, 'practice.default_mode': { mode: 'drill' } }
		);

		expect(resolved['security.session_ttl_hours'].value).toEqual({ hours: 8 });
		expect(resolved['security.session_ttl_hours'].lockedByPlatform).toBe(true);
		expect(resolved['assessment.default_pass_threshold_pct'].value).toEqual({ value: 80 });
		expect(resolved['assessment.default_pass_threshold_pct'].effectiveSource).toBe('classroom');
		expect(resolved['practice.default_mode'].value).toEqual({ mode: 'drill' });
		expect(resolved['practice.default_mode'].effectiveSource).toBe('student');
	});

	it('rejects disallowed lower-level overrides on write', () => {
		expect(validateSettingOverride(defs[0], 'classroom').allowed).toBe(false);
		expect(validateSettingOverride(defs[1], 'classroom').allowed).toBe(true);
		expect(validateSettingOverride(defs[1], 'student').allowed).toBe(false);
	});
});
