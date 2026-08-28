// src/routes/ai.js - AI Reading Companion API Routes
import express from 'express';
import aiService from '../services/aiService.js';
import questService from '../services/questService.js';
import { subscriptionGate } from '../middlewares/subscriptionGate.js';

export function aiRouter(authenticateToken) {
  const router = express.Router();

  const gate = subscriptionGate();

  // Source-grounded reading guidance. Private source text is deliberately not
  // written to logs, analytics, or quest metadata by this route.
  router.post('/quest-guide', authenticateToken, gate, async (req, res) => {
    try {
      const {
        assignmentId = null,
        mode,
        bookId = null,
        locator = null,
        excerpts = [],
        response = '',
      } = req.body || {};
      const allowedModes = ['recall', 'reflect', 'connect', 'explain'];
      if (!allowedModes.includes(mode)) {
        return res.status(400).json({ error: 'mode must be recall, reflect, connect, or explain' });
      }
      if (!Array.isArray(excerpts) || excerpts.length > 3) {
        return res.status(400).json({ error: 'excerpts must contain at most three explicitly selected sources' });
      }

      const normalizedExcerpts = excerpts.map((item, index) => ({
        text: typeof item?.text === 'string' ? item.text.trim() : '',
        label: String(item?.label || `Selected context ${index + 1}`).slice(0, 160),
        sourceType: ['note', 'passage'].includes(item?.sourceType) ? item.sourceType : 'passage',
        sourceId: item?.sourceId || null,
        locator: item?.locator ? String(item.locator).slice(0, 160) : null,
      })).filter((item) => item.text);
      const totalContextLength = normalizedExcerpts.reduce((sum, item) => sum + item.text.length, 0);
      if (normalizedExcerpts.some((item) => item.text.length > 6000) || totalContextLength > 12000) {
        return res.status(413).json({ error: 'Selected context is too large. Choose a shorter passage or fewer notes.' });
      }
      if (typeof response !== 'string' || response.length > 6000) {
        return res.status(400).json({ error: 'response must be a string of at most 6000 characters' });
      }

      const assignment = await questService.getOwnedAssignment(req.user.id, assignmentId);
      if (assignmentId && !assignment) return res.status(404).json({ error: 'Quest assignment not found' });
      if (assignment && ['recall', 'reflect', 'connect'].includes(assignment.quest_type) && assignment.quest_type !== mode) {
        return res.status(409).json({ error: 'Guide mode does not match this quest assignment' });
      }

      const resolvedBookId = bookId || assignment?.book_id || null;
      if (assignment?.book_id && bookId && assignment.book_id !== bookId) {
        return res.status(409).json({ error: 'Book does not match this quest assignment' });
      }
      const book = await questService.getOwnedBook(req.user.id, resolvedBookId);
      if (resolvedBookId && !book) return res.status(404).json({ error: 'Book not found' });

      const noteIds = normalizedExcerpts.filter((item) => item.sourceType === 'note').map((item) => item.sourceId);
      if (noteIds.some((id) => !id)) return res.status(400).json({ error: 'Note excerpts require a sourceId' });
      const ownedNotes = await questService.getOwnedNotes(req.user.id, noteIds);
      if (new Set(ownedNotes.map((note) => note.id)).size !== new Set(noteIds).size) {
        return res.status(404).json({ error: 'One or more note sources were not found' });
      }
      const ownedNoteById = new Map(ownedNotes.map((note) => [note.id, note]));
      const mismatchedNote = normalizedExcerpts.find((item) => {
        if (item.sourceType !== 'note') return false;
        const storedText = String(ownedNoteById.get(item.sourceId)?.content || '').trim();
        return !storedText || !storedText.includes(item.text);
      });
      if (mismatchedNote) {
        return res.status(409).json({ error: 'Note excerpt does not match its owned source' });
      }
      if (resolvedBookId && ownedNotes.some((note) => note.book_id && note.book_id !== resolvedBookId) && mode !== 'connect') {
        return res.status(409).json({ error: 'Note source does not belong to the selected book' });
      }

      const provenanceBookIds = [resolvedBookId, ...ownedNotes.map((note) => note.book_id)].filter(Boolean);
      const provenanceBooks = await questService.getOwnedBooks(req.user.id, provenanceBookIds);
      const provenanceBookById = new Map(provenanceBooks.map((item) => [item.id, item]));

      const guideResult = await aiService.questGuide({
        mode,
        book,
        locator,
        excerpts: normalizedExcerpts,
        response,
      });
      const provenance = normalizedExcerpts.length
        ? normalizedExcerpts.map((item) => {
          const ownedNote = item.sourceType === 'note' ? ownedNoteById.get(item.sourceId) : null;
          const sourceBookId = ownedNote?.book_id || resolvedBookId;
          const sourceBook = provenanceBookById.get(sourceBookId) || (sourceBookId === book?.id ? book : null);
          const noteLocator = ownedNote?.page != null ? `Page ${ownedNote.page}` : ownedNote?.position;
          return {
            type: item.sourceType,
            sourceId: item.sourceId,
            bookId: sourceBookId || null,
            bookTitle: sourceBook?.title || null,
            label: ownedNote?.title || item.label,
            locator: item.locator || noteLocator || (locator ? String(locator).slice(0, 160) : null),
            verification: ownedNote ? 'owned_note' : 'user_supplied',
          };
        })
        : [{ type: 'unavailable', label: 'Context unavailable', bookId: resolvedBookId, bookTitle: book?.title || null }];

      return res.json({
        prompt: guideResult.prompt,
        feedback: guideResult.feedback,
        draft: guideResult.draft,
        provenance,
        contextStatus: guideResult.contextStatus,
        limitations: guideResult.limitations,
        generatedStatus: guideResult.generatedStatus,
      });
    } catch (error) {
      const status = Number(error?.status) || 500;
      console.error('Quest Guide request failed');
      return res.status(status).json({ error: status === 500 ? 'ShelfQuest Guide is temporarily unavailable' : error.message });
    }
  });

  // Summarize a collection of user notes (per-book or selection)
  router.post('/summarize-notes', authenticateToken, gate, async (req, res) => {
    try {
      const { notes, title, mode, tags } = req.body || {};

      if (!Array.isArray(notes) || notes.length === 0) {
        return res.status(400).json({ error: 'notes (string[]) is required' });
      }

      const result = await aiService.summarizeNotes(notes, { title, mode, tags });
      res.json(result);
    } catch (error) {
      console.error('Summarize notes error:', error);
      res.status(500).json({ error: 'Summarization failed' });
    }
  });

  // Note enhancement
  router.post('/enhance-note', authenticateToken, gate, async (req, res) => {
    try {
      const { originalNote, bookContext } = req.body;

      const enhancement = await aiService.enhanceNote(originalNote, bookContext);
      res.json(enhancement);
    } catch (error) {
      console.error('Note enhancement error:', error);
      res.status(500).json({ error: 'Note enhancement failed' });
    }
  });

  // Mentor AI discussion response (Mentor Page)
  router.post('/mentor-discuss', authenticateToken, gate, async (req, res) => {
    try {
      const { bookContext, userMessage, history } = req.body;
      if (!bookContext?.title || !userMessage) {
        return res.status(400).json({ error: 'Book context and user message are required' });
      }
      const result = await aiService.mentorDiscuss(bookContext, userMessage, history || []);
      res.json(result);
    } catch (error) {
      console.error('Mentor discuss error:', error);
      res.status(500).json({ error: 'Discussion response failed' });
    }
  });

  // Mentor AI quiz generation (Mentor Page)
  router.post('/mentor-quiz', authenticateToken, gate, async (req, res) => {
    try {
      const { bookContext, userLevel } = req.body;
      if (!bookContext?.title) {
        return res.status(400).json({ error: 'Book context is required' });
      }
      const result = await aiService.mentorQuiz(bookContext, userLevel || 'intermediate');
      res.json(result);
    } catch (error) {
      console.error('Mentor quiz error:', error);
      res.status(500).json({ error: 'Quiz generation failed' });
    }
  });

  // Extract topics from page context for smart reading queue (Phase 3.1)
  router.post('/extract-topics', authenticateToken, gate, async (req, res) => {
    try {
      const { url, title, description, tags, site_name } = req.body;
      if (!title && !url) {
        return res.status(400).json({ error: 'Page title or URL is required' });
      }
      const result = await aiService.extractPageTopics({ url, title, description, tags, site_name });
      res.json(result);
    } catch (error) {
      console.error('Topic extraction error:', error);
      res.status(500).json({ error: 'Topic extraction failed' });
    }
  });

  // AI auto-tag task from web selection (Phase 3.3)
  router.post('/auto-tag-task', authenticateToken, gate, async (req, res) => {
    try {
      const { text, source_url, source_title } = req.body;
      if (!text || text.length < 5) {
        return res.status(400).json({ error: 'Text too short for task categorization' });
      }
      const result = await aiService.autoTagTask(text, { url: source_url, title: source_title });
      res.json(result);
    } catch (error) {
      console.error('Auto-tag task error:', error);
      res.status(500).json({ error: 'Task categorization failed' });
    }
  });

  // Summarize book content (page or chapter text)
  router.post('/summarize-content', authenticateToken, gate, async (req, res) => {
    try {
      const { text, bookTitle, chapterTitle, pageRange, mode } = req.body || {};

      if (!text || typeof text !== 'string' || text.trim().length < 50) {
        return res.status(400).json({ error: 'Text content is required (minimum 50 characters)' });
      }

      const result = await aiService.summarizeContent(text, {
        bookTitle,
        chapterTitle,
        pageRange,
        mode: mode || 'brief'
      });
      res.json(result);
    } catch (error) {
      console.error('Content summarization error:', error);
      res.status(500).json({ error: 'Content summarization failed' });
    }
  });

  // Translate a passage to a target language
  router.post('/translate-passage', authenticateToken, gate, async (req, res) => {
    try {
      const { text, targetLanguage, bookTitle, pageRange } = req.body || {};

      if (!text || typeof text !== 'string' || text.trim().length < 10) {
        return res.status(400).json({ error: 'Text content is required (minimum 10 characters)' });
      }
      if (!targetLanguage || typeof targetLanguage !== 'string') {
        return res.status(400).json({ error: 'Target language is required' });
      }

      const result = await aiService.translatePassage(text, targetLanguage, { bookTitle, pageRange });
      res.json(result);
    } catch (error) {
      console.error('Translation error:', error);
      res.status(500).json({ error: 'Translation failed' });
    }
  });

  // Simplify a passage to a target reading level
  router.post('/simplify-passage', authenticateToken, gate, async (req, res) => {
    try {
      const { text, level, bookTitle, pageRange } = req.body || {};

      if (!text || typeof text !== 'string' || text.trim().length < 10) {
        return res.status(400).json({ error: 'Text content is required (minimum 10 characters)' });
      }

      const result = await aiService.simplifyPassage(text, level || 'easy', { bookTitle, pageRange });
      res.json(result);
    } catch (error) {
      console.error('Simplification error:', error);
      res.status(500).json({ error: 'Simplification failed' });
    }
  });

  // AI book recommendations based on user's library
  router.post('/book-recommendations', authenticateToken, gate, async (req, res) => {
    try {
      const { books, limit, refresh, exclude } = req.body;
      if (!Array.isArray(books) || books.length === 0) {
        return res.status(400).json({ error: 'books array is required' });
      }
      const result = await aiService.generateBookRecommendations(books, {
        limit: limit || 6,
        refresh: !!refresh,
        exclude: Array.isArray(exclude) ? exclude : []
      });
      res.json(result);
    } catch (error) {
      console.error('Book recommendations error:', error);
      res.status(500).json({ error: 'Recommendation generation failed' });
    }
  });

  // AI service health check (no gate — not an AI consumption endpoint)
  router.get('/status', authenticateToken, async (req, res) => {
    try {
      const status = aiService.getStatus();
      res.json({
        ...status,
        timestamp: new Date().toISOString(),
        version: '1.0.0'
      });
    } catch (error) {
      console.error('AI status error:', error);
      res.status(500).json({ error: 'Failed to get AI service status' });
    }
  });

  return router;
}
