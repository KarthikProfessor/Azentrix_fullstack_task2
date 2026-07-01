const express = require('express');
const {
  createNote,
  listNotes,
  getNote,
  updateNote,
  softDeleteNote,
  listTrash,
  restoreNote,
  permanentlyDeleteNote,
} = require('../controllers/noteController');

const router = express.Router();

// Trash routes must be declared before the generic /:id routes
router.get('/trash/all', listTrash);
router.post('/:id/restore', restoreNote);
router.delete('/:id/permanent', permanentlyDeleteNote);

router.post('/', createNote);
router.get('/', listNotes);
router.get('/:id', getNote);
router.put('/:id', updateNote);
router.delete('/:id', softDeleteNote);

module.exports = router;
