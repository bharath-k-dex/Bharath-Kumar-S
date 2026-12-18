import type {
  AttendanceCalculation,
  AttendanceStatusLevel,
  MilestoneResult,
} from '../types';

const EPS = 1e-9;

export function getStatusFromPercentage(
  percentage: number,
  totalClasses: number,
): {level: AttendanceStatusLevel; label: string} {
  if (totalClasses <= 0) {
    return {level: 'empty', label: 'No Classes Yet'};
  }
  if (percentage >= 85) {
    return {level: 'green', label: 'On Track'};
  }
  if (percentage >= 75) {
    return {level: 'yellow', label: 'Caution'};
  }
  return {level: 'red', label: 'At Risk'};
}

/**
 * Compute consecutive classes needed to reach `targetPct` and safe absences
 * without dropping below `targetPct`, using exact closed-form algebra:
 *
 * - Attendance % = (attended / total) * 100
 * - Required Classes = ceil((T * total - attended) / (1 - T))
 * - Safe Absences   = floor((attended - T * total) / T)
 */
export function computeTargetDelta(
  totalClasses: number,
  attendedClasses: number,
  targetPct: number,
): {
  status: 'met' | 'needed' | 'impossible';
  classesNeeded: number;
  safeAbsences: number;
  message: string;
} {
  if (totalClasses <= 0) {
    return {
      status: 'needed',
      classesNeeded: 0,
      safeAbsences: 0,
      message: 'Conduct at least 1 class to calculate.',
    };
  }

  const target = targetPct / 100;
  const currentPct = (attendedClasses / totalClasses) * 100;

  // Handle 100% target edge case carefully
  if (target >= 1 - EPS) {
    if (attendedClasses === totalClasses) {
      return {
        status: 'met',
        classesNeeded: 0,
        safeAbsences: 0,
        message: 'At 100% — cannot miss any upcoming class.',
      };
    }
    return {
      status: 'impossible',
      classesNeeded: Infinity,
      safeAbsences: 0,
      message: '100% is unreachable because classes were already missed.',
    };
  }

  if (currentPct + EPS >= targetPct) {
    const rawSafe = target <= EPS ? Infinity : (attendedClasses - target * totalClasses) / target;
    const safeAbsences = Number.isFinite(rawSafe)
      ? Math.max(0, Math.floor(rawSafe + EPS))
      : 999;

    return {
      status: 'met',
      classesNeeded: 0,
      safeAbsences,
      message:
        safeAbsences > 0
          ? `Safe to miss ${safeAbsences} class${safeAbsences === 1 ? '' : 'es'}`
          : 'Right on target — do not miss the next class',
    };
  }

  const rawNeeded = (target * totalClasses - attendedClasses) / (1 - target);
  const classesNeeded = Math.max(1, Math.ceil(rawNeeded - EPS));
  return {
    status: 'needed',
    classesNeeded,
    safeAbsences: 0,
    message: `Attend next ${classesNeeded} consecutive class${classesNeeded === 1 ? '' : 'es'}`,
  };
}

export function calculateAttendance(
  totalInput: number,
  attendedInput: number,
  requiredPctInput: number,
): AttendanceCalculation {
  const milestonesDefaults = [75, 80, 85, 90];

  const makeInvalid = (errorMessage: string): AttendanceCalculation => ({
    isValid: false,
    errorMessage,
    totalClasses: Number.isFinite(totalInput) ? totalInput : 0,
    attendedClasses: Number.isFinite(attendedInput) ? attendedInput : 0,
    absentClasses: 0,
    requiredPct: Number.isFinite(requiredPctInput) ? requiredPctInput : 75,
    percentage: 0,
    statusLevel: 'empty',
    statusLabel: 'Invalid Input',
    isAboveTarget: false,
    safeAbsences: 0,
    classesNeeded: 0,
    impossibleTarget: false,
    summaryText: errorMessage,
    milestones: milestonesDefaults.map((t) => ({
      targetPct: t,
      status: 'needed',
      classesNeeded: 0,
      safeAbsences: 0,
      message: '—',
    })),
  });

  if (!Number.isFinite(totalInput) || !Number.isFinite(attendedInput) || !Number.isFinite(requiredPctInput)) {
    return makeInvalid('Please enter valid numeric values for all fields.');
  }

  if (!Number.isInteger(totalInput) || !Number.isInteger(attendedInput)) {
    return makeInvalid('Total classes and attended classes must be whole numbers.');
  }

  if (totalInput < 0 || attendedInput < 0) {
    return makeInvalid('Class counts cannot be negative.');
  }

  if (attendedInput > totalInput) {
    return makeInvalid('Classes attended cannot exceed total classes conducted.');
  }

  if (requiredPctInput <= 0 || requiredPctInput > 100) {
    return makeInvalid('Required attendance percentage must be between 1% and 100%.');
  }

  if (totalInput === 0) {
    return {
      isValid: true,
      errorMessage: null,
      totalClasses: 0,
      attendedClasses: 0,
      absentClasses: 0,
      requiredPct: requiredPctInput,
      percentage: 0,
      statusLevel: 'empty',
      statusLabel: 'No Classes Yet',
      isAboveTarget: false,
      safeAbsences: 0,
      classesNeeded: 0,
      impossibleTarget: false,
      summaryText: 'No classes conducted yet. Log your first session to begin tracking.',
      milestones: milestonesDefaults.map((t) => ({
        targetPct: t,
        status: 'needed',
        classesNeeded: 1,
        safeAbsences: 0,
        message: 'Attend 1st class to reach 100%',
      })),
    };
  }

  const percentage = (attendedInput / totalInput) * 100;
  const absentClasses = totalInput - attendedInput;
  const {level, label} = getStatusFromPercentage(percentage, totalInput);
  const delta = computeTargetDelta(totalInput, attendedInput, requiredPctInput);

  const milestones: MilestoneResult[] = milestonesDefaults.map((targetPct) => {
    const res = computeTargetDelta(totalInput, attendedInput, targetPct);
    return {
      targetPct,
      status: res.status,
      classesNeeded: res.classesNeeded,
      safeAbsences: res.safeAbsences,
      message: res.message,
    };
  });

  let summaryText = '';
  if (delta.status === 'impossible') {
    summaryText = delta.message;
  } else if (delta.status === 'met') {
    summaryText =
      delta.safeAbsences > 0
        ? `You are above ${requiredPctInput}%. You can safely miss up to ${delta.safeAbsences} upcoming class${delta.safeAbsences === 1 ? '' : 'es'} without dropping below target.`
        : `You are right on the ${requiredPctInput}% requirement. Attending the next class builds your safety buffer.`;
  } else {
    summaryText = `You need ${delta.classesNeeded} consecutive class${delta.classesNeeded === 1 ? '' : 'es'} to recover from ${percentage.toFixed(1)}% to ${requiredPctInput}%.`;
  }

  return {
    isValid: true,
    errorMessage: null,
    totalClasses: totalInput,
    attendedClasses: attendedInput,
    absentClasses,
    requiredPct: requiredPctInput,
    percentage,
    statusLevel: level,
    statusLabel: label,
    isAboveTarget: delta.status === 'met',
    safeAbsences: delta.safeAbsences,
    classesNeeded: delta.status === 'impossible' ? 0 : delta.classesNeeded,
    impossibleTarget: delta.status === 'impossible',
    summaryText,
    milestones,
  };
}

export interface PredictionPoint {
  step: number;
  label: string;
  customPct: number;
  attendAllPct: number;
  missAllPct: number;
  pace80Pct: number;
  targetPct: number;
}

export function buildPredictionTrajectory(
  currentTotal: number,
  currentAttended: number,
  upcomingClasses: number,
  plannedAttend: number,
  targetPct: number,
): {
  points: PredictionPoint[];
  finalCustomPct: number;
  finalAttendAllPct: number;
  finalMissAllPct: number;
} {
  const safeUpcoming = Math.max(1, Math.min(120, Math.round(upcomingClasses)));
  const safePlanned = Math.max(0, Math.min(safeUpcoming, Math.round(plannedAttend)));

  const points: PredictionPoint[] = [];
  const basePct = currentTotal > 0 ? Number(((currentAttended / currentTotal) * 100).toFixed(2)) : 0;

  points.push({
    step: 0,
    label: 'Now',
    customPct: basePct,
    attendAllPct: basePct,
    missAllPct: basePct,
    pace80Pct: basePct,
    targetPct,
  });

  for (let i = 1; i <= safeUpcoming; i++) {
    const tTotal = currentTotal + i;
    const customAttended = currentAttended + Math.round((safePlanned * i) / safeUpcoming);
    const pace80Attended = currentAttended + Math.round(0.8 * i);
    const attendAll = currentAttended + i;
    const missAll = currentAttended;

    points.push({
      step: i,
      label: `+${i}`,
      customPct: Number(((customAttended / tTotal) * 100).toFixed(2)),
      attendAllPct: Number(((attendAll / tTotal) * 100).toFixed(2)),
      missAllPct: Number(((missAll / tTotal) * 100).toFixed(2)),
      pace80Pct: Number(((pace80Attended / tTotal) * 100).toFixed(2)),
      targetPct,
    });
  }

  const last = points[points.length - 1];
  return {
    points,
    finalCustomPct: last.customPct,
    finalAttendAllPct: last.attendAllPct,
    finalMissAllPct: last.missAllPct,
  };
}
