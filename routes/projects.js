const express = require('express');
const { body, validationResult } = require('express-validator');
const Project = require('../models/Project');
const Task = require('../models/Task');
const { authMiddleware } = require('../middleware/auth');
const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  try {
    const projects = await Project.findAll({
      where: { userId: req.user.id },
      order: [['createdAt', 'DESC']],
      include: [{ model: Task, attributes: ['id', 'status'] }]
    });
    res.json(projects);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const project = await Project.findOne({
      where: { id: req.params.id, userId: req.user.id },
      include: [{ model: Task, order: [['createdAt', 'DESC']] }]
    });
    if (!project) return res.status(404).json({ message: 'Not found' });
    res.json(project);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.post('/', [authMiddleware, body('title').trim().isLength({ min: 1 })], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { title, description, status, priority, startDate, endDate, color } = req.body;
    const project = await Project.create({
      title, description, status: status || 'planning', priority: priority || 'medium',
      startDate, endDate, color: color || '#6366f1', userId: req.user.id
    });
    res.status(201).json(project);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const project = await Project.findOne({ where: { id: req.params.id, userId: req.user.id } });
    if (!project) return res.status(404).json({ message: 'Not found' });
    const { title, description, status, priority, startDate, endDate, progress, color } = req.body;
    await project.update({
      title: title || project.title, description: description !== undefined ? description : project.description,
      status: status || project.status, priority: priority || project.priority,
      startDate: startDate || project.startDate, endDate: endDate || project.endDate,
      progress: progress !== undefined ? progress : project.progress, color: color || project.color
    });
    res.json(project);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const project = await Project.findOne({ where: { id: req.params.id, userId: req.user.id } });
    if (!project) return res.status(404).json({ message: 'Not found' });
    await project.destroy();
    res.json({ message: 'Deleted' });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

module.exports = router;