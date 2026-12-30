export interface PlatformSettingDefinition {
	key: string;
	category: string;
	value: unknown;
	allowClassroomOverride: boolean;
	allowStudentOverride: boolean;
}

export interface ResolvedSetting {
	key: string;
	value: unknown;
	effectiveSource: 'platform' | 'classroom' | 'student';
	lockedByPlatform: boolean;
}

/**
 * Resolves effective settings according to strict platform precedence:
 * Platform non-overridable restriction > Platform Default -> Classroom Override -> Student Override.
 */
export function resolveEffectiveSettings(
	platformDefs: PlatformSettingDefinition[],
	classroomOverrides: Record<string, unknown> = {},
	studentOverrides: Record<string, unknown> = {}
): Record<string, ResolvedSetting> {
	const resolved: Record<string, ResolvedSetting> = {};

	for (const def of platformDefs) {
		let value = def.value;
		let effectiveSource: 'platform' | 'classroom' | 'student' = 'platform';

		if (def.allowClassroomOverride && Object.prototype.hasOwnProperty.call(classroomOverrides, def.key)) {
			const overrideVal = classroomOverrides[def.key];
			if (overrideVal !== undefined) {
				value = overrideVal;
				effectiveSource = 'classroom';
			}
		}

		if (def.allowStudentOverride && Object.prototype.hasOwnProperty.call(studentOverrides, def.key)) {
			const overrideVal = studentOverrides[def.key];
			if (overrideVal !== undefined) {
				value = overrideVal;
				effectiveSource = 'student';
			}
		}

		resolved[def.key] = {
			key: def.key,
			value,
			effectiveSource,
			lockedByPlatform: !def.allowClassroomOverride && !def.allowStudentOverride
		};
	}

	return resolved;
}

/**
 * Validates whether a lower-level scope (classroom or student) is allowed to override a given key.
 */
export function validateSettingOverride(
	def: PlatformSettingDefinition | undefined,
	scope: 'classroom' | 'student'
): { allowed: boolean; reason?: string } {
	if (!def) {
		return { allowed: false, reason: 'Unknown platform setting key.' };
	}
	if (scope === 'classroom' && !def.allowClassroomOverride) {
		return {
			allowed: false,
			reason: `Platform restriction: "${def.key}" cannot be overridden at the classroom level.`
		};
	}
	if (scope === 'student' && !def.allowStudentOverride) {
		return {
			allowed: false,
			reason: `Platform restriction: "${def.key}" cannot be overridden at the student level.`
		};
	}
	return { allowed: true };
}
