const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Task = sequelize.define('Task', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  title: { type: DataTypes.STRING(200), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  status: { type: DataTypes.ENUM('todo', 'in_progress', 'review', 'done'), defaultValue: 'todo' },
  priority: { type: DataTypes.ENUM('low', 'medium', 'high'), defaultValue: 'medium' },
  dueDate: { type: DataTypes.DATE, allowNull: true },
  projectId: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'projects', key: 'id' } },
  assigneeId: { type: DataTypes.INTEGER, allowNull: true, references: { model: 'users', key: 'id' } },
  createdBy: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'users', key: 'id' } }
}, { tableName: 'tasks', timestamps: true, underscored: true });

module.exports = Task;