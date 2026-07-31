const express = require('express');
const { body, validationResult } = require('express-validator');
const Task = require('../models/Task');
const Project = require('../models/Project');
const { authMiddleware } = require('../middleware/auth');
const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  try {
    const tasks = await Task.findAll({
      where: { createdBy: req.user.id },
      order: [['createdAt', 'DESC']],
      include: [{ model: Project, attributes: ['id', 'title', 'color'] }]
    });
    res.json(tasks);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/project/:projectId', authMiddleware, async (req, res) => {
  try {
    const project = await Project.findOne({ where: { id: req.params.projectId, userId: req.user.id } });
    if (!project) return res.status(404).json({ message: 'Not found' });
    const tasks = await Task.findAll({ where: { projectId: req.params.projectId }, order: [['createdAt', 'DESC']] });
    res.json(tasks);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.post('/', [authMiddleware, body('title').trim().isLength({ min: 1 }), body('projectId').isInt()], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { title, description, status, priority, dueDate, projectId, assigneeId } = req.body;
    const project = await Project.findOne({ where: { id: projectId, userId: req.user.id } });
    if (!project) return res.status(404).json({ message: 'Project not found' });
    const task = await Task.create({
      title, description, status: status || 'todo', priority: priority || 'medium',
      dueDate, projectId, assigneeId: assigneeId || null, createdBy: req.user.id
    });
    res.status(201).json(task);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const task = await Task.findOne({ where: { id: req.params.id, createdBy: req.user.id } });
    if (!task) return res.status(404).json({ message: 'Not found' });
    const { title, description, status, priority, dueDate, assigneeId } = req.body;
    await task.update({
      title: title || task.title, description: description !== undefined ? description : task.description,
      status: status || task.status, priority: priority || task.priority,
      dueDate: dueDate || task.dueDate, assigneeId: assigneeId !== undefined ? assigneeId : task.assigneeId
    });
    res.json(task);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const task = await Task.findOne({ where: { id: req.params.id, createdBy: req.user.id } });
    if (!task) return res.status(404).json({ message: 'Not found' });
    await task.destroy();
    res.json({ message: 'Deleted' });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

module.exports = router;