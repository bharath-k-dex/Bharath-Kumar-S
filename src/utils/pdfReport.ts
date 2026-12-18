import {jsPDF} from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  AttendanceCalculation,
  AttendanceHistoryEntry,
  StudentProfile,
  SubjectRecord,
} from '../types';
import {calculateAttendance} from './attendanceMath';

export function exportAttendancePdfReport(params: {
  profile: StudentProfile;
  overall: AttendanceCalculation;
  subjects: SubjectRecord[];
  history: AttendanceHistoryEntry[];
}) {
  const {profile, overall, subjects, history} = params;
  const doc = new jsPDF({unit: 'pt', format: 'a4'});

  // Header band
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 595.28, 76, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('AttendAI - Smart Attendance Report', 40, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Student: ${profile.studentName}   |   Target: ${profile.defaultTargetPct}%   |   Generated: ${new Date().toLocaleDateString()}`,
    40,
    56,
  );

  // Overall Summary Section
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Overall Summary', 40, 108);

  autoTable(doc, {
    startY: 118,
    theme: 'grid',
    headStyles: {fillColor: [79, 70, 229]},
    head: [['Conducted', 'Attended', 'Absent', 'Attendance %', 'Status', 'Target Margin']],
    body: [
      [
        String(overall.totalClasses),
        String(overall.attendedClasses),
        String(overall.absentClasses),
        `${overall.percentage.toFixed(2)}%`,
        overall.statusLabel,
        overall.classesNeeded > 0
          ? `Attend ${overall.classesNeeded} consecutive`
          : `Safe to miss ${overall.safeAbsences}`,
      ],
    ],
  });

  // Subject Breakdown
  const afterSummaryY = (doc as unknown as {lastAutoTable?: {finalY: number}}).lastAutoTable?.finalY || 180;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Subject-Wise Breakdown', 40, afterSummaryY + 26);

  const subjectRows = subjects.map((s) => {
    const calc = calculateAttendance(s.totalClasses, s.attendedClasses, s.targetPct);
    return [
      s.name,
      String(calc.totalClasses),
      String(calc.attendedClasses),
      String(calc.absentClasses),
      `${calc.percentage.toFixed(2)}%`,
      calc.statusLabel,
      calc.classesNeeded > 0
        ? `Need +${calc.classesNeeded}`
        : `Safe miss: ${calc.safeAbsences}`,
    ];
  });

  autoTable(doc, {
    startY: afterSummaryY + 36,
    theme: 'striped',
    headStyles: {fillColor: [79, 70, 229]},
    head: [['Subject', 'Total', 'Attended', 'Absent', '%', 'Status', 'Action Margin']],
    body: subjectRows.length > 0 ? subjectRows : [['No subjects logged', '-', '-', '-', '-', '-', '-']],
  });

  // Recent Attendance History
  const afterSubjectsY = (doc as unknown as {lastAutoTable?: {finalY: number}}).lastAutoTable?.finalY || 320;
  if (afterSubjectsY < 700) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('Recent Attendance History (Latest 12 Sessions)', 40, afterSubjectsY + 26);

    const historyRows = history.slice(0, 12).map((h) => [
      h.date,
      h.subjectName,
      String(h.classesConducted),
      String(h.classesAttended),
      String(h.classesConducted - h.classesAttended),
      h.note || '-',
    ]);

    autoTable(doc, {
      startY: afterSubjectsY + 36,
      theme: 'grid',
      headStyles: {fillColor: [37, 99, 235]},
      head: [['Date', 'Subject', 'Conducted', 'Attended', 'Absent', 'Note']],
      body: historyRows.length > 0 ? historyRows : [['-', 'No sessions logged', '-', '-', '-', '-']],
    });
  }

  const safeSlug = profile.studentName.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'Student';
  doc.save(`AttendAI_Report_${safeSlug}.pdf`);
}
