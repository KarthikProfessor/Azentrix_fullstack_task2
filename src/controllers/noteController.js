const Note = require('../models/Note');

// POST /api/notes
async function createNote(req, res) {
  const { title, body, tags } = req.body;
  if (!title) {
    return res.status(400).json({ message: 'title is required' });
  }

  const note = await Note.create({
    user: req.userId,
    title,
    body,
    tags: Array.isArray(tags) ? tags : [],
  });

  res.status(201).json(note);
}

// GET /api/notes  (optional ?search= matches title or tag)
async function listNotes(req, res) {
  const { search } = req.query;
  const filter = { user: req.userId, isDeleted: false };

  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: 'i' } },
      { tags: { $regex: search, $options: 'i' } },
    ];
  }

  const notes = await Note.find(filter).sort({ createdAt: -1 });
  res.json(notes);
}

// GET /api/notes/:id
async function getNote(req, res) {
  const note = await Note.findOne({
    _id: req.params.id,
    user: req.userId,
    isDeleted: false,
  });
  if (!note) return res.status(404).json({ message: 'Note not found' });
  res.json(note);
}

// PUT /api/notes/:id
async function updateNote(req, res) {
  const { title, body, tags } = req.body;
  const note = await Note.findOne({
    _id: req.params.id,
    user: req.userId,
    isDeleted: false,
  });
  if (!note) return res.status(404).json({ message: 'Note not found' });

  if (title !== undefined) note.title = title;
  if (body !== undefined) note.body = body;
  if (tags !== undefined) note.tags = Array.isArray(tags) ? tags : note.tags;

  await note.save();
  res.json(note);
}

// DELETE /api/notes/:id  -> soft delete (moves to trash)
async function softDeleteNote(req, res) {
  const note = await Note.findOne({
    _id: req.params.id,
    user: req.userId,
    isDeleted: false,
  });
  if (!note) return res.status(404).json({ message: 'Note not found' });

  note.isDeleted = true;
  note.deletedAt = new Date();
  await note.save();

  res.json({ message: 'Note moved to trash', note });
}

// GET /api/notes/trash/all
async function listTrash(req, res) {
  const notes = await Note.find({ user: req.userId, isDeleted: true }).sort({
    deletedAt: -1,
  });
  res.json(notes);
}

// POST /api/notes/:id/restore
async function restoreNote(req, res) {
  const note = await Note.findOne({
    _id: req.params.id,
    user: req.userId,
    isDeleted: true,
  });
  if (!note) return res.status(404).json({ message: 'Note not found in trash' });

  note.isDeleted = false;
  note.deletedAt = null;
  await note.save();

  res.json({ message: 'Note restored', note });
}

// DELETE /api/notes/:id/permanent
async function permanentlyDeleteNote(req, res) {
  const note = await Note.findOneAndDelete({
    _id: req.params.id,
    user: req.userId,
    isDeleted: true,
  });
  if (!note) return res.status(404).json({ message: 'Note not found in trash' });

  res.json({ message: 'Note permanently deleted' });
}

module.exports = {
  createNote,
  listNotes,
  getNote,
  updateNote,
  softDeleteNote,
  listTrash,
  restoreNote,
  permanentlyDeleteNote,
};
