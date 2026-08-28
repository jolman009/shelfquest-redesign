// src/routes/guide.js - In-app Guide Assistant API
import express from 'express';
import guideService from '../services/guideService.js';
import OpenAI from 'openai';
import { supabase } from '../config/supabaseClient.js';

export default function guideRouter(authenticateToken) {
  const router = express.Router();

  // Non-streaming chat endpoint
  router.post('/chat', authenticateToken, async (req, res) => {
    try {
      const { messages = [], context = {} } = req.body || {};
      if (!Array.isArray(messages)) {
        return res.status(400).json({ error: 'messages must be an array' });
      }
      const reply = await guideService.chat(messages, { ...context, userId: req.user.id });
      res.json({ message: reply });
    } catch (e) {
      console.error('Guide chat error:', e);
      res.status(500).json({ error: 'Guide chat failed' });
    }
  });

  // Placeholder streaming endpoint (SSE-style not implemented yet)
  router.post('/chat/stream', authenticateToken, async (req, res) => {
    try {
      const { messages = [], context = {} } = req.body || {};
      const reply = await guideService.chat(messages, { ...context, userId: req.user.id });
      res.json({ message: reply, stream: false });
    } catch (e) {
      console.error('Guide stream error:', e);
      res.status(500).json({ error: 'Guide stream failed' });
    }
  });

  // RAG search endpoint: returns top-k chunks for a query
  router.post('/rag-search', authenticateToken, async (req, res) => {
    try {
      const { query, route, topK = 6, tags } = req.body || {};
      if (!query || typeof query !== 'string') {
        return res.status(400).json({ error: 'query is required' });
      }
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      const embed = await openai.embeddings.create({
        model: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
        input: query
      });
      const vector = embed.data?.[0]?.embedding;
      if (!vector) throw new Error('Failed to compute embedding');

      const { data, error } = await supabase.rpc('rag_search_user', {
        p_user_id: req.user.id,
        p_query_embedding: vector,
        p_match_count: topK,
        p_route: route || null,
        p_tags: Array.isArray(tags) && tags.length ? tags : null
      });
      if (error) throw error;
      res.json({ chunks: data || [] });
    } catch (e) {
      console.error('RAG search error:', e);
      res.status(500).json({ error: 'RAG search failed' });
    }
  });

  // Fetch a specific chunk by content SHA
  router.get('/source', authenticateToken, async (req, res) => {
    try {
      const { sha } = req.query;
      if (!sha) return res.status(400).json({ error: 'sha is required' });
      const { data, error } = await supabase
        .from('rag_chunks')
        .select('content, metadata, content_sha, user_id, source_type')
        .eq('content_sha', sha)
        .or(`and(user_id.is.null,source_type.eq.app),user_id.eq.${req.user.id}`)
        .is('deleted_at', null)
        .single();
      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Not found' });
      res.json({ chunk: data });
    } catch (e) {
      console.error('Get source by sha error:', e);
      res.status(500).json({ error: 'Failed to fetch source' });
    }
  });

  // Fetch most recent chunks by metadata.sourcePath
  router.get('/source-by-path', authenticateToken, async (req, res) => {
    try {
      const pathParam = req.query.path;
      const limit = Math.min(parseInt(req.query.limit || '3', 10), 10);
      if (!pathParam) return res.status(400).json({ error: 'path is required' });
      const { data, error } = await supabase
        .from('rag_chunks')
        .select('content, metadata, content_sha, created_at, user_id, source_type')
        .filter('metadata->>sourcePath', 'eq', pathParam)
        .or(`and(user_id.is.null,source_type.eq.app),user_id.eq.${req.user.id}`)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      res.json({ chunks: data || [] });
    } catch (e) {
      console.error('Get source by path error:', e);
      res.status(500).json({ error: 'Failed to fetch sources' });
    }
  });

  // Opt-in private reading memory controls. Indexing remains separately gated;
  // revoking consent deletes private chunks immediately.
  router.get('/memory', authenticateToken, async (req, res) => {
    try {
      const [{ data: preferences }, { data: books, error: booksError }] = await Promise.all([
        supabase.from('user_preferences').select('ai_memory_enabled,ai_memory_consented_at').eq('user_id', req.user.id).maybeSingle(),
        supabase.from('books').select('id,title,ai_memory_enabled').eq('user_id', req.user.id).order('title'),
      ]);
      if (booksError) throw booksError;
      res.json({
        enabled: Boolean(preferences?.ai_memory_enabled),
        consentedAt: preferences?.ai_memory_consented_at || null,
        books: books || [],
      });
    } catch (_error) {
      res.status(500).json({ error: 'Failed to load reading memory settings' });
    }
  });

  router.put('/memory', authenticateToken, async (req, res) => {
    try {
      if (typeof req.body?.enabled !== 'boolean') return res.status(400).json({ error: 'enabled must be a boolean' });
      const enabled = req.body.enabled;
      const { error } = await supabase.from('user_preferences').upsert({
        user_id: req.user.id,
        ai_memory_enabled: enabled,
        ai_memory_consented_at: enabled ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });
      if (error) throw error;
      if (!enabled) {
        await Promise.all([
          supabase.from('books').update({ ai_memory_enabled: false }).eq('user_id', req.user.id),
          supabase.from('rag_chunks').delete().eq('user_id', req.user.id),
        ]);
      }
      res.json({ enabled });
    } catch (_error) {
      res.status(500).json({ error: 'Failed to update reading memory settings' });
    }
  });

  router.put('/memory/books/:bookId', authenticateToken, async (req, res) => {
    try {
      if (typeof req.body?.enabled !== 'boolean') return res.status(400).json({ error: 'enabled must be a boolean' });
      const { data: preferences } = await supabase
        .from('user_preferences')
        .select('ai_memory_enabled')
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (req.body.enabled && !preferences?.ai_memory_enabled) {
        return res.status(409).json({ error: 'Enable account-level reading memory first' });
      }
      const { data: book, error } = await supabase
        .from('books')
        .update({ ai_memory_enabled: req.body.enabled })
        .eq('id', req.params.bookId)
        .eq('user_id', req.user.id)
        .select('id,title,ai_memory_enabled')
        .maybeSingle();
      if (error) throw error;
      if (!book) return res.status(404).json({ error: 'Book not found' });
      if (!req.body.enabled) {
        await supabase.from('rag_chunks').delete().eq('user_id', req.user.id).eq('book_id', book.id);
      }
      res.json({ book });
    } catch (_error) {
      res.status(500).json({ error: 'Failed to update book memory settings' });
    }
  });

  router.delete('/memory', authenticateToken, async (req, res) => {
    try {
      const { error } = await supabase.from('rag_chunks').delete().eq('user_id', req.user.id);
      if (error) throw error;
      await Promise.all([
        supabase.from('books').update({ ai_memory_enabled: false }).eq('user_id', req.user.id),
        supabase.from('user_preferences').upsert({
          user_id: req.user.id,
          ai_memory_enabled: false,
          ai_memory_consented_at: null,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' }),
      ]);
      res.status(204).send();
    } catch (_error) {
      res.status(500).json({ error: 'Failed to clear reading memory' });
    }
  });

  // Health/status
  router.get('/status', authenticateToken, (_req, res) => {
    res.json({ ok: true, mode: guideService.useFallback ? 'fallback' : 'llm' });
  });

  return router;
}
