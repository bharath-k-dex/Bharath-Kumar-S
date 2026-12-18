import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import {createServer as createViteServer} from 'vite';
import {chatWithAttendAI, generatePredictionInsight} from './server/ai';
import {
  createHistoryEntry,
  createSubject,
  deleteHistoryEntry,
  deleteSubject,
  getWorkspace,
  resetWorkspace,
  updateHistoryEntry,
  updateProfile,
  updateSubject,
} from './server/db';

const PORT = Number(process.env.PORT || 3000);

function validateSubjectPayload(body: Record<string, unknown>) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const totalClasses = Number(body.totalClasses);
  const attendedClasses = Number(body.attendedClasses);
  const targetPct = body.targetPct !== undefined ? Number(body.targetPct) : 75;

  if (!name || name.length > 100) {
    return {error: 'Subject name is required (1–100 characters).'};
  }
  if (!Number.isInteger(totalClasses) || totalClasses < 0 || totalClasses > 10000) {
    return {error: 'Total classes must be a whole number between 0 and 10,000.'};
  }
  if (!Number.isInteger(attendedClasses) || attendedClasses < 0 || attendedClasses > totalClasses) {
    return {error: 'Attended classes must be a whole number between 0 and total classes.'};
  }
  if (!Number.isInteger(targetPct) || targetPct < 1 || targetPct > 100) {
    return {error: 'Target percentage must be a whole number between 1 and 100.'};
  }

  return {data: {name, totalClasses, attendedClasses, targetPct}};
}

function validateHistoryPayload(body: Record<string, unknown>) {
  const subjectName = typeof body.subjectName === 'string' ? body.subjectName.trim() : '';
  const date = typeof body.date === 'string' ? body.date.trim() : '';
  const classesConducted = Number(body.classesConducted);
  const classesAttended = Number(body.classesAttended);
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 240) : '';
  const subjectId =
    body.subjectId !== undefined && body.subjectId !== null ? Number(body.subjectId) : null;
  const syncSubjectTotals = Boolean(body.syncSubjectTotals);

  if (!subjectName || subjectName.length > 100) {
    return {error: 'Subject name is required.'};
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return {error: 'Date must use YYYY-MM-DD format.'};
  }
  if (!Number.isInteger(classesConducted) || classesConducted < 1 || classesConducted > 500) {
    return {error: 'Classes conducted must be an integer between 1 and 500.'};
  }
  if (!Number.isInteger(classesAttended) || classesAttended < 0 || classesAttended > classesConducted) {
    return {error: 'Classes attended must be between 0 and classes conducted.'};
  }
  if (subjectId !== null && (!Number.isInteger(subjectId) || subjectId <= 0)) {
    return {error: 'Invalid subject reference.'};
  }

  return {
    data: {
      subjectId,
      subjectName,
      date,
      classesConducted,
      classesAttended,
      note,
      syncSubjectTotals,
    },
  };
}

function extractAiHttpStatus(err: unknown): {status: number; message: string} {
  const rawMessage = err instanceof Error ? err.message : 'Unable to reach AttendAI service.';
  const explicitStatus = (err as {statusCode?: number; status?: number})?.statusCode ??
    (err as {status?: number})?.status;

  if (explicitStatus === 503) {
    return {status: 503, message: rawMessage};
  }
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')) {
    return {
      status: 400,
      message: 'Gemini API key appears invalid or lacks permission. Please verify it in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please wait a moment and try again.',
    };
  }
  return {status: 500, message: rawMessage};
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({status: 'ok', service: 'AttendAI'});
  });

  app.get('/api/workspace', (_req, res) => {
    try {
      res.json(getWorkspace());
    } catch (err) {
      res.status(500).json({error: err instanceof Error ? err.message : 'Failed to load workspace.'});
    }
  });

  app.put('/api/profile', (req, res) => {
    const studentName = typeof req.body?.studentName === 'string' ? req.body.studentName.trim() : '';
    const defaultTargetPct = Number(req.body?.defaultTargetPct ?? 75);

    if (!studentName || studentName.length > 80) {
      res.status(400).json({error: 'Student name must be between 1 and 80 characters.'});
      return;
    }
    if (!Number.isInteger(defaultTargetPct) || defaultTargetPct < 1 || defaultTargetPct > 100) {
      res.status(400).json({error: 'Target attendance percentage must be an integer between 1 and 100.'});
      return;
    }

    res.json(updateProfile(studentName, defaultTargetPct));
  });

  app.post('/api/subjects', (req, res) => {
    const parsed = validateSubjectPayload(req.body || {});
    if (parsed.error || !parsed.data) {
      res.status(400).json({error: parsed.error});
      return;
    }
    res.status(201).json(createSubject(parsed.data));
  });

  app.put('/api/subjects/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({error: 'Invalid subject ID.'});
      return;
    }
    const parsed = validateSubjectPayload(req.body || {});
    if (parsed.error || !parsed.data) {
      res.status(400).json({error: parsed.error});
      return;
    }
    const updated = updateSubject(id, parsed.data);
    if (!updated) {
      res.status(404).json({error: 'Subject not found.'});
      return;
    }
    res.json(updated);
  });

  app.delete('/api/subjects/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({error: 'Invalid subject ID.'});
      return;
    }
    if (!deleteSubject(id)) {
      res.status(404).json({error: 'Subject not found.'});
      return;
    }
    res.json({deleted: true, id});
  });

  app.post('/api/history', (req, res) => {
    const parsed = validateHistoryPayload(req.body || {});
    if (parsed.error || !parsed.data) {
      res.status(400).json({error: parsed.error});
      return;
    }
    res.status(201).json(createHistoryEntry(parsed.data));
  });

  app.put('/api/history/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({error: 'Invalid history record ID.'});
      return;
    }
    const parsed = validateHistoryPayload(req.body || {});
    if (parsed.error || !parsed.data) {
      res.status(400).json({error: parsed.error});
      return;
    }
    const updated = updateHistoryEntry(id, parsed.data);
    if (!updated) {
      res.status(404).json({error: 'History record not found.'});
      return;
    }
    res.json(updated);
  });

  app.delete('/api/history/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({error: 'Invalid history record ID.'});
      return;
    }
    if (!deleteHistoryEntry(id)) {
      res.status(404).json({error: 'History record not found.'});
      return;
    }
    res.json({deleted: true, id});
  });

  app.post('/api/workspace/reset', (req, res) => {
    const mode = req.body?.mode === 'blank' ? 'blank' : 'starter';
    res.json(resetWorkspace(mode));
  });

  app.post('/api/ai/chat', async (req, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const history = Array.isArray(req.body?.history) ? req.body.history : [];
    const context = req.body?.context;

    if (!message || message.length > 2000) {
      res.status(400).json({error: 'Message must be between 1 and 2,000 characters.'});
      return;
    }
    if (!context || typeof context !== 'object') {
      res.status(400).json({error: 'Student attendance context is required.'});
      return;
    }

    try {
      const reply = await chatWithAttendAI({message, history, context});
      res.json({reply});
    } catch (err) {
      const mapped = extractAiHttpStatus(err);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  app.post('/api/ai/predict', async (req, res) => {
    const {context, upcomingClasses, plannedAttend, projectedPct, scopeName} = req.body || {};
    if (!context || !Number.isFinite(Number(upcomingClasses)) || !Number.isFinite(Number(plannedAttend))) {
      res.status(400).json({error: 'Valid prediction parameters and attendance context are required.'});
      return;
    }

    try {
      const insight = await generatePredictionInsight({
        context,
        upcomingClasses: Number(upcomingClasses),
        plannedAttend: Number(plannedAttend),
        projectedPct: Number(projectedPct),
        scopeName: typeof scopeName === 'string' ? scopeName : 'Overall Attendance',
      });
      res.json(insight);
    } catch (err) {
      const mapped = extractAiHttpStatus(err);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AttendAI] Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[AttendAI] Startup failed:', err);
  process.exit(1);
});
